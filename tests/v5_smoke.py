"""End-to-end browser checks against the running local app.

Uses a fresh, isolated browser context. It never changes the user's browser data,
calls a paid API, or sends a real payment. Run: python tests/smoke.py
"""
from pathlib import Path
import json
import hashlib
import os
import re
import time

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-results'
OUT.mkdir(exist_ok=True)
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:5177')
results = []


def record(name, details=''):
    results.append({'name': name, 'passed': True, 'details': details})
    print('PASS:', name, details, flush=True)


def snapshot(page, name):
    page.screenshot(path=str(OUT / f'{name}.png'), full_page=False)


def state(page):
    return page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v5"))')


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            page.goto(BASE, wait_until='networkidle')
            expect(page.get_by_role('heading', level=1)).to_contain_text('You lived it')
            page.wait_for_function('document.querySelector("#beginning video")?.readyState >= 2')
            duration = page.locator('#beginning video').evaluate('video => video.duration')
            page.locator('#beginning').evaluate("el => window.scrollTo({top:(el.offsetHeight-innerHeight)*.35,behavior:'instant'})")
            page.wait_for_timeout(700)
            scrub_time = page.locator('#beginning video').evaluate('video => video.currentTime')
            assert abs(scrub_time - (duration-.06)*.35) < .2, scrub_time
            page.get_by_role('button', name='Pause background motion', exact=True).click()
            assert page.locator('#beginning video').evaluate('video => video.paused')
            page.get_by_role('button', name='Enable background motion', exact=True).click()
            record('Scroll-controlled video', f'{duration}s asset; playhead {scrub_time:.2f}s after scroll')
            page.goto(BASE + '/explore', wait_until='networkidle')
            page.keyboard.press('/')
            expect(page.get_by_role('textbox', name='Search experiences')).to_be_focused()
            page.get_by_role('textbox', name='Search experiences').fill('gentler grasp')
            expect(page.locator('.knowledge-list .knowledge-row')).to_have_count(1)
            expect(page.get_by_role('heading', name='Teach a gentler grasp')).to_be_visible()
            page.get_by_role('textbox', name='Search experiences').fill('no-such-experience-abc')
            expect(page.get_by_role('heading', name='A little room for discovery.')).to_be_visible()
            page.get_by_role('button', name='Clear filters', exact=True).click()
            expect(page.locator('.knowledge-list .knowledge-row')).to_have_count(6)
            page.get_by_role('button', name='Filters', exact=True).click()
            page.get_by_label('Data format', exact=True).select_option('Audio')
            expect(page.locator('.knowledge-list .knowledge-row')).to_have_count(6)
            page.get_by_role('button', name='Reset filters', exact=True).click()
            page.get_by_role('button', name='Load more experiences', exact=True).click()
            expect(page.locator('.knowledge-list .knowledge-row')).to_have_count(11)
            record('Marketplace search, keyboard shortcut, empty state, format filters')

            page.get_by_role('button', name='Save The feel of the clay', exact=True).click()
            page.goto(BASE + '/workspace/saved', wait_until='networkidle')
            expect(page.locator('.workspace-saved-grid .experience-card')).to_have_count(1)
            page.reload(wait_until='networkidle')
            expect(page.locator('.workspace-saved-grid .experience-card')).to_have_count(1)
            record('Bookmarks persist after reload')

            page.goto(BASE + '/experience/craft-001', wait_until='networkidle')
            page.locator('input[name="license"][value="commercial"]').check()
            page.get_by_role('button', name='Add to knowledge bag').click()
            cart = page.get_by_role('dialog', name='Your knowledge bag (1)')
            expect(cart).to_be_visible()
            cart.get_by_label('Buyer / organization').fill('Synodynamics test workspace')
            cart.get_by_role('checkbox').check()
            cart.get_by_role('button', name='Open a preview wallet', exact=True).click()
            wallet = page.get_by_role('dialog', name='A workspace, ready for you')
            expect(wallet).to_be_visible()
            wallet.get_by_role('button', name='Open preview wallet', exact=True).click()
            expect(cart).to_be_visible()
            expect(cart.get_by_label('Buyer / organization')).to_have_value('Synodynamics test workspace')
            expect(cart.get_by_role('checkbox')).to_be_checked()
            cart.get_by_role('button', name='Pay with demo LIVD', exact=True).click()
            success = page.get_by_role('dialog', name='A new connection, made.')
            expect(success).to_be_visible()
            with page.expect_download() as download_info:
                success.get_by_role('button', name='Download receipt', exact=True).click()
            receipt_path = OUT / 'test-receipt.json'
            download_info.value.save_as(str(receipt_path))
            receipt = json.loads(receipt_path.read_text('utf-8'))
            assert receipt['demo'] and receipt['total'] == 120 and len(receipt['receiptHash']) == 64
            assert receipt['organization'] == 'Synodynamics test workspace'
            assert state(page)['wallet']['balance'] == 380
            success.get_by_role('button', name='Open my library', exact=True).click()
            expect(page.locator('.library-card')).to_have_count(1)
            with page.expect_download() as package_info:
                page.get_by_role('button', name='Example package', exact=True).click()
            package_path = OUT / 'test-example-package.json'
            package_info.value.save_as(str(package_path))
            package = json.loads(package_path.read_text('utf-8'))
            assert package['license']['use'] == 'commercial' and len(package['episodes']) == 1
            page.reload(wait_until='networkidle')
            expect(page.locator('.library-card')).to_have_count(1)
            record('Checkout, wallet handoff, receipt hash, example package, library persistence', '120 LIVD simulated purchase; 380 LIVD remains')

            page.goto(BASE + '/contribute', wait_until='networkidle')
            page.get_by_role('button', name='Continue', exact=True).click()
            expect(page.get_by_text('Add a file or write at least 40 characters about your experience.')).to_be_visible()
            page.get_by_role('button', name=re.compile('Try a sample experience')).click()
            page.locator('input[type=file]').set_input_files({'name': 'experience-coordinates.json', 'mimeType': 'application/json', 'buffer': json.dumps({'coordinates': [[0, 0, 0], [0.1, 0.2, 0.3]], 'unit': 'meters'}).encode()})
            expect(page.get_by_text('experience-coordinates.json', exact=True)).to_be_visible()
            page.wait_for_timeout(500)
            page.reload(wait_until='networkidle')
            expect(page.get_by_text('experience-coordinates.json', exact=True)).to_be_visible()
            expect(page.get_by_label('Your experience', exact=True)).not_to_have_value('')
            page.get_by_role('button', name='Continue', exact=True).click()
            expect(page.get_by_role('heading', name='Make the experience understandable.')).to_be_visible()
            page.get_by_label('Give it a name', exact=True).fill('A new API, learned by doing')
            page.get_by_role('button', name='Continue', exact=True).click()
            expect(page.get_by_role('heading', name='Good boundaries make better sharing.')).to_be_visible()
            page.get_by_label('Base price (LIVD)').fill('40')
            for box in page.locator('.contributor-license-options input').all(): box.uncheck()
            page.get_by_role('button', name='Continue', exact=True).click()
            expect(page.get_by_text('Choose at least one ownership or access option.')).to_be_visible()
            for label in ['Ownership transfer', 'Research', 'Evaluation only']:
                page.get_by_role('checkbox', name=f'Offer {label} license', exact=True).check()
            page.get_by_role('checkbox', name='Offer Commercial training license', exact=True).check()
            page.get_by_role('button', name='Continue', exact=True).click()
            expect(page.get_by_text('Confirm all three rights and privacy statements to continue.')).to_be_visible()
            for box in page.locator('.consent-checks input[type=checkbox]').all(): box.check()
            page.get_by_role('button', name='Continue', exact=True).click()
            expect(page.get_by_role('heading', name='A useful contribution. On your terms.')).to_be_visible()
            page.locator('.contribute-stage input[type=checkbox]').check()
            page.get_by_role('button', name='Publish experience', exact=True).click()
            expect(page.get_by_role('heading', name=re.compile('Your experience'))).to_be_visible()
            page.wait_for_timeout(600)
            workspace = state(page)
            assert workspace['draft'] is None, 'A delayed autosave must not recreate a published draft'
            assert len(workspace['listings']) == 1
            item = workspace['listings'][0]
            assert item['price'] == 40 and item['allowedLicenses'] == ['ownership', 'research', 'evaluation', 'commercial']
            assert len(item['files']) == 1 and len(item['fingerprint']) == 64
            assert item['files'][0]['sha256'] == hashlib.sha256(json.dumps({'coordinates': [[0, 0, 0], [0.1, 0.2, 0.3]], 'unit': 'meters'}).encode()).hexdigest()
            assert item['contentReference'].startswith('bafkrei')
            page.get_by_role('link', name='View your experience', exact=True).click()
            expect(page.get_by_role('heading', level=2, name='A new API, learned by doing')).to_be_visible()
            page.get_by_role('button', name=re.compile('experience-coordinates.json')).click()
            file_dialog = page.get_by_role('dialog', name='experience-coordinates.json')
            expect(file_dialog.locator('pre')).to_contain_text('coordinates')
            file_dialog.get_by_role('button', name='Close dialog').click()
            record('Multimodal upload, IndexedDB persistence, validation, scope selection, publishing, file preview')

            page.goto(BASE + '/workspace/contributions', wait_until='networkidle')
            page.get_by_role('button', name='Manage', exact=True).click()
            manage = page.get_by_role('dialog', name='Your experience, your controls')
            manage.get_by_role('button', name='Pause listing', exact=True).click()
            expect(manage.get_by_role('button', name='Resume listing', exact=True)).to_be_visible()
            manage.get_by_role('button', name='Close dialog').click()
            page.goto(BASE + '/explore?q=A%20new%20API', wait_until='networkidle')
            expect(page.locator('.knowledge-list .knowledge-row')).to_have_count(0)
            page.goto(BASE + '/workspace/contributions', wait_until='networkidle')
            page.get_by_role('button', name='Manage', exact=True).click()
            manage = page.get_by_role('dialog', name='Your experience, your controls')
            manage.get_by_role('button', name='Resume listing', exact=True).click()
            manage.get_by_label('Base price (LIVD)', exact=True).fill('50')
            manage.get_by_role('button', name='Save price', exact=True).click()
            manage.get_by_label('Simulated buyer’s rights').select_option('commercial')
            manage.get_by_role('button', name=re.compile('Simulate sale')).click()
            assert state(page)['wallet']['earnings'] == 112.5
            page.goto(BASE + '/workspace', wait_until='networkidle')
            page.get_by_role('button', name='Move to preview wallet', exact=True).click()
            assert state(page)['wallet']['earnings'] == 0
            assert state(page)['wallet']['balance'] == 492.5
            record('Contribution pause/resume, price editing, simulated sale, earnings transfer', '112.50 LIVD simulated creator share')

            page.goto(BASE + '/workspace/contributions', wait_until='networkidle')
            page.get_by_role('button', name='Manage', exact=True).click()
            manage = page.get_by_role('dialog', name='Your experience, your controls')
            manage.get_by_label('Simulated buyer’s rights').select_option('ownership')
            manage.get_by_role('button', name=re.compile('Simulate sale')).click()
            assert state(page)['wallet']['earnings'] == 180
            assert state(page)['knowledgeOwners'][item['id']] == '0x21f80000000000000000000000000000000040c3'
            expect(page.get_by_role('button', name='Manage', exact=True)).to_be_disabled()
            page.goto(BASE + '/workspace/ownership', wait_until='networkidle')
            expect(page.locator('.owned-asset')).to_have_count(0)
            record('Contributor ownership sale transfers the asset and returns its proposed 90% payout', '180 LIVD creator payout; original source retained')

            page.goto(BASE + '/requests', wait_until='networkidle')
            page.get_by_role('button', name='View request: Show us how you learn a new tool', exact=True).click()
            request = page.get_by_role('dialog', name='A brief for your experience')
            request.get_by_label('How does your experience fit?', exact=True).fill('I can share a sanitized API debugging session with my own observations.')
            request.get_by_role('button', name='Save my interest', exact=True).click()
            expect(request.get_by_text('Your interest is saved.')).to_be_visible()
            request.get_by_role('button', name='Close dialog').click()
            page.get_by_role('button', name='Post a request', exact=True).click()
            create = page.get_by_role('dialog', name='Put your question out there.')
            create.get_by_label('Request title', exact=True).fill('Show us how you resolve a new API error')
            create.get_by_label('Team or project', exact=True).fill('Synodynamics demo study')
            create.get_by_label('The experience you need', exact=True).fill('Record a sanitized debugging walkthrough with the original error, the failed attempt, and the fix that changed the outcome.')
            create.get_by_label('What contributors should include', exact=True).fill('Remove access tokens.\nExplain the action and its outcome.')
            create.get_by_role('button', name='Publish local request', exact=True).click()
            expect(page.get_by_role('heading', name='Show us how you resolve a new API error')).to_be_visible()
            page.goto(BASE + '/workspace/requests', wait_until='networkidle')
            expect(page.get_by_role('heading', name='Show us how you learn a new tool')).to_be_visible()
            page.get_by_role('button', name=re.compile('Requests I posted')).click()
            expect(page.get_by_role('heading', name='Show us how you resolve a new API error')).to_be_visible()
            page.get_by_role('button', name='Close request', exact=True).click()
            expect(page.get_by_role('button', name='Reopen request', exact=True)).to_be_visible()
            record('Request interest, request creation, workspace tracking, close/reopen control')

            page.goto(BASE + '/experience-model#lab', wait_until='networkidle')
            page.locator('.lab-scenarios').get_by_role('button', name='New knowledge', exact=True).click()
            before = page.locator('.output-action p').inner_text()
            page.get_by_role('button', name=re.compile('The response described a new requirement')).click()
            after = page.locator('.output-action p').inner_text()
            assert before != after and 'idempotency' in after
            with page.expect_download() as example_info:
                page.get_by_role('button', name='Export example', exact=True).click()
            example_path = OUT / 'test-lab-example.json'
            example_info.value.save_as(str(example_path))
            assert json.loads(example_path.read_text('utf-8'))['type'] == 'rule-based-concept'
            page.get_by_role('button', name='How this illustration works', exact=True).click()
            expect(page.locator('.lab-logic')).to_be_visible()
            record('Experience Model interactive inputs, source-dependent output, transparent logic, export')

            page.goto(BASE + '/workspace/settings', wait_until='networkidle')
            page.get_by_label('Display name', exact=True).fill('Byung Chul')
            page.get_by_label('Organization / project', exact=True).fill('Synodynamics')
            page.get_by_role('button', name='Save profile', exact=True).click()
            page.reload(wait_until='networkidle')
            expect(page.get_by_label('Display name', exact=True)).to_have_value('Byung Chul')
            with page.expect_download() as export_info:
                page.get_by_role('button', name='Export workspace records', exact=True).click()
            export_path = OUT / 'test-workspace-export.json'
            export_info.value.save_as(str(export_path))
            assert json.loads(export_path.read_text('utf-8'))['workspace']['profile']['name'] == 'Byung Chul'
            page.get_by_role('button', name='Reset local workspace', exact=True).click()
            reset = page.get_by_role('dialog', name='Start with a fresh workspace?')
            expect(reset.get_by_role('button', name='Delete local data and reset', exact=True)).to_be_disabled()
            reset.get_by_label('Type RESET to confirm', exact=True).fill('RESET')
            reset.get_by_role('button', name='Delete local data and reset', exact=True).click()
            expect(reset).not_to_be_visible()
            assert not state(page)['listings'] and not state(page)['purchases']
            assert state(page)['wallet']['balance'] == 500
            file_count = page.evaluate('''async () => await new Promise((resolve,reject) => { const r=indexedDB.open('experloom-files-v5',1);r.onsuccess=()=>{const db=r.result;const q=db.transaction('files','readonly').objectStore('files').count();q.onsuccess=()=>{resolve(q.result);db.close()};q.onerror=()=>reject(q.error)};r.onerror=()=>reject(r.error)})''')
            assert file_count == 0
            record('Profile persistence, metadata export, guarded reset, uploaded-file deletion')

            response = context.request.get(BASE + '/.env.fal.local')
            assert response.status in (403, 404), f'Credential file must not be served: HTTP {response.status}'
            record('Dev server blocks credential-file access', f'HTTP {response.status}')

            mobile = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
            mobile_page = mobile.new_page()
            mobile_page.on('pageerror', lambda error: errors.append(str(error)))
            for route in ['/', '/explore', '/experience/craft-001', '/contribute', '/requests', '/workspace', '/workspace/settings', '/experience-model', '/about', '/protocol', '/workspace/ownership', '/use-cases']:
                mobile_page.goto(BASE + route, wait_until='networkidle')
                assert not mobile_page.evaluate('document.documentElement.scrollWidth > innerWidth'), route
                assert mobile_page.locator('h1').count() == 1, route
            mobile_page.goto(BASE, wait_until='networkidle')
            mobile_page.get_by_role('button', name='Open navigation', exact=True).click()
            menu = mobile_page.get_by_role('dialog', name='Explore Experloom')
            expect(menu).to_be_visible()
            menu.get_by_role('link', name='Explore', exact=True).click()
            expect(mobile_page).to_have_url(BASE + '/explore')
            expect(mobile_page.locator('dialog[open]')).to_have_count(0)
            snapshot(mobile_page, 'tested-mobile-explore')
            record('Mobile routes, overflow checks, accessible navigation dialog')

            reduced = browser.new_context(viewport={'width': 1280, 'height': 850}, reduced_motion='reduce')
            reduced_page = reduced.new_page()
            reduced_page.goto(BASE, wait_until='networkidle')
            expect(reduced_page.get_by_role('button', name='Reduced motion enabled by your device')).to_be_visible()
            assert reduced_page.locator('video').count() == 0
            expect(reduced_page.locator('#beginning .story-film img')).to_be_visible()
            record('Reduced-motion setting shows a static poster')
            assert not errors, '\n'.join(errors)
            record('No JavaScript runtime errors across tested journeys')
            OUT.joinpath('v5-smoke-results.json').write_text(json.dumps({'passed': len(results), 'checks': results, 'runtime_errors': errors}, indent=2), encoding='utf-8')
        except Exception as error:
            snapshot(page, 'failure')
            OUT.joinpath('v5-smoke-results.json').write_text(json.dumps({'passed': len(results), 'checks': results, 'failure': str(error), 'runtime_errors': errors}, indent=2), encoding='utf-8')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    main()
