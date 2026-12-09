"""Offline fal workflow for five distinct Experloom films.

--plan writes prompts without calling a provider.
--check checks authentication without submitting generation.
--images / --videos submit paid jobs once per scene, --collect downloads results.
--publish encodes completed films into the exact frontend paths.
Credentials and provider response bodies are never printed or stored in the manifest.
"""
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import datetime
import json
import os
import shutil
import subprocess
import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'design' / 'raw' / 'generated-story'
MEDIA = ROOT / 'public' / 'media' / 'story'
MANIFEST = ROOT / 'design' / 'generated-story.json'
IMAGE_MODEL = 'fal-ai/flux-pro/v1.1-ultra'
VIDEO_MODEL = 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video'
STYLE = ('Cinematic photographic realism, premium editorial campaign about human knowledge and AI. '
         'Black, ivory, mineral green, very restrained acid-chartreuse light. Natural people and real materials. '
         '16:9 composition with the main subject on the right and deep dark negative space on the left for web typography. '
         'No words, letters, labels, interface text, logos, watermarks, currency symbols, holographic brains, or blue cyberpunk. ')
SHOTS = {
    'human': {
        'purpose': 'Human intelligence has a human source.',
        'image': STYLE + 'Intimate 35mm portrait of a thoughtful Korean adult engineer at the edge of a workshop. Eyes sharp, natural skin, soft side lighting, an authentic unposed expression. An unfinished notebook and a small precision tool are softly visible below the frame.',
        'motion': 'One continuous close portrait. The engineer looks from their work toward the lens, with a small thoughtful blink. A very slow camera push. Fine facial movements, calm breathing, natural eyes and anatomy. No cuts or visual transformations.',
    },
    'knowledge': {
        'purpose': 'New knowledge appears when someone tries something the manual cannot answer.',
        'image': STYLE + 'Over-shoulder documentary photograph of an adult developer working at an unbranded laptop, a hand making a note after diagnosing a difficult API error. Screen contains abstract defocused code, never readable. Real office, tactile keyboard and paper, focused human judgment.',
        'motion': 'Single continuous shot: the developer types briefly, pauses to consider the screen, then makes a short mark in the notebook. Slow lateral camera movement. Keep the monitor abstract and defocused. Believable hands and typing. No generated words or interface graphics.',
    },
    'robotics': {
        'purpose': 'Physical skills include correction, pressure, timing, and recovery.',
        'image': STYLE + 'Close documentary shot of an adult robotics engineer gently demonstrating how to lift a ripe tomato beside a small real robotic gripper on a laboratory workbench. Focus on the human hand supporting the fragile object and the gripper observing beside it. Quiet natural light, real industrial materials.',
        'motion': 'A continuous six-second demonstration: the human fingers gently support the tomato, correct a small slip, and stabilize it. The gripper makes one subtle parallel movement. Camera drifts slowly. Physically plausible contact, no floating objects, no extra fingers, no cuts.',
    },
    'perspective': {
        'purpose': 'Everyday experience is personal, including use of wearable technology.',
        'image': STYLE + 'Candid documentary photograph of an adult wearing ordinary unbranded black smart glasses on a lively Busan street. Three-quarter close profile, their eyes visible behind clear lenses. They pause to understand a busy crossing. Pedestrians and warm storefront light remain gently blurred, no readable signs.',
        'motion': 'Continuous shot: the person pauses, gently adjusts the glasses, looks toward the crossing and takes a measured step. Background pedestrians move naturally. The camera stays close and steady. Subtle realistic expression, no overlay graphics, no changes of identity.',
    },
    'connection': {
        'purpose': 'People and AI teams exchange useful knowledge, with value returned to its source.',
        'image': STYLE + 'Macro photographic scene of two real adult hands reaching toward one another across a dark studio table. Between them a single delicate bundle of illuminated optical fibers rests on the table, warm ivory with a tiny chartreuse glow. A physical metaphor for a knowledge exchange, sophisticated and tactile.',
        'motion': 'One continuous elegant shot. The first person gently slides the small bundle of optical fibers across the table toward the other hand, which receives it. Soft light travels through the fibers. Very slow camera push, realistic human hands and physical contact. No cuts, coins, labels, or generated words.',
    },
}

def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding='utf-8')

def utc():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

def credential():
    path = ROOT / '.env.fal.local'
    if path.exists():
        raw = path.read_bytes()
        text = raw.decode('utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig')
        for line in text.splitlines():
            if line.strip().startswith('FAL_KEY='):
                value = line.split('=', 1)[1].strip().strip('"\'')
                if value:
                    return ''.join(value.split())
    return ''.join(os.environ.get('FAL_KEY', '').split())

def authorized_get(session, url):
    if urlsplit(url).scheme != 'https' or urlsplit(url).hostname != 'queue.fal.run':
        raise SystemExit('Unexpected provider queue URL; no credential was forwarded.')
    return session.get(url, timeout=35, allow_redirects=False)

def encode(source, name):
    executable = shutil.which('ffmpeg')
    if not executable:
        raise SystemExit('FFmpeg must be installed to publish media.')
    MEDIA.mkdir(parents=True, exist_ok=True)
    base = [executable, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(source), '-t', '6', '-vf',
            'scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900,setsar=1', '-r', '24', '-an']
    subprocess.run([*base, '-c:v', 'libx264', '-crf', '22', '-preset', 'fast', '-g', '6', '-keyint_min', '6', '-sc_threshold', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(MEDIA / f'{name}.mp4')], check=True)
    subprocess.run([*base, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '35', '-g', '3', '-threads', '4', '-row-mt', '1', '-deadline', 'realtime', '-cpu-used', '6', str(MEDIA / f'{name}.webm')], check=True)
    subprocess.run([executable, '-hide_banner', '-loglevel', 'error', '-y', '-ss', '1.5', '-i', str(source), '-frames:v', '1', '-vf', 'scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900', '-c:v', 'libwebp', '-quality', '86', str(MEDIA / f'{name}.webp')], check=True)

def montage():
    executable = shutil.which('ffmpeg')
    parts=[]
    for index, name in enumerate(['human', 'knowledge', 'robotics', 'perspective', 'connection']):
        part=RAW / f'montage-{index}.mp4'
        subprocess.run([executable, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(MEDIA/f'{name}.mp4'), '-t', '2.4', '-c:v', 'libx264', '-crf', '22', '-preset', 'fast', '-g', '6', '-an', str(part)], check=True)
        parts.append("file '" + part.as_posix() + "'")
    listing=RAW/'montage.txt'
    listing.write_text('\n'.join(parts), encoding='utf-8')
    target=MEDIA/'humanity.mp4'
    subprocess.run([executable, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(listing), '-c', 'copy', '-movflags', '+faststart', str(target)], check=True)
    subprocess.run([executable, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(target), '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '35', '-g', '3', '-threads', '4', '-row-mt', '1', '-deadline', 'realtime', '-cpu-used', '6', '-an', str(MEDIA/'humanity.webm')], check=True)
    shutil.copy2(MEDIA/'human.webp', MEDIA/'humanity.webp')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    for flag in ['plan','check','images','videos','collect','publish']:
        parser.add_argument('--'+flag, action='store_true')
    parser.add_argument('--scene', choices=['all',*SHOTS], default='all')
    args=parser.parse_args()
    names=list(SHOTS) if args.scene=='all' else [args.scene]
    if args.plan or not any([args.check,args.images,args.videos,args.collect,args.publish]):
        write_json(ROOT/'design'/'story-generation-plan.json', {'provider':'fal.ai','image_model':IMAGE_MODEL,'video_model':VIDEO_MODEL,'scenes':SHOTS,'status':'Prompts prepared; generation has not been completed.'})
        print('Five scene prompts written. No generation submitted.')
        if not any([args.check,args.images,args.videos,args.collect,args.publish]): return
    data=json.loads(MANIFEST.read_text('utf-8')) if MANIFEST.exists() else {'provider':'fal.ai','assets':{}}
    if args.publish:
        missing=[name for name in names if data['assets'].get(name+'-film',{}).get('status')!='DOWNLOADED']
        if missing: raise SystemExit('Completed videos required before publishing: '+', '.join(missing))
        for name in names:
            encode(RAW/f'{name}-film.mp4',name)
            data['assets'][name+'-film']['published_utc']=utc()
            write_json(MANIFEST,data)
        montage()
        print('Published WebM, MP4, posters, and the opening montage. Update ASSET_PROVENANCE.md with these generation records.')
        return
    key=credential()
    if not key: raise SystemExit('No offline FAL_KEY configured.')
    session=requests.Session()
    session.headers.update({'Authorization':'Key '+key})
    probe=session.get('https://api.fal.ai/v1/models',params={'endpoint_id':VIDEO_MODEL},timeout=20,allow_redirects=False)
    write_json(ROOT/'design'/'fal-auth-status.json', {'checked_utc':utc(),'http_status':probe.status_code,'generation_submitted':False})
    print('Authentication check: HTTP '+str(probe.status_code))
    if probe.status_code!=200: raise SystemExit('Provider did not accept authentication; no generation was submitted.')
    if args.check and not any([args.images,args.videos,args.collect]): return
    RAW.mkdir(parents=True,exist_ok=True)
    def submit(asset,model,payload):
        if asset in data['assets']:
            print(asset+': existing request retained; no duplicate submitted.'); return
        response=session.post('https://queue.fal.run/'+model,json=payload,timeout=40,allow_redirects=False)
        if response.status_code not in (200,201,202): raise SystemExit(asset+': provider returned HTTP '+str(response.status_code))
        queued=response.json()
        data['assets'][asset]={'model':model,'input':payload,'status':'QUEUED','request_id':queued['request_id'],'status_url':queued['status_url'],'response_url':queued['response_url'],'submitted_utc':utc()}
        write_json(MANIFEST,data); print(asset+': queued',flush=True)
    if args.images:
        for index,name in enumerate(names):
            submit(name+'-image',IMAGE_MODEL,{'prompt':SHOTS[name]['image'],'aspect_ratio':'16:9','num_images':1,'output_format':'jpeg','safety_tolerance':'2','seed':81261+list(SHOTS).index(name)})
    if args.videos:
        for name in names:
            frame=data['assets'].get(name+'-image',{})
            if not frame.get('output_url'):
                print(name+': collect its generated image first.'); continue
            submit(name+'-film',VIDEO_MODEL,{'prompt':SHOTS[name]['motion'],'image_url':frame['output_url'],'duration':'10','negative_prompt':'text, logos, blurry, malformed hands, extra fingers, abrupt cuts, flicker, camera shake','cfg_scale':.5})
    if args.collect:
        for asset,item in data['assets'].items():
            if not any(asset.startswith(name+'-') for name in names) or item.get('status')=='DOWNLOADED': continue
            response=authorized_get(session,item['status_url'])
            if response.status_code!=200:
                print(asset+': status HTTP '+str(response.status_code)); continue
            item['status']=response.json().get('status','UNKNOWN')
            print(asset+': '+item['status'],flush=True)
            if item['status']=='COMPLETED':
                response=authorized_get(session,item['response_url'])
                if response.status_code!=200: continue
                output=response.json()
                video='video' in output
                url=output['video']['url'] if video else output['images'][0]['url']
                media=requests.get(url,timeout=120)
                if media.status_code!=200:
                    print(asset+': download HTTP '+str(media.status_code)); continue
                destination=RAW/(asset+('.mp4' if video else '.jpg'))
                destination.write_bytes(media.content)
                item.update({'status':'DOWNLOADED','output_url':url,'raw_file':str(destination.relative_to(ROOT)),'bytes':len(media.content)})
            write_json(MANIFEST,data)

if __name__=='__main__': main()
