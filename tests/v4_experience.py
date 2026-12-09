"""Exercise edition 04 in Chromium, WebKit and Firefox, including touch layouts.

Tests real media decoding/seeking, buyer discovery, linked contribution flows,
audio consent, restricted rights, fallback posters and reduced motion.
"""
from pathlib import Path
import ast
import json
import os
import re
from playwright.sync_api import sync_playwright, expect

BASE=os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:4176')
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-results'/'v4-experience';OUT.mkdir(parents=True,exist_ok=True)
checks=[];errors=[]
tree=ast.parse((ROOT/'tests'/'cinema.py').read_text(encoding='utf-8'))
AUDIO_PROBE=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='AUDIO_PROBE' for t in n.targets))

def passed(name,details=None):
 checks.append({'name':name,'details':details,'passed':True});print('PASS:',name,details or '',flush=True)

def jump(page,ident,fraction=.3):
 page.locator('#'+ident).evaluate('''(e,f)=>{const s=e.querySelector('.story-sticky');const pinned=s&&getComputedStyle(s).position==='sticky';let offset=pinned?(e.offsetHeight-innerHeight)*f:-82;if(e.id==='beginning'&&!pinned)offset=(e.offsetHeight-innerHeight*.45)*f;window.scrollTo({top:e.getBoundingClientRect().top+scrollY+offset,behavior:'instant'})}''',fraction)
 page.wait_for_timeout(180)

def decoded(page,selector):
 page.wait_for_function('s=>{const v=document.querySelector(s);return v&&v.readyState>=2&&v.videoWidth>0}',arg=selector,timeout=20000)

def synced(page):
 page.wait_for_function('''()=>{const e=document.querySelector('#beginning');const v=e.querySelector('video');const p=parseFloat(e.style.getPropertyValue('--p'));return v&&v.readyState>=2&&!v.seeking&&Math.abs(v.currentTime-p*(v.duration-.06))<.25}''',timeout=20000)

with sync_playwright() as p:
 try:
  specs=[('chromium',1440,900,False),('chromium',390,844,True),('webkit',1440,900,False),('webkit',390,844,True),('firefox',1366,768,False)]
  for engine,w,h,touch in specs:
   browser=getattr(p,engine).launch();options={'viewport':{'width':w,'height':h},'has_touch':touch,'accept_downloads':True}
   if engine!='firefox':options['is_mobile']=touch
   context=browser.new_context(**options);context.add_init_script(AUDIO_PROBE)
   page=context.new_page();page.set_default_timeout(12000);label=f'{engine}-{w}'
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('.cinema-hero h1');page.evaluate('document.fonts.ready')
   decoded(page,'#beginning video')
   video=page.locator('#beginning video')
   data=video.evaluate('v=>({width:v.videoWidth,height:v.videoHeight,duration:v.duration,src:v.currentSrc})')
   # Windows WebKit can report its scaled decoder output after rendering.
   # Assert the selected rendition and aspect; encoded dimensions are checked by ffprobe.
   assert ('/v4-manifesto-mobile.' if w<761 else '/v4-manifesto.') in data['src'],data
   assert data['width']>0 and abs(data['width']/data['height']-(640/900 if w<761 else 1440/810))<.02,data
   assert data['duration']==36,data
   assert page.evaluate('window.__audioProbes.length')==0
   page.wait_for_function('document.querySelector("#beginning video").currentTime>.15')
   for fraction in [.25,.55,.13]:jump(page,'beginning',fraction);synced(page)
   jump(page,'buyer-demand');expect(page.locator('#beginning video')).to_have_count(0)
   jump(page,'beginning',.2);decoded(page,'#beginning video');synced(page)
   passed(label+' / decoded playback, forward/backward scroll and re-entry',data)

   jump(page,'buyer-demand')
   board=page.locator('#buyer-demand');board.locator('.demand-selector>button').nth(2).click()
   expect(board.get_by_role('heading',name='Everyday phrases, in your voice.')).to_be_visible()
   board.get_by_role('button',name='Why would AI teams want this?').click()
   evidence=page.get_by_role('dialog',name='Real needs behind the examples');expect(evidence.locator('.evidence-list a')).to_have_count(4)
   expect(evidence).to_contain_text('not Experloom customers')
   page.keyboard.press('Escape');expect(evidence).to_have_count(0)
   board.get_by_role('link',name='See the full brief').click()
   brief=page.get_by_role('dialog',name='A brief for your experience');expect(brief).to_be_visible();expect(brief).to_contain_text('Everyday phrases, in your voice.')
   brief.get_by_label('How does your experience fit?',exact=True).fill('I can record my own voice with transcripts and the requested recording context.')
   brief.get_by_role('button',name='Save my interest',exact=True).click();expect(brief.get_by_text('Your interest is saved.')).to_be_visible()
   saved=page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v4")).applications')
   assert saved[0]['requestId']=='req-voice',saved
   brief.get_by_role('button',name='Contribute to this request',exact=True).click()
   expect(page).to_have_url(re.compile(r'/contribute\?request=req-voice'))
   expect(page.locator('.request-context')).to_contain_text('Everyday phrases, in your voice.')
   page.get_by_label('Your experience',exact=True).fill('I am recording my own voice and preserving each natural pause, correction and pronunciation with an accurate transcript.')
   page.get_by_role('button',name='Continue',exact=True).click()
   expect(page.locator('select').first).to_have_value('Speech & language')
   passed(label+' / buyer selection, evidence, deep-linked brief, interest and linked contribution')

   page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('#driving-intelligence')
   jump(page,'driving-intelligence');road=page.locator('#driving-intelligence')
   road.get_by_role('button',name='Rain',exact=True).click();expect(road.locator('.brief-match')).to_contain_text('A possible match.')
   road.get_by_role('button',name='Low visibility',exact=True).click();expect(road.locator('.brief-match')).to_contain_text('The missing detail matters.')
   road.get_by_role('button',name='Daylight',exact=True).click();expect(road.locator('.brief-match')).to_contain_text('Different brief.')
   jump(page,'physical-intelligence');task=page.locator('#physical-intelligence');task.get_by_role('button',name='Add the person’s context',exact=True).click()
   expect(task.locator('.task-sequence')).to_contain_text('release, flatten, then fold.')
   fit=task.evaluate('''e=>{const s=e.querySelector('.story-sticky'),c=e.querySelector('.cinema-scene-inner');return {pinned:getComputedStyle(s).position==='sticky',available:s.clientHeight,content:c.scrollHeight}}''')
   assert not fit['pinned'] or fit['content']<=fit['available']+2,fit
   jump(page,'human-voices');voice=page.locator('#human-voices');voice.get_by_role('button',name='Natural pauses',exact=True).click();expect(voice).to_contain_text('How people correct themselves')
   voice.get_by_role('button',name='Attach the recording context',exact=True).click();expect(voice).to_contain_text('pauses preserved')
   jump(page,'everyday-discovery');pov=page.locator('#everyday-discovery');pov.get_by_role('button',name='Add the goal and outcome',exact=True).click();expect(pov).to_contain_text('Pack the cup in the box.')
   passed(label+' / all four new experience interactions and expanded layout')

   page.goto(BASE+'/use-cases',wait_until='domcontentloaded');page.get_by_role('button',name='Driving AI',exact=True).click()
   expect(page.locator('.case-scene')).to_have_count(1);expect(page.locator('.case-scene')).to_have_id('driving-intelligence')
   page.get_by_role('button',name='Specialist AI',exact=True).click();expect(page.locator('.case-scene')).to_have_count(2)
   page.goto(BASE+'/experience/voice-011',wait_until='domcontentloaded');page.wait_for_selector('.license-choices')
   expect(page.locator('.license-choices input[value="ownership"]')).to_have_count(0)
   expect(page.locator('.purpose-permissions')).to_contain_text('No voice cloning')
   expect(page.locator('.license-choices input[value="commercial"]')).to_be_checked()
   passed(label+' / audience filters and purpose-limited speech rights')

   if touch:
    page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1')
    page.get_by_role('button',name='Open navigation',exact=True).click();menu=page.get_by_role('dialog',name='Explore Experloom')
    menu.get_by_role('button',name='Sound settings',exact=True).click()
    volume=menu.get_by_label('Sound volume',exact=True);volume.focus();volume.press('Home')
    for _ in range(45): volume.press('ArrowRight')
    expect(menu.get_by_label('Sound volume',exact=True)).to_have_value('45')
    menu.get_by_role('link',name='Open requests',exact=True).click();expect(menu).to_have_count(0)
    assert page.evaluate('document.documentElement.scrollWidth')==w
    page.goto(BASE,wait_until='domcontentloaded');decoded(page,'#beginning video')
    page.set_viewport_size({'width':844,'height':390});decoded(page,'#beginning video')
    page.wait_for_function('''()=>{const v=document.querySelector('#beginning video');return v?.readyState>=2&&v.videoWidth>0&&v.currentSrc.includes('/v4-manifesto.')}''')
    assert page.evaluate('document.documentElement.scrollWidth')==844
    jump(page,'beginning',.25);synced(page)
    page.set_viewport_size({'width':390,'height':844});decoded(page,'#beginning video')
    page.wait_for_function('''()=>{const v=document.querySelector('#beginning video');return v?.readyState>=2&&v.videoWidth>0&&v.currentSrc.includes('/v4-manifesto-mobile.')}''')
    jump(page,'beginning',.2);synced(page)
    passed(label+' / touch menu, settings and portrait-landscape rotation')

   if engine=='chromium' and not touch:
    page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1')
    page.locator('.site-header .sound-switch').click();page.wait_for_function('window.__audioProbes.length===1 && window.__audioProbes[0].context.state==="running"')
    page.wait_for_function('window.__audioPeak()>.000001')
    count=page.evaluate('window.__audioProbes[0].oscillators')
    page.get_by_role('button',name='Browse story chapters',exact=True).click();assert page.evaluate('window.__audioProbes[0].oscillators')>count
    page.keyboard.press('Escape');page.locator('.site-header .sound-switch').click();passed('Original sound begins only after user consent; click cues produce audio')
    page.get_by_role('button',name=re.compile('Watch the story')).click();movie=page.get_by_role('dialog',name='The human source. An Experloom film.')
    decoded(page,'.cinema-player-modal video');page.wait_for_function('document.querySelector(".cinema-player-modal video").currentTime>.2')
    movie.get_by_role('button',name=re.compile('Play chapter 3:')).click();page.wait_for_function('document.querySelector(".cinema-player-modal video").currentTime>=12')
    page.keyboard.press('Escape');expect(movie).to_have_count(0);passed('36-second story player, chapter navigation and keyboard close')
   page.screenshot(path=str(OUT/(label+'.png')))
   context.close();browser.close()

  browser=p.chromium.launch()
  reduced=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',is_mobile=True,has_touch=True)
  page=reduced.new_page();page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1');expect(page.locator('video')).to_have_count(0)
  expect(page.get_by_role('heading',level=1)).to_be_visible();jump(page,'driving-intelligence');page.get_by_role('button',name='Rain',exact=True).click();expect(page.locator('#driving-intelligence .brief-match')).to_contain_text('A possible match.')
  passed('Reduced-motion preference uses posters and preserves useful interactions');reduced.close()
  fallback=browser.new_context(viewport={'width':390,'height':844});fallback.route(re.compile(r'/media/story/.*\.(webm|mp4)'),lambda route:route.abort())
  page=fallback.new_page();page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('.cinema-hero h1');page.wait_for_timeout(700)
  image=page.locator('#beginning .story-film>img');expect(image).to_be_visible();assert image.evaluate('i=>i.complete&&i.naturalWidth>0');expect(page.get_by_role('link',name='Find your first brief')).to_be_visible()
  passed('Blocked video downloads fall back to a visible poster and working calls to action');fallback.close();browser.close()
  assert not errors,errors
 except Exception as e:
  try:page.screenshot(path=str(OUT/'failure.png'))
  except Exception:pass
  (OUT/'results.json').write_text(json.dumps({'checks':checks,'errors':errors,'failure':str(e)},indent=2),encoding='utf-8')
  raise
(OUT/'results.json').write_text(json.dumps({'checks':checks,'errors':errors},indent=2),encoding='utf-8')
print('Completed',len(checks),'groups with no runtime errors.',flush=True)
