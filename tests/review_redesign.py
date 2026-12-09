from pathlib import Path
import json
from playwright.sync_api import sync_playwright
out=Path('test-results/redesign');out.mkdir(parents=True,exist_ok=True)
report=[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    for label,w,h in [('desktop',1440,900),('mobile',390,844)]:
        context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1)
        page=context.new_page(); errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        for route,scene in [('/',None),('/', '#how-it-works'),('/', '#the-exchange'),('/protocol','#ownership-path'),('/protocol','#ipfs-content'),('/explore','#knowledge-market'),('/about','#our-conviction'),('/experience-model','#experience-loop'),('/workspace/ownership',None),('/experience/api-003','#asset-details')]:
            page.goto('http://127.0.0.1:5173'+route,wait_until='domcontentloaded')
            page.evaluate('document.fonts.ready');page.wait_for_timeout(500)
            if scene:
                page.locator(scene).evaluate('(el)=>window.scrollTo({top:el.getBoundingClientRect().top+scrollY+(el.classList.contains("story-scene")?(el.offsetHeight-innerHeight)*.7:0),behavior:"instant"})')
            page.wait_for_timeout(700)
            slug=route.strip('/').replace('/','-') or 'home'
            slug+=('-'+scene[1:]) if scene else ''
            path=out/(label+'-'+slug+'.png')
            page.screenshot(path=str(path),animations='disabled')
            dimensions=page.evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,h1:document.querySelectorAll("h1").length,scenes:document.querySelectorAll(".story-scene").length})')
            report.append({'view':label,'route':route,'scene':scene,'errors':list(errors),'dimensions':dimensions,'image':str(path)})
        context.close()
    browser.close()
(out/'review.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report,indent=2))
