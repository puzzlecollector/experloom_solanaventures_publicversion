"""Check insufficient funding, negative review paths, fold resize and deep links."""
from pathlib import Path
import json
import os
import re
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:4177').rstrip('/')
OUT = ROOT / 'test-results/task-marketplace/edges'
OUT.mkdir(parents=True, exist_ok=True)
checks, errors = [], []

with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={'width': 344, 'height': 882}, is_mobile=True, has_touch=True, reduced_motion='reduce')
    context.route(re.compile(r'/media/story/.*\.(webm|mp4)'), lambda route: route.abort())
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(12000)
    def visit(path):
        page.goto(BASE + path, wait_until='domcontentloaded')
        page.wait_for_selector('h1')
    def state():
        return page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v5"))')
    try:
        visit('/companies#company-console')
        page.locator('.company-template-grid > button').first.click()
        modal = page.get_by_role('dialog')
        expect(modal).to_be_visible()
        expect(modal.get_by_label('Request title', exact=True)).not_to_be_empty()
        modal.get_by_label('Team or project', exact=True).fill('Example buyer')
        modal.get_by_role('button', name='Continue', exact=True).click()
        modal.get_by_label('Reward per accepted experience (LIVD)', exact=True).fill('250')
        modal.get_by_label('Number of places', exact=True).fill('5')
        modal.get_by_role('button', name='Continue', exact=True).click()
        expect(modal.get_by_role('button', name='Reserve budget & publish', exact=True)).to_be_disabled()
        modal.get_by_role('button', name='Add demo company funds', exact=True).click()
        expect(modal.get_by_role('button', name='Reserve budget & publish', exact=True)).to_be_enabled()
        assert state()['companyWallet']['balance'] == 2000
        checks.append('Insufficient balance blocks publishing; explicit demo top-up resolves it.')

        for width, height in [(853, 1100), (344, 882), (956, 440), (440, 956)]:
            page.set_viewport_size({'width': width, 'height': height})
            page.evaluate('document.fonts.ready')
            box = modal.bounding_box()
            assert box and box['x'] >= 0 and box['x'] + box['width'] <= width + 1, box
            assert page.evaluate('document.documentElement.scrollWidth') <= width
            expect(modal.get_by_role('button', name='Reserve budget & publish', exact=True)).to_be_visible()
            assert modal.get_by_role('checkbox').count() == 1
        for _ in range(12):
            page.keyboard.press('Tab')
            # Native dialog may let Tab visit browser chrome (activeElement is
            # body). It must never focus an inert background page control.
            assert page.evaluate('document.activeElement === document.body || document.querySelector("dialog[open]").contains(document.activeElement)')
        checks.append('Open form retains controls through cover, unfolded, landscape and phone sizes; background controls remain outside the modal tab sequence.')
        modal.get_by_role('button', name='Back', exact=True).click()
        expect(modal.get_by_label('Reward per accepted experience (LIVD)', exact=True)).to_have_value('250')
        modal.get_by_role('button', name='Continue', exact=True).click()
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Reserve budget & publish', exact=True).click()
        expect(modal).to_have_count(0)
        page.wait_for_function('JSON.parse(localStorage.getItem("experloom.workspace.v5")).requests.length === 1')
        task_id = state()['requests'][0]['id']
        assert state()['companyWallet']['balance'] == 750

        visit('/requests?brief=' + task_id)
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Join this task', exact=True).click()
        modal.get_by_role('button', name='Leave this task', exact=True).click()
        expect(modal.get_by_role('button', name='Join this task', exact=True)).to_be_visible()
        assert state()['wallet']['earnings'] == 0
        checks.append('Joining and withdrawing do not create earnings.')
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Join this task', exact=True).click()
        modal.get_by_role('button', name='Try an example response', exact=True).click()
        expect(modal).to_contain_text('Fictional demo response')
        modal.get_by_role('checkbox').check()
        modal.get_by_role('button', name='Submit for review', exact=True).click()
        modal.get_by_role('link', name='Preview company review', exact=True).click()
        modal.get_by_role('radio', name='Reject with feedback', exact=True).check()
        modal.get_by_label('Explain your decision', exact=True).fill('The example does not provide the requested original footage.')
        modal.get_by_role('button', name='Save review', exact=True).click()
        expect(modal.locator('.task-feedback h4')).to_have_text('Rejected')
        assert state()['wallet']['earnings'] == 0 and state()['taskFunding'][task_id]['remaining'] == 1250
        page.keyboard.press('Escape')
        page.locator('.company-task-list').get_by_role('button', name='Close & return unused funds', exact=True).click()
        page.wait_for_function('JSON.parse(localStorage.getItem("experloom.workspace.v5")).companyWallet.balance === 2000')
        checks.append('Rejection releases no reward; closing refunds the untouched budget.')
        visit('/contribute?request=req-voice')
        expect(page).to_have_url(re.compile(r'/requests\?brief=req-voice'))
        expect(page.get_by_role('dialog', name='Task brief', exact=True)).to_be_visible()
        checks.append('Existing task contribution links redirect into the new consent and review flow.')
        visit('/workspace/requests?create=1')
        expect(page.get_by_role('dialog', name='Post a paid task', exact=True)).to_be_visible()
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_role('dialog', name='Post a paid task', exact=True)).to_be_visible()
        checks.append('Workspace company links survive direct navigation and refresh.')
        visit('/explore#knowledge-market')
        page.get_by_label('Search experiences', exact=True).fill('zzznomatch')
        page.get_by_role('button', name='Clear search', exact=True).click()
        page.get_by_role('button', name='Filters', exact=True).click()
        page.get_by_label('Data format', exact=True).select_option('Video')
        expect(page.get_by_label('Search experiences', exact=True)).to_have_value('')
        assert page.url.endswith('#knowledge-market')
        expect(page.locator('.knowledge-row').first).to_be_visible()
        checks.append('Experience-market filters preserve cleared searches and the scroll anchor.')
        assert not errors
    finally:
        page.screenshot(path=str(OUT / 'last-state.png'), animations='disabled', scale='css')
        (OUT / 'results.json').write_text(json.dumps({'base': BASE, 'checks': checks, 'errors': errors}, indent=2), encoding='utf-8')
        context.close()
        browser.close()
print(json.dumps({'checks': checks, 'errors': errors}, indent=2))
