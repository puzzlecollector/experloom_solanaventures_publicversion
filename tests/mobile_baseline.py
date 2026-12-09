"""Find desktop content that V4 removed at its phone breakpoint."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'design'
ROUTES = ['/', '/protocol', '/about', '/experience-model', '/explore', '/contribute', '/requests', '/experience/road-009', '/workspace']
SCRIPT = '''() => [...document.querySelectorAll('main *')].flatMap((e, i) => {
  const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
  if (!own || ['SCRIPT','STYLE'].includes(e.tagName)) return [];
  let hidden = '', parent = e;
  while(parent && parent !== document.body) {
    const s = getComputedStyle(parent);
    if(s.display === 'none' || s.visibility === 'hidden') {hidden = parent.className || parent.tagName;break;}
    parent = parent.parentElement;
  }
  return [{key: i + ':' + own, text: own, hidden, tag: e.tagName, cls: e.className}];
})'''
reports = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width':1440,'height':900})
    for route in ROUTES:
        page.goto('http://127.0.0.1:5176' + route, wait_until='domcontentloaded')
        page.wait_for_selector('h1')
        page.evaluate('document.fonts.ready')
        page.set_viewport_size({'width':1440,'height':900})
        page.wait_for_timeout(80)
        desktop = {r['key']:r for r in page.evaluate(SCRIPT)}
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(80)
        mobile = page.evaluate(SCRIPT)
        missing = [r for r in mobile if r['hidden'] and r['key'] in desktop and not desktop[r['key']]['hidden']]
        reports.append({'route':route,'missing':missing})
        print(json.dumps({'route':route, 'hidden_groups':sorted(set(r['hidden'] for r in missing)), 'count':len(missing)}),flush=True)
    browser.close()
(OUT/'v4-mobile-content-audit.json').write_text(json.dumps(reports,indent=2),encoding='utf-8')
