"""V6 browser checks: chapters, text clipping, Korean words, media and routes.

Use --quick for art direction screenshots; full run checks phones, tablet,
foldable-sized screens, desktop, WebKit, and reduced motion. No chain mutations.
"""
from pathlib import Path
import argparse
import ast
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:5178').rstrip('/')
OUT = ROOT / 'test-results' / os.environ.get('EXPERLOOM_AUDIT_NAME', 'v6')
OUT.mkdir(parents=True, exist_ok=True)

def constant(file, name):
    tree = ast.parse((ROOT / 'tests' / file).read_text('utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in n.targets))

AUDIT = constant('mobile_readability_audit.py', 'AUDIT')
WORDS = constant('korean_flows.py', 'WORDS')
parser = argparse.ArgumentParser()
parser.add_argument('--quick', action='store_true')
parser.add_argument('--layout-only', action='store_true')
parser.add_argument('--widths', default='')
args = parser.parse_args()
SPECS = [('chromium',1440,1000), ('chromium',440,956)] if args.quick else [
    ('chromium',320,568), ('chromium',360,740), ('chromium',390,844), ('chromium',440,956),
    ('chromium',540,720), ('chromium',768,1024), ('chromium',820,1180), ('chromium',853,1100),
    ('chromium',956,440), ('chromium',1440,1000), ('chromium',1920,1080), ('webkit',390,844),
]
reports, errors = [], []
if args.widths:
    SPECS = [s for s in SPECS if str(s[1]) in args.widths.split(',')]

with sync_playwright() as p:
    for engine, width, height in SPECS:
        browser = getattr(p, engine).launch()
        for lang in ['en','ko']:
            context = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=1, is_mobile=width<1000, has_touch=width<1000)
            if args.layout_only:
                context.route('**/*.mp4', lambda r: r.abort())
                context.route('**/*.webm', lambda r: r.abort())
            page = context.new_page()
            page.set_default_timeout(15000)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(BASE + ('/ko/' if lang == 'ko' else '/'), wait_until='domcontentloaded')
            page.wait_for_selector('.v6-hero h1')
            page.evaluate('document.fonts.ready')
            page.add_style_tag(content='html{scroll-behavior:auto!important}')
            page.wait_for_timeout(1200)
            def report(name, screenshot=False):
                data = page.evaluate(AUDIT)
                if width >= 1000:
                    data['small'] = []
                record = {'engine': engine, 'lang': lang, 'width': width, 'height':height, 'state':name, **data,
                          'brokenWords': page.evaluate(WORDS) if lang=='ko' else [],
                          'videos': page.locator('.v6-home video').evaluate_all('(els)=>els.map(v=>({name:v.parentElement.dataset.film,ready:v.readyState,time:v.currentTime,duration:Number.isFinite(v.duration)?v.duration:null,playing:!v.paused,src:v.currentSrc}))')}
                reports.append(record)
                if screenshot:
                    page.screenshot(path=str(OUT / f'{engine}-{lang}-{width}-{name}.png'))
                return record
            report('hero', True)
            for stage in range(4):
                if page.locator('.v6-lesson-nav').count():
                    page.locator('.v6-lesson-nav button').nth(stage).evaluate('(el)=>el.click()')
                    page.wait_for_timeout(850)
                    expect(page.locator(f'[data-stage="{stage}"]')).to_be_visible(timeout=6000)
                else:
                    page.locator(f'[data-stage="{stage}"]').scroll_into_view_if_needed()
                report('lesson-'+str(stage), stage in [0,3])
            for selector, name in [('#why-it-matters','return'), ('#start','paths'), ('#signature','signature'),
                                   ('#robotics','robotics'), ('#robotics .v6-robot-grid article:nth-child(2)','kitchen'),
                                   ('#for-builders','campaign'), ('#possibilities','possibilities'),
                                   ('#your-terms','rights'), ('#experience-model','model'), ('.v6-closing','closing')]:
                page.locator(selector).evaluate('(el)=>scrollTo({top:el.getBoundingClientRect().top+scrollY-75,behavior:"instant"})')
                page.wait_for_timeout(650)
                report(name, args.quick or name in ['return','robotics','campaign','rights'])
            control = page.locator('[data-value-switch]')
            if control.count():
                before = control.get_attribute('aria-pressed')
                control.evaluate('(el)=>el.click()')
                assert control.get_attribute('aria-pressed') != before
            else:
                assert page.locator('#why-it-matters figure.v6-ledger-scene').count() == 2
            page.locator('.v6-rights-switch button').nth(1).evaluate('(el)=>el.click()')
            assert page.locator('.v6-license-owner').inner_text() == ('이전한 권리는 구매자' if lang=='ko' else 'Buyer, for the transferred rights')
            page.locator('.v6-rights-switch button').nth(0).evaluate('(el)=>el.click()')
            page.locator('.v6-model-tabs button').nth(2).evaluate('(el)=>el.click()')
            assert ('감정' in page.locator('.v6-model-loop').inner_text()) if lang=='ko' else ('feeling' in page.locator('.v6-model-loop').inner_text())
            page.locator('.v6-card-bottom button').first.evaluate('(el)=>el.click()')
            page.wait_for_selector('.v6-example-modal')
            report('example-modal', True)
            page.keyboard.press('Escape')
            page.locator('.v6-questions .accordion-item button').nth(2).evaluate('(el)=>el.click()')
            assert page.locator('.v6-questions .accordion-item').nth(2).get_attribute('class').endswith('open')
            report('faq')
            print(f'{engine} {lang} {width}x{height}: story and controls checked', flush=True)
            context.close()
        browser.close()

summary = {
    'states': len(reports),
    'clipped': sum(len(r['issues']) for r in reports),
    'small': sum(len(r['small']) for r in reports),
    'brokenWords': sum(len(r['brokenWords']) for r in reports),
    'horizontalOverflow': sum(r['scrollWidth'] > r['width']+1 for r in reports),
    'browserErrors': errors,
}
(OUT/'results.json').write_text(json.dumps({'base':BASE,'summary':summary,'reports':reports},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(summary),flush=True)
assert not any(summary[k] for k in ['clipped','small','brokenWords','horizontalOverflow','browserErrors']), summary
