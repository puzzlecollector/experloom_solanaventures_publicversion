"""Keep the chapter panel above its control and usable in short viewports."""
from pathlib import Path
import json
import os
import re
from playwright.sync_api import sync_playwright, expect

BASE=os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:4177')
OUT=Path(__file__).resolve().parents[1]/'test-results/mobile-readability/chapter-dock'
OUT.mkdir(parents=True,exist_ok=True)
reports=[]
def settle_scroll(page):
 page.evaluate('''()=>new Promise(resolve=>{
  let previous=scrollY,stable=0;
  function sample(){
   const current=scrollY;
   stable=Math.abs(current-previous)<.5?stable+1:0;
   previous=current;
   if(stable>=12)resolve();else requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
 })''')

with sync_playwright() as p:
 browser=p.chromium.launch()
 for width,height in [(320,568),(320,700),(440,956),(844,390),(956,440),(820,1180)]:
  context=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True)
  context.route(re.compile(r'/media/story/.*\.(webm|mp4)'),lambda route:route.abort())
  page=context.new_page()
  page.goto(BASE,wait_until='domcontentloaded')
  page.evaluate('document.fonts.ready')
  for state in ['first-chapter','long-title']:
   if state=='long-title':
    page.get_by_role('button',name='Browse story chapters',exact=True).click()
    page.locator('.story-guide-panel a').nth(8).click()
    settle_scroll(page)
   page.get_by_role('button',name='Browse story chapters',exact=True).click()
   metrics=page.evaluate('''()=>{
    const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height}};
    return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,panel:rect('.story-guide-panel'),button:rect('.story-guide-button'),header:rect('.site-header')};
   }''')
   assert metrics['width']==width and metrics['scrollWidth']<=width,metrics
   assert metrics['panel']['left']>=0 and metrics['panel']['right']<=width,metrics
   assert metrics['panel']['top']>=metrics['header']['bottom'],metrics
   assert metrics['panel']['bottom']+8<=metrics['button']['top'],metrics
   assert metrics['button']['bottom']<=height-10,metrics
   page.screenshot(path=str(OUT/f'{width}x{height}-{state}.png'),animations='disabled',scale='css')
   last=page.locator('.story-guide-panel a').last
   destination=last.get_attribute('href')
   last.click()
   expect(page.locator('.story-guide-panel')).to_have_count(0)
   assert page.url.endswith(destination),page.url
   settle_scroll(page)
   reports.append({'viewport':[width,height],'state':state,**metrics,'last_chapter_accessible':True})
  context.close()
 browser.close()
(OUT/'results.json').write_text(json.dumps(reports,indent=2),encoding='utf-8')
print(json.dumps({'passed':len(reports)}))
