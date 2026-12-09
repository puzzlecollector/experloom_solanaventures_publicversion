"""Capture the full touch story, not only a narrow screenshot of the opening."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright

BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:5177')
OUT = Path(__file__).resolve().parents[1] / 'test-results/v5-review'
OUT.mkdir(parents=True, exist_ok=True)
views = [('phone',390,844),('compact',320,568),('tablet',820,1180),('landscape',844,390),('desktop',1440,900)]
targets = [('/', '.cinema-hero-copy'),('/', '.hero-second-message'),('/', '#why-experloom'),('/', '#buyer-demand'),('/', '#driving-intelligence'),('/', '#physical-intelligence'),('/', '#how-it-works .touch-chapters'),('/', '#the-exchange .settlement-machine'),('/', '#experience-horizon'),('/', '.cinema-exchange .knowledge-row'),('/protocol','.registry-stage'),('/protocol','.storage-layers'),('/experience-model','.experience-loop-body'),('/about','.touch-belief'),('/contribute','.contribute-layout'),('/workspace','.workspace-sidebar')]
reports = []; errors = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    for name,w,h in views:
        context = browser.new_context(viewport={'width':w,'height':h},is_mobile=w<1000,has_touch=w<1000)
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        current = None
        for i,(route,selector) in enumerate(targets):
            if route != current:
                page.goto(BASE+route, wait_until='domcontentloaded')
                page.wait_for_selector('h1')
                page.evaluate('document.fonts.ready')
                current = route
            node = page.locator(selector).first
            if not node.count() or not node.is_visible(): continue
            node.evaluate("e => scrollTo({top:e.getBoundingClientRect().top+scrollY-90,behavior:'instant'})")
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT/f'{name}-{i:02d}.png'),animations='disabled')
            report = page.evaluate('''() => ({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,oversized:[...document.querySelectorAll('main *')].filter(e=> {let r=e.getBoundingClientRect();return r.width>innerWidth+2 && r.top<innerHeight && r.bottom>0 && getComputedStyle(e).position!=='absolute'}).slice(0,8).map(e=>({tag:e.tagName,cls:e.className,w:e.getBoundingClientRect().width}))})''')
            reports.append({'view':name,'route':route,'selector':selector,**report})
        context.close()
        print('Captured '+name,flush=True)
    browser.close()
(OUT/'results.json').write_text(json.dumps({'views':reports,'errors':errors},indent=2),encoding='utf-8')
print(json.dumps({'screens':len(reports),'errors':errors,'overflow':[r for r in reports if r['scrollWidth']>r['width']+1]},indent=2))
