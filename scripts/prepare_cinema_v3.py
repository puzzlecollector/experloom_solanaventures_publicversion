"""Licensed editorial films with separate, smaller mobile encodes.

Stock imagery illustrates possible contributions. It is not a training dataset,
an endorsement by the cast, or footage generated using an AI API.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse
import json
import re
import shutil
import subprocess
import requests
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'design' / 'raw' / 'cinema-v3'
OUT = ROOT / 'public' / 'media' / 'story'
FFMPEG = r'C:\ffmpeg\bin\ffmpeg.exe'
FFPROBE = r'C:\ffmpeg\bin\ffprobe.exe'
SOURCE = {
 'lead': {'id':'8955475','author':'KoolShooters','slug':'close-up-of-a-pretty-woman','focus':0.57},
 'road': {'id':'9882210','author':'Pexels contributor (see linked source)','slug':'point-of-view-of-car-driving-in-city','focus':0.5},
 'rain': {'id':'15660166','author':'Aysenaz Bilgin','slug':'a-view-from-inside-a-car-on-a-rainy-day','focus':0.5},
 'night': {'id':'15442191','author':'Pexels contributor (see linked source)','slug':'a-car-parked-on-a-wet-road-on-a-rainy-day','focus':0.5},
 'voice': {'id':'5941023','author':'Theo Decker','slug':'young-woman-recording-voice-message-in-office','focus':0.58},
 'hands': {'id':'7855149','author':'Pexels contributor (see linked source)','slug':'a-seller-preparing-clothes-for-packing','focus':0.5},
 'household': {'id':'7218430','author':'Pexels contributor (see linked source)','slug':'a-woman-folding-clothes-while-on-the-bed','focus':0.5},
 'human': {'id':'5336777','author':'Andy Barbour','slug':'close-up-video-of-a-woman-opening-and-closing-her-eyes','focus':0.5},
 'robotlab': {'id':'8328048','author':'Pavel Danilyuk','slug':'a-man-and-a-woman-looking-at-a-robotic-arm','focus':0.5},
 'connection': {'id':'6153459','author':'cottonbro studio','slug':'a-touch-of-human-and-prosthetic-arms','focus':0.5},
 'kitchen': {'id':'5020484','author':'martha chinyere','slug':'person-chopping-the-ingredients','focus':0.5},
 'wearable': {'id':'7942933','author':'VAZHNIK','slug':'a-woman-wearing-virtual-reality-headset','focus':0.5},
 'professional': {'id':'8731198','author':'Mikhail Nilov','slug':'a-businessman-talking-to-his-lawyer-while-sitting-at-a-table','focus':0.5},
 'cafe': {'id':'9047393','author':'Mike Jones','slug':'a-man-and-woman-having-conversation-while-drinking-coffee','focus':0.5},
}
EDITS = {
 'v3-manifesto': [('lead',1,6),('road',1,6),('hands',2,4),('voice',0,4),('robotlab',1,4),('wearable',0,4),('human',3,4),('connection',0,4)],
 'v3-source': [('lead',2,6),('household',9,5),('voice',2,5),('human',3,4)],
 'v3-driving': [('road',0,8),('rain',0,6),('night',0,6),('road',6,6)],
 'v3-tasks': [('hands',0,7),('household',9,6),('kitchen',16,6),('robotlab',2,5)],
 'v3-voices': [('voice',0,7),('human',2,5),('lead',2,5),('cafe',1,5)],
 'v3-wearable': [('wearable',0,6),('hands',7,6),('kitchen',24,6),('wearable',1,6)],
 'v3-expertise': [('professional',0,6),('human',5,5),('professional',5,7)],
 'v3-perspective': [('cafe',0,6),('lead',4,6),('human',3,6)],
 'v3-exchange': [('road',1,5),('hands',3,5),('voice',2,5),('robotlab',2,5),('connection',0,4)],
 'v3-future': [('lead',1,5),('road',4,5),('household',9,4),('voice',1,4),('robotlab',3,4),('human',6,4),('connection',0,4)],
}

def run(args):
 p = subprocess.run([FFMPEG,'-hide_banner','-loglevel','error','-y',*args], capture_output=True,text=True)
 if p.returncode: raise RuntimeError(p.stderr[-1600:])

def probe(path):
 p = subprocess.run([FFPROBE,'-v','error','-show_entries','format=duration:stream=width,height,r_frame_rate','-of','json',str(path)],capture_output=True,text=True,check=True)
 return json.loads(p.stdout)

def fetch(entry):
 name,item=entry
 target=RAW/(name+'.mp4')
 old=ROOT.parent/'common-intelligence-web-v2'/'design'/'raw'/'cinema-v2'/(name+'.mp4')
 if not target.exists() and old.exists(): shutil.copy2(old,target)
 item['page']='https://www.pexels.com/video/'+item['slug']+'-'+item['id']+'/'
 item['license']='https://www.pexels.com/license/'
 if not target.exists():
  r=requests.get('https://www.pexels.com/download/video/'+item['id']+'/',allow_redirects=False,timeout=30)
  url=r.headers.get('Location')
  if not url: raise RuntimeError('No download: '+name)
  small=re.sub(r'-uhd_3840_2160_', '-hd_1920_1080_', url)
  resp=requests.get(small,stream=True,timeout=90)
  if resp.status_code!=200:
   resp.close(); resp=requests.get(url,stream=True,timeout=90)
  resp.raise_for_status()
  item['download_url']=resp.url
  with target.open('wb') as f:
   for chunk in resp.iter_content(1024*1024): f.write(chunk)
  resp.close()
 item['probe']=probe(target)
 item['source_seconds']=float(item['probe']['format']['duration'])
 print('Source:',name,round(item['source_seconds'],2),flush=True)
 # A contact sheet lets the editor verify actual framing before encoding.
 run(['-ss','1','-i',str(target),'-frames:v','1','-vf','scale=360:202:force_original_aspect_ratio=increase,crop=360:202','-q:v','3',str(RAW/(name+'.jpg'))])
 return name,item

def encode(entry):
 name,cuts=entry
 info={'name':name,'cuts':cuts,'versions':[]}
 for mobile in [False,True]:
  width,height=(640,900) if mobile else (1440,810)
  stem=name+('-mobile' if mobile else '')
  parts=[]
  for i,(src,start,length) in enumerate(cuts):
   meta=SOURCE[src]
   start=min(start,max(0,meta['source_seconds']-length))
   rate=length/min(length,meta['source_seconds']-start)
   # Mobile is reframed from the original, never from a cropped desktop export.
   focus=meta.get('focus',0.5)
   vf=f'setpts={rate}*(PTS-STARTPTS),scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}:(iw-ow)*{focus}:(ih-oh)*0.5,setsar=1,fps=24,eq=saturation=0.92:contrast=1.035:brightness=-0.008'
   part=RAW/f'{stem}-cut-{i}.mp4'
   run(['-ss',str(start),'-i',str(RAW/(src+'.mp4')),'-t',str(length),'-vf',vf,'-an','-c:v','libx264','-preset','fast','-crf','25' if mobile else '24','-threads','3','-g','12','-keyint_min','12','-sc_threshold','0','-pix_fmt','yuv420p',str(part)])
   parts.append("file '"+str(part).replace('\\','/')+"'")
  listing=RAW/(stem+'.txt'); listing.write_text('\n'.join(parts),encoding='utf-8')
  target=OUT/(stem+'.mp4')
  run(['-f','concat','-safe','0','-i',str(listing),'-c','copy','-movflags','+faststart',str(target)])
  run(['-i',str(target),'-c:v','libvpx-vp9','-b:v','0','-crf','38' if mobile else '37','-g','12','-threads','3','-row-mt','1','-deadline','realtime','-cpu-used','6','-an',str(OUT/(stem+'.webm'))])
  run(['-ss','0.4','-i',str(target),'-frames:v','1','-c:v','libwebp','-quality','86',str(OUT/(stem+'.webp'))])
  seconds=float(probe(target)['format']['duration'])
  info['versions'].append({'name':stem,'width':width,'height':height,'seconds':seconds,'mp4_bytes':target.stat().st_size,'webm_bytes':(OUT/(stem+'.webm')).stat().st_size})
  print('Film:',stem,seconds,flush=True)
 return info

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--fetch-only',action='store_true');parser.add_argument('--only',nargs='*');args=parser.parse_args()
 RAW.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
 with ThreadPoolExecutor(max_workers=4) as pool:
  for name,item in pool.map(fetch,SOURCE.items()): SOURCE[name]=item
 (ROOT/'design'/'cinema-v3-sources.json').write_text(json.dumps(SOURCE,indent=2),encoding='utf-8')
 sheet=Image.new('RGB',(1080,((len(SOURCE)+2)//3)*230),'#10130e');draw=ImageDraw.Draw(sheet)
 for i,name in enumerate(SOURCE):
  x=(i%3)*360;y=(i//3)*230
  sheet.paste(Image.open(RAW/(name+'.jpg')),(x,y));draw.text((x+10,y+207),name,fill='white')
 sheet.save(ROOT/'design'/'v3-casting-contact-sheet.jpg')
 if args.fetch_only: return
 edits=[(k,v) for k,v in EDITS.items() if not args.only or k in args.only]
 with ThreadPoolExecutor(max_workers=2) as pool: films=list(pool.map(encode,edits))
 report={'films':films,'generated_with_ai':False,'purpose':'Licensed editorial illustration. Not contributor data or measured model outputs.'}
 (ROOT/'design'/'cinema-v3-films.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
 print('Completed',len(films),'films and both responsive variants.',flush=True)

if __name__=='__main__': main()
