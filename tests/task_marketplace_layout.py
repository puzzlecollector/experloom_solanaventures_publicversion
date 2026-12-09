"""Check actual text bounds, Korean word boundaries, and navigation collisions.

These are browser viewport emulations, not physical phone certification. Videos
are blocked for deterministic layout tests and covered by the real-media suite.
"""
from pathlib import Path
import ast
import json
import os
import re
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:4177').rstrip('/')
OUT = ROOT / os.environ.get('EXPERLOOM_TASK_LAYOUT_OUT', 'test-results/task-marketplace/layout')
OUT.mkdir(parents=True, exist_ok=True)

def constant(filename, name):
    tree = ast.parse((ROOT / 'tests' / filename).read_text(encoding='utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and any(isinstance(x, ast.Name) and x.id == name for x in n.targets))

AUDIT = constant('mobile_readability_audit.py', 'AUDIT')
AUDIT = AUDIT.replace('const data = {text:', "const data = {marketplace: Boolean(el.closest('.market-page,.market-modal,.market-workspace,.market-paths')), text:")
WORDS = constant('korean_flows.py', 'WORDS')
ROUTES = ['/', '/explore', '/requests', '/companies', '/workspace/requests', '/companies?create=1', '/requests?brief=req-road', '/requests?brief=req-voice', '/companies?review=missing']
SPECS = [(320, 844), (344, 882), (360, 800), (390, 844), (440, 956), (540, 720), (673, 841), (768, 1024), (820, 1180), (853, 1100), (956, 440), (1024, 768), (1280, 800), (1440, 900), (1920, 1080)]
reports, errors, missing = [], [], {}

def save():
    (OUT / 'results.json').write_text(json.dumps({'base': BASE, 'reports': reports, 'errors': errors, 'missing': missing}, ensure_ascii=False, indent=2), encoding='utf-8')

with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, height in SPECS:
        if os.environ.get('EXPERLOOM_TASK_WIDTHS') and str(width) not in os.environ['EXPERLOOM_TASK_WIDTHS'].split(','): continue
        context = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=width < 1000, has_touch=width < 1000)
        context.add_init_script('window.__EXPERLOOM_I18N_AUDIT__ = true')
        context.route(re.compile(r'/media/story/.*\.(mp4|webm)'), lambda route: route.abort())
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        for lang in ['en', 'ko']:
            for route in ROUTES:
                page.goto(BASE + ('/ko' if lang == 'ko' else '') + route, wait_until='domcontentloaded')
                page.wait_for_selector('h1')
                if '?' in route: page.wait_for_selector('dialog[open]')
                page.evaluate('document.fonts.ready')
                page.add_style_tag(content='*{scroll-behavior:auto!important;transition-duration:0s!important;animation-duration:0s!important}')
                page.evaluate('''async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=850){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}scrollTo(0,0);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}''')
                header = page.evaluate('''()=>{const a=['.logo-link','.desktop-nav','.header-actions'].map(s=>document.querySelector('.site-header '+s)).filter(e=>e&&getComputedStyle(e).display!=='none').map(e=>({class:e.className,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right}));return a.flatMap((v,i)=>a.slice(i+1).filter(b=>v.right>b.left+2).map(b=>[v,b]))}''')
                pinned = page.evaluate('''()=>[...document.querySelectorAll('.cinema-scene-inner')].flatMap(e=>{const parent=e.closest('.story-sticky');if(!parent||getComputedStyle(parent).position!=='sticky')return [];return e.scrollHeight>parent.clientHeight+3?[{scene:e.closest('section').id,content:e.scrollHeight,available:parent.clientHeight}]:[]})''')
                report = {'route': route, 'lang': lang, 'expectedWidth': width, 'height': height, **page.evaluate(AUDIT), 'brokenWords': page.evaluate(WORDS) if lang == 'ko' else [], 'headerOverlaps': header, 'pinnedOverflow': pinned}
                report['desktopSmallLabels'] = []
                if width > 1000 and not (width <= 1200 and height <= 600):
                    report['desktopSmallLabels'] = report['small']
                    report['small'] = [item for item in report['small'] if item['marketplace']]
                reports.append(report)
                for key in page.evaluate('Array.from(window.__EXPERLOOM_MISSING_TRANSLATIONS__ || [])'):
                    missing.setdefault(key, []).append(f'{lang}:{width}:{route}')
                issues = sum(len(report[key]) for key in ['issues', 'small', 'brokenWords', 'headerOverlaps', 'pinnedOverflow'])
                print(f'{lang} {width}x{height} {route}: {issues} issues', flush=True)
                if issues:
                    page.screenshot(path=str(OUT / (f'{lang}-{width}-' + re.sub('[^a-zA-Z0-9]', '-', route) + '.png')), animations='disabled', scale='css')
            save()
        context.close()
    browser.close()
summary = {'pages': len(reports), 'clipped': sum(len(x['issues']) for x in reports), 'small': sum(len(x['small']) for x in reports), 'brokenWords': sum(len(x['brokenWords']) for x in reports), 'headerOverlaps': sum(len(x['headerOverlaps']) for x in reports), 'pinnedOverflow': sum(len(x['pinnedOverflow']) for x in reports), 'viewportMismatch': [x['route'] for x in reports if x['width'] != x['expectedWidth'] or x['scrollWidth'] > x['expectedWidth']], 'errors': errors}
print(json.dumps(summary), flush=True)
save()
assert not any(summary[key] for key in summary if key != 'pages'), summary
