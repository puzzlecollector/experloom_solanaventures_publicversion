"""Audit the live devnet UI across phones, foldables, tablets and desktops."""
import ast
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'https://devnet.experloom-v5.pages.dev').rstrip('/')
OUT = ROOT / 'test-results/devnet/layout'
OUT.mkdir(parents=True, exist_ok=True)

def constant(file, name):
    tree = ast.parse((ROOT / 'tests' / file).read_text(encoding='utf-8'))
    return next(ast.literal_eval(node.value) for node in tree.body if isinstance(node, ast.Assign) and any(isinstance(target, ast.Name) and target.id == name for target in node.targets))

AUDIT = constant('mobile_readability_audit.py', 'AUDIT')
WORDS = constant('korean_flows.py', 'WORDS')
ROUTES = ['/', '/explore', '/requests', '/companies', '/contribute', '/protocol', '/about', '/experience-model', '/use-cases', '/privacy', '/terms', '/workspace', '/workspace/ownership', '/workspace/contributions', '/workspace/library', '/workspace/saved', '/workspace/requests', '/workspace/settings', '/experience/road-009', '/experience/voice-011']
SPECS = [('chromium',320,844), ('chromium',344,882), ('chromium',390,844), ('chromium',440,956), ('chromium',768,1024), ('chromium',820,1180), ('chromium',853,1100), ('chromium',956,440), ('chromium',1440,1000), ('chromium',1920,1080), ('webkit',390,844), ('firefox',1280,900)]
reports, errors, missing = [], [], set()
if os.environ.get('EXPERLOOM_LAYOUT_WIDTHS'): SPECS = [spec for spec in SPECS if str(spec[1]) in os.environ['EXPERLOOM_LAYOUT_WIDTHS'].split(',')]
if os.environ.get('EXPERLOOM_LAYOUT_ROUTES'): ROUTES = os.environ['EXPERLOOM_LAYOUT_ROUTES'].split(',')

with sync_playwright() as p:
    for engine, width, height in SPECS:
        browser = getattr(p, engine).launch()
        for language in ['en','ko']:
            options = {'viewport':{'width':width,'height':height}, 'has_touch':width<1000, 'reduced_motion':'reduce'}
            if engine != 'firefox': options['is_mobile'] = width < 1000
            context = browser.new_context(**options)
            context.route(re.compile(r'/media/.*\.(mp4|webm)'), lambda route: route.abort())
            context.add_init_script('window.__EXPERLOOM_I18N_AUDIT__ = true')
            page = context.new_page()
            page.set_default_timeout(20000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            for route in ROUTES:
                page.goto(BASE + ('/ko' if language == 'ko' else '') + route, wait_until='domcontentloaded')
                page.wait_for_selector('h1')
                page.evaluate('document.fonts.ready')
                page.wait_for_timeout(450)
                page.add_style_tag(content='*{scroll-behavior:auto!important;transition-duration:0s!important;animation-duration:0s!important}')
                page.evaluate("""async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=1000){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(r))}scrollTo(0,0);await new Promise(r=>requestAnimationFrame(r))}""")
                data = page.evaluate(AUDIT)
                # Preserve approved desktop secondary type; touch UI has a 14px floor.
                if width >= 1000: data['small'] = []
                record = {'engine':engine,'language':language,'route':route,'viewport':[width,height], **data, 'brokenWords': page.evaluate(WORDS) if language == 'ko' else []}
                reports.append(record)
                missing.update(page.evaluate('Array.from(window.__EXPERLOOM_MISSING_TRANSLATIONS__ || [])'))
                problems = len(data['issues']) + len(data['small']) + len(record['brokenWords']) + int(data['scrollWidth'] > width+1)
                if problems: page.screenshot(path=str(OUT / f"{engine}-{language}-{width}-{route.replace('/','_')}.png"))
                if route == '/workspace':
                    button = page.locator('.workspace-heading button').first
                    button.click()
                    dialog = page.get_by_role('dialog')
                    dialog.wait_for(state='visible')
                    dialog.get_by_role('button', name=re.compile('MetaMask')).wait_for(state='visible')
                    guide = dialog.locator('summary').first
                    guide.click()
                    data = page.evaluate(AUDIT)
                    if width >= 1000: data['small'] = []
                    wallet = {'engine':engine,'language':language,'route':'wallet-modal','viewport':[width,height], **data,'brokenWords':page.evaluate(WORDS) if language=='ko' else []}
                    reports.append(wallet)
                    if data['issues'] or data['small'] or wallet['brokenWords']: page.screenshot(path=str(OUT / f'{engine}-{language}-{width}-wallet.png'))
                print(f'{engine} {language} {width} {route}: {problems} issues', flush=True)
            context.close()
        browser.close()
        (OUT / 'results.json').write_text(json.dumps({'reports':reports,'errors':errors,'missingTranslations':sorted(missing)},ensure_ascii=False,indent=2),encoding='utf-8')
summary = {'states':len(reports),'clipped':sum(len(r['issues']) for r in reports),'small':sum(len(r['small']) for r in reports),'brokenWords':sum(len(r['brokenWords']) for r in reports),'horizontalOverflow':sum(r['scrollWidth']>r['viewport'][0]+1 for r in reports),'browserErrors':errors}
(OUT / 'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
print(json.dumps(summary),flush=True)
assert not any(summary[key] for key in ['clipped','small','brokenWords','horizontalOverflow','browserErrors']), summary
