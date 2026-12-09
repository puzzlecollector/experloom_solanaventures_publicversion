"""Collect strings actually presented across Korean routes for translation review."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:4177')
ROUTES = ['/', '/explore', '/requests', '/contribute', '/protocol', '/about', '/experience-model', '/use-cases', '/privacy', '/terms', '/missing',
          '/workspace', '/workspace/contributions', '/workspace/saved', '/workspace/library', '/workspace/ownership', '/workspace/requests', '/workspace/settings',
          '/experience/road-009', '/experience/task-010', '/experience/voice-011', '/experience/wearable-008', '/experience/craft-001', '/experience/city-002', '/experience/api-003', '/experience/robot-004', '/experience/human-005', '/experience/kitchen-006', '/experience/professional-007']
entries = {}
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={'width': 440, 'height': 956})
    context.add_init_script('window.__EXPERLOOM_I18N_AUDIT__=true')
    context.route('**/media/story/*.mp4', lambda route: route.abort())
    context.route('**/media/story/*.webm', lambda route: route.abort())
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    for route in ROUTES:
        page.goto(BASE + '/ko' + route, wait_until='domcontentloaded')
        page.wait_for_selector('main')
        page.evaluate('document.fonts.ready')
        page.evaluate("scrollTo(0,document.documentElement.scrollHeight)")
        page.wait_for_timeout(75)
        for key in page.evaluate('Array.from(window.__EXPERLOOM_MISSING_TRANSLATIONS__ || [])'):
            entries.setdefault(key, []).append(route)
    browser.close()
target = ROOT / 'design/i18n/runtime-missing.json'
target.write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'strings': len(entries), 'errors': errors}, ensure_ascii=False))
