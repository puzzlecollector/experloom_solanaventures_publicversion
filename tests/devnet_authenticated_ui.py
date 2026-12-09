"""Real account interactions and populated mobile/tablet layouts on devnet."""
import ast
import hashlib
import json
import os
import re
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'https://devnet.experloom-v5.pages.dev').rstrip('/')
PRIVATE = ROOT / '.local/devnet/browser-tests' / hashlib.sha256(BASE.encode()).hexdigest()[:10]
OUT = ROOT / 'test-results/devnet/authenticated-ui'
OUT.mkdir(parents=True, exist_ok=True)
journey = json.loads((PRIVATE / 'journeys.json').read_text(encoding='utf-8'))
dictionary = {}
for name in ['ko','marketplace.ko','live.ko']:
    dictionary.update(json.loads((ROOT / ('src/i18n/' + name + '.json')).read_text(encoding='utf-8')))
def tr(value): return dictionary.get(value, value)
def constant(file, name):
    tree = ast.parse((ROOT / 'tests' / file).read_text(encoding='utf-8'))
    return next(ast.literal_eval(node.value) for node in tree.body if isinstance(node,ast.Assign) and any(isinstance(target,ast.Name) and target.id == name for target in node.targets))
AUDIT = constant('mobile_readability_audit.py','AUDIT')
WORDS = constant('korean_flows.py','WORDS')
report = {'base':BASE,'checks':[],'screens':[],'browserErrors':[]}

with sync_playwright() as p:
    browser = p.chromium.launch()
    contexts, pages = {}, {}
    for role, width, height in [('contributor',440,956),('company',820,1180),('broker',320,844)]:
        context = browser.new_context(storage_state=str(PRIVATE / (role+'.json')), viewport={'width':width,'height':height}, is_mobile=True, has_touch=True, reduced_motion='reduce', accept_downloads=True)
        context.route(re.compile(r'/media/.*\.(mp4|webm)'), lambda route: route.abort())
        page = context.new_page(); page.set_default_timeout(30000)
        page.on('pageerror',lambda error:report['browserErrors'].append(str(error)))
        contexts[role], pages[role] = context, page
    def snapshot(role):
        return pages[role].evaluate("async()=>{const r=await fetch('/api/state');if(!r.ok)throw new Error('State '+r.status);return r.json()}")
    def wait_state(role, expression):
        deadline = time.monotonic() + 150
        while time.monotonic() < deadline:
            if pages[role].evaluate("async()=>{const d=await(await fetch('/api/state')).json();return " + expression + "}"): return
            pages[role].wait_for_timeout(2500)
        raise AssertionError('Timed out: '+expression)
    def visit(role, route):
        page = pages[role]
        target = BASE + '/ko' + route
        if page.url == target: page.reload(wait_until='domcontentloaded')
        else: page.goto(target,wait_until='domcontentloaded')
        page.wait_for_selector('h1'); page.evaluate('document.fonts.ready')
        if page.locator('.live-notice').count():
            expect(page.locator('.live-notice').first).not_to_contain_text(tr('Connecting to the shared marketplace…'),timeout=45000)
        page.wait_for_timeout(300)
        return page
    def check(name):
        report['checks'].append(name); print('PASS '+name,flush=True)
    def audit(role,label):
        page=pages[role]; page.evaluate('document.fonts.ready')
        data=page.evaluate(AUDIT); words=page.evaluate(WORDS)
        record={'role':role,'screen':label,'width':page.viewport_size['width'],**data,'brokenWords':words}
        report['screens'].append(record)
        page.screenshot(path=str(OUT/(role+'-'+label+'.png')),scale='css')
        assert not data['issues'] and not data['small'] and not words and data['scrollWidth']<=page.viewport_size['width']+1, record
    try:
        # Test a real logged-in draft, including a newly supported structured format.
        page=visit('contributor','/contribute#contribution-studio')
        note='합성 테스트 경험입니다. 셔츠를 개다가 소매가 끼어서 힘을 더 주지 않고 먼저 펼친 뒤 다시 정리했습니다. 그 결과 옷감이 구겨지지 않았습니다.'
        page.get_by_label(tr('Your experience'),exact=True).fill(note)
        page.get_by_label(tr('Upload experience files'),exact=True).set_input_files({'name':'경험.jsonl','mimeType':'application/x-ndjson','buffer':b'{"synthetic":true,"action":"retry safely"}\n'})
        expect(page.locator('.uploaded-files strong')).to_have_text('경험.jsonl',timeout=60000)
        page.wait_for_timeout(650)
        file_id=page.evaluate("address=>JSON.parse(localStorage.getItem('experloom.devnet.ui.'+address)).draft.files[0].id",journey['addresses']['contributor'])
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_label(tr('Your experience'),exact=True)).to_have_value(note)
        expect(page.locator('.uploaded-files strong')).to_have_text('경험.jsonl')
        page.get_by_label(tr('Your experience'),exact=True).scroll_into_view_if_needed()
        audit('contributor','restored-draft')
        page.locator('.uploaded-files button').click()
        expect(page.locator('.uploaded-files')).to_have_count(0,timeout=45000)
        assert contexts['contributor'].request.get(BASE+'/api/files/'+file_id).status==404
        page.get_by_label(tr('Your experience'),exact=True).fill('')
        page.wait_for_timeout(500)
        check('korean-jsonl-upload-cold-draft-recovery-and-real-unpin')

        # Saved items, search and filters operate on live catalog records.
        page=visit('contributor','/explore#knowledge-market')
        search=page.get_by_label(tr('Search experiences'),exact=True)
        search.fill('no-result-qa-987654')
        expect(page.locator('.knowledge-row')).to_have_count(0)
        search.fill('')
        page.get_by_role('button',name=tr('Filters'),exact=True).click()
        page.get_by_label(tr('Data format'),exact=True).select_option('Audio')
        expect(page.locator('.knowledge-row')).to_have_count(1)
        page.get_by_label(tr('Maximum listed price (LIVD)'),exact=True).fill('1')
        expect(page.locator('.knowledge-row')).to_have_count(0)
        page.get_by_role('button',name=tr('Reset filters'),exact=True).click()
        row=page.locator('.knowledge-row').filter(has=page.locator('a[href="/ko/experience/road-009"]')).first
        save=row.locator('.knowledge-save')
        if save.get_attribute('aria-pressed')=='false':save.click()
        expect(save).to_have_attribute('aria-pressed','true')
        page=visit('contributor','/workspace/saved')
        expect(page.locator('a[href="/ko/experience/road-009"]').first).to_be_visible()
        audit('contributor','saved-catalog')
        check('live-search-format-price-filter-and-saved-item-persistence')

        # Listing availability is shared; a pause cannot just hide a local card.
        page=visit('contributor','/workspace/contributions')
        card=page.locator('.live-library-card').filter(has_text='QA robot correction '+journey['run'])
        current=next(item for item in snapshot('contributor')['experiences'] if item['id']==journey['assetId'])
        if current['paused']:
            card.get_by_role('button',name=tr('Resume listing'),exact=True).click()
            expect(card.get_by_role('button',name=tr('Pause listing'),exact=True)).to_be_visible()
        broker_catalog=contexts['broker'].request.get(BASE+'/api/state').json()
        assert not next(item for item in broker_catalog['experiences'] if item['id']==journey['assetId'])['paused']
        card.get_by_role('button',name=tr('Pause listing'),exact=True).click()
        expect(card.get_by_role('button',name=tr('Resume listing'),exact=True)).to_be_visible()
        anonymous=browser.new_context()
        assert next(item for item in anonymous.request.get(BASE+'/api/state').json()['experiences'] if item['id']==journey['assetId'])['paused']
        anonymous.close()
        audit('contributor','owned-files-and-pause')
        check('pause-and-resume-listing-shared-in-backend')

        for role in pages:
            for route,label in [('/workspace','overview'),('/workspace/ownership','ownership'),('/workspace/library','licensed-library'),('/workspace/settings','settings')]:
                page=visit(role,route)
                audit(role,label)
            if role=='company':
                with page.expect_download() as downloaded:page.get_by_role('button',name=tr('Export workspace records'),exact=True).click()
                exported=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8'))
                assert exported['workspace']['address']==journey['addresses'][role]
                raw=json.dumps(exported)
                assert all(value not in raw for value in ['"seed"','"privateKey"','PINATA_JWT','FILE_ENCRYPTION_KEY','SOLANA_PAYER_SEED'])
                check('workspace-export-excludes-wallet-and-provider-secrets')
            page.locator('.notification-trigger').click()
            modal=page.get_by_role('dialog')
            expect(modal.locator('.notification-list article').first).to_be_visible()
            wait_state(role,'d.state.notifications.every(n=>n.read)')
            audit(role,'notifications')
            modal.get_by_role('button',name=tr('Close dialog'),exact=True).click()
        check('real-notifications-mark-read-and-populated-phone-tablet-layouts')

        # A fresh join can be withdrawn and rejoined without a duplicate record.
        page=visit('broker','/requests?brief=req-voice')
        modal=page.get_by_role('dialog')
        if modal.get_by_role('button',name=tr('Join this task'),exact=True).count():
            modal.get_by_role('checkbox').check()
            modal.get_by_role('button',name=tr('Join this task'),exact=True).click()
        expect(modal.locator('.task-submission-form')).to_be_visible()
        audit('broker','task-join')
        modal.get_by_role('button',name=tr('Leave this task'),exact=True).click()
        expect(modal.get_by_role('button',name=tr('Join this task'),exact=True)).to_be_visible()
        first=next(app for app in snapshot('broker')['state']['applications'] if app['requestId']=='req-voice')
        assert first['status']=='Withdrawn'
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button',name=tr('Join this task'),exact=True).click()
        expect(modal.locator('.task-submission-form')).to_be_visible()
        second=next(app for app in snapshot('broker')['state']['applications'] if app['requestId']=='req-voice')
        assert second['id']==first['id'] and second['status']=='Interested'
        modal.get_by_role('button',name=tr('Leave this task'),exact=True).click()
        expect(modal.get_by_role('button',name=tr('Join this task'),exact=True)).to_be_visible()
        check('korean-task-join-withdraw-and-rejoin-no-duplicate')

        # Cold company form must prefill the profile after remote state loads.
        page=visit('company','/companies?create=1#company-console')
        modal=page.get_by_role('dialog')
        expect(modal.get_by_label(tr('Team or project'),exact=True)).to_have_value('QA Model Lab')
        audit('company','company-form-prefill')
        modal.get_by_role('button',name=tr('Close dialog'),exact=True).click()
        page=visit('company','/companies?review='+journey['applicationId']+'#company-console')
        expect(page.locator('.task-paid')).to_be_visible()
        audit('company','paid-submission')
        check('korean-company-prefill-and-paid-review')
        assert not report['browserErrors'],report['browserErrors']
    except Exception as error:
        report['failure']=str(error)[:3000]
        for role,page in pages.items():
            if page.url.startswith(BASE):page.screenshot(path=str(OUT/(role+'-failure.png')),scale='css')
        raise
    finally:
        for role,context in contexts.items():context.storage_state(path=str(PRIVATE/(role+'.json')),indexed_db=True)
        (OUT/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
        browser.close()
