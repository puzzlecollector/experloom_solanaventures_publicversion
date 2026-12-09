"""Convert completed fal outputs to locally served, scroll-friendly web assets.

Requires Pillow and ffmpeg. This script never calls a paid API or reads a secret.
Run only after generate_assets.py has downloaded the generated outputs.
"""
from pathlib import Path
import json
import shutil
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'design' / 'raw'
MEDIA = ROOT / 'public' / 'media'


def encode_video(source):
    ffmpeg = shutil.which('ffmpeg')
    if not ffmpeg:
        raise SystemExit('Install FFmpeg and make it available on PATH.')
    common = [ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(source), '-vf', 'scale=1600:-2', '-r', '24', '-an']
    subprocess.run([*common, '-c:v', 'libx264', '-preset', 'fast', '-crf', '22', '-g', '6', '-keyint_min', '6', '-sc_threshold', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(MEDIA / 'hero-film.mp4')], check=True)
    subprocess.run([*common, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-g', '3', '-threads', '8', '-row-mt', '1', '-deadline', 'realtime', '-cpu-used', '6', str(MEDIA / 'hero-film.webm')], check=True)


def main():
    manifest_path = ROOT / 'design' / 'generation-manifest.json'
    if not manifest_path.exists():
        raise SystemExit('No successful fal generation manifest yet. Existing temporary media is unchanged.')
    manifest = json.loads(manifest_path.read_text('utf-8'))
    assets = manifest['assets']
    if assets.get('hero', {}).get('status') != 'DOWNLOADED' or assets.get('hero-film', {}).get('status') != 'DOWNLOADED':
        raise SystemExit('The generated hero image and film must both be downloaded before publishing.')
    for name in ['hero', 'craft', 'city', 'developer', 'robotics', 'conversation', 'kitchen']:
        item = assets.get(name, {})
        if item.get('status') != 'DOWNLOADED':
            continue
        source = ROOT / item['raw_file']
        image = Image.open(source).convert('RGB')
        image.thumbnail((2400, 1600) if name == 'hero' else (1440, 1440))
        target = MEDIA / ('hero-poster.webp' if name == 'hero' else name + '.webp')
        image.save(target, 'WEBP', quality=88, method=6)
        item['web_file'] = str(target.relative_to(ROOT))
        print(f'Published {target.name}', flush=True)
    encode_video(ROOT / assets['hero-film']['raw_file'])
    assets['hero-film']['web_files'] = ['public/media/hero-film.mp4', 'public/media/hero-film.webm']
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    print('Published generated hero video in MP4 and WebM. Update ASSET_PROVENANCE.md to reflect the successful generation.', flush=True)


if __name__ == '__main__':
    main()
