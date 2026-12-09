"""Reproduce the reported iPhone 16 Pro Max DevTools viewport and live resize."""
from pathlib import Path
import json
import os
import re
from playwright.sync_api import sync_playwright

BASE=os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:5177')
OUT=Path(__file__).resolve().parents[1]/'test-results/mobile-readability/visuals'
OUT.mkdir(parents=True,exist_ok=True)
targets=[('/', '.cinema-hero-copy'),('/', '.hero-second-message'),('/', '#why-experloom .value-stage'),('/', '#buyer-demand .demand-board-grid'),('/', '.buyer-brief-content'),('/', '.case-navigator-strip'),('/', '#driving-intelligence .case-console'),('/', '#physical-intelligence .case-console'),('/', '#how-it-works .touch-chapters'),('/', '#the-exchange .settlement-machine'),('/', '.cinema-exchange .knowledge-row'),('/explore','.asset-certificate'),('/explore','.category-tabs'),('/protocol','.registry-record'),('/experience-model','.lab-person'),('/contribute','.contribute-layout'),('/workspace','.workspace-sidebar')]
reports=[];errors=[]
with sync_playwright() as p:
 browser=p.chromium.launch()
 for label,w,h in [('iphone16-max',440,956),('small-phone',320,700)]:
  c=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=3 if w==440 else 1,is_mobile=True,has_touch=True)
  c.route(re.compile(r'/media/story/.*\.(webm|mp4)'),lambda route:route.abort())
  page=c.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  current=None
  for i,(route,selector) in enumerate(targets):
   if route!=current:
    page.goto(BASE+route,wait_until='domcontentloaded');page.wait_for_selector('h1');page.evaluate('document.fonts.ready');current=route
   node=page.locator(selector).first
   node.evaluate("e=>scrollTo({top:e.getBoundingClientRect().top+scrollY-90,behavior:'instant'})")
   page.wait_for_timeout(250)
   page.screenshot(path=str(OUT/f'{label}-{i:02d}.png'),animations='disabled',scale='css')
   reports.append({'device':label,'route':route,'target':selector,'metrics':page.evaluate('()=>({innerWidth,scrollWidth:document.documentElement.scrollWidth,scale:visualViewport.scale})')})
  c.close()
  print('Captured '+label,flush=True)

 # DevTools can be enabled on an already-rendered desktop page.
 c=browser.new_context(no_viewport=True)
 c.route(re.compile(r'/media/story/.*\.(webm|mp4)'),lambda route:route.abort())
 page=c.new_page()
 session=c.new_cdp_session(page)
 session.send('Emulation.setDeviceMetricsOverride',{'width':1440,'height':900,'deviceScaleFactor':1,'mobile':False})
 page.goto(BASE,wait_until='domcontentloaded');page.evaluate('document.fonts.ready')
 session.send('Emulation.setDeviceMetricsOverride',{'width':440,'height':956,'screenWidth':440,'screenHeight':956,'deviceScaleFactor':3,'mobile':True})
 session.send('Emulation.setTouchEmulationEnabled',{'enabled':True})
 page.wait_for_timeout(400)
 for i,selector in enumerate(['.cinema-hero-copy','#buyer-demand','.case-navigator-strip','#the-exchange','.cinema-exchange']):
  page.locator(selector).first.evaluate("e=>scrollTo({top:e.getBoundingClientRect().top+scrollY-90,behavior:'instant'})")
  page.wait_for_timeout(250)
  page.screenshot(path=str(OUT/f'desktop-to-iphone-{i}.png'),animations='disabled',scale='css')
  metrics=page.evaluate('()=>({innerWidth,scrollWidth:document.documentElement.scrollWidth,scale:visualViewport.scale,compact:document.querySelector("#beginning").dataset.presentation})')
  reports.append({'device':'desktop-to-iphone','target':selector,'metrics':metrics})
  assert metrics['innerWidth']==440 and metrics['scrollWidth']<=440 and metrics['compact']=='touch',metrics
 c.close();browser.close()
(OUT/'results.json').write_text(json.dumps({'reports':reports,'errors':errors},indent=2),encoding='utf-8')
print(json.dumps({'screens':len(reports),'errors':errors}),flush=True)
