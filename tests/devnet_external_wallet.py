"""Wallet Standard browser contract with real devnet auth and payments.

The wallet boundary is simulated; APIs, signatures, D1 and Solana are real.
This does not claim an installed Phantom or MetaMask extension was automated.
"""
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
OUT = ROOT / 'test-results/devnet/external-wallet'
PRIVATE.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
state_file = PRIVATE / 'external-wallet.json'
report = {'base': BASE, 'walletBoundary': 'simulated Wallet Standard, not installed extension', 'realBackendAndDevnet': True, 'checks': []}

with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={'width':1440, 'height':1000}, reduced_motion='reduce', **({'storage_state':str(state_file)} if state_file.exists() else {}))
    context.add_init_script(path=str(ROOT / 'tests/support/wallet-standard-simulator.js'))
    context.route(re.compile(r'/media/.*\.(mp4|webm)'), lambda route: route.abort())
    page = context.new_page()
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    def state():
        return page.evaluate("async () => (await (await fetch('/api/state')).json()).state")
    def wait_state(expression):
        deadline = time.monotonic() + 150
        while time.monotonic() < deadline:
            if page.evaluate("async () => {const s=(await (await fetch('/api/state')).json()).state; return " + expression + "}"):
                return
            page.wait_for_timeout(2500)
        raise AssertionError('Timed out waiting for server state: ' + expression)
    def check(name):
        report['checks'].append(name)
        print('PASS ' + name, flush=True)
        context.storage_state(path=str(state_file), indexed_db=True)
        (OUT / 'results.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    try:
        page.goto(BASE + '/workspace', wait_until='domcontentloaded')
        page.get_by_role('button', name='Manage test wallet', exact=True).first.click()
        modal = page.get_by_role('dialog')
        modal.locator('button[data-wallet="Phantom"]').click()
        expect(modal.locator('.live-wallet-identity code')).to_be_visible(timeout=60000)
        initial = state()
        assert initial['accountKind'] == 'wallet'
        assert initial['address'] == page.evaluate('window.__walletTest.address')
        assert page.evaluate('window.__walletTest.audit.messageSigns') >= 1
        report['address'] = initial['address']
        check('discover-wallet-and-verify-real-ed25519-sign-in')

        if initial['wallet']['balance'] == 0:
            modal.get_by_role('button', name='Get 1,000 test LIVD', exact=True).click()
            wait_state('s.wallet.balance >= 1000')
            expect(modal.locator('.live-working')).to_have_count(0, timeout=150000)
        check('external-wallet-receives-actual-devnet-livd')
        starting = state()['wallet']['balance']
        assert starting >= 5
        report['startingBalance'] = starting

        # Reload removes all module state. Only the user's wallet selection survives.
        page.goto(BASE + '/workspace/ownership', wait_until='domcontentloaded')
        expect(page.get_by_role('button', name='Send test LIVD', exact=True)).to_be_visible()
        page.wait_for_function("() => !!document.querySelector('.live-stat strong')?.textContent.includes('1,000') || document.querySelectorAll('.live-ledger article').length > 0")
        page.get_by_role('button', name='Send test LIVD', exact=True).click()
        modal = page.get_by_role('dialog')
        modal.get_by_label('Recipient Solana address', exact=True).fill('HfcD5y9jpsG1K47n2QH9g6AQaPd5n9kaNwuiRBABLyvM')
        modal.get_by_label('Amount in LIVD', exact=True).fill('5')
        modal.get_by_role('checkbox').check()
        page.evaluate('window.__walletTest.rejectNext = true')
        modal.get_by_role('button', name='Confirm transfer', exact=True).click()
        expect(modal.locator('.live-error')).to_contain_text('cancelled', timeout=60000)
        rejected = state()
        assert rejected['wallet']['balance'] == starting
        pending = next(op for op in rejected['operations'] if op['kind'] == 'transfer' and op['status'] == 'prepared')
        # The server can derive the fee-payer signature before the user's approval.
        # A prepared operation is not broadcast and has no settled receipt.
        assert not any(tx['id'] == pending['id'] for tx in rejected['transactions'])
        check('rejected-signature-submits-no-payment')

        modal.get_by_role('button', name='Close dialog', exact=True).click()
        page.get_by_role('button', name='Manage test wallet', exact=True).first.click()
        modal = page.get_by_role('dialog')
        modal.locator('.live-pending button').filter(has_text='5 LIVD').first.click()
        wait_state('s.wallet.balance === ' + json.dumps(starting - 5))
        expect(modal.locator('.live-working')).to_have_count(0, timeout=150000)
        paid = state()
        operation = next(op for op in paid['operations'] if op['id'] == pending['id'])
        assert operation['status'] == 'confirmed'
        assert len([tx for tx in paid['transactions'] if tx['type'] == 'transfer' and tx['id'] == pending['id']]) == 1
        report['signature'] = operation['signature']
        report['audit'] = page.evaluate('window.__walletTest.audit')
        assert report['audit']['connects'] >= 2
        assert set(report['audit']['chains']) == {'solana:devnet'}
        check('reload-rebind-and-resume-same-real-signed-transfer')
        page.screenshot(path=str(OUT / 'wallet-after-transfer.png'))

        await_change = page.evaluate('window.__walletTest.changeAccount()')
        wait_state('!s.address')
        expect(page.locator('.toast')).to_contain_text('account changed')
        check('wallet-account-change-invalidates-signed-in-session')
        assert not errors, errors
        report['browserErrors'] = errors
    except Exception as error:
        report['failure'] = str(error)[:1500]
        page.screenshot(path=str(OUT / 'failure.png'))
        raise
    finally:
        context.storage_state(path=str(state_file), indexed_db=True)
        (OUT / 'results.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
        browser.close()
