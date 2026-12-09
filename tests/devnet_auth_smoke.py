"""Exercise actual Pages Functions wallet authentication in a browser; no RPC mock."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path('test-results/devnet')
OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={"width": 440, "height": 956}, is_mobile=True, has_touch=True)
    page = context.new_page()
    page.route('**/*.mp4', lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto('http://127.0.0.1:8788/workspace', wait_until='networkidle')
    page.get_by_role('button', name='Manage test wallet').first.click()
    page.get_by_role('button', name='AI team', exact=False).click()
    page.wait_for_function("""async () => (await (await fetch('/api/state')).json()).state?.wallet?.connected === true""", timeout=30000)
    page.wait_for_timeout(1200)
    state = page.evaluate("async () => (await (await fetch('/api/state')).json()).state")
    assert state['accountKind'] == 'demo'
    assert state['profile']['organization'] == 'Atlas AI · test team'
    page.screenshot(path=str(OUT / 'wallet-440.png'))
    overflow = page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
    assert not overflow, 'Mobile wallet page overflows horizontally'
    page.reload(wait_until='networkidle')
    after = page.evaluate("async () => (await (await fetch('/api/state')).json()).state")
    assert after['address'] == state['address'], 'Session did not survive refresh'
    cookies = context.cookies()
    assert any(c['httpOnly'] and c['sameSite'] == 'Lax' for c in cookies), 'Missing protected session cookie'
    assert not errors, errors
    result = {'authenticated': True, 'kind': state['accountKind'], 'address': state['address'], 'persisted': True, 'overflow': overflow, 'browserErrors': errors}
    (OUT / 'actual-auth-smoke.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    print(json.dumps(result))
    browser.close()
