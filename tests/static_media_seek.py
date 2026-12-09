"""Exercise scroll films on a static server that ignores HTTP Range requests.

The server deliberately matches Cloudflare Pages' full-file response. Tests use
real media and assert decoded playback, seeking, rotation and Blob cleanup.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import re
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-results/cloudflare-deploy/static-media'
OUT.mkdir(parents=True, exist_ok=True)


class StaticHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.webm': 'video/webm', '.mp4': 'video/mp4',
                      '.js': 'text/javascript'}

    def log_message(self, *args):
        pass

    def do_GET(self):
        if not Path(self.translate_path(self.path)).exists():
            self.path = '/index.html'
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass


TRACK_BLOBS = """(() => {
  const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
  window.__filmBlobs = {active: new Set(), created: 0, revoked: 0};
  URL.createObjectURL = object => {
    const url = create(object);
    if (object instanceof Blob && object.type.startsWith('video/')) {
      __filmBlobs.active.add(url); __filmBlobs.created++;
    }
    return url;
  };
  URL.revokeObjectURL = url => {
    if (__filmBlobs.active.delete(url)) __filmBlobs.revoked++;
    return revoke(url);
  };
})()"""

checks = []
errors = []


def passed(name, data=None):
    checks.append({'check': name, 'data': data})
    print('PASS:', name, flush=True)


def source(page, selector):
    return page.evaluate('''selector => { const v = document.querySelector(selector); return v && ({
      src:v.currentSrc, original:v.dataset.originalSrc || v.currentSrc,
      duration:v.duration, time:v.currentTime, ready:v.readyState,
      seeking:v.seeking, paused:v.paused, network:v.networkState, error:v.error?.message,
      ranges:Array.from({length:v.seekable.length},(_,i)=>[v.seekable.start(i),v.seekable.end(i)])
    })}''', selector)


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(StaticHandler, directory=str(ROOT / 'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
failure = None
try:
    with sync_playwright() as p:
        for engine in ['chromium', 'webkit']:
            browser = getattr(p, engine).launch()
            for mobile in [False, True]:
                label = f'{engine}-' + ('phone' if mobile else 'desktop')
                context = browser.new_context(viewport={'width': 440 if mobile else 1440, 'height': 956 if mobile else 900},
                                              is_mobile=mobile, has_touch=mobile)
                context.add_init_script(TRACK_BLOBS)
                page = context.new_page()
                page.set_default_timeout(20000)
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(base, wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#beginning video')?.readyState >= 2")
                if not mobile:
                    page.locator('#beginning').evaluate("e=>scrollTo({top:(e.offsetHeight-innerHeight)*.35,behavior:'instant'})")
                    try:
                        page.wait_for_function("()=>{const v=document.querySelector('#beginning video');return v && !v.seeking && Math.abs(v.currentTime-(v.duration-.06)*.35)<.3}")
                    except Exception:
                        print(json.dumps({'film': source(page, '#beginning video'), 'state': page.evaluate("({blobs:{created:__filmBlobs.created,revoked:__filmBlobs.revoked},y:scrollY,p:document.querySelector('#beginning').style.getPropertyValue('--p'),film:document.querySelector('#beginning video').outerHTML})"), 'errors': errors}), flush=True)
                        raise
                    info = source(page, '#beginning video')
                    if engine == 'chromium':
                        assert info['src'].startswith('blob:'), info
                    passed(label + ' / scroll seeking on full-file server', info)
                    page.evaluate("scrollTo({top:0,behavior:'instant'})")
                page.get_by_role('button', name=re.compile('Watch the story')).click()
                dialog = page.get_by_role('dialog', name='The human source. An Experloom film.')
                # Select before the fallback is necessarily ready.
                dialog.get_by_role('button', name=re.compile('Play chapter 3:')).click()
                page.wait_for_function("()=>{const v=document.querySelector('.cinema-player-modal video');return v?.readyState>=2 && !v.seeking && v.currentTime>=12 && v.currentTime<18}", timeout=5000)
                page.locator('.cinema-player-modal video').evaluate('v=>v.pause()')
                before = source(page, '.cinema-player-modal video')
                page.set_viewport_size({'width': 956 if mobile else 440, 'height': 440 if mobile else 956})
                page.wait_for_function("expected=>{const v=document.querySelector('.cinema-player-modal video');return v?.readyState>=2 && !v.seeking && (v.dataset.originalSrc||v.currentSrc).includes(expected) && v.currentTime>=12 && v.currentTime<18}", arg='/v4-manifesto.' if mobile else '/v4-manifesto-mobile.', timeout=5000)
                passed(label + ' / early chapter selection and rotation preserve playback', {'before': before, 'after': source(page, '.cinema-player-modal video')})
                page.keyboard.press('Escape')
                expect(dialog).to_have_count(0)
                page.evaluate("window.__resizeSettled=false;window.addEventListener('experloom:viewport-settled',()=>window.__resizeSettled=true,{once:true})")
                page.set_viewport_size({'width': 440 if mobile else 1440, 'height': 956 if mobile else 900})
                page.wait_for_function('window.__resizeSettled')
                if mobile:
                    sources = []
                    for ident in ['driving-intelligence', 'physical-intelligence', 'human-voices', 'everyday-discovery']:
                        case = page.locator('#' + ident)
                        case.evaluate("e=>scrollTo({top:e.getBoundingClientRect().top+scrollY-105,behavior:'instant'})")
                        selector = '#' + ident + ' .case-background video'
                        page.wait_for_function('s=>{const v=document.querySelector(s);return v?.readyState>=2 && v.videoWidth>0}', arg=selector)
                        slider = case.get_by_role('slider', name=re.compile('Explore .* film'))
                        slider.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                        page.wait_for_function('s=>{const v=document.querySelector(s);return v?.readyState>=2 && v.seekable.length && v.seekable.end(v.seekable.length-1)>=v.duration-.1}', arg=selector)
                        expect(slider).to_be_enabled()
                        slider.focus()
                        slider.press('End')
                        expect(slider).to_have_value('100')
                        try:
                            page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.seeking && Math.abs(v.currentTime-(v.duration-.06))<.3}', arg=selector)
                        except Exception:
                            print(json.dumps({'scene': ident, 'film': source(page, selector), 'slider': slider.evaluate('e=>({value:e.value,disabled:e.disabled})'), 'bounds': case.evaluate('e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,y:scrollY})')}), flush=True)
                            raise
                        slider.press('Home')
                        page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.seeking && v.currentTime<.3}', arg=selector)
                        case.get_by_role('button', name=re.compile('^Play .* film$')).click()
                        page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.paused && v.currentTime>.2}', arg=selector)
                        case.get_by_role('button', name=re.compile('^Pause .* film$')).click()
                        sources.append(source(page, selector))
                    assert len({item['original'] for item in sources}) == 4, sources
                    passed(label + ' / four distinct films seek both directions and play/pause', sources)
                # Real React navigation, rather than page teardown, must release Blobs.
                page.locator('a[href="/workspace"]').first.evaluate('e=>e.click()')
                page.wait_for_url('**/workspace')
                page.wait_for_function('window.__filmBlobs.active.size === 0')
                counts = page.evaluate('({created:__filmBlobs.created, revoked:__filmBlobs.revoked})')
                assert counts['created'] == counts['revoked'], counts
                passed(label + ' / browser video allocations released after navigation', counts)
                context.close()
            browser.close()
        assert not errors, errors
except Exception as error:
    failure = str(error)
    raise
finally:
    server.shutdown()
    server.server_close()
    (OUT / 'results.json').write_text(json.dumps({'checks': checks, 'errors': errors, 'failure': failure}, indent=2), encoding='utf-8')
