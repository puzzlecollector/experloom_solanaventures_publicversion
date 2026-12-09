"""Decode, scroll-seek, replay and reduce motion in the actual V6 films."""
from pathlib import Path
import ast
import json
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'http://127.0.0.1:5178').rstrip('/')
OUT = ROOT/'test-results/v6-media'
OUT.mkdir(parents=True, exist_ok=True)
results, errors = [], []
audio_tree=ast.parse((ROOT/'tests/cinema.py').read_text('utf-8'))
AUDIO_PROBE=next(ast.literal_eval(n.value) for n in audio_tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='AUDIO_PROBE' for t in n.targets))

with sync_playwright() as p:
    for engine, width, height in [('chromium',1440,1000), ('chromium',440,956), ('webkit',390,844)]:
        print(f'Checking {engine} {width}x{height}',flush=True)
        browser = getattr(p, engine).launch()
        context = browser.new_context(viewport={'width':width,'height':height},is_mobile=width<1000,has_touch=width<1000)
        context.add_init_script(AUDIO_PROBE)
        page = context.new_page()
        page.set_default_timeout(30000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(BASE,wait_until='domcontentloaded')
        page.wait_for_function('document.querySelector(".v6-hero video")?.readyState>=2')
        hero = page.locator('.v6-hero video')
        before = hero.evaluate('(v)=>v.currentTime')
        page.wait_for_timeout(650)
        after = hero.evaluate('(v)=>v.currentTime')
        assert after > before+.1, 'Hero film did not advance'
        results.append({'engine':engine,'width':width,'check':'hero decoded and played','secondsAdvanced':round(after-before,3)})
        hero_control=page.locator('.v6-hero .v6-film-control')
        hero_control.click()
        page.wait_for_timeout(200)
        assert hero.evaluate('(v)=>v.paused')
        hero_control.click()
        page.wait_for_function('document.querySelector(".v6-hero video").paused===false')
        hero_control.click()
        page.wait_for_timeout(200)
        assert hero.evaluate('(v)=>v.paused'), 'A manually played scene must stay paused after a second pause'
        hero_control.click()
        results.append({'engine':engine,'width':width,'check':'hero pause, manual replay and pause again remain stable'})
        sound = page.locator('.v6-hero-bottom button')
        sound.click()
        if page.evaluate('typeof window.__audioPeak === "function"'):
            page.wait_for_function('window.__audioPeak() > 0.00001')
            assert sound.get_attribute('aria-pressed')=='true'
            sound.click()
            assert sound.get_attribute('aria-pressed')=='false'
            results.append({'engine':engine,'width':width,'check':'opt-in sound produces an audio signal and can be muted'})
        else:
            expect(sound).to_be_disabled()
            expect(sound).to_have_text('Sound unavailable')
            results.append({'engine':engine,'width':width,'check':'audio unavailable: explicit disabled control without disrupting the story','limitation':'This browser build does not implement Web Audio; audio decoding was not tested here.'})
        def seek(stage, portion):
            page.locator('#a-simple-fold').evaluate('''(root, args)=>{
              const header=document.querySelector('.site-header').getBoundingClientRect().height;
              const r=root.getBoundingClientRect();
              scrollTo({top:scrollY+r.top-header+(r.height-innerHeight+header)*(args.stage+args.portion)/4,behavior:'instant'});
            }''', {'stage':stage,'portion':portion})
            page.wait_for_function('(stage)=>document.querySelector(`[data-stage="${stage}"]`)?.hidden===false',arg=stage)
            page.wait_for_function('(stage)=>document.querySelector(`[data-stage="${stage}"] video`)?.readyState>=2',arg=stage)
            page.wait_for_function('''([stage,portion])=>{
              const v=document.querySelector(`[data-stage="${stage}"] video`);
              return v && !v.seeking && Number.isFinite(v.duration)
                && Math.abs(v.currentTime-(v.duration-.12)*portion)<.9;
            }''',arg=[stage,portion],timeout=15000)
            return page.locator(f'[data-stage="{stage}"] video').evaluate('(v)=>({time:v.currentTime,duration:v.duration,src:v.currentSrc,paused:v.paused})')
        early = seek(0,.2)
        late = seek(0,.75)
        back = seek(0,.15)
        assert late['time'] > early['time']+1 and back['time'] < late['time']-1, {'early':early,'late':late,'back':back}
        results.append({'engine':engine,'width':width,'check':'scroll seeks forwards and backwards','times':[round(x['time'],2) for x in [early,late,back]]})
        sources = [early['src']]
        for stage in [1,2,3]:
            info = seek(stage,.45)
            assert abs(info['time']-(info['duration']-.12)*.45)<1.2, info
            sources.append(info['src'])
        assert len(set(sources))==4, 'Each lesson must have a separate film'
        assert hero.evaluate('(v)=>v.paused'), 'Offscreen hero is still consuming playback'
        results.append({'engine':engine,'width':width,'check':'four different lesson films decode and seek'})
        player = page.locator('[data-stage="3"] video')
        control = page.locator('[data-stage="3"] .v6-film-control')
        control.click()
        page.wait_for_function('document.querySelector(".v6-lesson-frame-3 video").paused===false')
        before = player.evaluate('(v)=>v.currentTime')
        page.wait_for_timeout(500)
        after = player.evaluate('(v)=>v.currentTime')
        assert after>before+.1
        control.click()
        assert player.evaluate('(v)=>v.paused')
        results.append({'engine':engine,'width':width,'check':'manual replay and pause'})
        page.locator('#why-it-matters').evaluate('(e)=>scrollTo({top:scrollY+e.getBoundingClientRect().top,behavior:"instant"})')
        page.wait_for_timeout(350)
        button=page.locator('[data-value-switch]')
        before=button.get_attribute('aria-pressed')
        button.click()
        assert button.get_attribute('aria-pressed')!=before
        results.append({'engine':engine,'width':width,'check':'payment direction interaction'})
        context.close()
        reduced = browser.new_context(viewport={'width':width,'height':height},reduced_motion='reduce')
        page = reduced.new_page()
        page.goto(BASE,wait_until='domcontentloaded')
        page.wait_for_selector('.v6-static-story')
        assert page.locator('.v6-lesson-stage:visible').count()==4
        page.wait_for_timeout(800)
        assert page.locator('.v6-home video').evaluate_all('(els)=>els.every(v=>v.paused)')
        results.append({'engine':engine,'width':width,'check':'reduced motion reveals all chapters and pauses films'})
        reduced.close()
        blocked=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<1000,has_touch=width<1000)
        blocked.add_init_script('''(() => {
          const native = HTMLMediaElement.prototype.play;
          let activated = false;
          addEventListener('pointerdown', () => {activated = true}, {capture:true,once:true});
          HTMLMediaElement.prototype.play = function(...args) {
            if (!activated) return Promise.reject(new DOMException('Autoplay is blocked','NotAllowedError'));
            return native.apply(this,args);
          }
        })()''')
        page=blocked.new_page()
        page.goto(BASE,wait_until='domcontentloaded')
        page.wait_for_function('document.querySelector(".v6-hero video")?.readyState>=2')
        assert page.locator('.v6-hero video').evaluate('(v)=>v.paused')
        page.locator('.v6-hero .v6-film-control').click()
        page.wait_for_function('document.querySelector(".v6-hero video").paused===false')
        results.append({'engine':engine,'width':width,'check':'visible play control recovers when autoplay is blocked'})
        # A scene with hidden default controls can still recover on a fresh visit.
        page = blocked.new_page()
        page.goto(BASE+'/#why-it-matters',wait_until='domcontentloaded')
        ledger=page.locator('#why-it-matters')
        rescue=ledger.locator('.v6-film-control')
        expect(rescue).to_be_visible()
        rescue.click()
        page.wait_for_function("()=>{const v=document.querySelector('#why-it-matters video');return v && !v.paused && v.currentTime>.08}")
        results.append({'engine':engine,'width':width,'check':'ownership film recovers from blocked autoplay'})
        blocked.close()
        browser.close()

(OUT/'results.json').write_text(json.dumps({'results':results,'browserErrors':errors},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(results),'browserErrors':errors}),flush=True)
assert not errors
