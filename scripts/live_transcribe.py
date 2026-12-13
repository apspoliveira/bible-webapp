#!/usr/bin/env python3
"""Live transcription of what the computer is playing (transcricoes.html,
"Transcrever enquanto ouço"): the video plays in the page's embedded player,
this module records the system's sound output (PipeWire/PulseAudio monitor of
the default output, through parecord), transcribes it in chunks with Whisper
(faster-whisper, local) and keeps the lines with the video's time.

The audio is never stored: each chunk is transcribed in memory and dropped.
The page reports the player's time (clock()), so every line gets the moment
of the video it belongs to, even after pauses or jumps.
"""
import subprocess
import threading
import time
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / "data" / "models" / "whisper"
RATE = 16000
CHUNK_SECONDS = 15
MODEL_NAME = "small"
LANGUAGES = {"por": "pt", "eng": "en", "spa": "es"}


class Session:
    def __init__(self):
        self.lock = threading.Lock()
        self.model = None
        self.running = False
        self.video_id = None
        self.language = None
        self.lines = []          # [[video seconds, text]]
        self.clock_at = None     # (monotonic, video seconds, playing)
        self.error = ""
        self.process = None
        self.thread = None
        self.busy_seconds = 0.0  # time spent transcribing (to show if it keeps up)
        self.audio_seconds = 0.0

    # ------------------------------------------------------------ control

    def start(self, video_id, language=None):
        self.stop()
        with self.lock:
            self.video_id, self.lines, self.error = video_id, [], ""
            self.language = LANGUAGES.get(language or "", None)
            self.busy_seconds = self.audio_seconds = 0.0
            self.running = True
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()

    def stop(self):
        with self.lock:
            self.running = False
            process = self.process
        if process and process.poll() is None:
            process.terminate()
        if self.thread:
            self.thread.join(timeout=60)
            self.thread = None

    def clock(self, seconds, playing):
        with self.lock:
            self.clock_at = (time.monotonic(), float(seconds), bool(playing))

    def video_time(self, at):
        """The video's time at a monotonic moment, from the last report of the page."""
        with self.lock:
            clock = self.clock_at
        if not clock:
            return None
        then, seconds, playing = clock
        return max(0.0, seconds + (at - then if playing else 0.0))

    def status(self, since=0):
        with self.lock:
            return {"running": self.running, "videoId": self.video_id, "error": self.error,
                    "lines": self.lines[since:], "count": len(self.lines),
                    "speed": round(self.audio_seconds / self.busy_seconds, 1) if self.busy_seconds else None}

    # ------------------------------------------------------------ work

    def _model(self):
        if self.model is None:
            from faster_whisper import WhisperModel
            self.model = WhisperModel(MODEL_NAME, device="cpu", compute_type="int8",
                                      download_root=str(MODEL_DIR), cpu_threads=4)
        return self.model

    def _run(self):
        try:
            model = self._model()
            self.process = subprocess.Popen(
                ["parecord", "--device=@DEFAULT_MONITOR@", "--raw", "--format=s16le", f"--rate={RATE}",
                 "--channels=1", "--latency-msec=200"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
            size = RATE * 2 * CHUNK_SECONDS
            while True:
                with self.lock:
                    if not self.running:
                        break
                data = self._read(size)
                if not data:
                    break
                ended = time.monotonic()
                begin = self.video_time(ended - len(data) / (RATE * 2))
                audio = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0
                if begin is None or float(np.abs(audio).max(initial=0)) < 0.01:
                    continue  # silence (paused video) or the page has not reported the player's time yet
                t0 = time.monotonic()
                segments, info = model.transcribe(audio, language=self.language, vad_filter=True,
                                                  beam_size=1, condition_on_previous_text=False)
                found = [[round(begin + s.start), s.text.strip()] for s in segments if s.text.strip()]
                with self.lock:
                    if self.language is None and getattr(info, "language", None):
                        self.language = info.language  # keep the first detected language
                    self.lines.extend(found)
                    self.busy_seconds += time.monotonic() - t0
                    self.audio_seconds += len(audio) / RATE
        except Exception as error:  # parecord missing, model download…
            with self.lock:
                self.error = str(error)[:300]
        finally:
            if self.process and self.process.poll() is None:
                self.process.terminate()
            with self.lock:
                self.running = False

    def _read(self, size):
        out = bytearray()
        while len(out) < size:
            piece = self.process.stdout.read(size - len(out))
            if not piece:
                break
            out += piece
        return bytes(out)


SESSION = Session()


def as_text(lines):
    """The lines as "[mm:ss] text", sorted by time, for manual_transcripts.save."""
    def stamp(seconds):
        h, rest = divmod(int(seconds), 3600)
        m, s = divmod(rest, 60)
        return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"
    return "\n".join(f"{stamp(t)} {text}" for t, text in sorted(lines, key=lambda line: line[0]))
