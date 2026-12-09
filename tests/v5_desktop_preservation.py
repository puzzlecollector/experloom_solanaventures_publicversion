"""Pixel comparison of V4 and V5 with identical poster frames and no motion.

Only the edition badge is masked: it intentionally changes from 04 to 05.
"""
from pathlib import Path
from PIL import Image, ImageChops
import json
import re
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1]/'test-results/v5-desktop-preservation'
OUT.mkdir(parents=True,exist_ok=True)
targets = [('/',None,0),('/','#why-experloom',.35),('/','#buyer-demand',.35),('/','#driving-intelligence',.4),('/','#how-it-works',.6),('/','#the-exchange',.8),('/','#experience-horizon',.5),('/explore',None,0),('/protocol','#ownership-path',.65),('/about','#our-conviction',.45),('/experience-model','#experience-loop',.6)]
report=[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    for w,h in [(1440,900),(1280,800)]:
        context=browser.new_context(viewport={'width':w,'height':h})
        context.route(re.compile(r'/media/story/.*\.(mp4|webm)'),lambda route:route.abort())
        pages=[context.new_page(),context.new_page()]
        for i,(route,selector,fraction) in enumerate(targets):
            for page,port,edition in zip(pages,[5176,5177],['v4','v5']):
                page.goto(f'http://127.0.0.1:{port}'+route,wait_until='domcontentloaded')
                page.wait_for_selector('h1');page.evaluate('document.fonts.ready')
                page.add_style_tag(content='video{display:none!important}*{animation:none!important;transition:none!important;caret-color:transparent!important}.edition-label{visibility:hidden!important}')
                if selector:
                    page.locator(selector).evaluate("(e,f)=>scrollTo({top:e.getBoundingClientRect().top+scrollY+(e.offsetHeight-innerHeight)*f,behavior:'instant'})",fraction)
                page.wait_for_timeout(300)
                page.evaluate("Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<innerHeight && i.getBoundingClientRect().bottom>0).map(i=>i.decode().catch(()=>{})))")
                page.screenshot(path=str(OUT/f'{w}-{i:02d}-{edition}.png'),animations='disabled')
            a=Image.open(OUT/f'{w}-{i:02d}-v4.png').convert('RGB');b=Image.open(OUT/f'{w}-{i:02d}-v5.png').convert('RGB')
            diff=ImageChops.difference(a,b)
            changed=sum(1 for pixel in diff.getdata() if max(pixel)>8)
            row={'viewport':[w,h],'route':route,'scene':selector,'different_pixels':changed,'fraction':changed/(w*h),'passed':changed/(w*h)<.001}
            report.append(row)
            if not row['passed']: diff.save(OUT/f'{w}-{i:02d}-diff.png')
        context.close();print('Compared desktop',w,h,flush=True)
    browser.close()
(OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({'comparisons':len(report),'failures':[r for r in report if not r['passed']]},indent=2))
assert all(r['passed'] for r in report)
