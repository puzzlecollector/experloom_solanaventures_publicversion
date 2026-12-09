"""Content and interaction parity on touch layouts, including real video decoding.

Runs isolated browser profiles. All payments and ownership changes are local demos.
"""
from pathlib import Path
import json
import os
import re
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'test-results/v5-mobile-parity'
OUT.mkdir(parents=True, exist_ok=True)
BASE = os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:5177')
checks = []; errors = []; failure = None

def passed(name, details=None):
    checks.append({'name':name,'details':details,'passed':True})
    print('PASS:',name,flush=True)

def enter(page, selector):
    node = page.locator(selector).first
    node.evaluate("e => scrollTo({top:e.getBoundingClientRect().top+scrollY-105,behavior:'instant'})")
    page.wait_for_timeout(180)
    return node

def visible_text(locator):
    expect(locator).to_be_visible()
    assert locator.evaluate("e => !e.closest('[inert], [aria-hidden=true]')"), locator.inner_text()

def choose(page, scene, step):
    nav = page.locator(scene+' .touch-chapters')
    enter(page,scene+' .touch-chapters')
    button = nav.get_by_role('button',name=step,exact=False)
    button.click()
    expect(button).to_have_attribute('aria-pressed','true')
    expect(nav.get_by_role('button',name='Follow scroll')).to_be_visible()
    return nav

def no_overflow(page):
    expected=page.viewport_size['width']
    actual=page.evaluate('({width:innerWidth,scrollWidth:document.documentElement.scrollWidth})')
    assert actual['width']==expected and actual['scrollWidth']<=expected+1,actual

with sync_playwright() as p:
    try:
        for engine,width,height in [('chromium',440,956),('chromium',390,844),('webkit',390,844),('chromium',320,568),('chromium',820,1180)]:
            label=f'{engine}-{width}'
            browser=getattr(p,engine).launch()
            context=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=3 if width==440 else 1,is_mobile=True,has_touch=True,accept_downloads=True)
            page=context.new_page();page.set_default_timeout(15000)
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1');page.evaluate('document.fonts.ready')
            visible_text(page.locator('.hero-second-message'))
            visible_text(page.locator('.hero-source-widget'))
            visible_text(page.locator('.hero-network-label'))
            expect(page.locator('.hero-second-message')).to_contain_text('back to us')
            expect(page.locator('.hero-source-widget li')).to_have_count(3)
            expect(page.locator('.story-guide-button strong')).to_be_visible()
            page.get_by_role('button',name='Browse story chapters').click()
            panel=page.get_by_role('navigation',name='Jump to a chapter')
            expect(panel.locator('a')).to_have_count(12)
            panel.get_by_role('link',name='Follow the LIVD payment').click()
            expect(panel).to_have_count(0)
            page.wait_for_function("document.querySelector('#the-exchange').getBoundingClientRect().top < innerHeight")
            passed(label+' / full opening message, human source, chain identity and twelve chapter destinations')

            # The four case movies remain independent, scrub in both directions, and play on tap.
            film_sources=[]
            for ident,asset in [('driving-intelligence','v4-driving'),('physical-intelligence','v4-tasks'),('human-voices','v4-voices'),('everyday-discovery','v4-wearable')]:
                case=enter(page,'#'+ident)
                selector='#'+ident+' .case-background video'
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && v.readyState>=2 && v.videoWidth>0}',arg=selector,timeout=25000)
                data=page.locator(selector).evaluate('v=>({src:v.currentSrc,duration:v.duration})')
                expected=asset+('-mobile' if width<=760 else '')
                assert '/'+expected+'.' in data['src'],data
                film_sources.append(data['src'])
                slider=case.get_by_role('slider',name=re.compile('Explore .* film'))
                slider.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
                slider.focus();slider.press('End')
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.seeking && Math.abs(v.currentTime-(v.duration-.06))<.3}',arg=selector,timeout=20000)
                slider.press('Home')
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.seeking && v.currentTime<.3}',arg=selector,timeout=20000)
                play=case.get_by_role('button',name=re.compile('^Play .* film$'))
                play.click()
                page.wait_for_function('s=>{const v=document.querySelector(s);return v && !v.paused && v.currentTime>.2}',arg=selector)
                case.get_by_role('button',name=re.compile('^Pause .* film$')).click()
                assert page.locator(selector).evaluate('v=>v.paused')
                case.get_by_role('button',name='Follow scroll',exact=True).click()
                expect(case.locator('.cinema-phases > div')).to_have_count(3)
                for node in case.locator('.cinema-phases > div, .case-value-strip > div').all(): visible_text(node)
                no_overflow(page)
            assert len(set(film_sources))==4
            passed(label+' / all four unique movies decode, scrub forward/backward and play/pause; every case stage is available',film_sources)

            steps=choose(page,'#how-it-works','Record')
            expect(steps).to_contain_text('changes the owner')
            expect(page.locator('#how-it-works .journey-asset-copy')).to_contain_text('Transferred to buyer')
            access=page.locator('#how-it-works').get_by_role('button',name='Defined access license',exact=True)
            access.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})");access.click()
            expect(page.locator('#how-it-works .journey-asset-copy')).to_contain_text('Your record')
            expect(page.locator('#how-it-works .touch-chapter-description')).to_contain_text('You keep the ownership record')
            choose(page,'#how-it-works','Capture')
            expect(page.locator('#how-it-works .touch-chapter-description')).to_contain_text('your own recording')

            purchase=choose(page,'#the-exchange','Get access')
            expect(purchase).to_contain_text('108 LIVD to the creator')
            expect(page.locator('#the-exchange .creator-party .machine-amount strong')).to_have_text('108')
            expect(page.locator('#the-exchange .contract-checks .complete')).to_have_count(4)
            choose(page,'#the-exchange','Choose')
            expect(page.locator('#the-exchange .creator-party .machine-amount strong')).to_have_text('0')
            for selector in ['.simulation-stamp','.license-delivery','.fee-footnote','.settlement-bottom .story-text-link','.wire-one > span','.wire-two > span']:
                visible_text(page.locator('#the-exchange '+selector))
            enter(page,'#the-exchange .settlement-machine')
            geom=page.locator('#the-exchange').evaluate('''e=>{const buyer=e.querySelector('.buyer-party').getBoundingClientRect(),wire=e.querySelector('.wire-one > span').getBoundingClientRect(),contract=e.querySelector('.contract-machine').getBoundingClientRect();return {buyerBottom:buyer.bottom,wireTop:wire.top,wireBottom:wire.bottom,contractTop:contract.top,font:parseFloat(getComputedStyle(e.querySelector('.contract-checks > span')).fontSize)}}''')
            assert geom['wireTop']>=geom['buyerBottom'] and geom['wireBottom']<=geom['contractTop'] and geom['font']>=13,geom
            passed(label+' / ownership versus access, reversible touch story steps and readable LIVD settlement',geom)

            enter(page,'#enter-the-exchange')
            rows=page.locator('#enter-the-exchange .knowledge-row')
            expect(rows).to_have_count(3)
            for row in rows.all():
                for selector in ['.knowledge-source','.knowledge-formats','.knowledge-value']:
                    visible_text(row.locator(selector))
                # The photo link is intentionally hidden from assistive technology;
                # the adjacent accessible title links to the same asset.
                expect(row.locator('.knowledge-image > span')).to_be_visible()
            save=rows.first.locator('.knowledge-save');save.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})");save.click()
            expect(save).to_have_attribute('aria-pressed','true')
            assert 'road-009' in page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v5")).saved')
            passed(label+' / marketplace preserves contributor, format, rights, price and working save action')

            page.goto(BASE+'/protocol',wait_until='domcontentloaded');page.wait_for_selector('h1')
            choose(page,'#ownership-path','IPFS access')
            expect(page.locator('.registry-file')).to_contain_text('ACCESS GRANTED TO THE BUYER')
            expect(page.locator('.registry-record dl')).to_contain_text('AI buyer')
            choose(page,'#ownership-path','Human source')
            expect(page.locator('.registry-file')).to_contain_text('CONTENT ACCESS LOCKED')
            expect(page.locator('.registry-record dl')).not_to_contain_text('AI buyer')
            for node in page.locator('.storage-file-list').all(): visible_text(node)
            expect(page.locator('.storage-file-list > span')).to_have_count(9)
            passed(label+' / ownership registry, protected access and all nine IPFS/protocol fields')

            page.goto(BASE+'/experience-model',wait_until='domcontentloaded');page.wait_for_selector('h1')
            for node in page.locator('.loop-node p').all(): visible_text(node)
            visible_text(page.locator('.loop-return'))
            choose(page,'#experience-loop','Learning')
            expect(page.locator('#experience-loop .touch-chapter-description')).to_contain_text('accommodation builds trust')
            page.locator('#experience-loop').get_by_role('button',name='New knowledge',exact=True).click()
            expect(page.locator('.loop-node').first).to_contain_text('An API changed yesterday')
            expect(page.locator('#experience-loop .touch-chapter-description')).to_contain_text('versioned episode')
            page.goto(BASE+'/about',wait_until='domcontentloaded');page.wait_for_selector('h1')
            expect(page.locator('.touch-belief')).to_have_count(3)
            for article in page.locator('.touch-belief').all():
                visible_text(article.locator('h2'));visible_text(article.locator('.touch-belief-copy > p'))
                assert article.locator('.story-film').count()==1
            passed(label+' / every learning explanation and all three manifesto chapters survive the phone layout')

            page.goto(BASE+'/contribute',wait_until='domcontentloaded');page.wait_for_selector('h1')
            visible_text(page.locator('.contribute-tip'));visible_text(page.locator('.local-save-note'))
            for small in page.locator('.contribute-steps nav small').all(): visible_text(small)
            page.goto(BASE+'/workspace',wait_until='domcontentloaded');page.wait_for_selector('h1')
            visible_text(page.locator('.sidebar-wallet'));visible_text(page.locator('.sidebar-contribute'))
            page.locator('.sidebar-wallet').get_by_role('button',name='Open preview wallet',exact=True).click()
            wallet=page.get_by_role('dialog',name='A workspace, ready for you');expect(wallet).to_be_visible();page.keyboard.press('Escape')
            no_overflow(page)
            passed(label+' / contribution guidance and usable workspace balance/actions are retained')

            if width==390:
                page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1')
                page.evaluate('document.fonts.ready');enter(page,'#driving-intelligence')
                page.wait_for_function("document.querySelector('#driving-intelligence video')?.readyState>=2")
                page.set_viewport_size({'width':844,'height':390})
                page.wait_for_function("(()=>{const e=document.querySelector('#driving-intelligence .case-background'),r=e.getBoundingClientRect(),v=e.querySelector('video');return r.top<innerHeight && r.bottom>90 && v?.readyState>=2 && v.currentSrc.includes('/v4-driving.')})()",timeout=25000)
                no_overflow(page)
                choose(page,'#the-exchange','Get access')
                page.set_viewport_size({'width':390,'height':844})
                expect(page.locator('#the-exchange .creator-party .machine-amount strong')).to_have_text('108')
                no_overflow(page)
                passed(label+' / phone rotation preserves the visible scene, changes the rendition and retains selected story state')
            page.screenshot(path=str(OUT/(label+'-final.png')))
            context.close();browser.close()

        # An actual phone-size ownership checkout, with receipt and content retrieval.
        browser=p.chromium.launch();context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,accept_downloads=True)
        page=context.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(BASE+'/experience/road-009',wait_until='domcontentloaded')
        page.get_by_role('button',name='Add to knowledge bag',exact=True).click()
        cart=page.get_by_role('dialog',name='Your knowledge bag (1)')
        cart.get_by_label('Buyer / organization').fill('V5 mobile validation')
        cart.get_by_role('checkbox').check();cart.get_by_role('button',name='Open a preview wallet',exact=True).click()
        page.get_by_role('dialog',name='A workspace, ready for you').get_by_role('button',name='Open preview wallet',exact=True).click()
        cart.get_by_role('button',name='Pay with demo LIVD',exact=True).click()
        success=page.get_by_role('dialog',name='A new connection, made.');expect(success).to_be_visible()
        with page.expect_download() as info: success.get_by_role('button',name='Download receipt',exact=True).click()
        info.value.save_as(str(OUT/'mobile-receipt.json'))
        receipt=json.loads((OUT/'mobile-receipt.json').read_text())
        assert receipt['demo'] and receipt['total']==120 and receipt['items'][0]['ownershipTransferred']
        success.get_by_role('button',name='Manage knowledge ownership',exact=True).click()
        page.get_by_role('button',name='Access knowledge',exact=True).click()
        access=page.get_by_role('dialog',name='The knowledge behind the asset.');expect(access).to_be_visible()
        with page.expect_download() as info: access.get_by_role('button',name='Download content manifest',exact=True).click()
        info.value.save_as(str(OUT/'mobile-content-manifest.json'))
        assert json.loads((OUT/'mobile-content-manifest.json').read_text())['assetId']=='road-009'
        page.keyboard.press('Escape');no_overflow(page)
        passed('Phone checkout, preview-wallet handoff, ownership acquisition and actual receipt/content downloads')

        page.goto(BASE+'/contribute',wait_until='domcontentloaded');page.wait_for_selector('h1')
        page.get_by_role('button',name=re.compile('Try a sample experience')).click()
        page.locator('input[type=file]').set_input_files({'name':'touch-experience.json','mimeType':'application/json','buffer':b'{"context":"phone capture","action":"correct a fold","result":"aligned"}'})
        expect(page.get_by_text('touch-experience.json',exact=True)).to_be_visible()
        page.get_by_role('button',name='Continue',exact=True).click()
        page.get_by_label('Give it a name',exact=True).fill('A correction, shared from a phone')
        page.get_by_role('button',name='Continue',exact=True).click()
        page.get_by_label('Base price (LIVD)').fill('25')
        for box in page.locator('.consent-checks input[type=checkbox]').all():box.check()
        page.get_by_role('button',name='Continue',exact=True).click()
        page.locator('.contribute-stage input[type=checkbox]').check()
        page.get_by_role('button',name='Publish experience',exact=True).click()
        expect(page.get_by_role('link',name='View your experience',exact=True)).to_be_visible()
        listing=page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v5")).listings[0]')
        assert listing['title']=='A correction, shared from a phone' and len(listing['files'])==1 and listing['contentReference'].startswith('bafkrei')
        no_overflow(page)
        passed('Phone contribution: real file upload, context, rights, consent and local publication')
        context.close()

        reduced=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page=reduced.new_page();page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1')
        visible_text(page.locator('.hero-second-message'));enter(page,'#driving-intelligence');expect(page.locator('video')).to_have_count(0)
        choose(page,'#the-exchange','Get access');expect(page.locator('.creator-party .machine-amount strong')).to_have_text('108')
        page.goto(BASE+'/about',wait_until='domcontentloaded');expect(page.locator('.touch-belief')).to_have_count(3);expect(page.locator('video')).to_have_count(0)
        passed('Reduced motion retains the complete story and manual steps without loading video')
        reduced.close()
        fallback=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        fallback.route(re.compile(r'/media/story/.*\.(webm|mp4)'),lambda route:route.abort())
        page=fallback.new_page();page.goto(BASE,wait_until='domcontentloaded');page.wait_for_selector('h1');enter(page,'#driving-intelligence')
        page.wait_for_timeout(500)
        assert page.locator('#driving-intelligence .story-film > img').evaluate('e=>e.complete && e.naturalWidth>0')
        visible_text(page.locator('#driving-intelligence .case-copy'))
        expect(page.locator('#driving-intelligence .touch-film-meta')).to_contain_text('FILM UNAVAILABLE')
        expect(page.locator('#driving-intelligence').get_by_role('button',name=re.compile('^Play .* film$'))).to_be_disabled()
        passed('Poster fallback keeps every explanation and action available when video requests fail')
        fallback.close();browser.close()
        assert not errors,errors
    except Exception as error:
        failure = str(error)
        if not page.is_closed():
            page.screenshot(path=str(OUT/'failure.png'))
            dump=page.evaluate('''()=>({url:location.href,width:innerWidth,height:innerHeight,scrollY,scrollWidth:document.documentElement.scrollWidth,caseTop:document.querySelector('#driving-intelligence')?.getBoundingClientRect().top,filmClass:document.querySelector('#driving-intelligence .story-film')?.className,transport:document.querySelector('#driving-intelligence .touch-film-meta')?.textContent,videos:[...document.querySelectorAll('video')].map(v=>({src:v.currentSrc,ready:v.readyState,time:v.currentTime,duration:v.duration,seeking:v.seeking,paused:v.paused,error:v.error?.code,top:v.getBoundingClientRect().top}))})''')
            (OUT/'failure-state.json').write_text(json.dumps(dump,indent=2),encoding='utf-8')
            print(json.dumps(dump),flush=True)
        raise
    finally:
        (OUT/'results.json').write_text(json.dumps({'base':BASE,'checks':checks,'passed':len(checks),'errors':errors,'failure':failure},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(checks),'errors':errors}))
