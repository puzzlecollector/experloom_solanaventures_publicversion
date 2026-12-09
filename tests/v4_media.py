"""Audit source exclusivity, delivery files, actual page wiring and decoding.

Uses isolated browser contexts and public illustrative media only.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-results/v4-media'
OUT.mkdir(parents=True, exist_ok=True)
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:4176')
PLAN = json.loads((ROOT / 'design/cinema-v4-plan.json').read_text(encoding='utf-8'))
REPORT = json.loads((ROOT / 'design/cinema-v4-films.json').read_text(encoding='utf-8'))
FFPROBE = r'C:\ffmpeg\bin\ffprobe.exe'
results = {'sources': [], 'deliveries': [], 'pages': [], 'playback': [], 'errors': []}


def digest(path):
    with path.open('rb') as handle:
        return hashlib.file_digest(handle, 'sha256').hexdigest()


def delivery(task):
    film, version, extension = task
    path = ROOT / 'public/media/story' / (version['name'] + '.' + extension)
    p = json.loads(subprocess.check_output([FFPROBE, '-v', 'error', '-show_entries',
        'format=duration:stream=codec_name,codec_type,width,height,r_frame_rate', '-of', 'json', str(path)]))
    assert len(p['streams']) == 1, path.name
    s = p['streams'][0]
    assert s['codec_type'] == 'video' and s['codec_name'] == ('h264' if extension == 'mp4' else 'vp9'), p
    assert (s['width'], s['height']) == (version['width'], version['height']), p
    assert s['r_frame_rate'] == '24/1', p
    assert abs(float(p['format']['duration']) - version['seconds']) < .12, p
    assert path.stat().st_size == version[extension + '_bytes'], path.name
    assert path.with_suffix('.webp').is_file(), path.name
    return {'file': path.name, 'sha256': digest(path), 'bytes': path.stat().st_size,
            'seconds': float(p['format']['duration']), 'width': s['width'], 'height': s['height'], 'passed': True}


def source_audit():
    allocation = {}
    hashes = {}
    old_sources = json.loads((ROOT / 'design/cinema-v3-sources.json').read_text(encoding='utf-8'))
    old_by_id = {str(meta['id']): name for name, meta in old_sources.items()}
    for film in PLAN['films']:
        for ident in film['source_ids']:
            assert ident not in allocation, (ident, allocation.get(ident), film['id'])
            allocation[ident] = film['id']
            if film.get('preserve'):
                path = ROOT.parent / 'common-intelligence-web-v3/design/raw/cinema-v3' / (old_by_id[ident] + '.mp4')
            else:
                path = ROOT / 'design/raw/cinema-v4' / (ident + '.mp4')
            sha = digest(path)
            assert sha not in hashes, ('Identical source footage', ident, hashes.get(sha))
            hashes[sha] = ident
            results['sources'].append({'id': ident, 'film': film['id'], 'sha256': sha})
    for suffix in ['', '-mobile']:
        for ext in ['mp4', 'webm', 'webp']:
            assert digest(ROOT/'public/media/story'/f'v4-manifesto{suffix}.{ext}') == digest(
                ROOT.parent/'common-intelligence-web-v3/public/media/story'/f'v3-manifesto{suffix}.{ext}')
    assert allocation == REPORT['source_allocation']
    assert {f['id'] for f in PLAN['films']} == {f['id'] for f in REPORT['films']}
    print('PASS: exclusive source IDs and source bytes; approved opening preserved.', flush=True)


def mounted_films(page, route, label='initial'):
    names = page.locator('.story-film').evaluate_all('(els)=>els.map(e=>e.dataset.film)')
    assert len(names) == len(set(names)), ('Repeated film on one page', route, names)
    by_name = {f['id']: f for f in PLAN['films']}
    ids = []
    for name in names:
        assert name in by_name, (route, name)
        ids.extend(by_name[name]['source_ids'])
    assert len(ids) == len(set(ids)), ('Repeated source clips on one page', route)
    results['pages'].append({'route': route, 'state': label, 'films': names, 'passed': True})
    return set(names)


PLAY = r'''async ({asset, expectedWidth}) => {
  const v = document.querySelector('video');
  const format = v.canPlayType('video/mp4; codecs="avc1.640020"') ? 'mp4' : 'webm';
  const wait = (event) => new Promise((resolve,reject) => {
    const timeout=setTimeout(()=>{clean();reject(Error('Timed out: '+event+' / '+asset))},18000);
    const clean=()=>{clearTimeout(timeout);v.removeEventListener(event,ok);v.removeEventListener('error',bad)};
    const ok=()=>{clean();resolve()}; const bad=()=>{clean();reject(Error('Decode error: '+asset+' / '+v.error?.message))};
    v.addEventListener(event,ok,{once:true});v.addEventListener('error',bad,{once:true});
  });
  const loaded=wait('loadeddata');
  v.src='/media/story/'+asset+'.'+format;v.load();await loaded;
  if(v.videoWidth<=0)throw Error('No decoded rendition: '+asset);
  // Prime actual playback before seeking; a newly opened Windows media session
  // may otherwise reset its first pre-play seek back to zero.
  await v.play();
  await new Promise((resolve,reject)=>{
    const until=performance.now()+12000;
    const tick=()=>{if(v.currentTime>.08)resolve();else if(performance.now()>until)reject(Error('Playback did not advance: '+asset));else requestAnimationFrame(tick)};
    tick();
  });
  v.pause();
  const samples=[];
  for(const fraction of [.66,.18,.94]){
    const target=(v.duration-.08)*fraction;const seeked=wait('seeked');v.currentTime=target;await seeked;
    if(Math.abs(v.currentTime-target)>.15 || v.readyState<2)throw Error('Seek failed: '+asset);
    const c=document.createElement('canvas');c.width=32;c.height=18;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(v,0,0,32,18);
    const px=ctx.getImageData(0,0,32,18).data;const values=new Set();
    for(let i=0;i<px.length;i+=4)values.add(px[i]+px[i+1]*256+px[i+2]*65536);
    if(values.size<8)throw Error('No meaningful decoded frame: '+asset);
    samples.push({fraction,time:v.currentTime,colors:values.size});
  }
  const result={asset,format,encodedWidth:expectedWidth,width:v.videoWidth,height:v.videoHeight,duration:v.duration,samples,played:true,passed:true};
  v.removeAttribute('src');v.load();return result;
}'''


def browser_audit():
    with sync_playwright() as p:
        browser=p.chromium.launch()
        context=browser.new_context(viewport={'width':1440,'height':1000},reduced_motion='reduce')
        page=context.new_page();page.on('pageerror',lambda e:results['errors'].append(str(e)))
        routes=['/','/explore','/requests','/contribute','/protocol','/about','/experience-model','/use-cases']
        routes += ['/experience/'+ident for ident in ['craft-001','city-002','api-003','robot-004','human-005','kitchen-006',
                   'professional-007','wearable-008','road-009','task-010','voice-011']]
        seen=set()
        for route in routes:
            page.goto(BASE+route,wait_until='domcontentloaded');page.wait_for_selector('h1')
            seen |= mounted_films(page,route)
            if route=='/':
                for label in ['Expert knowledge','Physical skill','Human perspective']:
                    page.locator('.model-mode-switch').get_by_role('button',name=label,exact=True).click()
                    seen |= mounted_films(page,route,label)
            if route=='/experience-model':
                page.locator('.loop-mode-switch').get_by_role('button',name='New knowledge',exact=True).click()
                seen |= mounted_films(page,route,'New knowledge')
        assert seen == {f['id'] for f in PLAN['films']}, {'unmounted_films': sorted({f['id'] for f in PLAN['films']}-seen)}
        assert not results['errors'],results['errors']
        context.close();browser.close()
        print('PASS: every film is used; no page repeats source footage in separate sections.',flush=True)
        for engine in ['chromium','webkit']:
            browser=getattr(p,engine).launch();context=browser.new_context(viewport={'width':900,'height':650})
            page=context.new_page()
            page.route(BASE+'/__media-audit',lambda route:route.fulfill(status=200,content_type='text/html',
                body='<body style="background:#101510"><video muted playsinline preload="auto" style="max-width:85vw;max-height:85vh"></video></body>'))
            page.goto(BASE+'/__media-audit')
            for i,film in enumerate(REPORT['films']):
                for version in film['versions']:
                    result=page.evaluate(PLAY,{'asset':version['name'],'expectedWidth':version['width']})
                    results['playback'].append({'browser':engine,**result})
                if (i+1)%5==0:print('Decoded and sought',engine,i+1,'films / both renditions',flush=True)
            context.close();browser.close()


try:
    source_audit()
    tasks=[(f,v,ext) for f in REPORT['films'] for v in f['versions'] for ext in ['mp4','webm']]
    with ThreadPoolExecutor(max_workers=4) as pool:results['deliveries']=list(pool.map(delivery,tasks))
    assert len({d['sha256'] for d in results['deliveries']}) == len(results['deliveries'])
    print('PASS:',len(results['deliveries']),'unique encoded files and their posters.',flush=True)
    browser_audit()
    results['passed']=True
finally:
    (OUT/'results.json').write_text(json.dumps(results,indent=2),encoding='utf-8')

print(json.dumps({'passed':True,'films':len(REPORT['films']),'unique_sources':len(results['sources']),
    'delivery_files':len(results['deliveries']),'page_states':len(results['pages']),'browser_renditions':len(results['playback'])}),flush=True)
