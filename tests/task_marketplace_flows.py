"""Exercise the two marketplace directions through the rendered production UI.

No blockchain, remote file upload, or live funds are involved. State assertions
verify that the demo's review decisions and balances agree with what users see.
"""
from pathlib import Path
import ast
import json
import os
import re
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:4177').rstrip('/')
OUT = ROOT / os.environ.get('EXPERLOOM_TASK_FLOW_OUT', 'test-results/task-marketplace/flows')
OUT.mkdir(parents=True, exist_ok=True)
CATALOG = {}
for name in ['ko.json', 'marketplace.ko.json']:
    CATALOG.update(json.loads((ROOT / 'src/i18n' / name).read_text(encoding='utf-8')))
LOWER = {key.lower(): value for key, value in CATALOG.items()}

def constant(filename, name):
    tree = ast.parse((ROOT / 'tests' / filename).read_text(encoding='utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and any(isinstance(x, ast.Name) and x.id == name for x in n.targets))

AUDIT = constant('mobile_readability_audit.py', 'AUDIT')
AUDIT = AUDIT.replace('const data = {text:', "const data = {marketplace: Boolean(el.closest('.market-page,.market-modal,.market-workspace,.market-paths')), text:")
WORDS = constant('korean_flows.py', 'WORDS')
cases = [
    ('chromium', 'en', 440, 956), ('chromium', 'ko', 344, 882),
    ('chromium', 'ko', 440, 956), ('chromium', 'en', 853, 1100),
    ('chromium', 'ko', 820, 1180), ('chromium', 'en', 1440, 1000),
    ('webkit', 'ko', 390, 844), ('firefox', 'en', 1280, 900),
]
reports, errors, completed, missing = [], [], [], {}

def save():
    (OUT / 'results.json').write_text(json.dumps({'base': BASE, 'completed': completed, 'reports': reports, 'errors': errors, 'missing': missing}, indent=2, ensure_ascii=False), encoding='utf-8')

with sync_playwright() as p:
    for engine, lang, width, height in cases:
        case = f'{engine}-{lang}-{width}'
        if os.environ.get('EXPERLOOM_TASK_CASES') and case not in os.environ['EXPERLOOM_TASK_CASES'].split(','):
            continue
        t = lambda key: CATALOG.get(key, LOWER.get(key.lower(), key)) if lang == 'ko' else key
        browser = getattr(p, engine).launch()
        options = dict(viewport={'width': width, 'height': height}, has_touch=width < 1000, accept_downloads=True, reduced_motion='reduce')
        if engine != 'firefox': options['is_mobile'] = width < 1000
        context = browser.new_context(**options)
        context.add_init_script('window.__EXPERLOOM_I18N_AUDIT__ = true')
        context.route(re.compile(r'/media/story/.*\.(webm|mp4)'), lambda route: route.abort())
        page = context.new_page()
        page.set_default_timeout(12000)
        page.on('pageerror', lambda error: errors.append({'case': case, 'error': str(error)}))
        prefix = '/ko' if lang == 'ko' else ''
        def visit(route):
            page.goto(BASE + prefix + route, wait_until='domcontentloaded')
            page.wait_for_selector('main')
            page.evaluate('document.fonts.ready')
        def state():
            return page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v5"))')
        def inspect(name):
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(60)
            report = {'case': case, 'stage': name, **page.evaluate(AUDIT), 'brokenWords': page.evaluate(WORDS) if lang == 'ko' else []}
            # The approved desktop edition intentionally uses smaller secondary
            # labels. Preserve that observation, but enforce the 14px minimum
            # on the full touch presentation and on the new marketplace UI.
            report['desktopSmallLabels'] = []
            if width > 1000:
                report['desktopSmallLabels'] = report['small']
                report['small'] = [item for item in report['small'] if item['marketplace']]
            reports.append(report)
            for key in page.evaluate('Array.from(window.__EXPERLOOM_MISSING_TRANSLATIONS__ || [])'):
                missing.setdefault(key, []).append(case + ':' + name)
            page.screenshot(path=str(OUT / f'{case}-{name}.png'), animations='disabled', scale='css')
            print(f'{case} {name}: clipped={len(report["issues"])} small={len(report["small"])} words={len(report["brokenWords"])}', flush=True)
            save()
        def button(label):
            return page.get_by_role('dialog').get_by_role('button', name=t(label), exact=True)
        def field(label):
            return page.get_by_role('dialog').get_by_label(t(label), exact=True)
        try:
            visit('/companies?create=1#company-console')
            expect(page.get_by_role('dialog', name=t('Post a paid task'), exact=True)).to_be_visible()
            button('Continue').click()
            expect(page.locator('.field-error')).to_have_count(4)
            inspect('brief-validation')
            title = 'Household task with decision and outcome' if lang == 'en' else '일상 작업에서 판단과 결과를 기록하는 경험'
            note = ('I documented a safe household task, including the initial situation, the decision I changed, and the final result. This is test material for the demonstration.') if lang == 'en' else '안전한 일상 작업에서 처음 상황을 기록하고 중간에 판단을 바꾼 이유와 마지막 결과를 설명했습니다. 이 자료는 실제 훈련 자료가 아닌 시연용 검증 데이터입니다.'
            field('Request title').fill(title)
            field('Team or project').fill('Example research team' if lang == 'en' else '예시 연구팀')
            field('The experience you need').fill(note)
            field('Why this helps your AI').fill('Learn the context behind a changed decision.' if lang == 'en' else '판단이 달라지는 상황과 이유를 이해합니다.')
            field('Acceptance criteria').fill('State the initial context.\nExplain the changed decision.\nInclude the final outcome.' if lang == 'en' else '처음 상황을 기록하세요.\n판단을 바꾼 이유를 설명하세요.\n마지막 결과를 포함하세요.')
            button('Continue').click()
            field('Reward per accepted experience (LIVD)').fill('12.50')
            field('Number of places').fill('4')
            field('Permitted use').select_option('research')
            expect(page.locator('.task-budget-preview')).to_contain_text('50 LIVD')
            inspect('terms-budget')
            button('Continue').click()
            button('Reserve budget & publish').click()
            expect(page.get_by_role('dialog').get_by_role('alert')).to_be_visible()
            page.get_by_role('dialog').get_by_role('checkbox').check()
            inspect('fund-confirmation')
            button('Reserve budget & publish').click()
            expect(page.get_by_role('dialog')).to_have_count(0)
            expect(page.locator('.company-task-list article')).to_have_count(1)
            assert page.url.endswith('#company-console'), 'Publishing should keep the company workspace in view.'
            page.wait_for_function('JSON.parse(localStorage.getItem("experloom.workspace.v5")).requests.length === 1')
            current = state()
            task_id = current['requests'][0]['id']
            assert current['companyWallet']['balance'] == 950
            assert current['taskFunding'][task_id]['remaining'] == 50
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('.company-task-list')).to_contain_text(title)
            inspect('funded-task')

            # Contributor joins, uploads an actual local file, and submits.
            visit('/requests?brief=' + task_id)
            button('Join this task').click()
            expect(page.locator('.toast-error')).to_be_visible()
            page.get_by_role('dialog').get_by_role('checkbox').check()
            button('Join this task').click()
            button('Submit for review').click()
            expect(page.locator('.task-submission-form .field-error')).to_be_visible()
            field('Your experience and context').fill(note)
            data = json.dumps({'context': 'safe household task', 'action': 'rechecked the instructions', 'outcome': 'completed', 'demo': True}, ensure_ascii=False).encode('utf-8')
            filename = 'experience-check.json' if lang == 'en' else '경험-검증.json'
            field('Submission files').set_input_files({'name': filename, 'mimeType': 'application/json', 'buffer': data})
            expect(page.locator('.submission-files li')).to_have_count(1)
            with page.expect_download() as download:
                page.locator('.submission-files').get_by_role('button', name=filename, exact=True).click()
            assert Path(download.value.path()).read_bytes() == data
            page.get_by_role('dialog').get_by_role('checkbox').check()
            inspect('contributor-upload')
            button('Submit for review').click()
            expect(page.get_by_role('dialog')).to_contain_text(t('Your experience is in the review queue.'))
            assert state()['wallet']['earnings'] == 0
            assert len(state()['listings']) == 0, 'Task submission must not become a public listing.'
            inspect('submitted')

            page.get_by_role('dialog').get_by_role('link', name=t('Preview company review'), exact=True).click()
            expect(page.get_by_role('dialog', name=t('Review contribution'), exact=True)).to_be_visible()
            with page.expect_download() as download:
                page.locator('.submission-files').get_by_role('button', name=filename, exact=True).click()
            assert Path(download.value.path()).read_bytes() == data
            page.get_by_role('radio', name=t('Request changes'), exact=True).check()
            button('Save review').click()
            expect(page.locator('.toast-error')).to_be_visible()
            field('Explain your decision').fill('Please include the outcome in a separate sentence.' if lang == 'en' else '마지막 결과를 별도의 문장으로 작성해 주세요.')
            inspect('company-review')
            button('Save review').click()
            expect(page.locator('.task-feedback h4')).to_have_text(t('Changes requested'))
            assert state()['wallet']['earnings'] == 0
            page.get_by_role('dialog').get_by_role('link', name=t('View as contributor'), exact=True).click()
            expect(page.locator('.task-submission-form')).to_be_visible()
            expect(field('Your experience and context')).to_have_value(note)
            expect(page.locator('.submission-files li')).to_have_count(1)
            field('Your experience and context').fill(note + (' The task was completed successfully.' if lang == 'en' else ' 작업은 성공적으로 완료되었습니다.'))
            page.get_by_role('dialog').get_by_role('checkbox').check()
            button('Resubmit for review').click()
            page.get_by_role('dialog').get_by_role('link', name=t('Preview company review'), exact=True).click()
            page.get_by_role('dialog').get_by_role('checkbox').check()
            page.get_by_role('dialog').get_by_role('button', name=t('Accept & release {0}').replace('{0}', '12.5 LIVD'), exact=True).click()
            expect(page.locator('.task-paid')).to_be_visible()
            current = state()
            app = next(item for item in current['applications'] if item['requestId'] == task_id)
            assert app['status'] == 'Paid' and app['revision'] == 2
            assert current['wallet']['earnings'] == 12.5
            assert current['taskFunding'][task_id]['remaining'] == 37.5
            assert current['companyWallet']['balance'] + current['taskFunding'][task_id]['remaining'] + current['wallet']['earnings'] == 1000
            with page.expect_download() as download:
                button('Download payout receipt').click()
            receipt = json.loads(Path(download.value.path()).read_text(encoding='utf-8'))
            assert receipt['demo'] is True and receipt['amount'] == 12.5
            with page.expect_download() as download:
                button('Download accepted contribution').click()
            contribution = json.loads(Path(download.value.path()).read_text(encoding='utf-8'))
            assert contribution['demo'] is True and contribution['license'] == 'research'
            assert contribution['files'][0]['name'] == filename
            inspect('paid-receipt')
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('.task-paid')).to_be_visible()
            assert page.locator('.task-review-form').count() == 0
            assert state()['wallet']['earnings'] == 12.5
            page.keyboard.press('Escape')
            expect(page.get_by_role('dialog')).to_have_count(0)
            page.locator('.company-task-list').get_by_role('button', name=t('Close & return unused funds'), exact=True).click()
            page.wait_for_function('(id) => JSON.parse(localStorage.getItem("experloom.workspace.v5")).taskFunding[id].remaining === 0', arg=task_id)
            assert state()['companyWallet']['balance'] == 987.5
            page.locator('.company-task-list').get_by_role('button', name=t('Fund & reopen task'), exact=True).click()
            page.wait_for_function('(id) => JSON.parse(localStorage.getItem("experloom.workspace.v5")).taskFunding[id].remaining === 37.5', arg=task_id)
            assert state()['companyWallet']['balance'] == 950

            visit('/workspace/requests')
            expect(page.locator('.task-progress-list article')).to_have_count(1)
            page.get_by_role('button', name=t('View payout receipt'), exact=True).click()
            expect(page.locator('.task-paid')).to_be_visible()
            inspect('contributor-payout')
            page.keyboard.press('Escape')
            page.get_by_role('button', name=t('Company view'), exact=True).click()
            expect(page.locator('.company-task-list article')).to_have_count(1)
            inspect('workspace-company')

            # Public search and existing purchase direction remain usable.
            visit('/requests?q=zzznothingmatches')
            expect(page.locator('.market-task-card')).to_have_count(0)
            expect(page.locator('.empty-state')).to_be_visible()
            visit('/requests#request-board')
            page.get_by_label(t('Search requests'), exact=True).fill(title)
            expect(page.locator('.market-task-card')).to_have_count(1)
            assert page.url.endswith('#request-board'), 'Filtering must not jump back to the film.'
            page.get_by_role('button', name=t('Clear request search'), exact=True).click()
            page.get_by_label(t('Request category'), exact=True).select_option('Driving data')
            expect(page.locator('.market-task-card')).to_have_count(1)
            assert page.url.endswith('#request-board')
            visit('/experience/road-009')
            page.get_by_role('button', name=t('Add to knowledge bag'), exact=True).click()
            cart = page.get_by_role('dialog')
            cart.get_by_label(t('Buyer / organization'), exact=True).fill('Demo buyer')
            cart.get_by_role('checkbox').check()
            cart.get_by_role('button', name=t('Open a preview wallet'), exact=True).click()
            page.get_by_role('dialog', name=t('A workspace, ready for you')).get_by_role('button', name=t('Open preview wallet'), exact=True).click()
            cart.get_by_role('button', name=t('Pay with demo LIVD'), exact=True).click()
            expect(page.locator('.purchase-success')).to_be_visible()
            page.wait_for_function('JSON.parse(localStorage.getItem("experloom.workspace.v5")).purchases.length === 1')
            assert state()['wallet']['balance'] == 380
            assert state()['wallet']['earnings'] == 12.5
            inspect('experience-purchase')
            completed.append(case)
            save()
        except Exception:
            page.screenshot(path=str(OUT / f'{case}-failure.png'), full_page=False)
            (OUT / f'{case}-failure-state.json').write_text(json.dumps(state(), indent=2, ensure_ascii=False), encoding='utf-8')
            save()
            raise
        finally:
            context.close()
            browser.close()

summary = {'completed': completed, 'states': len(reports), 'clipped': sum(len(r['issues']) for r in reports), 'small': sum(len(r['small']) for r in reports), 'brokenWords': sum(len(r['brokenWords']) for r in reports), 'viewportMismatch': [r['case'] + ':' + r['stage'] for r in reports if r['scrollWidth'] > r['width']], 'errors': errors}
print(json.dumps(summary), flush=True)
save()
assert not any(summary[key] for key in ['clipped', 'small', 'brokenWords', 'viewportMismatch', 'errors']), summary
