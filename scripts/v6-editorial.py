"""Cut the V6 documentary scenes. Original material stays in the private work folder."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import shutil
import subprocess
import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / ".local/v6-director"
OUT = ROOT / "public/media/v6/stories"
FF = shutil.which("ffmpeg") or "C:/ffmpeg/bin/ffmpeg.exe"
# (source, starting second, duration, horizontal focal point)
CUTS = {
    "concentration": [
        ("9862356", 2, 2.8, 0.48),
        ("8322341", 4, 2.4, 0.52),
        ("7140928", 1, 5.5, 0.52),
    ],
    "permission": [("7690405", 2, 4.5, 0.53), ("6985493", 1, 5, 0.49)],
    "headliner": [
        ("26744501", 0.3, 3.5, 0.5),
        ("31211437", 0.24, 4.6, 0.5),
        ("31211439", 0.25, 3.25, 0.5),
    ],
    "private-take": [("7086277", 0.5, 4.2, 0.48), ("7086277", 13.0, 7, 0.52)],
    "listening": [("8118126", 0.5, 8, 0.50)],
    "fold-camera": [("9594584", 13, 10, 0.54)],
    "robot-kitchen": [("7355412", 0.5, 10, 0.50)],
    "robot-watch": [
        ("8322149", 1, 4, 0.51),
        ("8321929", 24.8, 3.3, 0.5),
        ("8322160", 3.2, 3.5, 0.51),
    ],
    "robot-factory": [
        ("35144735", 0.5, 3.3, 0.51),
        ("4622334", 0.6, 3.4, 0.5),
        ("35144735", 8.0, 4.8, 0.51),
    ],
    "worker-submit": [("6391698", 2, 4.2, 0.50), ("9862356", 7.5, 4.5, 0.52)],
}


def source(name):
    cached = RAW / (name + ".mp4")
    for path in (
        cached,
        ROOT / ".local/v6-reference" / (name + ".mp4"),
        ROOT.parent / "common-intelligence-web-v4/design/raw/cinema-v4" / (name + ".mp4"),
    ):
        if path.exists() and path.stat().st_size > 20000:
            return path
    url = f"https://www.pexels.com/download/video/{name}/"
    with requests.get(url, stream=True, timeout=65) as response:
        response.raise_for_status()
        part = cached.with_suffix(".part")
        with part.open("wb") as target:
            for block in response.iter_content(1024 * 1024):
                target.write(block)
        part.replace(cached)
    return cached


def ffmpeg(*args):
    subprocess.run(
        [FF, "-hide_banner", "-loglevel", "error", "-nostdin", "-y", *map(str, args)], check=True
    )


def renditions(stem, master, poster_time=1):
    """Browser-compatible movies and a single accessible first image."""
    ffmpeg(
        "-i",
        master,
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "21",
        "-threads",
        "3",
        "-g",
        "12",
        "-keyint_min",
        "12",
        "-sc_threshold",
        "0",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        OUT / (stem + ".mp4"),
    )
    ffmpeg(
        "-i",
        master,
        "-an",
        "-c:v",
        "libvpx-vp9",
        "-crf",
        "34",
        "-b:v",
        "0",
        "-g",
        "12",
        "-threads",
        "3",
        "-row-mt",
        "1",
        "-deadline",
        "realtime",
        "-cpu-used",
        "6",
        OUT / (stem + ".webm"),
    )
    ffmpeg(
        "-ss", poster_time, "-i", master, "-frames:v", "1", "-quality", "84", OUT / (stem + ".webp")
    )


def cut(task):
    name, suffix, width, height = task
    pieces = []
    for index, (src, start, length, focus) in enumerate(CUTS[name]):
        path = source(src)
        piece = RAW / f"{name}{suffix}-cut{index}.mp4"
        vertical = {"7355412": 0.78, "4622334": 0.82, "8322149": 0.80, "8321929": 0.39}.get(
            src, 0.44
        )
        vf = f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}:(iw-ow)*{focus}:(ih-oh)*{vertical}"
        ffmpeg(
            "-ss",
            start,
            "-i",
            path,
            "-t",
            length,
            "-an",
            "-vf",
            vf + ",setsar=1,fps=24,format=yuv420p",
            "-c:v",
            "libx264",
            "-crf",
            "17",
            "-threads",
            "3",
            "-preset",
            "ultrafast",
            piece,
        )
        pieces.append(piece)
    playlist = RAW / f"{name}{suffix}.ffconcat"
    playlist.write_text("".join(f"file '{p.name}'\n" for p in pieces), encoding="utf-8")
    master = RAW / f"{name}{suffix}-edit.mp4"
    ffmpeg("-f", "concat", "-safe", "1", "-i", playlist, "-c", "copy", master)
    renditions(name + suffix, master, 1 if name != "concentration" else 6.8)
    print("Encoded", name + suffix, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("scenes", nargs="*", default=list(CUTS))
    args = parser.parse_args()
    RAW.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    names = args.scenes or list(CUTS)
    # Fetch each source once before the two crops read it concurrently.
    ids = dict.fromkeys(x[0] for name in names for x in CUTS[name])
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(source, ids))
    tasks = [(n, s, w, h) for n in names for s, w, h in [("", 1280, 800), ("-mobile", 640, 720)]]
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(cut, tasks))
