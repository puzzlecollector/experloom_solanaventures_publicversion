from pathlib import Path
import json
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch()
    context=browser.new_context(viewport={'width':320,'height':700},is_mobile=True,has_touch=True)
    page=context.new_page();page.goto('http://127.0.0.1:5177/experience/road-009',wait_until='domcontentloaded')
    page.get_by_role('button',name='Add to knowledge bag',exact=True).click()
    cart=page.get_by_role('dialog',name='Your knowledge bag (1)')
    cart.get_by_label('Buyer / organization').fill('Layout probe');cart.get_by_role('checkbox').check()
    cart.get_by_role('button',name='Open a preview wallet',exact=True).click()
    page.get_by_role('button',name='Open preview wallet',exact=True).click()
    cart.get_by_role('button',name='Pay with demo LIVD',exact=True).click()
    page.get_by_role('button',name='Manage knowledge ownership',exact=True).click()
    page.wait_for_timeout(200)
    result=page.evaluate('''()=>({width:innerWidth,visual:visualViewport.width,scale:visualViewport.scale,sx:scrollX,els:[...document.querySelectorAll('body *')].filter(e=>!e.closest('svg')).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,cls:e.className,text:e.textContent.slice(0,100),x:r.x,w:r.width,right:r.right,sw:e.scrollWidth,cw:e.clientWidth,display:s.display,width:s.width,min:s.minWidth,max:s.maxWidth,flex:s.flex,grid:s.gridTemplateColumns,wrap:s.overflowWrap}}).filter(x=>x.w>0 && (x.right>321 || x.x< -1)).sort((a,b)=>b.right-a.right).slice(0,45)})''')
    Path('test-results/mobile-readability/ownership-width.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    print(json.dumps(result,indent=2))
    browser.close()
