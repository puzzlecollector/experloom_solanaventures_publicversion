"""Production-browser layout review, including small screens and completed story states."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:4176'
OUT = Path(__file__).resolve().parents[1] / 'test-results' / 'layout'
OUT.mkdir(parents=True, exist_ok=True)
ROUTES = ['/', '/explore', '/requests', '/contribute', '/protocol', '/about',
          '/experience-model', '/experience/api-003', '/workspace', '/workspace/ownership',
          '/privacy', '/terms', '/use-cases']
SCENES = [('/', '#the-exchange'), ('/protocol', '#ownership-path'),
          ('/protocol', '#ipfs-content'), ('/experience-model', '#experience-loop')]
results = []
errors = []

with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, height in [(320, 740), (768, 1024), (1024, 768), (1440, 720)]:
        context = browser.new_context(viewport={'width': width, 'height': height})
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        for route in ROUTES:
            response = page.goto(BASE + route, wait_until='domcontentloaded')
            page.wait_for_function('document.querySelector("h1") !== null')
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(120)
            metrics = page.evaluate('''() => ({width: innerWidth,
                scrollWidth: document.documentElement.scrollWidth,
                headings: document.querySelectorAll('h1').length})''')
            passed = response.status == 200 and metrics['width'] == metrics['scrollWidth'] and metrics['headings'] == 1
            if route == '/requests':
                row_ok = page.locator('.request-card').first.evaluate('''e => {
                    const image = e.querySelector('.request-card-image').getBoundingClientRect();
                    const content = e.querySelector('.request-card-content').getBoundingClientRect();
                    return innerWidth > 600 ? image.right <= content.left : image.bottom <= content.top;
                }''')
                metrics['request_columns_do_not_overlap'] = row_ok
                passed = passed and row_ok
            results.append({'viewport': [width, height], 'route': route, 'passed': passed, **metrics})
            if not passed:
                page.screenshot(path=str(OUT / f'issue-{width}-{route.strip("/").replace("/", "-") or "home"}.png'))
        for route, scene in SCENES:
            page.goto(BASE + route, wait_until='domcontentloaded')
            page.locator(scene).wait_for()
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(150)
            page.locator(scene).evaluate('''el => window.scrollTo({top: el.getBoundingClientRect().top + scrollY + (el.offsetHeight-innerHeight)*.94, behavior:'instant'})''')
            page.wait_for_timeout(400)
            page.screenshot(path=str(OUT / f'{width}-{scene[1:]}.png'), animations='disabled')
        page.goto(BASE + '/protocol', wait_until='domcontentloaded')
        page.get_by_role('heading', name='Meet Lived.').scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / f'{width}-lived.png'), animations='disabled')
        page.goto(BASE + '/requests#request-board', wait_until='domcontentloaded')
        page.wait_for_timeout(700)
        page.locator('#request-board').evaluate("e => e.scrollIntoView({behavior:'instant',block:'start'})")
        page.wait_for_timeout(150)
        page.screenshot(path=str(OUT / f'{width}-requests.png'), animations='disabled')
        context.close()
    browser.close()

(OUT / 'results.json').write_text(json.dumps({'checks': results, 'runtime_errors': errors}, indent=2), encoding='utf-8')
print(json.dumps({'passed': sum(row['passed'] for row in results), 'total': len(results),
                  'failures': [row for row in results if not row['passed']], 'runtime_errors': errors}, indent=2))
assert all(row['passed'] for row in results) and not errors
