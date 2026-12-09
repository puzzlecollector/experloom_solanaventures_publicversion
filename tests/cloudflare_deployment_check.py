"""Check the published build, deep links, media delivery and real browser playback."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import os
import re
import requests
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ['EXPERLOOM_TEST_URL'].rstrip('/')
assert BASE.startswith('https://'), 'Use the public HTTPS deployment URL.'
OUT = ROOT / 'test-results/cloudflare-deploy'
OUT.mkdir(parents=True, exist_ok=True)
report = {'base': BASE, 'routes': [], 'bundles': [], 'media': [], 'browsers': [], 'errors': []}

for route in ['/', '/explore', '/protocol', '/contribute', '/experience/road-009', '/workspace/ownership', '/experience-model', '/about']:
    response = requests.get(BASE + route, timeout=30)
    assert response.status_code == 200, (route, response.status_code)
    assert 'text/html' in response.headers.get('Content-Type', '')
    assert response.content == (ROOT / 'dist/index.html').read_bytes(), route
    report['routes'].append({'route': route, 'status': response.status_code, 'matches_local_build': True})

def check_bundle(path):
    relative = path.relative_to(ROOT / 'dist').as_posix()
    response = requests.get(BASE + '/' + relative, timeout=45)
    assert response.status_code == 200 and response.content == path.read_bytes(), relative
    return {'path': relative, 'status': response.status_code, 'sha256': hashlib.sha256(response.content).hexdigest()}

bundles = [p for p in (ROOT / 'dist/assets').iterdir() if p.suffix in {'.js', '.css'}]
with ThreadPoolExecutor(max_workers=4) as executor:
    report['bundles'] = list(executor.map(check_bundle, bundles))

for name in ['driving', 'tasks', 'voices', 'wearable']:
    relative = f'media/story/v4-{name}-mobile.mp4'
    with requests.get(BASE + '/' + relative, headers={'Range': 'bytes=0-1023'}, stream=True, timeout=45) as response:
        assert response.status_code in [200, 206], (relative, response.status_code)
        assert response.headers.get('Content-Type', '').startswith('video/'), relative
        prefix = response.raw.read(1024)
        assert prefix == (ROOT / 'dist' / relative).read_bytes()[:1024], relative
        report['media'].append({'path': relative, 'status': response.status_code, 'content_type': response.headers['Content-Type'], 'prefix_matches': True})

with sync_playwright() as p:
    browser = p.chromium.launch()
    for label, width, height in [('desktop', 1440, 900), ('iphone16-max', 440, 956)]:
        context = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=3 if width == 440 else 1, is_mobile=width == 440, has_touch=width == 440)
        page = context.new_page()
        page.set_default_timeout(30000)
        page.on('pageerror', lambda error: report['errors'].append(str(error)))
        page.goto(BASE, wait_until='domcontentloaded')
        expect(page.get_by_role('heading', level=1)).to_contain_text('You lived it')
        page.evaluate('document.fonts.ready')
        page.wait_for_function("document.querySelector('#beginning video')?.readyState >= 2", timeout=60000)
        size = page.evaluate('()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth})')
        assert size['width'] == width and size['scrollWidth'] <= width, size
        page.screenshot(path=str(OUT / f'{label}.png'), scale='css')
        item = {'device': label, 'viewport': [width, height], 'width': size, 'films': []}
        if width == 1440:
            page.locator('#beginning').evaluate("e => scrollTo({top:(e.offsetHeight-innerHeight)*.35,behavior:'instant'})")
            page.wait_for_function("()=>{const v=document.querySelector('#beginning video');return v && !v.seeking && Math.abs(v.currentTime-(v.duration-.06)*.35)<.3}", timeout=45000)
            item['desktop_scroll_seeking'] = True
        else:
            assert page.locator('.cinema-hero-copy > p').first.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)') >= 20
            for ident in ['driving-intelligence', 'physical-intelligence', 'human-voices', 'everyday-discovery']:
                case = page.locator('#' + ident)
                case.evaluate("e=>scrollTo({top:e.getBoundingClientRect().top+scrollY-105,behavior:'instant'})")
                selector = '#' + ident + ' .case-background video'
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && v.readyState>=2 && v.videoWidth>0}', arg=selector, timeout=60000)
                slider = case.get_by_role('slider', name=re.compile('Explore .* film'))
                slider.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                page.wait_for_function('s=>{const v=document.querySelector(s);return v?.readyState>=2 && v.seekable.length && v.seekable.end(v.seekable.length-1)>=v.duration-.1}', arg=selector, timeout=60000)
                expect(slider).to_be_enabled()
                slider.focus()
                slider.press('End')
                expect(slider).to_have_value('100')
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.seeking && Math.abs(v.currentTime-(v.duration-.06))<.3}', arg=selector, timeout=45000)
                slider.press('Home')
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.seeking && v.currentTime<.3}', arg=selector, timeout=45000)
                case.get_by_role('button', name=re.compile('^Play .* film$')).click()
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.paused && v.currentTime>.15}', arg=selector)
                source = page.locator(selector).evaluate('v=>v.dataset.originalSrc || v.currentSrc')
                buffered = page.locator(selector).evaluate('v=>v.currentSrc.startsWith("blob:")')
                case.get_by_role('button', name=re.compile('^Pause .* film$')).click()
                item['films'].append({'scene': ident, 'src': source, 'buffered_fallback': buffered, 'decoded_seeked_played': True})
            assert len({f['src'] for f in item['films']}) == 4
        report['browsers'].append(item)
        context.close()
    browser.close()

assert not report['errors'], report['errors']
(OUT / 'public-checks.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
print(json.dumps({'base': BASE, 'routes': len(report['routes']), 'matching_bundles': len(report['bundles']), 'media_deliveries': len(report['media']), 'browsers': [r['device'] for r in report['browsers']], 'errors': report['errors']}, indent=2))
