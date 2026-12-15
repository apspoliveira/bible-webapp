#!/usr/bin/env python3
"""WhatsApp conversations for the library (importer/whatsapp.html), read-only.

Two ways in, both from the person's own account and computer:
  * the conversation the person exports from the phone («Exportar conversa», a .txt) and
    pastes or opens in the page; this is the safest;
  * a bookmark on WhatsApp Web (web.whatsapp.com) that reads the messages shown in the chat
    that is open (scrolling up to load older ones) and hands them to the page.
Nothing is sent to WhatsApp: no messages, no reading receipts, no automation of the account.
Only the messages that cite Bible verses are kept (verse_filter), one library item per chat and
day (data/media/whatsapp/…, library collection "Redes sociais", «WhatsApp · <chat>»).
The names of who wrote are kept only when asked.
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import download_media_transcripts as media  # noqa: E402
import instagram_capture as social  # noqa: E402
import verse_filter  # noqa: E402

PLATFORM = "whatsapp"
SITE = "https://web.whatsapp.com/"
MAX_MESSAGES = 50000
TIME = re.compile(r"(\d{1,2})[:.h](\d{2})(?::(\d{2}))?\s*([AaPp]\.?[Mm]\.?)?")
DATE = re.compile(r"(\d{1,4})[/.\-](\d{1,2})[/.\-](\d{1,4})")
# «[15/12/2026, 10:15:30] Name: text», «15/12/2026, 10:15 - Name: text», «12/15/26, 10:15 AM - Name: text»
EXPORT = re.compile(r"^‎?\[?(\d{1,4}[/.\-]\d{1,2}[/.\-]\d{1,4}),?\s+(\d{1,2}[:.h]\d{2}(?::\d{2})?(?:\s*[AaPp]\.?[Mm]\.?)?)\]?\s*(?:-\s*)?(.*)$")


def parse_stamp(date_text, time_text):
    """(ISO date, seconds since midnight) of a WhatsApp date and time; None when they do not read."""
    d, t = DATE.search(date_text or ""), TIME.search(time_text or "")
    if not d or not t:
        return None
    a, b, c = int(d.group(1)), int(d.group(2)), int(d.group(3))
    if a > 31:
        year, month, day = a, b, c
    else:
        year = c + 2000 if c < 100 else c
        day, month = (a, b) if (a > 12 or b <= 12) else (b, a)  # d/m unless the second number cannot be a month
    if not (1 <= month <= 12 and 1 <= day <= 31 and 1990 <= year <= 2100):
        return None
    hour, minute, second = int(t.group(1)), int(t.group(2)), int(t.group(3) or 0)
    if t.group(4):
        pm = t.group(4).lower().startswith("p")
        hour = hour % 12 + (12 if pm else 0)
    if hour > 23 or minute > 59 or second > 59:
        return None
    return f"{year:04d}-{month:02d}-{day:02d}", hour * 3600 + minute * 60 + second


def from_export(text):
    """Messages of the exported .txt: [{date, seconds, author, text}]; lines without a stamp continue the last message."""
    messages = []
    for raw in str(text or "").splitlines():
        line = raw.replace("‎", "").replace(" ", " ").rstrip()
        found = EXPORT.match(line)
        stamp = parse_stamp(found.group(1), found.group(2)) if found else None
        if stamp:
            rest = found.group(3)
            author, _, body = rest.partition(": ")
            if not body:  # a system line («As mensagens são encriptadas…»): no author
                author, body = "", rest
            messages.append({"date": stamp[0], "seconds": stamp[1], "author": author.strip(), "text": body.strip()})
        elif messages and line.strip():
            messages[-1]["text"] += "\n" + line.strip()
        if len(messages) > MAX_MESSAGES:
            raise ValueError("A conversa é demasiado grande.")
    return messages


def from_web(items):
    """The messages read from WhatsApp Web: [{pre: '[10:15, 15/12/2026] Name: ', text}]."""
    messages = []
    for item in items if isinstance(items, list) else []:
        found = re.match(r"^\[([^\]]+)\]\s*(.*?):?\s*$", str((item or {}).get("pre") or ""), re.S)
        if not found:
            continue
        time_text, _, date_text = found.group(1).partition(",")
        stamp = parse_stamp(date_text, time_text)
        if stamp and str(item.get("text") or "").strip():
            messages.append({"date": stamp[0], "seconds": stamp[1], "author": found.group(2).strip(),
                             "text": str(item["text"]).strip()})
    return messages


def read_cues(path):
    cues = []
    for line in path.read_text(encoding="utf-8").splitlines():
        found = re.match(r"^\[(\d+):(\d+):(\d+)\]\s*(.*)$", line)
        if found and found.group(4).strip():
            cues.append((int(found.group(1)) * 3600 + int(found.group(2)) * 60 + int(found.group(3)), found.group(4).strip()))
    return cues


def save(request):
    """{chat, messages | export, names}: keep the messages that cite verses, a library item per day."""
    chat = re.sub(r"\s+", " ", str(request.get("chat") or "")).strip()[:60]
    if not chat:
        raise ValueError("Diga o nome da conversa.")
    messages = from_export(request["export"]) if request.get("export") else from_web(request.get("messages"))
    if not messages:
        raise ValueError("Não encontrei mensagens. Para um ficheiro exportado, cole o texto do .txt; "
                         "pela web, abra a conversa e use o favorito.")
    names = bool(request.get("names"))
    kept = [m for m in messages if verse_filter.count(m["text"]) >= 1]
    days = {}
    for m in kept:
        line = (m["author"] + ": " if names and m["author"] else "") + re.sub(r"\s*\n\s*", " ", m["text"])
        days.setdefault(m["date"], []).append((m["seconds"], line))
    slug = media.slugify(chat, 40) or "conversa"
    saved = []
    for day, cues in sorted(days.items()):
        shortcode = f"{slug}-{day}"
        _, catalog_path = social.platform_files(PLATFORM)
        done = media.read_json(catalog_path, {}).get("items", {}).get(shortcode)
        if done:  # the same day read again (more messages loaded): keep what was kept before
            path = media.MEDIA_DIR / PLATFORM / done["transcript"]
            if path.is_file():
                cues = sorted(set(read_cues(path)) | set(cues))
        else:
            cues = sorted(set(cues))
        language = social.read_language(" ".join(text for _, text in cues))
        item = social.add_item("chat", shortcode, SITE, chat, f"{chat} · {day}", cues, language, day,
                               cues[-1][0], False, platform=PLATFORM, name="WhatsApp", site=SITE)
        saved.append({"day": day, "messages": len(cues), "item": item})
    return {"chat": chat, "read": len(messages), "kept": len(kept), "days": saved}
