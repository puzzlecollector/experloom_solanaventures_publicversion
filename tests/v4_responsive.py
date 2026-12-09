"""Production layout checks across narrow phones, foldable widths, landscape,
tablets and desktops. Screenshots supplement geometry; this is not a claim
to have tested every physical phone or operating-system version.
"""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright

BASE=os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:4176')
OUT=Path(__file__).resolve().parents[1]/'test-results'/'v4-responsive';OUT.mkdir(parents=True,exist_ok=True)
VIEWS=[(280,653),(320,568),(360,780),(375,667),(390,844),(412,915),(430,932),(540,720),(768,1024),(820,1180),(844,390),(1024,768),(1280,800),(1366,768),(1440,900),(1920,1080)]
ROUTES=['/','/explore','/requests','/contribute','/protocol','/about','/experience-model','/experience/road-009','/experience/voice-011','/workspace','/workspace/ownership','/workspace/library','/privacy','/terms','/use-cases']
results=[];errors=[]
with sync_playwright() as p:
 browser=p.chromium.launch()
 for w,h in VIEWS:
  context=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<=820,has_touch=w<=820)
  page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  for route in ROUTES:
   response=page.goto(BASE+route,wait_until='domcontentloaded');page.wait_for_selector('h1');page.evaluate('document.fonts.ready')
   page.wait_for_timeout(70)
   metrics=page.evaluate('''()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,h1:document.querySelectorAll('h1').length,headerWidth:document.querySelector('.site-header').scrollWidth})''')
   ok=response.status==200 and metrics['scrollWidth']<=w+1 and metrics['h1']==1 and metrics['headerWidth']<=w+1
   result={'view':[w,h],'route':route,'passed':ok,**metrics}
   if route=='/':
    more=page.evaluate('''()=>{const e=document.querySelector('#beginning'),s=e.querySelector('.story-sticky'),copy=e.querySelector('.cinema-hero-copy'),bottom=e.querySelector('.cinema-hero-bottom');return {pinned:getComputedStyle(s).position==='sticky',copyBottom:copy.getBoundingClientRect().bottom,bottomTop:bottom.getBoundingClientRect().top,clipped:[...document.querySelectorAll('.cinema-section:not(.cinema-hero):not(.cinema-finale)>.story-sticky')].filter(s=>getComputedStyle(s).position==='sticky'&&(s.querySelector('.cinema-scene-inner')?.scrollHeight||0)>s.clientHeight+3).map(s=>s.parentElement.id)}}''')
    result.update(more)
    if more['clipped'] or more['copyBottom']>more['bottomTop']+1:result['passed']=False
    page.screenshot(path=str(OUT/f'home-{w}x{h}.png'),animations='disabled')
   if not result['passed']:
    page.screenshot(path=str(OUT/f'issue-{w}-{route.strip("/").replace("/","-") or "home"}.png'),animations='disabled')
   results.append(result)
  context.close();print('Reviewed',w,h,flush=True)
 browser.close()
report={'checks':results,'errors':errors,'passed':sum(r['passed'] for r in results),'total':len(results),'failures':[r for r in results if not r['passed']]}
(OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k!='checks'},indent=2),flush=True)
assert all(r['passed'] for r in results) and not errors
