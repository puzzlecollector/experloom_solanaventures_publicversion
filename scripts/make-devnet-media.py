"""Small synthetic test files for exercising real upload and download formats.

These are programmatically drawn scenes and a calibration tone, not recordings
of people, driving or speech. They must never be represented as collected data.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, math, struct, subprocess, wave

ROOT = Path('.local/devnet/sample-data')
ROOT.mkdir(parents=True, exist_ok=True)
def readable_font(size, bold=False):
    for name in (['C:/Windows/Fonts/arialbd.ttf', 'DejaVuSans-Bold.ttf'] if bold else ['C:/Windows/Fonts/arial.ttf', 'DejaVuSans.ttf']):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size=size)

font = readable_font(18)
bold = readable_font(22, True)
width, height, fps, seconds = 640, 360, 12, 4
output = ROOT / 'road-009'
output.mkdir(exist_ok=True)
command = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{width}x{height}', '-r', str(fps), '-i', '-', '-an', '-c:v', 'libx264', '-crf', '24', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(output / 'synthetic-road-4s.mp4')]
process = subprocess.Popen(command, stdin=subprocess.PIPE)
frames = []
for index in range(fps * seconds):
    time = index / fps
    image = Image.new('RGB', (width, height), '#172c3c')
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 160, width, height), fill='#425563')
    draw.polygon([(270, 145), (370, 145), (610, height), (30, height)], fill='#22303a')
    for offset in range(6):
        phase = (offset / 6 + time / 5) % 1
        y = 150 + phase * phase * 210
        dash = 5 + phase * 28
        draw.line([(320, y), (320, min(y + dash, height))], fill='#dfe8bb', width=max(1, int(phase * 6)))
    draw.line([(270,145), (30,height)], fill='#99aeb9', width=3)
    draw.line([(370,145), (610,height)], fill='#99aeb9', width=3)
    for drop in range(38):
        x = (drop * 73 + index * 3) % width
        y = (drop * 41 + index * 9) % height
        draw.line([(x,y), (x-4,y+12)], fill='#8faeb5', width=1)
    draw.rectangle((0,0,width,84), fill='#07151e')
    draw.text((20,15), 'SYNTHETIC TEST SCENE', font=bold, fill='#c6ff45')
    draw.text((20,47), 'Not real driving footage | No people or real locations', font=font, fill='white')
    draw.rectangle((12,300,385,348), fill='#07151e')
    draw.text((22,312), f'Frame {index:02d} / t={time:.3f}s / simulated rain', font=font, fill='white')
    if index == 24: image.save(output / 'synthetic-road-frame.png')
    process.stdin.write(image.tobytes())
    frames.append({'frame': index, 'time_s': round(time, 4), 'condition': 'synthetic_rain', 'source': 'programmatic_geometry', 'real_world_validity': False})
process.stdin.close()
if process.wait() != 0: raise RuntimeError('ffmpeg could not encode the synthetic sample')
(output / 'frame-labels.json').write_text(json.dumps({'synthetic': True, 'fps': fps, 'frames': frames}, indent=2), encoding='utf-8')

audio = ROOT / 'voice-011'
audio.mkdir(exist_ok=True)
with wave.open(str(audio / 'synthetic-calibration-tone.wav'), 'wb') as stream:
    stream.setnchannels(1)
    stream.setsampwidth(2)
    stream.setframerate(16000)
    for frame in range(32000):
        t = frame / 16000
        envelope = min(1, t * 15, (2 - t) * 15)
        sample = int(2500 * envelope * math.sin(2 * math.pi * 440 * t))
        stream.writeframesraw(struct.pack('<h', sample))
print(json.dumps({'video': '4-second synthetic scene; H.264, 640x360, 12 fps', 'audio': '2-second 440 Hz calibration tone; no human voice', 'directory': str(ROOT)}))
