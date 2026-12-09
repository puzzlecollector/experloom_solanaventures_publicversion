"""Real browser journeys against deployed Pages + D1 + IPFS + Solana devnet.

No API/RPC/storage mocks. Cinematic movies are skipped only in this workflow
suite; a separate media suite checks playback. Private browser wallets/cookies
are saved exclusively inside ignored .local/ for safe retries.
"""
import hashlib
import json
import os
import re
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('EXPERLOOM_TEST_URL', 'https://devnet.experloom-v5.pages.dev').rstrip('/')
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-results/devnet/live'
PRIVATE = ROOT / '.local/devnet/browser-tests' / hashlib.sha256(BASE.encode()).hexdigest()[:10]
OUT.mkdir(parents=True, exist_ok=True)
PRIVATE.mkdir(parents=True, exist_ok=True)
JOURNAL = PRIVATE / 'journeys.json'
report = json.loads(JOURNAL.read_text(encoding='utf-8')) if JOURNAL.exists() else {'base': BASE, 'run': str(int(time.time())), 'completed': [], 'addresses': {}, 'signatures': [], 'browserErrors': []}
SOURCE = json.dumps({'synthetic': True, 'context': 'A robot gripper loses its hold on a folded shirt.', 'action': 'Release the fabric, align the edges, and retry at lower speed.', 'outcome': 'The shirt is folded safely.', 'reflection': 'Repositioning works better than increasing force.'}, indent=2).encode()
NOTE = 'Synthetic QA experience: a shirt caught during folding, so I released the fabric, aligned the edges, and restarted slowly. The final result was a clean fold with less force.'

def save():
    JOURNAL.write_text(json.dumps(report, indent=2), encoding='utf-8')
    (OUT / 'results.json').write_text(json.dumps(report, indent=2), encoding='utf-8')

with sync_playwright() as p:
    browser = p.chromium.launch()
    contexts, pages = {}, {}
    for role in ['contributor', 'company', 'broker']:
        state_file = PRIVATE / (role + '.json')
        context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce', accept_downloads=True,
            **({'storage_state': str(state_file)} if state_file.exists() else {}))
        context.route(re.compile(r'/media/.*\.(mp4|webm)'), lambda route: route.abort())
        page = context.new_page()
        page.set_default_timeout(25000)
        page.on('pageerror', lambda error, role=role: report['browserErrors'].append({'role': role, 'error': str(error)}))
        contexts[role], pages[role] = context, page

    def visit(role, route):
        page = pages[role]
        target = BASE + route
        if page.url == target:
            page.reload(wait_until='domcontentloaded')
        else:
            page.goto(target, wait_until='domcontentloaded')
        page.wait_for_selector('main')
        page.wait_for_function("async () => (await (await fetch('/api/health')).json()).ok", timeout=45000)
        page.wait_for_timeout(800)
        return page

    def snapshot(role):
        return pages[role].evaluate("async () => { const r=await fetch('/api/state'); if(!r.ok) throw new Error('State failed '+r.status); return r.json() }")

    def persist():
        for role, context in contexts.items():
            context.storage_state(path=str(PRIVATE / (role + '.json')), indexed_db=True)
        save()

    def stage(name, action):
        if name in report['completed']:
            print('RESUME ' + name, flush=True)
            return
        print('START ' + name, flush=True)
        try:
            action()
            report['completed'].append(name)
            report.pop('failure', None)
            persist()
            print('PASS ' + name, flush=True)
        except Exception as error:
            report['failure'] = {'stage': name, 'error': str(error)[:2000]}
            for role, page in pages.items():
                if page.url.startswith(BASE): page.screenshot(path=str(OUT / (role + '-failure.png')))
            persist()
            raise

    def wait_state(role, expression, timeout=120000):
        deadline = time.monotonic() + timeout / 1000
        while time.monotonic() < deadline:
            if pages[role].evaluate("async () => { const r=await fetch('/api/state'); if(!r.ok)return false; const data=await r.json(); return " + expression + " }"):
                return
            pages[role].wait_for_timeout(2500)
        raise AssertionError('Timed out waiting for server state: ' + expression)

    def open_wallet(role):
        page = visit(role, '/workspace')
        page.get_by_role('button', name='Manage test wallet', exact=True).first.click()
        return page.get_by_role('dialog').last

    def authenticate():
        for role in pages:
            modal = open_wallet(role)
            if not snapshot(role)['state']['address']:
                modal.get_by_role('button', name='Contributor' if role == 'contributor' else 'AI team', exact=False).click()
                expect(modal.locator('.live-wallet-identity code')).to_be_visible(timeout=45000)
            data = snapshot(role)
            report['addresses'][role] = data['state']['address']
            assert data['state']['accountKind'] == 'demo'
            assert any(cookie['httpOnly'] and cookie['secure'] and cookie['sameSite'] == 'Lax' for cookie in contexts[role].cookies())
            modal.get_by_role('button', name='Close dialog', exact=True).click()
            page = visit(role, '/workspace/settings')
            page.get_by_label('Display name', exact=True).fill({'contributor':'QA Human Contributor','company':'QA AI Research Team','broker':'QA Data Broker'}[role])
            page.get_by_label('Organization / project', exact=True).fill({'contributor':'Independent test contributor','company':'QA Model Lab','broker':'QA Data Brokerage'}[role])
            page.get_by_role('button', name='Save profile', exact=True).click()
            expect(page.locator('.toast')).to_contain_text('updated', timeout=15000)
        assert len(set(report['addresses'].values())) == 3
    stage('three-independent-wallet-accounts-and-profiles', authenticate)
    for role in pages: visit(role, '/workspace')

    def fund_buyers():
        for role in ['company','broker']:
            modal = open_wallet(role)
            modal.get_by_role('button', name='Get 1,000 test LIVD', exact=True).click()
            wait_state(role, 'data.state.wallet.balance >= 1000')
            expect(modal.locator('.live-working')).to_have_count(0, timeout=120000)
            data = snapshot(role)
            receipt = next(item['receipt'] for item in data['state']['transactions'] if item['type'] == 'faucet')
            report['signatures'].append({'kind':'faucet','role':role,'signature':receipt['signature']})
            page = pages[role]
            page.reload(wait_until='domcontentloaded')
            assert snapshot(role)['state']['wallet']['balance'] == 1000
    stage('real-devnet-faucets-and-refresh', fund_buyers)

    def publish():
        if report.get('assetId'):
            assert any(item['id'] == report['assetId'] for item in snapshot('contributor')['experiences'])
            assert contexts['company'].request.get(BASE + '/api/files/' + report['sourceId']).status in [403,404]
            anonymous = browser.new_context()
            assert anonymous.request.get(BASE + '/api/files/' + report['sourceId']).status == 401
            anonymous.close()
            return
        page = visit('contributor', '/contribute#contribution-studio')
        page.get_by_role('button', name='Continue', exact=True).click()
        expect(page.locator('.field-error')).to_be_visible()
        page.get_by_role('button', name='Try a sample experience', exact=False).click()
        page.locator('input[type=file]').set_input_files({'name':'qa-robot-experience.json','mimeType':'application/json','buffer':SOURCE})
        expect(page.get_by_text('qa-robot-experience.json', exact=True)).to_be_visible(timeout=60000)
        page.get_by_role('button', name='Continue', exact=True).click()
        page.get_by_label('Give it a name', exact=True).fill('QA robot correction ' + report['run'])
        page.get_by_role('button', name='Continue', exact=True).click()
        page.get_by_label('Base price (LIVD)', exact=True).fill('12.50')
        for checkbox in page.locator('.checkbox-row input[type=checkbox]').all(): checkbox.check()
        page.get_by_role('button', name='Continue', exact=True).click()
        page.locator('.checkbox-row input[type=checkbox]').check()
        page.get_by_role('button', name='Publish experience', exact=True).click()
        expect(page.locator('.publish-success')).to_be_visible(timeout=90000)
        data = snapshot('contributor')
        asset = next(item for item in data['state']['listings'] if item['title'] == 'QA robot correction ' + report['run'])
        report['assetId'] = asset['id']
        report['sourceId'] = next(file['id'] for file in asset['files'] if file['name'] == 'qa-robot-experience.json')
        report['sourceHash'] = hashlib.sha256(SOURCE).hexdigest()
        assert asset['contentReference'].startswith('baf') and len(asset['files']) == 2
        assert asset['ownerAddress'] == report['addresses']['contributor']
        denied = contexts['company'].request.get(BASE + '/api/files/' + report['sourceId'])
        assert denied.status in [403,404], denied.status
        anonymous = browser.new_context()
        assert anonymous.request.get(BASE + '/api/files/' + report['sourceId']).status == 401
        anonymous.close()
        page.screenshot(path=str(OUT / 'contributor-published.png'))
    stage('contributor-real-upload-publish-and-private-access', publish)

    def purchase(role, asset_id, scope, expected):
        page = visit(role, '/experience/' + asset_id)
        page.get_by_role('button', name='Add to knowledge bag', exact=True).click()
        modal = page.get_by_role('dialog')
        modal.locator('select').select_option(scope)
        modal.get_by_label('Licensee / organization', exact=True).fill('QA ' + role)
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name=re.compile('^Pay .+ on devnet$')).click()
        expect(modal.locator('.live-checkout-success')).to_be_visible(timeout=120000)
        data = snapshot(role)
        receipt = next(item for item in data['state']['purchases'] if any(line['datasetId'] == asset_id and line['license'] == scope for line in item['items']))
        assert receipt['total'] == expected, receipt['total']
        report['signatures'].append({'kind':'purchase','role':role,'signature':receipt['signature'],'scope':scope})
        with page.expect_download() as downloaded: modal.get_by_role('button', name='Download receipt', exact=True).click()
        saved = json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8'))
        assert saved['signature'] == receipt['signature']
        modal.get_by_role('link', name='Open your files', exact=True).click()
        card = page.locator('.live-library-card').filter(has_text='QA robot correction ' + report['run'])
        file = card.locator('li').filter(has_text='qa-robot-experience.json')
        with page.expect_download(timeout=60000) as downloaded: file.get_by_role('button', name='Download file', exact=True).click()
        assert Path(downloaded.value.path()).read_bytes() == SOURCE
        page.screenshot(path=str(OUT / (role + '-licensed-library.png')))

    def research_purchase():
        purchase('company', report['assetId'], 'research', 12.5)
        assert snapshot('contributor')['state']['wallet']['balance'] == 12.5
        assert snapshot('company')['state']['wallet']['balance'] == 987.5
        duplicate = contexts['company'].request.post(BASE + '/api/operations', headers={'X-Experloom-Client':'1','Origin':BASE,'Idempotency-Key':'duplicate-' + report['run']}, data={'kind':'purchase','items':[{'datasetId':report['assetId'],'license':'research'}],'organization':'QA lab','accepted':True})
        assert duplicate.status == 409
    stage('ai-company-purchase-download-and-duplicate-protection', research_purchase)

    def exclusive_purchase():
        purchase('broker', report['assetId'], 'ownership', 50)
        assert snapshot('broker')['state']['knowledgeOwners'][report['assetId']] == report['addresses']['broker']
        assert contexts['contributor'].request.get(BASE + '/api/files/' + report['sourceId']).status in [403,404]
        assert contexts['company'].request.get(BASE + '/api/files/' + report['sourceId']).body() == SOURCE
        assert snapshot('contributor')['state']['wallet']['balance'] == 62.5
    stage('data-broker-ownership-and-existing-license-survival', exclusive_purchase)

    def create_task():
        page = visit('company', '/companies?create=1#company-console')
        modal = page.get_by_role('dialog', name='Post a paid task', exact=True)
        modal.get_by_label('Team or project', exact=True).fill('QA Model Lab')
        modal.get_by_role('button', name='Continue', exact=True).click()
        expect(modal.locator('.field-error')).to_have_count(3)
        modal.get_by_label('Request title', exact=True).fill('QA household corrections ' + report['run'])
        modal.get_by_label('Team or project', exact=True).fill('QA Model Lab')
        modal.get_by_label('The experience you need', exact=True).fill(NOTE)
        modal.get_by_label('Why this helps your AI', exact=True).fill('Learn what causes people to revise an action.')
        modal.get_by_label('Acceptance criteria', exact=True).fill('Describe the situation.\nExplain the changed action.\nDocument the resulting outcome.')
        modal.get_by_role('button', name='Continue', exact=True).click()
        modal.get_by_label('Reward per accepted experience (LIVD)', exact=True).fill('12.50')
        modal.get_by_label('Number of places', exact=True).fill('4')
        modal.get_by_role('button', name='Continue', exact=True).click()
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Reserve budget & publish', exact=True).click()
        expect(modal).to_have_count(0, timeout=120000)
        data = snapshot('company')
        task = next(task for task in data['state']['requests'] if task['title'] == 'QA household corrections ' + report['run'])
        report['taskId'] = task['id']
        assert data['state']['taskFunding'][task['id']]['remaining'] == 50
        assert data['state']['wallet']['balance'] == 937.5
        report['signatures'].append({'kind':'fund-task','signature':task['fundingSignature']})
    stage('company-creates-and-funds-task', create_task)

    def submit_task():
        page = visit('contributor','/requests?brief=' + report['taskId'])
        modal = page.get_by_role('dialog')
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Join this task', exact=True).click()
        expect(modal.locator('.task-submission-form')).to_be_visible()
        modal.get_by_label('Your experience and context', exact=True).fill(NOTE)
        modal.get_by_label('Submission files', exact=True).set_input_files({'name':'qa-task-source.json','mimeType':'application/json','buffer':SOURCE})
        expect(modal.locator('.submission-files li')).to_have_count(1, timeout=60000)
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Submit for review', exact=True).click()
        expect(modal).to_contain_text('Your experience is in the review queue.', timeout=90000)
        app = next(app for app in snapshot('contributor')['state']['applications'] if app['requestId'] == report['taskId'])
        report['applicationId'] = app['id']
        report['submissionCid'] = next(file['cid'] for file in app['files'] if file['purpose'] == 'submission-manifest')
        assert app['revision'] == 1 and len(app['files']) == 2
        for file in app['files']:
            assert contexts['broker'].request.get(BASE + '/api/files/' + file['id']).status in [403,404]
    stage('contributor-task-submission-and-reviewer-access', submit_task)

    def revision():
        page = visit('company', '/companies?review=' + report['applicationId'] + '#company-console')
        modal = page.get_by_role('dialog', name='Review contribution', exact=True)
        with page.expect_download(timeout=60000) as downloaded: modal.get_by_role('button', name='qa-task-source.json', exact=True).click()
        assert Path(downloaded.value.path()).read_bytes() == SOURCE
        modal.get_by_role('radio', name='Request changes', exact=True).check()
        modal.get_by_label('Explain your decision', exact=True).fill('Please describe the final outcome in a separate sentence.')
        modal.get_by_role('button', name='Save review', exact=True).click()
        expect(modal.locator('.task-feedback')).to_contain_text('Changes requested')
        page = visit('contributor', '/requests?brief=' + report['taskId'])
        modal = page.get_by_role('dialog')
        modal.get_by_label('Your experience and context', exact=True).fill(NOTE + ' The final outcome was a clean, flat fold.')
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Resubmit for review', exact=True).click()
        expect(modal).to_contain_text('Your experience is in the review queue.', timeout=90000)
        app = next(app for app in snapshot('contributor')['state']['applications'] if app['id'] == report['applicationId'])
        assert app['revision'] == 2
        assert app['status'] == 'Submitted'
        assert next(file['cid'] for file in app['files'] if file['purpose'] == 'submission-manifest') != report['submissionCid']
    stage('review-request-changes-and-new-ipfs-revision', revision)

    def payout():
        page = visit('company', '/companies?review=' + report['applicationId'] + '#company-console')
        modal = page.get_by_role('dialog', name='Review contribution', exact=True)
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Accept & release 12.5 LIVD', exact=True).click()
        expect(modal.locator('.task-paid')).to_be_visible(timeout=120000)
        data = snapshot('company')
        app = next(app for app in data['state']['applications'] if app['id'] == report['applicationId'])
        assert app['status'] == 'Paid' and app['receipt']['total'] == 12.5
        assert data['state']['taskFunding'][report['taskId']]['remaining'] == 37.5
        assert snapshot('contributor')['state']['wallet']['balance'] == 75
        report['signatures'].append({'kind':'payout','signature':app['receipt']['signature']})
        with page.expect_download() as downloaded: modal.get_by_role('button', name='Download payout receipt', exact=True).click()
        assert json.loads(Path(downloaded.value.path()).read_text())['signature'] == app['receipt']['signature']
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.task-paid')).to_be_visible()
        assert page.locator('.task-review-form').count() == 0
    stage('actual-payout-and-idempotent-paid-state', payout)

    def refund():
        pending = [op for op in snapshot('company')['state']['operations'] if op['kind'] == 'refund-task' and op['status'] in ['prepared','submitted']]
        if pending:
            modal = open_wallet('company')
            modal.locator('.live-pending button').filter(has_text='refund-task').first.click()
            expect(modal.locator('.live-working')).to_have_count(0, timeout=120000)
        page = visit('company', '/companies#company-console')
        card = page.locator('.company-task-list article').filter(has_text='QA household corrections ' + report['run'])
        if snapshot('company')['state']['taskFunding'][report['taskId']]['remaining']:
            card.get_by_role('button', name='Close & return unused funds', exact=True).click()
        wait_state('company', 'data.state.taskFunding[' + json.dumps(report['taskId']) + '].remaining === 0')
        wait_state('company', 'data.state.wallet.balance === 975')
        card.get_by_role('button', name='Fund & reopen task', exact=True).click()
        wait_state('company', 'data.state.taskFunding[' + json.dumps(report['taskId']) + '].remaining === 37.5')
        wait_state('company', 'data.state.wallet.balance === 937.5')
        card.get_by_role('button', name='Close & return unused funds', exact=True).click()
        wait_state('company', 'data.state.taskFunding[' + json.dumps(report['taskId']) + '].remaining === 0')
        for tx in snapshot('company')['state']['transactions']:
            if tx['type'] == 'refund-task': report['signatures'].append({'kind':'refund-task','signature':tx['signature']})
    stage('unused-budget-refund-reopen-and-close', refund)

    def transfer():
        page = visit('broker', '/workspace/ownership')
        card = page.locator('.live-library-card').filter(has_text='QA robot correction ' + report['run'])
        card.get_by_role('button', name='Transfer defined rights', exact=True).click()
        modal = page.get_by_role('dialog')
        modal.get_by_label('Recipient Solana address', exact=True).fill(report['addresses']['contributor'])
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Confirm transfer', exact=True).click()
        expect(modal).to_have_count(0, timeout=120000)
        assert contexts['broker'].request.get(BASE + '/api/files/' + report['sourceId']).status in [403,404]
        assert contexts['contributor'].request.get(BASE + '/api/files/' + report['sourceId']).body() == SOURCE
        page = visit('contributor','/workspace/ownership')
        page.get_by_role('button', name='Send test LIVD', exact=True).click()
        modal = page.get_by_role('dialog')
        modal.get_by_label('Recipient Solana address', exact=True).fill(report['addresses']['broker'])
        modal.get_by_label('Amount in LIVD', exact=True).fill('5.25')
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Confirm transfer', exact=True).click()
        expect(modal).to_have_count(0, timeout=120000)
        assert snapshot('contributor')['state']['wallet']['balance'] == 69.75
        assert snapshot('broker')['state']['wallet']['balance'] == 955.25
        for role in ['broker','contributor']:
            for tx in snapshot(role)['state']['transactions']:
                if tx['type'] in ['transfer','transfer-rights']: report['signatures'].append({'kind':tx['type'],'signature':tx['signature']})
    stage('defined-rights-transfer-and-livd-wallet-transfer', transfer)

    assert not report['browserErrors'], report['browserErrors']
    persist()
    print(json.dumps({'completed': len(report['completed']), 'signatures': len(report['signatures']), 'browserErrors': report['browserErrors']}), flush=True)
    browser.close()
