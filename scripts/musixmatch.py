"""On-demand access to the licensed Musixmatch API; no lyrics are stored."""

import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen


class MusixmatchError(Exception):
    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


def _call(method, params):
    key = os.environ.get("MUSIXMATCH_API_KEY", "").strip()
    if not key or os.environ.get("MUSIXMATCH_LICENSE_CONFIRMED") != "1":
        raise MusixmatchError(
            "Configure a chave Musixmatch e confirme a licença no servidor. Consulte o README.", 503)
    query = urlencode({**params, "apikey": key})
    request = Request("https://api.musixmatch.com/ws/1.1/" + method + "?" + query,
                      headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=20) as response:
            raw = response.read(2_000_001)
        if len(raw) > 2_000_000:
            raise MusixmatchError("Resposta da Musixmatch demasiado grande.")
        data = json.loads(raw.decode("utf-8"))
    except HTTPError as error:
        raise _status_error(error.code) from None
    except (URLError, TimeoutError, OSError):
        raise MusixmatchError("Não foi possível contactar a Musixmatch.", 503) from None
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise MusixmatchError("Resposta inválida da Musixmatch.") from None
    if not isinstance(data, dict) or not isinstance(data.get("message"), dict):
        raise MusixmatchError("Resposta inválida da Musixmatch.")
    message = data["message"]
    header = message.get("header")
    if not isinstance(header, dict) or type(header.get("status_code")) is not int:
        raise MusixmatchError("Resposta inválida da Musixmatch.")
    if header["status_code"] != 200:
        raise _status_error(header["status_code"])
    if not isinstance(message.get("body"), dict):
        raise MusixmatchError("Resposta inválida da Musixmatch.")
    return message["body"]


def _status_error(status):
    if status in (401, 403):
        return MusixmatchError("A Musixmatch recusou a chave ou a licença para este pedido.", 403)
    if status == 404:
        return MusixmatchError("A música ou letra não está disponível na Musixmatch.", 404)
    if status == 429:
        return MusixmatchError("Limite de pedidos da Musixmatch atingido. Tente mais tarde.", 429)
    return MusixmatchError(f"A Musixmatch devolveu o erro {status}.")


def _valid_url(value, hosts):
    if not isinstance(value, str):
        return False
    try:
        parsed = urlsplit(value)
        return (parsed.scheme == "https" and parsed.hostname in hosts and
                parsed.username is None and parsed.password is None and parsed.port in (None, 443))
    except ValueError:
        return False


def _check_restrictions(item):
    if item.get("restricted"):
        raise MusixmatchError("A letra está restrita pela Musixmatch.", 403)
    restrictions = item.get("region_restriction")
    if restrictions is not None and restrictions != {"allowed": ["XW"], "blocked": []}:
        raise MusixmatchError("A letra tem restrições territoriais que esta integração não consegue verificar.", 403)


def search_tracks(artist, title, page):
    if (not isinstance(artist, str) or not isinstance(title, str) or
            not (artist.strip() or title.strip()) or len(artist) > 150 or len(title) > 150 or
            type(page) is not int or not 1 <= page <= 1000):
        raise MusixmatchError("Indique um artista ou título válido.", 400)
    params = {"page": page, "page_size": 20, "f_has_lyrics": 1}
    if artist.strip():
        params["q_artist"] = artist.strip()
    if title.strip():
        params["q_track"] = title.strip()
    body = _call("track.search", params)
    items = body.get("track_list")
    if not isinstance(items, list):
        raise MusixmatchError("Lista de músicas inválida da Musixmatch.")
    tracks = []
    for item in items:
        track = item.get("track") if isinstance(item, dict) else None
        if (not isinstance(track, dict) or type(track.get("commontrack_id")) is not int or
                track["commontrack_id"] <= 0 or not isinstance(track.get("track_name"), str) or
                not isinstance(track.get("artist_name"), str)):
            raise MusixmatchError("Dados de música inválidos da Musixmatch.")
        tracks.append({"id": track["commontrack_id"], "title": track["track_name"],
                       "artist": track["artist_name"], "restricted": bool(track.get("restricted"))})
    return {"tracks": tracks, "page": page, "hasMore": page < 1000 and len(items) == 20}


def get_lyrics(track_id):
    if type(track_id) is not int or track_id <= 0:
        raise MusixmatchError("Identificador de música inválido.", 400)
    params = {"commontrack_id": track_id}
    track = _call("track.get", params).get("track")
    if not isinstance(track, dict) or track.get("commontrack_id") != track_id:
        raise MusixmatchError("Dados de música inválidos da Musixmatch.")
    _check_restrictions(track)
    lyrics = _call("track.lyrics.get", params).get("lyrics")
    if not isinstance(lyrics, dict):
        raise MusixmatchError("Dados de letra inválidos da Musixmatch.")
    _check_restrictions(lyrics)
    text = lyrics.get("lyrics_body")
    if not isinstance(text, str) or not text.strip():
        raise MusixmatchError("A letra não está disponível ou está restrita pela Musixmatch.", 404)
    copyright_text = lyrics.get("lyrics_copyright")
    tracking = lyrics.get("pixel_tracking_url")
    backlink = lyrics.get("backlink_url") or track.get("track_share_url")
    if (not isinstance(copyright_text, str) or not copyright_text.strip() or
            not _valid_url(tracking, {"tracking.musixmatch.com"}) or
            not _valid_url(backlink, {"musixmatch.com", "www.musixmatch.com"})):
        raise MusixmatchError("A Musixmatch não forneceu os créditos ou a informação de utilização necessária.")
    return {"text": text, "copyright": copyright_text, "trackingUrl": tracking, "backlink": backlink}
