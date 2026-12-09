from pathlib import Path
import json
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[1]/'test-results/v5-rotation-details'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page.goto('http://127.0.0.1:4177',wait_until='domcontentloaded');page.wait_for_selector('h1');page.evaluate('document.fonts.ready')
    page.locator('#driving-intelligence').evaluate("e=>scrollTo({top:e.getBoundingClientRect().top+scrollY-105,behavior:'instant'})")
    page.wait_for_function("document.querySelector('#driving-intelligence video')?.readyState>=2")
    page.wait_for_timeout(300)
    page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(2500)
    result=page.evaluate('''async()=>{const e=document.querySelector('#driving-intelligence .story-film');const fresh=await new Promise(resolve=>{const observer=new IntersectionObserver(([a])=>{resolve({visible:a.isIntersecting,rect:a.boundingClientRect.toJSON(),intersection:a.intersectionRect.toJSON(),root:a.rootBounds.toJSON()});observer.disconnect()},{rootMargin:'400px'});observer.observe(e)});return {fresh,viewport:{width:innerWidth,height:innerHeight,visualTop:visualViewport.offsetTop,visualHeight:visualViewport.height,scale:visualViewport.scale,pageTop:visualViewport.pageTop},scrollY,style:getComputedStyle(e).cssText,html:e.outerHTML.slice(0,900),box:e.getBoundingClientRect().toJSON(),ancestors:[e,e.parentElement,e.parentElement.parentElement,e.parentElement.parentElement.parentElement].map(n=>({cls:n.className,rect:n.getBoundingClientRect().toJSON(),position:getComputedStyle(n).position,overflow:getComputedStyle(n).overflow,transform:getComputedStyle(n).transform})),videos:[...document.querySelectorAll('video')].map(v=>({src:v.currentSrc,ready:v.readyState,top:v.getBoundingClientRect().top}))}}''')
    print(json.dumps(result),flush=True);(out/'result.json').write_text(json.dumps(result,indent=2))
    page.screenshot(path=str(out/'rotated.png'));browser.close()
