"""Prepare licensed moving footage for the Experloom story; no secrets or paid APIs."""
from pathlib import Path
import concurrent.futures
import json
import shutil
import subprocess
import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'design' / 'raw' / 'story'
MEDIA = ROOT / 'public' / 'media' / 'story'
RAW.mkdir(parents=True, exist_ok=True)
MEDIA.mkdir(parents=True, exist_ok=True)
FFMPEG = shutil.which('ffmpeg')

CLIPS = [
    {'name': 'human', 'id': '5336777', 'fps': 25, 'author': 'Andy Barbour', 'page': 'https://www.pexels.com/video/close-up-video-of-a-woman-opening-and-closing-her-eyes-5336777/'},
    {'name': 'knowledge', 'id': '854053', 'fps': 25, 'author': 'Coverr', 'page': 'https://www.pexels.com/video/typing-of-codes-854053/'},
    {'name': 'perspective', 'id': '8226085', 'fps': 25, 'author': 'ArtHouse Studio', 'page': 'https://www.pexels.com/video/woman-with-her-eyes-closed-8226085/'},
    {'name': 'robotics', 'id': '9029257', 'fps': 30, 'author': 'Kindel Media', 'page': 'https://www.pexels.com/video/a-person-petting-and-touching-a-robot-toy-9029257/'},
    {'name': 'connection', 'id': '6153459', 'fps': 25, 'author': 'cottonbro studio', 'page': 'https://www.pexels.com/video/a-touch-of-human-and-prosthetic-arms-6153459/'},
]

def run(args):
    subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)

def prepare(item):
    name, clip_id, fps = item['name'], item['id'], item['fps']
    source = RAW / f'{name}.mp4'
    if not source.exists():
        for resolution in ['1920_1080', '2048_1080', '1920_1012', '1280_720', '1366_720']:
            url = f'https://videos.pexels.com/video-files/{clip_id}/{clip_id}-hd_{resolution}_{fps}fps.mp4'
            response = requests.get(url, timeout=90)
            if response.status_code == 200 and len(response.content) > 100000:
                source.write_bytes(response.content)
                item['download_url'] = url
                break
        else:
            print(f'{name}: source unavailable', flush=True)
            return {**item, 'status': 'unavailable'}
    base = ['-i', str(source), '-t', '6', '-vf', 'scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900,setsar=1,eq=saturation=0.65:contrast=1.05:brightness=-0.025', '-r', '24', '-an']
    run([*base, '-c:v', 'libx264', '-crf', '22', '-preset', 'fast', '-g', '6', '-keyint_min', '6', '-sc_threshold', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(MEDIA/f'{name}.mp4')])
    run([*base, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '35', '-g', '3', '-threads', '4', '-row-mt', '1', '-deadline', 'realtime', '-cpu-used', '6', str(MEDIA/f'{name}.webm')])
    run(['-ss', '1.5', '-i', str(MEDIA/f'{name}.mp4'), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '86', str(MEDIA/f'{name}.webp')])
    print(f'{name}: video and poster ready', flush=True)
    return {**item, 'status': 'ready', 'license': 'https://www.pexels.com/license/', 'edited': 'Six-second crop, muted color grade, no audio; MP4 and WebM with frequent keyframes.'}

def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(prepare, CLIPS))
    (ROOT/'design'/'story-media.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
    available = [item['name'] for item in results if item['status']=='ready']
    if len(available) >= 3:
        order = [name for name in ['human','knowledge','robotics','perspective','connection'] if name in available]
        parts=[]
        for index,name in enumerate(order):
            part=RAW/f'montage-{index}.mp4'
            run(['-i', str(MEDIA/f'{name}.mp4'), '-t','2.4','-c:v','libx264','-crf','21','-preset','fast','-g','6','-an',str(part)])
            parts.append("file '"+str(part).replace('\\','/')+"'")
        concat=RAW/'montage.txt'
        concat.write_text('\n'.join(parts),encoding='utf-8')
        run(['-f','concat','-safe','0','-i',str(concat),'-c','copy','-movflags','+faststart',str(MEDIA/'humanity.mp4')])
        run(['-i',str(MEDIA/'humanity.mp4'),'-c:v','libvpx-vp9','-b:v','0','-crf','35','-g','3','-threads','6','-row-mt','1','-deadline','realtime','-cpu-used','6','-an',str(MEDIA/'humanity.webm')])
        shutil.copy2(MEDIA/'human.webp',MEDIA/'humanity.webp')
        print('humanity: multi-scene film ready',flush=True)

if __name__ == '__main__':
    main()
