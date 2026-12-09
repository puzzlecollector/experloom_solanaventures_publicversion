"""Inspect text itself, including content clipped by an overflow-hidden ancestor.

Document scrollWidth alone cannot detect clipped desktop grids inside a phone.
This audit traverses the page to reveal its sections, then checks text line boxes.
"""
from pathlib import Path
from collections import Counter
import json
import os
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:5177')
LABEL = os.environ.get('EXPERLOOM_AUDIT_LABEL', 'before')
WIDTHS = [int(x) for x in os.environ.get('EXPERLOOM_AUDIT_WIDTHS', '320,390,430').split(',')]
ROUTES = os.environ.get('EXPERLOOM_AUDIT_ROUTES', '/,/explore,/requests,/contribute,/protocol,/about,/experience-model,/experience/road-009,/experience/voice-011,/workspace,/workspace/ownership,/workspace/library,/workspace/settings,/privacy,/terms,/use-cases').split(',')
OUT = ROOT / 'test-results' / 'mobile-readability' / LABEL
OUT.mkdir(parents=True, exist_ok=True)

AUDIT = r'''() => {
  const issues = [], small = [], intentionalScroll = [];
  const describe = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().replace(/\s+/g,'.') : '');
  const path = e => [e.parentElement?.parentElement,e.parentElement,e].filter(Boolean).map(describe).join(' > ');
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; node = walker.nextNode();) {
    const text = node.textContent.replace(/\s+/g,' ').trim();
    const el = node.parentElement;
    if (!text || !el || el.closest('script,style,svg,[aria-hidden="true"],[inert]')) continue;
    const style = getComputedStyle(el);
    if (style.visibility !== 'visible') continue;
    let shown = true, scroller = null, left = 0, right = innerWidth, clipper = 'viewport';
    for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
      const s = getComputedStyle(a), r = a.getBoundingClientRect();
      if (s.display === 'none' || parseFloat(s.opacity) < .05) { shown = false; break; }
      if (['auto','scroll'].includes(s.overflowX) && a.scrollWidth > a.clientWidth + 3) scroller = describe(a);
      if (['hidden','clip'].includes(s.overflowX) && r.width > 0) {
        const nextLeft = Math.max(left, r.left), nextRight = Math.min(right, r.right);
        if (nextLeft !== left || nextRight !== right) clipper = describe(a);
        left = nextLeft; right = nextRight;
      }
    }
    if (!shown) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter(r => r.width > .1 && r.height > .1);
    if (!rects.length) continue;
    const size = parseFloat(style.fontSize);
    const data = {text:text.slice(0,140),selector:path(el),size,lineHeight:style.lineHeight,top:Math.round(rects[0].top+scrollY)};
    if (size < 13.9) small.push(data);
    const outside = rects.filter(r => r.left < left - 2 || r.right > right + 2);
    if (outside.length) {
      const entry = {...data,left:Math.round(Math.min(...rects.map(r=>r.left))),right:Math.round(Math.max(...rects.map(r=>r.right))),clip:[Math.round(left),Math.round(right)],clipper,scroller};
      (scroller ? intentionalScroll : issues).push(entry);
    }
  }
  return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,issues,small,intentionalScroll};
}'''

reports = []
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in WIDTHS:
        context = browser.new_context(viewport={'width':width,'height':956 if width==440 else 844},device_scale_factor=3 if width==440 else 1,is_mobile=True,has_touch=True)
        # Media decoding is covered by the interaction suite, not this layout audit.
        context.route('**/media/story/*.mp4',lambda route:route.abort())
        context.route('**/media/story/*.webm',lambda route:route.abort())
        page = context.new_page()
        page.on('pageerror',lambda error:errors.append(str(error)))
        for route in ROUTES:
            page.goto(BASE+route,wait_until='domcontentloaded')
            page.wait_for_selector('h1')
            page.evaluate('document.fonts.ready')
            page.add_style_tag(content='*{scroll-behavior:auto!important;transition-duration:0s!important;animation-duration:0s!important}')
            page.evaluate('''async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}scrollTo(0,0);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}''')
            report = {'route':route,'expectedWidth':width,**page.evaluate(AUDIT)}
            reports.append(report)
            print(f'{width} {route}: {len(report["issues"])} clipped text lines; {len(report["small"])} text nodes below 14px',flush=True)
        context.close()
    browser.close()
(OUT/'results.json').write_text(json.dumps({'base':BASE,'reports':reports,'errors':errors},indent=2),encoding='utf-8')
counts = Counter((issue['selector'],issue['text'],issue['size']) for report in reports for issue in report['issues'])
small = Counter((issue['selector'],issue['size']) for report in reports for issue in report['small'])
(OUT/'summary.json').write_text(json.dumps({'clipped':[{'count':n,'selector':k[0],'text':k[1],'size':k[2]} for k,n in counts.most_common()],'small':[{'count':n,'selector':k[0],'size':k[1]} for k,n in small.most_common()]},indent=2),encoding='utf-8')
summary={'pages':len(reports),'clipped':sum(len(r['issues']) for r in reports),'small':sum(len(r['small']) for r in reports),'viewport_mismatches':[{'route':r['route'],'expected':r['expectedWidth'],'actual':r['width'],'scrollWidth':r['scrollWidth']} for r in reports if r['width']!=r['expectedWidth'] or r['scrollWidth']>r['expectedWidth']],'errors':errors}
print(json.dumps(summary),flush=True)
if os.environ.get('EXPERLOOM_REQUIRE_CLEAN')=='1':
    assert not summary['clipped'] and not summary['small'] and not summary['viewport_mismatches'] and not errors,summary
