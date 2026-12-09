"""Prepare clearly credited licensed reference films while fal auth is pending.

These are never described as AI-generated or packaged as experience data for sale.
Source media are downloaded from Pexels's public download endpoint, without keys.
"""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import requests
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / '.local/v6-reference'
OUT = ROOT / 'public/media/v6'
FF = 'C:/ffmpeg/bin/ffmpeg.EXE'
FP = 'C:/ffmpeg/bin/ffprobe.EXE'
SOURCES = {
    'hero': {'id':'6459905','author':'Pavel Danilyuk','page':'https://www.pexels.com/video/woman-in-white-longsleeves-shirt-carefully-cutting-the-fabrics-6459905/','title':'A tailor cutting fabric in a workshop','start':0,'seconds':13},
    'athlete': {'id':'10340707','author':'cottonbro studio','page':'https://www.pexels.com/video/man-serving-tennis-ball-10340707/','title':'A tennis serve under a spotlight','start':0,'seconds':7},
    'record': {'id':'8357897','author':'Ron Lach','page':'https://www.pexels.com/video/woman-recording-herself-cooking-8357897/','title':'Recording a cooking demonstration on a phone','start':0,'seconds':12},
    'power': {'id':'7140928','author':'MrColo','page':'https://www.pexels.com/video/close-up-of-a-cpu-7140928/','title':'Server units in a data center','start':0,'seconds':9},
}

def run(args):
    subprocess.run([FF,'-hide_banner','-loglevel','error','-y',*map(str,args)],check=True)

RAW.mkdir(parents=True,exist_ok=True)
OUT.mkdir(parents=True,exist_ok=True)
manifest={}
for name,meta in SOURCES.items():
    raw=RAW/(meta['id']+'.mp4')
    if not raw.exists():
        response=requests.get('https://www.pexels.com/download/video/'+meta['id']+'/',allow_redirects=False,timeout=35)
        url=response.headers.get('Location')
        if not url:
            raise RuntimeError(f'{name}: public download status {response.status_code}')
        candidates=[re.sub(r'-(?:uhd|hd|sd)_\d+_\d+_', '-hd_1920_1080_',url),url]
        for candidate in dict.fromkeys(candidates):
            response=requests.get(candidate,stream=True,timeout=90)
            if not response.ok:
                response.close()
                continue
            temporary=raw.with_suffix('.download')
            with temporary.open('wb') as file:
                for chunk in response.iter_content(1024*1024):
                    file.write(chunk)
            response.close()
            temporary.replace(raw)
            break
    probe=json.loads(subprocess.check_output([FP,'-v','error','-show_entries','format=duration:stream=width,height','-of','json',str(raw)]))
    length=min(meta['seconds'],float(probe['format']['duration'])-meta['start'])
    for suffix,w,h in [('',1600,900),('-mobile',720,900)]:
        base=OUT/f'licensed-{name}{suffix}'
        transform=f'scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,eq=saturation=0.86:contrast=1.035:brightness=-0.015'
        common=['-ss',meta['start'],'-i',raw,'-t',length,'-vf',transform,'-r','24','-an']
        if not base.with_suffix('.mp4').exists():
            run([*common,'-c:v','libx264','-crf','22','-preset','fast','-g','12','-keyint_min','12','-sc_threshold','0','-pix_fmt','yuv420p','-movflags','+faststart',base.with_suffix('.mp4')])
        if not base.with_suffix('.webm').exists():
            run([*common,'-c:v','libvpx-vp9','-b:v','0','-crf','34','-g','12','-threads','4','-row-mt','1','-deadline','realtime','-cpu-used','5',base.with_suffix('.webm')])
        run(['-ss',min(1.5,length/3),'-i',raw,'-vf',transform,'-frames:v','1','-quality','87',base.with_suffix('.webp')])
    file=OUT/f'licensed-{name}.mp4'
    manifest[name]={**meta,'type':'licensed documentary footage; not generated', 'license':'https://www.pexels.com/license/', 'duration':length,'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
    print(name,'prepared',round(length,2),'seconds',flush=True)
(ROOT/'design/v6-reference-media.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
(ROOT/'src/v6/reference.json').write_text(json.dumps({name:True for name in manifest},indent=2),encoding='utf-8')
sheet=Image.new('RGB',(1200,len(SOURCES)*240),'#141c10')
draw=ImageDraw.Draw(sheet)
for row,name in enumerate(SOURCES):
    for col in range(3):
        snapshot=RAW/f'{name}-{col}.jpg'
        run(['-ss',min(manifest[name]['duration']-.25,1+col*2),'-i',OUT/f'licensed-{name}.mp4','-vf','scale=400:225','-frames:v','1',snapshot])
        sheet.paste(Image.open(snapshot),(col*400,row*240))
    draw.text((12,row*240+225),name,fill='#daff68')
sheet.save(ROOT/'design/v6-reference-review.jpg',quality=90)
