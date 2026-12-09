"""Compare text by meaning, not DOM index, across desktop and touch markup."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

OUT=Path(__file__).resolve().parents[1]/'test-results/v5-content-audit'
OUT.mkdir(parents=True,exist_ok=True)
SCRIPT='''() => [...document.querySelectorAll('main *')].flatMap(e => {
  const text = [...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').replace(/\\s+/g,' ').trim();
  if(!text || ['SCRIPT','STYLE'].includes(e.tagName)) return [];
  let hidden='', parent=e;
  while(parent && parent!==document.body) {
    const s=getComputedStyle(parent);
    if(s.display==='none' || s.visibility==='hidden') {hidden=parent.className || parent.tagName;break;}
    parent=parent.parentElement;
  }
  return [{text,hidden,cls:e.className,tag:e.tagName}];
})'''
report=[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    desktop=browser.new_page(viewport={'width':1440,'height':900})
    mobile=browser.new_page(viewport={'width':390,'height':844})
    for route in ['/','/protocol','/about','/experience-model','/explore','/contribute','/requests','/experience/road-009','/workspace']:
        lists=[]
        for page,port in [(desktop,5176),(mobile,5177)]:
            page.goto(f'http://127.0.0.1:{port}'+route,wait_until='domcontentloaded');page.wait_for_selector('h1');page.evaluate('document.fonts.ready');page.wait_for_timeout(150)
            lists.append(page.evaluate(SCRIPT))
        seen={item['text'] for item in lists[1] if not item['hidden']}
        missing=[item for item in lists[0] if not item['hidden'] and item['text'] not in seen]
        report.append({'route':route,'missing':missing})
        print(json.dumps({'route':route,'missing':[{'text':x['text'],'cls':x['cls']} for x in missing]},ensure_ascii=True),flush=True)
    browser.close()
(OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
