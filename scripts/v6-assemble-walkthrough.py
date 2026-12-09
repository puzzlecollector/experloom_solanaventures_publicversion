"""Combine the real product captures and the contributor shot with timed captions."""

from pathlib import Path
import importlib.util
import json
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("editorial", ROOT / "scripts/v6-editorial.py")
editorial = importlib.util.module_from_spec(spec)
spec.loader.exec_module(editorial)
PROBE = shutil.which("ffprobe") or "C:/ffmpeg/bin/ffprobe.exe"
LINES = [
    (
        "Write the brief. Ask for four overhead clips of a shirt being folded.",
        "요청을 작성합니다. 옷 접는 모습을 위에서 찍은 영상 네 건을 모집합니다.",
    ),
    (
        "Choose research use. Four clips at 12.5 LIVD each need 50 LIVD up front.",
        "연구용으로 사용합니다. 건당 12.5 LIVD씩 네 건의 예산 50 LIVD를 예치합니다.",
    ),
    (
        "A contributor films the fold and explains how they corrected it.",
        "참여자가 접는 과정을 찍고 옷감을 다시 잡은 이유를 설명합니다.",
    ),
    (
        "Review one submission. Approval pays 12.5 LIVD to its maker.",
        "제출물을 검토합니다. 승인하면 참여자에게 12.5 LIVD가 지급됩니다.",
    ),
]


def timestamp(seconds):
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def assemble(lang, suffix):
    width, height = (660, 696) if suffix else (1056, 720)
    stem = f"campaign-film-{lang}{suffix}"
    shots = [
        f"campaign-brief-{lang}",
        f"campaign-budget-{lang}",
        "worker-submit",
        f"campaign-review-{lang}",
    ]
    cuts = []
    cues = ["WEBVTT", ""]
    time = 0.0
    for i, shot in enumerate(shots):
        path = editorial.OUT / (shot + suffix + ".mp4")
        cut = editorial.RAW / (stem + f"-part{i}.mp4")
        editorial.ffmpeg(
            "-i",
            path,
            "-an",
            "-vf",
            f"scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=0x172118,setsar=1,fps=24",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-threads",
            "3",
            cut,
        )
        duration = float(
            json.loads(
                subprocess.check_output(
                    [
                        PROBE,
                        "-v",
                        "error",
                        "-show_entries",
                        "format=duration",
                        "-of",
                        "json",
                        str(cut),
                    ]
                )
            )["format"]["duration"]
        )
        cues.extend(
            [
                f"{timestamp(time)} --> {timestamp(time + duration - 0.02)}",
                LINES[i][int(lang == "ko")],
                "",
            ]
        )
        time += duration
        cuts.append(cut)
    playlist = editorial.RAW / (stem + ".ffconcat")
    playlist.write_text("".join(f"file '{p.name}'\n" for p in cuts), encoding="utf-8")
    master = editorial.RAW / (stem + "-full.mp4")
    editorial.ffmpeg("-f", "concat", "-safe", "1", "-i", playlist, "-c", "copy", master)
    editorial.renditions(stem, master, 3)
    (editorial.OUT / f"campaign-{lang}{suffix}.vtt").write_text(
        "\n".join(cues), encoding="utf-8"
    )
    print(f"{stem}: {time:.1f}s, {len(shots)} chapters", flush=True)


if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor

    editorial.RAW.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs = [
            pool.submit(assemble, lang, suffix)
            for lang in ["en", "ko"]
            for suffix in ["", "-mobile"]
        ]
        for job in jobs:
            job.result()
