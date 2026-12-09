"""Constrain delivery bitrate without changing cuts, timing or seek intervals.

Keeps pre-optimization edit masters in the ignored raw-media directory.
The helper is safe to rerun: it always re-encodes those masters.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import shutil
import subprocess

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/media/story'
RAW=ROOT/'design/raw/cinema-v3/delivery'
RAW.mkdir(parents=True,exist_ok=True)
FFMPEG=r'C:\ffmpeg\bin\ffmpeg.exe'
FFPROBE=r'C:\ffmpeg\bin\ffprobe.exe'
path=ROOT/'design/cinema-v3-films.json'
report=json.loads(path.read_text(encoding='utf-8'))

def run(args):
 r=subprocess.run([FFMPEG,'-hide_banner','-loglevel','error','-y',*args],capture_output=True,text=True)
 if r.returncode: raise RuntimeError(r.stderr[-1000:])

def encode(entry):
 stem=entry['name'];mobile=stem.endswith('-mobile')
 master=RAW/(stem+'-master.mp4')
 if not master.exists():shutil.copy2(OUT/(stem+'.mp4'),master)
 for ext in ['mp4','webm']:
  target=RAW/(stem+'.'+ext)
  if ext=='mp4':
   args=['-c:v','libx264','-preset','medium','-crf','26' if mobile else '25','-maxrate','1250k' if mobile else '2600k','-bufsize','2500k' if mobile else '5200k','-g','12','-keyint_min','12','-sc_threshold','0','-pix_fmt','yuv420p','-movflags','+faststart']
  else:
   args=['-c:v','libvpx-vp9','-b:v','1000k' if mobile else '1900k','-maxrate','1400k' if mobile else '2800k','-bufsize','2800k' if mobile else '5600k','-crf','38' if mobile else '37','-g','12','-row-mt','1','-deadline','good','-cpu-used','4']
  run(['-i',str(master),*args,'-threads','3','-an',str(target)])
  probe=json.loads(subprocess.check_output([FFPROBE,'-v','error','-show_entries','format=duration','-of','json',str(target)]))
  assert abs(float(probe['format']['duration'])-entry['seconds'])<.08
  shutil.copy2(target,OUT/(stem+'.'+ext))
  entry[ext+'_bytes']=target.stat().st_size
 print(stem,round(entry['mp4_bytes']/1048576,2),round(entry['webm_bytes']/1048576,2),'MB',flush=True)
 return entry

entries=[v for f in report['films'] for v in f['versions']]
with ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(encode,entries))
report['delivery']={'desktop':'1440x810 / 24 fps / H.264 and VP9','mobile':'640x900 / 24 fps / H.264 and VP9','keyframe_interval_seconds':.5,'optimized':True,'audio':'Muted film; separate opt-in original Web Audio score'}
path.write_text(json.dumps(report,indent=2),encoding='utf-8')
print('Updated all 40 delivery encodes.',flush=True)
