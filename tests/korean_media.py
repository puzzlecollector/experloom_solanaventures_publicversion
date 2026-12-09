"""Real Korean film playback, scroll seeking, touch controls, chapters and sound."""
from pathlib import Path
import ast
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE=os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:4177').rstrip('/')
OUT=ROOT/os.environ.get('EXPERLOOM_KO_MEDIA_OUT','test-results/korean-media')
OUT.mkdir(parents=True,exist_ok=True)
catalog=json.loads((ROOT/'src/i18n/ko.json').read_text(encoding='utf-8'))
tree=ast.parse((ROOT/'tests/cinema.py').read_text(encoding='utf-8'))
AUDIO=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(x,ast.Name) and x.id=='AUDIO_PROBE' for x in n.targets))
checks=[];errors=[];missing={}
def record(name,data=None):
    checks.append({'check':name,'data':data});print('PASS: '+name,flush=True)
def ready(page,selector):
    page.wait_for_function('s=>{const v=document.querySelector(s);return v?.readyState>=2&&v.videoWidth>0&&v.seekable.length&&v.seekable.end(v.seekable.length-1)>=v.duration-.1}',arg=selector,timeout=30000)
def info(page,selector):
    return page.locator(selector).evaluate('v=>({source:v.dataset.originalSrc||v.currentSrc,duration:v.duration,time:v.currentTime,width:v.videoWidth,height:v.videoHeight})')
def jump(page,ident,fraction=.25):
    page.keyboard.press('ArrowDown')
    page.locator('#'+ident).evaluate('''(e,f)=>{const s=e.querySelector('.story-sticky');scrollTo({top:e.getBoundingClientRect().top+scrollY+(getComputedStyle(s).position==='sticky'?(e.offsetHeight-innerHeight)*f:-100),behavior:'instant'})}''',fraction)
    page.wait_for_timeout(150)
failure=None
try:
    with sync_playwright() as p:
        for engine,width,height in [('chromium',1440,900),('chromium',440,956),('webkit',390,844)]:
            browser=getattr(p,engine).launch()
            context=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=3 if width==440 else 1,is_mobile=width<1000,has_touch=width<1000)
            context.add_init_script(AUDIO)
            context.add_init_script('window.__EXPERLOOM_I18N_AUDIT__=true')
            page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(20000)
            tag=f'{engine}-{width}'
            page.goto(BASE+'/ko/',wait_until='domcontentloaded');page.wait_for_selector('h1');page.evaluate('document.fonts.ready')
            expect(page.locator('html')).to_have_attribute('lang','ko')
            assert page.evaluate('window.__audioProbes.length')==0
            ready(page,'#beginning video')
            opening=info(page,'#beginning video');assert abs(opening['duration']-36)<.1,opening
            page.screenshot(path=str(OUT/(tag+'-opening.png')),scale='css')
            if width>1000:
                for fraction in [.25,.55,.13]:
                    jump(page,'beginning',fraction)
                    page.wait_for_function('()=>{const e=document.querySelector("#beginning");const v=e.querySelector("video");const f=parseFloat(e.style.getPropertyValue("--p"));return v&&!v.seeking&&Math.abs(v.currentTime-(v.duration-.06)*f)<.35}')
            record(tag+' / Korean opening and scroll film',opening)

            sources=[]
            actions=[('driving-intelligence','Rain'),('physical-intelligence','Add the person’s context'),('human-voices','Attach the recording context'),('everyday-discovery','Add the goal and outcome')]
            for ident,action in actions:
                jump(page,ident)
                case=page.locator('#'+ident);selector='#'+ident+' .case-background video'
                ready(page,selector)
                if width<1000:
                    slider=case.get_by_role('slider')
                    slider.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                    ready(page,selector);expect(slider).to_be_enabled()
                    assert '영상' in slider.get_attribute('aria-label')
                    slider.focus();slider.press('End');expect(slider).to_have_value('100')
                    page.wait_for_function('s=>{const v=document.querySelector(s);return v&&!v.seeking&&Math.abs(v.currentTime-v.duration+.06)<.35}',arg=selector)
                    slider.press('Home')
                    page.wait_for_function('s=>{const v=document.querySelector(s);return v&&!v.seeking&&v.currentTime<.3}',arg=selector)
                    case.locator('.touch-film-tools > button').click()
                    page.wait_for_function('s=>{const v=document.querySelector(s);return v&&!v.paused&&v.currentTime>.2}',arg=selector)
                    case.locator('.touch-film-tools > button').click()
                sources.append(info(page,selector))
                case.get_by_role('button',name=catalog[action],exact=True).click()
                fit=case.locator('.cinema-scene-inner').evaluate('e=>({content:e.scrollHeight,available:e.closest(".story-sticky").clientHeight,pinned:getComputedStyle(e.closest(".story-sticky")).position==="sticky"})')
                assert not fit['pinned'] or fit['content']<=fit['available']+3,{'scene':ident,**fit}
                if ident=='physical-intelligence':page.screenshot(path=str(OUT/(tag+'-task-context.png')),scale='css')
            assert len({s['source'] for s in sources})==4,sources
            assert page.evaluate('document.documentElement.scrollWidth')==width
            record(tag+' / four distinct films, controls and expanded Korean examples',sources)

            page.evaluate("scrollTo({top:0,behavior:'instant'})")
            page.get_by_role('button',name=catalog['Watch the story'],exact=False).click()
            modal=page.locator('.cinema-player-modal');expect(modal).to_be_visible()
            modal.locator('.film-chapters button').nth(2).click()
            ready(page,'.cinema-player-modal video')
            page.wait_for_function('()=>{const v=document.querySelector(".cinema-player-modal video");return !v.seeking&&v.currentTime>=12&&v.currentTime<18}')
            page.locator('.cinema-player-modal video').evaluate('v=>v.pause()')
            if width<1000:
                page.set_viewport_size({'width':956,'height':440})
                ready(page,'.cinema-player-modal video')
                page.wait_for_function('()=>{const v=document.querySelector(".cinema-player-modal video");return !v.seeking&&(v.dataset.originalSrc||v.currentSrc).includes("/v4-manifesto.")&&v.currentTime>=12&&v.currentTime<18}')
                page.set_viewport_size({'width':width,'height':height})
                ready(page,'.cinema-player-modal video')
            page.keyboard.press('Escape');expect(modal).to_have_count(0)
            record(tag+' / translated film chapters and orientation')
            page.locator('.site-header .sound-switch').click()
            if page.evaluate('!!(window.AudioContext||window.webkitAudioContext)'):
                page.wait_for_function('window.__audioProbes.length===1&&window.__audioProbes[0].context.state==="running"')
                page.wait_for_function('window.__audioPeak()>.000001')
                page.locator('.site-header .sound-switch').click()
                expect(page.locator('.site-header .sound-switch')).to_have_attribute('aria-pressed','false')
                record(tag+' / opt-in sound plays and mutes')
            else:
                # Windows Playwright WebKit does not provide Web Audio. Check the
                # real unavailable state, rather than claiming audio was tested.
                expect(page.locator('.site-header .sound-switch')).to_be_disabled()
                expect(page.locator('.site-header .sound-switch')).to_have_attribute('title',catalog['Sound is unavailable in this browser'])
                record(tag+' / localized unsupported-audio fallback',{'audioPlaybackVerified':False,'reason':'Web Audio is unavailable in this browser build'})
            for key in page.evaluate('Array.from(window.__EXPERLOOM_MISSING_TRANSLATIONS__||[])'):missing.setdefault(key,[]).append(tag)
            context.close();browser.close()
        assert not errors,errors
except Exception as error:
    failure=str(error);raise
finally:
    (OUT/'results.json').write_text(json.dumps({'base':BASE,'checks':checks,'errors':errors,'failure':failure},ensure_ascii=False,indent=2),encoding='utf-8')
    (OUT/'missing.json').write_text(json.dumps(missing,ensure_ascii=False,indent=2),encoding='utf-8')
