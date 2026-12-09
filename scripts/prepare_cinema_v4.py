"""Build section-specific licensed films without sharing source clips between films.

The approved opening is preserved. All other edits use their own source footage.
Pexels footage illustrates the interface; it is not contributor data being sold.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import requests
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'design/raw/cinema-v4'
OUT = ROOT / 'public/media/story'
FFMPEG = r'C:\ffmpeg\bin\ffmpeg.exe'
FFPROBE = r'C:\ffmpeg\bin\ffprobe.exe'
PLAN = json.loads((ROOT / 'design/cinema-v4-plan.json').read_text(encoding='utf-8-sig'))
SOURCES = PLAN['sources']

def run(args):
    result = subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', *map(str,args)], capture_output=True, text=True)
    if result.returncode: raise RuntimeError(result.stderr[-1800:])

def probe(path):
    return json.loads(subprocess.check_output([FFPROBE,'-v','error','-select_streams','v:0',
        '-show_entries','format=duration:stream=width,height,r_frame_rate,codec_name','-of','json',str(path)]))

def check_allocation():
    used = {}
    for film in PLAN['films']:
        for ident in film['source_ids']:
            if ident in used and used[ident] != film['id']:
                raise ValueError(f'Source {ident} appears in {used[ident]} and {film["id"]}')
            used[ident] = film['id']
    return used

def cached_source(meta, record_path):
    # Keep editorial decisions from the current plan when reusing downloads.
    cached = json.loads(record_path.read_text(encoding='utf-8'))
    for key in ['download_url', 'probe', 'source_seconds', 'sha256']:
        if key in cached: meta[key] = cached[key]

def fetch(entry):
    ident, meta = entry
    target = RAW / (ident + '.mp4')
    record_path = RAW / (ident + '.json')
    if target.exists() and record_path.exists():
        cached_source(meta, record_path)
    else:
        redirect = requests.get('https://www.pexels.com/download/video/'+ident+'/', allow_redirects=False, timeout=40)
        url = redirect.headers.get('Location')
        if not url: raise RuntimeError(f'{ident}: download response {redirect.status_code}')
        variants=[]
        match=re.search(r'-(?:uhd|hd|sd)_(\d+)_(\d+)_',url)
        if match:
            width,height=map(int,match.groups())
            dimensions=[(1920,1080),(2048,1080)] if width>=height else [(1080,1920),(1080,2048)]
            for w,h in dimensions:
                variants.append(re.sub(r'-(?:uhd|hd|sd)_\d+_\d+_',f'-hd_{w}_{h}_',url))
        variants.append(url)
        for candidate in dict.fromkeys(variants):
            response=requests.get(candidate, stream=True, timeout=100)
            if response.status_code!=200:
                response.close();continue
            temporary=target.with_suffix('.download')
            with temporary.open('wb') as handle:
                for chunk in response.iter_content(1024*1024):handle.write(chunk)
            meta['download_url']=response.url;response.close()
            media=probe(temporary)
            assert media['streams'] and float(media['format']['duration'])>2
            temporary.replace(target)
            break
        if not target.exists():raise RuntimeError('No available source rendition: '+ident)
    meta['probe']=probe(target)
    meta['source_seconds']=float(meta['probe']['format']['duration'])
    meta['sha256']=hashlib.sha256(target.read_bytes()).hexdigest()
    record_path.write_text(json.dumps(meta,indent=2),encoding='utf-8')
    film=next(f for f in PLAN['films'] if ident in f['source_ids'])
    cut=next(c for c in film['cuts'] if c['source']==ident)
    stamp=min(cut['start']+2,meta['source_seconds']*.4)
    run(['-ss',stamp,'-i',target,'-frames:v','1','-vf',
         'scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2:color=0x101610',
         '-q:v','3',RAW/(ident+'.jpg')])
    print('Source',ident,meta['film'],round(meta['source_seconds'],2),'seconds',flush=True)
    return ident,meta

def contact_sheets():
    font=ImageFont.truetype(r'C:\Windows\Fonts\consola.ttf',14)
    items=list(SOURCES)
    for offset in range(0,len(items),16):
        batch=items[offset:offset+16]
        canvas=Image.new('RGB',(1280,((len(batch)+3)//4)*230),'#0a100d')
        draw=ImageDraw.Draw(canvas)
        for index,ident in enumerate(batch):
            x=(index%4)*320;y=(index//4)*230
            canvas.paste(Image.open(RAW/(ident+'.jpg')),(x,y))
            draw.text((x+8,y+185),ident+' / '+str(round(SOURCES[ident]['source_seconds'],1))+'s',font=font,fill='#d2ff74')
            draw.text((x+8,y+207),SOURCES[ident]['film'],font=font,fill='white')
        canvas.save(ROOT / 'design' / f'v4-source-sheet-{offset//16+1}.jpg',quality=92)

def encode(film):
    name=film['id'];result={**film,'versions':[]}
    if film.get('preserve'):
        for mobile in [False,True]:
            suffix='-mobile' if mobile else ''
            for extension in ['mp4','webm','webp']:
                shutil.copy2(OUT/(film['preserve']+suffix+'.'+extension),OUT/(name+suffix+'.'+extension))
            target=OUT/(name+suffix+'.mp4');media=probe(target)
            result['versions'].append({'name':name+suffix,'width':media['streams'][0]['width'],'height':media['streams'][0]['height'],
                'seconds':float(media['format']['duration']),'mp4_bytes':target.stat().st_size,'webm_bytes':(OUT/(name+suffix+'.webm')).stat().st_size})
        print('Preserved approved opening',name,flush=True)
        return result
    result['actual_cuts']=[]
    for cut in film['cuts']:
        meta=SOURCES[cut['source']]
        length=min(cut['seconds'],meta['source_seconds']-.1)
        start=min(cut['start'],max(0,meta['source_seconds']-length-.04))
        result['actual_cuts'].append({**cut,'start':round(start,3),'seconds':round(length,3)})
    for mobile in [False,True]:
        width,height=(640,900) if mobile else (1440,810)
        stem=name+('-mobile' if mobile else '')
        parts=[]
        for index,cut in enumerate(result['actual_cuts']):
            meta=SOURCES[cut['source']]
            focus=meta.get('mobile_focus',meta.get('focus',.5)) if mobile else meta.get('desktop_focus',meta.get('focus',.5))
            focus_y=meta.get('mobile_focus_y',.5) if mobile else meta.get('desktop_focus_y',.5)
            zoom=meta.get('mobile_zoom',1) if mobile else meta.get('desktop_zoom',1)
            scaled_width=round(width*zoom/2)*2;scaled_height=round(height*zoom/2)*2
            part=RAW/f'{stem}-cut-{index}.mp4'
            vf=f'scale={scaled_width}:{scaled_height}:force_original_aspect_ratio=increase,crop={width}:{height}:(iw-ow)*{focus}:(ih-oh)*{focus_y},setsar=1,fps=24,eq=saturation=0.94:contrast=1.025:brightness=-0.006'
            run(['-ss',cut['start'],'-i',RAW/(cut['source']+'.mp4'),'-t',cut['seconds'],'-vf',vf,'-an',
                '-c:v','libx264','-preset','veryfast','-crf','20','-threads','2','-pix_fmt','yuv420p',part])
            parts.append("file '"+str(part).replace('\\','/')+"'")
        listing=RAW/(stem+'.txt');listing.write_text('\n'.join(parts),encoding='utf-8')
        master=RAW/(stem+'-master.mp4')
        run(['-f','concat','-safe','0','-i',listing,'-c','copy','-movflags','+faststart',master])
        for extension in ['mp4','webm']:
            delivery=RAW/(stem+'-delivery.'+extension)
            if extension=='mp4':
                args=['-c:v','libx264','-preset','fast','-crf','26' if mobile else '25',
                    '-maxrate','1400k' if mobile else '2800k','-bufsize','2800k' if mobile else '5600k',
                    '-g','12','-keyint_min','12','-sc_threshold','0','-pix_fmt','yuv420p','-write_tmcd','0','-movflags','+faststart']
            else:
                args=['-c:v','libvpx-vp9','-b:v','1000k' if mobile else '1900k',
                    '-maxrate','1500k' if mobile else '2900k','-bufsize','3000k' if mobile else '5800k',
                    '-crf','38' if mobile else '37','-g','12','-row-mt','1','-deadline','good','-cpu-used','6']
            run(['-i',master,'-map','0:v:0','-map_metadata','-1',*args,'-threads','2','-an',delivery])
            assert probe(delivery)['streams']
            shutil.copy2(delivery,OUT/(stem+'.'+extension))
        run(['-ss','0.4','-i',master,'-frames:v','1','-c:v','libwebp','-quality','86',OUT/(stem+'.webp')])
        seconds=float(probe(OUT/(stem+'.mp4'))['format']['duration'])
        result['versions'].append({'name':stem,'width':width,'height':height,'seconds':seconds,
            'mp4_bytes':(OUT/(stem+'.mp4')).stat().st_size,'webm_bytes':(OUT/(stem+'.webm')).stat().st_size})
        print('Film',stem,round(seconds,2),'seconds',flush=True)
    (RAW/(name+'-record.json')).write_text(json.dumps(result,indent=2),encoding='utf-8')
    return result

def stills():
    for source,name,window in [('15330792','day',.62),('15814794','rain',.8),('3913495','glare',.42)]:
        stamp=min(3,SOURCES[source]['source_seconds']*.35)
        run(['-ss',stamp,'-i',RAW/(source+'.mp4'),'-frames:v','1','-vf',
             f'crop=iw:trunc(ih*{window}/2)*2:0:0,scale=960:540:force_original_aspect_ratio=increase,crop=960:540',
             '-c:v','libwebp','-quality','88',OUT/('v4-road-'+name+'.webp')])

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--fetch-only',action='store_true')
    parser.add_argument('--encode-only',action='store_true');parser.add_argument('--only',nargs='*')
    parser.add_argument('--workers',type=int,default=3);args=parser.parse_args()
    RAW.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
    allocation=check_allocation()
    if args.encode_only:
        for ident,meta in SOURCES.items():cached_source(meta, RAW/(ident+'.json'))
    else:
        failures=[]
        with ThreadPoolExecutor(max_workers=6) as pool:
            futures={pool.submit(fetch,entry):entry[0] for entry in SOURCES.items()}
            for future in as_completed(futures):
                try:
                    ident,meta=future.result();SOURCES[ident]=meta
                except Exception as exc:failures.append({'id':futures[future],'error':str(exc)})
        (ROOT/'design/cinema-v4-sources.json').write_text(json.dumps(SOURCES,indent=2),encoding='utf-8')
        if failures:
            print(json.dumps({'failures':failures}),flush=True);raise RuntimeError('Source downloads need review.')
        contact_sheets()
    hashes=[s['sha256'] for s in SOURCES.values()]
    assert len(hashes)==len(set(hashes)),'Identical source bytes under different IDs'
    if args.fetch_only:return
    edits=[f for f in PLAN['films'] if not args.only or f['id'] in args.only]
    with ThreadPoolExecutor(max_workers=args.workers) as pool:films=list(pool.map(encode,edits))
    report_path=ROOT/'design/cinema-v4-films.json'
    if args.only and report_path.exists():
        previous=json.loads(report_path.read_text(encoding='utf-8'))['films']
        names={f['id'] for f in films};films=[f for f in previous if f['id'] not in names]+films
    report={'films':films,'source_allocation':allocation,'source_clip_overlap':False,
        'created_with_ai_generation':False,'delivery':{'desktop':'1440x810','phone':'640x900','fps':24,'keyframe_seconds':.5},
        'scope':'Same named experience may be referenced by its gallery, listing and detail page. Different films never share footage.'}
    report_path.write_text(json.dumps(report,indent=2),encoding='utf-8')
    stills()
    print('Completed',len(edits),'films; source clips are exclusive to their film.',flush=True)

if __name__=='__main__':main()
