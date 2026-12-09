"""Prepare the JCCIC broadcast excerpt for the English and Korean performer story."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "https://ia803101.us.archive.org/30/items/yt_mj_tVmL6Kl4/mj_tVmL6Kl4.ia.mp4"
CACHE = ROOT / ".local/v6-director/live-performance-source.mp4"
OUT = ROOT / "public/media/v6/stories"


def ff(*args):
    subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)], check=True)


def cut(rendition):
    suffix, framing = rendition
    stem = OUT / ("live-performance" + suffix)
    source = ["-ss", "11.9", "-i", CACHE, "-t", "26.55"]
    filters = framing + ",setsar=1,fps=24,format=yuv420p"
    sound = ["-af", "afade=t=in:d=0.12,afade=t=out:st=26.30:d=0.25"]
    ff(*source, "-vf", filters, *sound, "-c:v", "libx264", "-crf", "21", "-preset", "fast",
       "-g", "24", "-threads", "3", "-c:a", "aac", "-b:a", "112k", "-movflags", "+faststart", stem.with_suffix(".mp4"))
    ff(*source, "-vf", filters, *sound, "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0",
       "-g", "24", "-threads", "3", "-row-mt", "1", "-deadline", "realtime", "-cpu-used", "6",
       "-c:a", "libopus", "-b:a", "88k", stem.with_suffix(".webm"))
    ff("-ss", "28.1", "-i", CACHE, "-vf", filters, "-frames:v", "1", "-quality", "88", stem.with_suffix(".webp"))


if __name__ == "__main__":
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    if not CACHE.is_file():
        ff("-ss", "1000", "-i", SOURCE, "-t", "85", "-map", "0:v:0", "-map", "0:a:0",
           "-c", "copy", "-avoid_negative_ts", "make_zero", CACHE)
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(cut, [("", "scale=1280:720"), ("-mobile", "scale=-2:800,crop=680:800:(iw-ow)*0.49:0")]))
