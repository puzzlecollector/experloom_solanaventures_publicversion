import json
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = getattr(p, sys.argv[1] if len(sys.argv)>1 else 'chromium').launch()
    page = browser.new_page(viewport={'width':440, 'height':956})
    page.goto('http://127.0.0.1:5178', wait_until='domcontentloaded')
    page.wait_for_timeout(2500)
    print(json.dumps(page.evaluate('''async()=>{
      const v = document.createElement('video');
      const response = await fetch('/media/story/v4-manifesto-mobile.mp4');
      const state = await fetch('/api/state');
      const body = await state.json();
      const geometry = selector => {const e=document.querySelector(selector);const s=getComputedStyle(e);const r=e.getBoundingClientRect();return {selector,width:r.width,left:r.left,right:r.right,maxWidth:s.maxWidth,cssWidth:s.width,minWidth:s.minWidth,boxSizing:s.boxSizing,flexShrink:s.flexShrink}};
      return {
        codecs:{mp4:v.canPlayType('video/mp4; codecs="avc1.42E01E"'),webm:v.canPlayType('video/webm; codecs="vp9"')},
        status:response.status,type:response.headers.get('content-type'),apiStatus:state.status,experiences:body.experiences?.length,
        videos:[...document.querySelectorAll('.v6-film video')].slice(0,3).map(v=>({src:v.currentSrc,error:v.error?.message,code:v.error?.code,network:v.networkState})),
        geometry:['.v6-hero','.v6-hero>.v6-film','.v6-hero>.v6-film video','.v6-hero>.v6-film img'].map(geometry)
      }
    }'''),indent=2))
    browser.close()
