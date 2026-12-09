"""Create longer, project-specific editorial films from licensed source footage.

No API credentials or paid generation. Every cut is recorded in a reproducible edit list.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import subprocess
import shutil
import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'design' / 'raw' / 'cinema-v2'
OUT = ROOT / 'public' / 'media' / 'story'
FFMPEG = shutil.which('ffmpeg') or r'C:\ffmpeg\bin\ffmpeg.exe'
FFPROBE = shutil.which('ffprobe') or r'C:\ffmpeg\bin\ffprobe.exe'
RAW.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

SOURCE = {
    'human': {'id':'5336777','fps':25,'author':'Andy Barbour','slug':'close-up-video-of-a-woman-opening-and-closing-her-eyes'},
    'knowledge': {'id':'854053','fps':25,'author':'Coverr','slug':'typing-of-codes'},
    'perspective': {'id':'8226085','fps':25,'author':'ArtHouse Studio','slug':'woman-with-her-eyes-closed'},
    'robotics': {'id':'9029257','fps':30,'author':'Kindel Media','slug':'a-person-petting-and-touching-a-robot-toy'},
    'connection': {'id':'6153459','fps':25,'author':'cottonbro studio','slug':'a-touch-of-human-and-prosthetic-arms'},
    'robotlab': {'id':'8328048','fps':25,'author':'Pavel Danilyuk','slug':'a-man-and-a-woman-looking-at-a-robotic-arm'},
    'professional': {'id':'8731198','fps':25,'author':'Mikhail Nilov','slug':'a-businessman-talking-to-his-lawyer-while-sitting-at-a-table'},
    'developer': {'id':'31155915','fps':60,'author':'Azhaan Bashmil','slug':'programmer-coding-on-computer-at-night','download_url':'https://videos.pexels.com/video-files/31155915/13312023_1920_1080_60fps.mp4'},
    'kitchen': {'id':'5020484','fps':30,'author':'martha chinyere','slug':'person-chopping-the-ingredients'},
    'wearable': {'id':'7942933','fps':25,'author':'VAZHNIK','slug':'a-woman-wearing-virtual-reality-headset'},
    'cafe': {'id':'9047393','fps':24,'author':'Mike Jones','slug':'a-man-and-woman-having-conversation-while-drinking-coffee','portrait':True},
}

# (source, in point, duration): actual moving shots; no repeated still-image animation.
EDITS = {
    'v2-manifesto': [('human',0,4),('knowledge',2,4),('robotlab',1,4),('kitchen',14,4),('professional',1,4),('wearable',0,4),('cafe',1,4),('connection',0,4)],
    'v2-source': [('human',2,5),('knowledge',4,4),('professional',3,5),('connection',0,4)],
    'v2-api': [('knowledge',0,6),('developer',0,4),('knowledge',8,5),('human',8,3)],
    'v2-motion': [('robotlab',0,7),('kitchen',14,7),('robotics',5,6)],
    'v2-judgment': [('professional',0,7),('human',4,5),('professional',6,6)],
    'v2-perspective': [('cafe',1,7),('human',4,5),('perspective',0,6)],
    'v2-wearable': [('wearable',0,7),('perspective',0,6),('wearable',3,5)],
    'v2-exchange': [('knowledge',3,4),('professional',2,4),('cafe',1,4),('robotlab',4,4),('connection',0,4)],
    'v2-future': [('human',4,4),('robotlab',5,4),('wearable',2,4),('kitchen',22,4),('cafe',4,4),('connection',1,4)],
}

def command(args):
    result = subprocess.run([FFMPEG,'-hide_banner','-loglevel','error','-y',*args],capture_output=True,text=True)
    if result.returncode:
        raise RuntimeError(result.stderr[-1200:])

def duration(path):
    result=subprocess.run([FFPROBE,'-v','error','-show_entries','format=duration','-of','json',str(path)],capture_output=True,text=True,check=True)
    return float(json.loads(result.stdout)['format']['duration'])

def fetch(entry):
    name,item=entry
    path=RAW/(name+'.mp4')
    old=ROOT.parent/'common-intelligence-web'/'design'/'raw'/'story'/(name+'.mp4')
    if not path.exists() and old.exists(): shutil.copy2(old,path)
    item['page']='https://www.pexels.com/video/'+item['slug']+'-'+item['id']+'/'
    item['license']='https://www.pexels.com/license/'
    if not path.exists():
        resolutions=['1080_1920','720_1280','1920_1080','2048_1080','1280_720'] if item.get('portrait') else ['1920_1080','2048_1080','1920_1012','1280_720']
        found=False
        urls=([item['download_url']] if item.get('download_url') else [])+[f"https://videos.pexels.com/video-files/{item['id']}/{item['id']}-hd_{res}_{item['fps']}fps.mp4" for res in resolutions]
        for url in urls:
            response=requests.get(url,stream=True,timeout=45)
            if response.status_code==200 and 'video' in response.headers.get('content-type',''):
                with path.open('wb') as file:
                    for chunk in response.iter_content(1024*1024): file.write(chunk)
                item['download_url']=url
                found=True
                response.close()
                break
            response.close()
        if not found: raise RuntimeError('Source unavailable: '+name)
    item['source_seconds']=duration(path)
    print('Source ready:',name,round(item['source_seconds'],2),'seconds',flush=True)
    return name,item

def encode(entry):
    name,cuts=entry
    paths=[]
    for index,(source,start,length) in enumerate(cuts):
        part=RAW/(name+'-cut-'+str(index)+'.mp4')
        source_length=SOURCE[source]['source_seconds']
        start=min(start,max(0,source_length-length))
        usable=min(length,source_length-start)
        # A small retime only when needed for fractional source durations.
        rate=length/usable
        vf=f'setpts={rate}*(PTS-STARTPTS),scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900,setsar=1,fps=24,eq=saturation=0.88:contrast=1.04:brightness=-0.012'
        command(['-ss',str(start),'-i',str(RAW/(source+'.mp4')),'-t',str(length),'-vf',vf,'-an','-c:v','libx264','-preset','fast','-crf','23','-threads','3','-g','12','-keyint_min','12','-sc_threshold','0','-pix_fmt','yuv420p',str(part)])
        paths.append("file '"+str(part).replace('\\','/')+"'")
    edit_list=RAW/(name+'.txt')
    edit_list.write_text('\n'.join(paths),encoding='utf-8')
    target=OUT/(name+'.mp4')
    command(['-f','concat','-safe','0','-i',str(edit_list),'-c','copy','-movflags','+faststart',str(target)])
    command(['-i',str(target),'-c:v','libvpx-vp9','-b:v','0','-crf','36','-g','12','-threads','4','-row-mt','1','-deadline','realtime','-cpu-used','6','-an',str(OUT/(name+'.webm'))])
    command(['-ss','1.3','-i',str(target),'-frames:v','1','-c:v','libwebp','-quality','86',str(OUT/(name+'.webp'))])
    length=duration(target)
    print('Film ready:',name,round(length,2),'seconds',flush=True)
    return {'name':name,'duration':length,'cuts':[{'source':s,'start':t,'duration':d} for s,t,d in cuts],'mp4_bytes':target.stat().st_size,'webm_bytes':(OUT/(name+'.webm')).stat().st_size}

def main():
    with ThreadPoolExecutor(max_workers=4) as pool:
        for name,item in pool.map(fetch,SOURCE.items()): SOURCE[name]=item
    (ROOT/'design'/'cinema-v2-sources.json').write_text(json.dumps(SOURCE,indent=2),encoding='utf-8')
    with ThreadPoolExecutor(max_workers=2) as pool:
        films=list(pool.map(encode,EDITS.items()))
    (ROOT/'design'/'cinema-v2-films.json').write_text(json.dumps({'films':films,'source_count':len(SOURCE),'purpose':'Editorial illustration of Experloom use cases; on-page labels and telemetry are illustrative, not measurements from these actors.','generated_with_ai':False},indent=2),encoding='utf-8')
    print('Completed',len(films),'films from',len(SOURCE),'licensed sources.',flush=True)

if __name__=='__main__': main()
