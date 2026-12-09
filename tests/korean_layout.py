"""Audit Korean words, text bounds, readable sizes and header layout at real widths."""
from pathlib import Path
import ast
import json
import os
import re
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:4177').rstrip('/')
OUT = ROOT / os.environ.get('EXPERLOOM_KO_LAYOUT_OUT', 'test-results/korean-layout')
OUT.mkdir(parents=True,exist_ok=True)
def constant(filename,name):
    tree=ast.parse((ROOT/'tests'/filename).read_text(encoding='utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(x,ast.Name) and x.id==name for x in n.targets))
AUDIT=constant('mobile_readability_audit.py','AUDIT')
WORDS=constant('korean_flows.py','WORDS')
ROUTES=['/','/explore','/requests','/contribute','/protocol','/about','/experience-model','/use-cases','/privacy','/terms','/workspace','/workspace/ownership','/workspace/contributions','/workspace/library','/workspace/saved','/workspace/requests','/workspace/settings','/experience/road-009','/experience/voice-011']
SPECS=[(320,844),(360,800),(390,844),(440,956),(768,1024),(820,1180),(956,440),(1280,800),(1440,900),(1920,1080)]
reports=[];errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width,height in SPECS:
        if os.environ.get('EXPERLOOM_KO_WIDTHS') and str(width) not in os.environ['EXPERLOOM_KO_WIDTHS'].split(','):continue
        context=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<1000,has_touch=width<1000)
        context.route(re.compile(r'/media/story/.*\.(mp4|webm)'),lambda route:route.abort())
        page=context.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
        for route in ROUTES:
            page.goto(BASE+'/ko'+route,wait_until='domcontentloaded')
            page.wait_for_selector('h1');page.evaluate('document.fonts.ready')
            page.add_style_tag(content='*{scroll-behavior:auto!important;transition-duration:0s!important;animation-duration:0s!important}')
            page.evaluate('''async()=>{for(let y=0;y<document.documentElement.scrollHeight;y+=800){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}scrollTo(0,0);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}''')
            header=page.evaluate('''()=>{const a=['.logo-link','.desktop-nav','.header-actions'].map(s=>document.querySelector('.site-header '+s)).filter(e=>e&&getComputedStyle(e).display!=='none').map(e=>({class:e.className,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right}));return a.flatMap((v,i)=>a.slice(i+1).filter(b=>v.right>b.left+2).map(b=>[v,b]))}''')
            pinned=page.evaluate('''()=>[...document.querySelectorAll('.cinema-scene-inner')].flatMap(e=>{const parent=e.closest('.story-sticky');if(!parent||getComputedStyle(parent).position!=='sticky')return [];return e.scrollHeight>parent.clientHeight+3?[{scene:e.closest('section').id,content:e.scrollHeight,available:parent.clientHeight}]:[]})''')
            report={'route':route,'expectedWidth':width,'height':height,**page.evaluate(AUDIT),'brokenWords':page.evaluate(WORDS),'headerOverlaps':header,'pinnedOverflow':pinned}
            reports.append(report)
            print(f'{width}x{height} {route}: clipped={len(report["issues"])} small={len(report["small"])} words={len(report["brokenWords"])} header={len(header)} pinned={len(pinned)}',flush=True)
        context.close()
    browser.close()
(OUT/'results.json').write_text(json.dumps({'reports':reports,'errors':errors},ensure_ascii=False,indent=2),encoding='utf-8')
summary={'pages':len(reports),'clipped':sum(len(x['issues']) for x in reports),'small':sum(len(x['small']) for x in reports),'brokenWords':sum(len(x['brokenWords']) for x in reports),'headerOverlaps':sum(len(x['headerOverlaps']) for x in reports),'pinnedOverflow':sum(len(x['pinnedOverflow']) for x in reports),'viewportMismatch':[x['route'] for x in reports if x['width']!=x['expectedWidth'] or x['scrollWidth']>x['expectedWidth']],'errors':errors}
print(json.dumps(summary),flush=True)
assert not any(summary[k] for k in summary if k!='pages'),summary
