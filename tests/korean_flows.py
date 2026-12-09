"""Exercise Korean UI, shared state, purchases, uploads and Korean word boundaries."""
from pathlib import Path
import ast
import json
import os
import re
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:4177').rstrip('/')
OUT = ROOT / os.environ.get('EXPERLOOM_KO_OUT', 'test-results/korean-flows')
OUT.mkdir(parents=True, exist_ok=True)
CATALOG = json.loads((ROOT / 'src/i18n/ko.json').read_text(encoding='utf-8'))
CATALOG.update(json.loads((ROOT / 'src/i18n/marketplace.ko.json').read_text(encoding='utf-8')))
LOWER = {k.lower(): v for k, v in CATALOG.items()}
def t(key):
    return CATALOG.get(key, LOWER.get(key.lower(), key))

tree = ast.parse((ROOT / 'tests/mobile_readability_audit.py').read_text(encoding='utf-8'))
AUDIT = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and any(isinstance(x, ast.Name) and x.id == 'AUDIT' for x in n.targets))
WORDS = r'''() => {
 const issues = [];
 const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
 for (let node; node = walker.nextNode();) {
  const e = node.parentElement;
  if (!e || e.closest('script,style,pre,code,svg,input,textarea,[aria-hidden="true"],[inert]')) continue;
  if (getComputedStyle(e).visibility !== 'visible') continue;
  let visible = true;
  for (let a=e;a;a=a.parentElement) { const s=getComputedStyle(a); if(s.display==='none'||parseFloat(s.opacity)<.05){visible=false;break;} }
  if (!visible) continue;
  for (const match of node.textContent.matchAll(/[가-힣]{2,}/g)) {
   const boxes = [];
   for (let i=match.index;i<match.index+match[0].length;i++) {
    const range=document.createRange(); range.setStart(node,i);range.setEnd(node,i+1);
    const r=range.getBoundingClientRect();if(r.width>.1&&r.height>.1)boxes.push({x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height});
   }
   // A tilted certificate changes character y positions without breaking a word.
   // A real line break returns left and moves down by most of a line's height.
   if (boxes.some((r,i)=>i>0 && r.x-boxes[i-1].x<r.w*.25 && Math.abs(r.y-boxes[i-1].y)>r.h*.6)) issues.push({word:match[0],element:e.tagName,classes:e.className});
  }
 }
 return issues;
}'''

reports, errors, missing = [], [], {}
def collect(page, name):
    for key in page.evaluate('Array.from(window.__EXPERLOOM_MISSING_TRANSLATIONS__ || [])'):
        missing.setdefault(key, []).append(name)

def inspect(page, name, width):
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(80)
    report = {'state': name, 'expectedWidth': width, **page.evaluate(AUDIT), 'brokenWords': page.evaluate(WORDS)}
    reports.append(report)
    collect(page, name)
    page.screenshot(path=str(OUT / f'{width}-{name}.png'), animations='disabled', scale='css')
    print(f'{width} {name}: {len(report["issues"])} clipped / {len(report["small"])} small / {len(report["brokenWords"])} broken words', flush=True)

def save():
    (OUT / 'results.json').write_text(json.dumps({'base': BASE, 'reports': reports, 'errors': errors}, ensure_ascii=False, indent=2), encoding='utf-8')
    (OUT / 'missing.json').write_text(json.dumps(missing, ensure_ascii=False, indent=2), encoding='utf-8')

with sync_playwright() as p:
    for engine, width, height in [('chromium', 440, 956), ('chromium', 320, 844), ('chromium', 1440, 1000), ('webkit', 390, 844)]:
        if os.environ.get('EXPERLOOM_KO_WIDTHS') and str(width) not in os.environ['EXPERLOOM_KO_WIDTHS'].split(','): continue
        browser = getattr(p, engine).launch()
        context = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=width<1000, has_touch=width<1000, accept_downloads=True)
        context.add_init_script('window.__EXPERLOOM_I18N_AUDIT__=true')
        context.route(re.compile(r'/media/story/.*\.(webm|mp4)'), lambda route: route.abort())
        page = context.new_page()
        page.set_default_timeout(12000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        def visit(route):
            collect(page, 'before-navigation') if page.url.startswith('http') else None
            page.goto(BASE + '/ko' + route, wait_until='domcontentloaded')
            page.wait_for_selector('main')
            page.evaluate('document.fonts.ready')
            expect(page.locator('html')).to_have_attribute('lang', 'ko')
        try:
            visit('/')
            expect(page.locator('h1')).to_contain_text('당신의 경험이')
            if width < 1000:
                page.get_by_role('button', name=t('Open navigation'), exact=True).click()
                inspect(page, engine+'-menu', width)
                page.get_by_role('dialog').get_by_role('button', name=t('Sound settings'), exact=True).click()
                inspect(page, engine+'-sound', width)
                page.keyboard.press('Escape')
            page.get_by_role('button', name=t('Browse story chapters'), exact=True).click()
            inspect(page, engine+'-chapters', width)
            page.keyboard.press('Escape')

            visit('/explore?q=' + '블랙박스')
            expect(page.locator('.knowledge-row')).to_have_count(1)
            expect(page.locator('.knowledge-main')).to_contain_text(t('The roads a model still needs to see'))
            page.locator('.site-header .language-switch').click()
            expect(page.locator('html')).to_have_attribute('lang','en')
            assert '/ko' not in page.url and 'q=' in page.url, page.url
            expect(page.locator('.knowledge-row')).to_have_count(1)
            page.locator('.site-header .language-switch').click()
            expect(page.locator('html')).to_have_attribute('lang','ko')
            expect(page.locator('#experience-search')).to_have_value('블랙박스')
            page.get_by_role('button', name=t('Clear search'), exact=True).click()
            page.get_by_role('button', name=t('Filters'), exact=True).click()
            page.get_by_label(t('Data format'), exact=True).select_option('Video')
            expect(page.get_by_label(t('Data format'), exact=True)).to_have_value('Video')
            inspect(page, engine+'-filters', width)

            visit('/experience/road-009')
            for i, button in enumerate(page.locator('.detail-tabs > button').all()):
                button.click()
                inspect(page, engine+f'-detail-{i}', width)
            page.get_by_role('button', name=t('Save experience'), exact=True).click()
            page.get_by_role('button', name=t('Add to knowledge bag'), exact=True).click()
            cart = page.get_by_role('dialog')
            inspect(page, engine+'-checkout', width)
            cart.get_by_label(t('Buyer / organization'), exact=True).fill('한국어 검토팀')
            cart.get_by_role('checkbox').check()
            cart.get_by_role('button', name=t('Open a preview wallet'), exact=True).click()
            inspect(page, engine+'-wallet', width)
            page.get_by_role('dialog', name=t('A workspace, ready for you')).get_by_role('button', name=t('Open preview wallet'), exact=True).click()
            cart.get_by_role('button', name=t('Pay with demo LIVD'), exact=True).click()
            expect(page.locator('.purchase-success')).to_be_visible()
            inspect(page, engine+'-receipt', width)
            state = page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v5"))')
            assert state['purchases'][0]['items'][0]['license'] == 'ownership'
            assert state['wallet']['balance'] == 380
            assert 'road-009' in state['saved'] and 'road-009' in state['knowledgeOwners']
            page.get_by_role('button', name=t('Manage knowledge ownership'), exact=True).click()
            inspect(page, engine+'-ownership', width)
            page.get_by_role('button', name=t('Access knowledge'), exact=True).click()
            inspect(page, engine+'-content', width)
            with page.expect_download() as event:
                page.get_by_role('button', name=t('Download content manifest'), exact=True).click()
            assert event.value.suggested_filename.endswith('.json')
            page.keyboard.press('Escape')

            visit('/contribute')
            page.get_by_role('button', name=t('Continue'), exact=True).click()
            expect(page.locator('.field-error')).to_contain_text(t('Add a file or write at least 40 characters about your experience.'))
            page.get_by_role('button', name=re.compile(re.escape(t('Try a sample experience')))).click()
            expect(page.get_by_label(t('Your experience'), exact=True)).to_contain_text('셔츠')
            page.locator('input[type=file]').set_input_files({'name':'한국어-경험.json','mimeType':'application/json','buffer':'{"상황":"한국어 자료 검토","결과":"읽기 쉬운 화면"}'.encode('utf-8')})
            expect(page.locator('.uploaded-files > div')).to_have_count(1)
            inspect(page, engine+'-contribute-1', width)
            page.get_by_role('button', name=t('Continue'), exact=True).click()
            expect(page.get_by_label(t('Language'), exact=True)).to_have_value('Korean')
            inspect(page, engine+'-contribute-2', width)
            page.get_by_label(t('Give it a name'), exact=True).fill('일상에서 발견한 작은 작업의 노하우')
            page.get_by_role('button', name=t('Continue'), exact=True).click()
            inspect(page, engine+'-contribute-3', width)
            for box in page.locator('.consent-checks input[type=checkbox]').all(): box.check()
            page.get_by_role('button', name=t('Continue'), exact=True).click()
            inspect(page, engine+'-contribute-4', width)
            page.locator('.contribute-stage input[type=checkbox]').check()
            page.get_by_role('button', name=t('Publish experience'), exact=True).click()
            expect(page.get_by_role('link', name=t('View your experience'), exact=True)).to_be_visible()
            inspect(page, engine+'-published', width)
            page.get_by_role('link', name=t('View your experience'), exact=True).click()
            page.locator('.source-files button').first.click()
            with page.expect_download() as event:
                page.get_by_role('link', name=t('Download local file'), exact=True).click()
            saved_file=event.value
            assert saved_file.suggested_filename=='한국어-경험.json'
            assert Path(saved_file.path()).read_bytes()=='{"상황":"한국어 자료 검토","결과":"읽기 쉬운 화면"}'.encode('utf-8')
            inspect(page, engine+'-uploaded-file-roundtrip', width)
            page.keyboard.press('Escape')

            visit('/workspace')
            page.locator('.notification-trigger').click()
            inspect(page, engine+'-notifications', width)
            visit('/requests?brief=req-road')
            brief = page.get_by_role('dialog')
            expect(brief).to_be_visible()
            inspect(page, engine+'-brief', width)
            brief.get_by_role('checkbox').check()
            brief.get_by_role('button', name=t('Join this task'), exact=True).click()
            expect(brief.locator('.task-submission-form')).to_be_visible()
            page.keyboard.press('Escape')
            visit('/companies?create=1')
            expect(page.get_by_role('dialog')).to_be_visible()
            inspect(page, engine+'-request-form', width)

            visit('/experience-model')
            page.locator('.lab-scenarios button').nth(1).click()
            page.locator('.memory-cards > button').first.click()
            inspect(page, engine+'-experience-model', width)
            visit('/workspace/settings')
            inspect(page, engine+'-settings', width)
            assert not errors, errors
        finally:
            collect(page, engine+'-final')
            save()
            context.close()
            browser.close()

summary = {'states': len(reports), 'clipped': sum(len(r['issues']) for r in reports), 'small': sum(len(r['small']) for r in reports), 'brokenWords': sum(len(r['brokenWords']) for r in reports), 'viewportMismatch': [r['state'] for r in reports if r['width']!=r['expectedWidth'] or r['scrollWidth']>r['expectedWidth']], 'errors': errors}
print(json.dumps(summary), flush=True)
assert not summary['clipped'] and not summary['small'] and not summary['brokenWords'] and not summary['viewportMismatch'] and not errors, summary
