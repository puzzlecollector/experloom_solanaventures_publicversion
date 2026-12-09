"""Capture the new cinematic chapters and functional routes for visual review."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

BASE='http://127.0.0.1:5174'
OUT=Path(__file__).resolve().parents[1]/'test-results'/'v2-review'
OUT.mkdir(parents=True,exist_ok=True)
results=[]
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    for label,width,height in [('desktop',1440,900),('short',1440,720),('mobile',390,844)]:
        context=browser.new_context(viewport={'width':width,'height':height})
        page=context.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(BASE,wait_until='domcontentloaded')
        page.wait_for_function('document.querySelector(".cinema-hero h1") !== null')
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(1200)
        for scene in ['beginning','why-experloom','use-cases','fresh-knowledge','physical-intelligence','professional-judgment','human-perspectives','everyday-discovery','how-it-works','the-exchange','experience-horizon','enter-the-exchange','your-next-chapter']:
            page.locator('#'+scene).evaluate('''el=>{const sticky=el.querySelector('.story-sticky');const pinned=sticky&&getComputedStyle(sticky).position==='sticky';window.scrollTo({top:el.getBoundingClientRect().top+scrollY+(pinned?(el.offsetHeight-innerHeight)*.35:-85),behavior:'instant'})}''')
            page.wait_for_timeout(650)
            path=OUT/f'{label}-{scene}.png'
            page.screenshot(path=str(path),animations='disabled')
            metrics=page.evaluate('''()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,h1:document.querySelectorAll('h1').length,clippedChapters:[...document.querySelectorAll('.cinema-section:not(.cinema-hero):not(.cinema-finale) > .story-sticky, .cinema-home .settlement-scene > .story-sticky')].filter(e=>{const c=e.querySelector('.cinema-scene-inner')||e;return getComputedStyle(e).position==='sticky'&&c.scrollHeight>c.clientHeight+2}).map(e=>{const c=e.querySelector('.cinema-scene-inner')||e;return {id:e.parentElement.id,available:c.clientHeight,content:c.scrollHeight}}),visibleVideos:[...document.querySelectorAll('video')].filter(v=>{const r=v.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight}).map(v=>({ready:v.readyState,duration:v.duration,time:v.currentTime}))})''')
            results.append({'view':label,'scene':scene,'metrics':metrics,'image':str(path)})
            if label == 'mobile' and scene in ['physical-intelligence','professional-judgment','human-perspectives','everyday-discovery','how-it-works']:
                page.locator('#'+scene).screenshot(path=str(OUT/f'{label}-{scene}-full.png'),animations='disabled')
        for route,anchor in [('/explore','knowledge-market'),('/requests','request-board'),('/contribute','contribution-studio'),('/workspace/ownership',None),('/protocol','ownership-path'),('/experience-model','experience-loop'),('/experience/professional-007','asset-details'),('/use-cases','possibilities')]:
            page.goto(BASE+route,wait_until='domcontentloaded')
            page.wait_for_function('document.querySelector("h1") !== null')
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(250)
            if anchor:
                page.locator('#'+anchor).evaluate("e=>e.scrollIntoView({behavior:'instant',block:'start'})")
            page.wait_for_timeout(400)
            path=OUT/(label+'-'+route.strip('/').replace('/','-')+'.png')
            page.screenshot(path=str(path),animations='disabled')
            results.append({'view':label,'route':route,'width':width,'scrollWidth':page.evaluate('document.documentElement.scrollWidth'),'image':str(path)})
        context.close()
    browser.close()
(OUT/'results.json').write_text(json.dumps({'screens':results,'errors':errors},indent=2),encoding='utf-8')
print(json.dumps({'screens':len(results),'errors':errors,'overflows':[row for row in results if row.get('metrics',{}).get('scrollWidth',row.get('scrollWidth'))>row.get('metrics',{}).get('width',row.get('width',0))], 'clippedChapters':list({json.dumps(issue) for row in results for issue in row.get('metrics',{}).get('clippedChapters',[])})},indent=2))
