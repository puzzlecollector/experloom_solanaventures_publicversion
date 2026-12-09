from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright

OUT=Path(__file__).resolve().parents[1]/'test-results/v5-rotation-probe'
OUT.mkdir(parents=True,exist_ok=True)
reports=[]
BASE=os.environ.get('EXPERLOOM_TEST_URL','http://192.168.55.55:5177')
ENGINE=os.environ.get('EXPERLOOM_TEST_BROWSER','webkit')
with sync_playwright() as p:
    browser=getattr(p,ENGINE).launch()
    for i in range(4):
        c=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        page=c.new_page();page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1')
        if i>=2:
            page.evaluate('document.fonts.ready')
            page.locator('#driving-intelligence').evaluate("e=>scrollTo({top:e.getBoundingClientRect().top+scrollY-105,behavior:'instant'})")
            page.wait_for_timeout(1000)
        page.set_viewport_size({'width':844,'height':390})
        if i<2:
            page.evaluate("location.hash='driving-intelligence'")
        page.wait_for_timeout(2500)
        try:page.wait_for_function("(()=>{const v=document.querySelector('#driving-intelligence video');return v?.readyState>=2 && v.currentSrc.includes('/v4-driving.')})()",timeout=25000)
        except Exception:pass
        report=page.evaluate('''()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollY,fonts:document.fonts.status,caseTop:document.querySelector('#driving-intelligence').getBoundingClientRect().top,filmTop:document.querySelector('#driving-intelligence .case-background').getBoundingClientRect().top,frame:document.querySelector('#driving-intelligence .story-film').getBoundingClientRect().toJSON(),visualViewport:{top:visualViewport.offsetTop,height:visualViewport.height,scale:visualViewport.scale,pageTop:visualViewport.pageTop},caption:document.querySelector('#driving-intelligence .touch-film-meta')?.textContent,videos:[...document.querySelectorAll('video')].map(v=>({src:v.currentSrc,ready:v.readyState,error:v.error?.code,top:v.getBoundingClientRect().top}))})''')
        reports.append({'test':i,**report});page.screenshot(path=str(OUT/f'{i}.png'));print(json.dumps(reports[-1]),flush=True)
        assert report['caseTop']<report['height'] and report['caseTop']+450>90,report
        assert any('/v4-driving.' in v['src'] and v['ready']>=2 for v in report['videos']),report
        c.close()
    browser.close()
(OUT/'results.json').write_text(json.dumps(reports,indent=2))
