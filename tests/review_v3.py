"""Capture actual layouts and decoded frames for an editorial review."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

BASE='http://127.0.0.1:5176'
OUT=Path(__file__).resolve().parents[1]/'test-results'/'v3-review'
OUT.mkdir(parents=True,exist_ok=True)
results=[];errors=[]
with sync_playwright() as p:
 browser=p.chromium.launch()
 for label,w,h in [('desktop',1440,900),('mobile',390,844),('compact',320,568),('tablet',820,1180)]:
  context=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<900,has_touch=w<900)
  page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('.cinema-hero h1');page.evaluate('document.fonts.ready');page.wait_for_timeout(1200)
  page.screenshot(path=str(OUT/f'{label}-opening.png'))
  for ident in ['beginning','why-experloom','buyer-demand','use-cases','driving-intelligence','physical-intelligence','human-voices','everyday-discovery','how-it-works','the-exchange','experience-horizon','enter-the-exchange','your-next-chapter']:
   el=page.locator('#'+ident)
   el.evaluate('''e=>{const s=e.querySelector('.story-sticky');const pinned=s&&getComputedStyle(s).position==='sticky';window.scrollTo({top:e.getBoundingClientRect().top+scrollY+(pinned?(e.offsetHeight-innerHeight)*.3:-80),behavior:'instant'})}''')
   page.wait_for_timeout(420)
   page.screenshot(path=str(OUT/f'{label}-{ident}.png'),animations='disabled')
   if label in ['mobile','compact'] and ident in ['beginning','buyer-demand','driving-intelligence','physical-intelligence']:
    el.screenshot(path=str(OUT/f'{label}-{ident}-full.png'),animations='disabled')
   m=page.evaluate('''()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,videos:[...document.querySelectorAll('video')].map(v=>({src:v.currentSrc,ready:v.readyState,time:v.currentTime})),clipped:[...document.querySelectorAll('.cinema-section:not(.cinema-hero):not(.cinema-finale)>.story-sticky')].filter(s=>getComputedStyle(s).position==='sticky'&&(s.querySelector('.cinema-scene-inner')?.scrollHeight||0)>s.clientHeight+3).map(s=>({id:s.parentElement.id,available:s.clientHeight,content:s.querySelector('.cinema-scene-inner').scrollHeight}))})''')
   results.append({'view':label,'scene':ident,**m})
  context.close()
  print('Captured:',label,flush=True)
 browser.close()
(OUT/'results.json').write_text(json.dumps({'screens':results,'errors':errors},indent=2),encoding='utf-8')
print(json.dumps({'screens':len(results),'errors':errors,'overflow':[{'view':r['view'],'scene':r['scene'],'width':r['width'],'scrollWidth':r['scrollWidth']} for r in results if r['scrollWidth']>r['width']+1],'clipped':list({json.dumps(c) for r in results for c in r['clipped']})},indent=2))
