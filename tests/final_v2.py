"""Final targeted review: chapter fit, mobile controls, source selection, and version comparison."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-results' / 'final-v2'
OUT.mkdir(parents=True, exist_ok=True)
BASE = 'http://127.0.0.1:4176'
report = {'checks': [], 'layouts': [], 'comparison': [], 'errors': []}


def passed(name):
    report['checks'].append(name)
    print('PASS:', name, flush=True)


def jump(page, scene, fraction=.35):
    page.locator('#' + scene).evaluate('''(e, fraction) => {
      const pinned = getComputedStyle(e.firstElementChild).position === 'sticky';
      scrollTo({top:e.getBoundingClientRect().top+scrollY+(pinned?(e.offsetHeight-innerHeight)*fraction:-88),behavior:'instant'});
    }''', fraction)
    page.wait_for_timeout(300)


with sync_playwright() as p:
    browser = p.chromium.launch()
    try:
        page = browser.new_page(viewport={'width': 1440, 'height': 900})
        page.on('pageerror', lambda e: report['errors'].append(str(e)))
        page.goto(BASE, wait_until='networkidle')
        page.evaluate('document.fonts.ready')
        for scene in ['fresh-knowledge','physical-intelligence','professional-judgment','human-perspectives','everyday-discovery','how-it-works','the-exchange','experience-horizon']:
            jump(page, scene)
            metrics = page.locator('#' + scene).evaluate('''e => {
              const sticky = e.firstElementChild;
              const content = e.querySelector('.cinema-scene-inner') || sticky;
              return {id:e.id,content:content.scrollHeight,available:content.clientHeight,
                pinned:getComputedStyle(sticky).position==='sticky'};
            }''')
            report['layouts'].append(metrics)
            assert metrics['content'] <= metrics['available'] + 2, metrics
            page.screenshot(path=str(OUT / (scene + '.png')), animations='disabled')
        passed('The readable content of all eight reviewed pinned chapters fits a 900px screen')

        model = page.locator('#experience-horizon')
        for label, keyword, film in [('New knowledge', 'unfamiliar API', 'v2-api'), ('Physical skill', 'begins to slip', 'v2-motion'), ('Human perspective', 'seeks calm', 'v2-perspective')]:
            model.get_by_role('button', name=label, exact=True).click()
            expect(model.locator('.model-horizon-loop')).to_contain_text(keyword)
            page.wait_for_function('''film => {
              const v = document.querySelector('#experience-horizon video');
              return v && v.readyState >= 2 && v.currentSrc.includes(film) && v.currentTime > 1;
            }''', arg=film)
        passed('All three Experience Model modes change both their example and the decoded film')

        jump(page, 'how-it-works', .92)
        asset = page.locator('#how-it-works')
        expect(asset.locator('dl')).to_contain_text('Transferred to buyer')
        asset.get_by_role('button', name='Defined access license', exact=True).click()
        expect(asset.locator('dl')).to_contain_text('Your record')
        expect(asset.locator('.journey-rights p')).to_contain_text('You keep the ownership')
        asset.get_by_role('button', name='Ownership transfer', exact=True).click()
        expect(asset.locator('dl')).to_contain_text('Transferred to buyer')
        expect(asset.locator('dl')).to_contain_text('Original source')
        passed('Ownership and access choices keep their different meanings in the asset journey')

        for width, height in [(390,844),(320,740)]:
            mobile = browser.new_page(viewport={'width':width,'height':height}, is_mobile=True, has_touch=True)
            mobile.on('pageerror', lambda e: report['errors'].append(str(e)))
            mobile.goto(BASE, wait_until='domcontentloaded')
            expect(mobile.locator('.cinema-hero h1')).to_be_visible()
            mobile.evaluate('document.fonts.ready')
            mobile.get_by_role('button', name='Open navigation', exact=True).click()
            menu = mobile.get_by_role('dialog', name='Explore Experloom')
            menu.get_by_role('button', name='Sound settings', exact=True).click()
            preferences = menu.get_by_role('group', name='Sound preferences')
            expect(preferences).to_be_visible()
            preferences.get_by_role('slider', name='Sound volume').fill('45')
            expect(preferences).to_contain_text('45%')
            preferences.get_by_label('Background score', exact=True).uncheck()
            mobile.screenshot(path=str(OUT / f'mobile-{width}-sound-settings.png'))
            preferences.get_by_role('button', name='Close sound settings', exact=True).click()
            menu.get_by_role('link', name='Use cases', exact=True).click()
            expect(mobile).to_have_url(BASE + '/use-cases')
            expect(mobile.locator('dialog[open]')).to_have_count(0)
            mobile.close()
        passed('Volume and background-score settings remain accessible in both mobile navigation sizes')

        for version, base in [('v1','http://127.0.0.1:5173'),('v2',BASE)]:
            comparison = browser.new_page(viewport={'width':1440,'height':900})
            comparison.goto(base, wait_until='domcontentloaded')
            expect(comparison.get_by_role('heading', level=1)).to_be_visible()
            comparison.evaluate('document.fonts.ready')
            comparison.wait_for_function('document.querySelector("#beginning video")?.readyState >= 2')
            metrics = comparison.evaluate('''() => ({heading:document.querySelector('h1').innerText,
                pageHeight:document.documentElement.scrollHeight,
                storySections:document.querySelectorAll('.story-scene').length,
                loadedVideos:document.querySelectorAll('video').length,
                introFont:getComputedStyle(document.querySelector('.cinema-hero-copy > p, .manifesto-intro p')).fontSize})''')
            report['comparison'].append({'version':version,**metrics})
            comparison.screenshot(path=str(OUT / f'{version}-first-screen.png'))
            comparison.close()
        assert report['comparison'][1]['pageHeight'] > report['comparison'][0]['pageHeight']
        assert report['comparison'][1]['loadedVideos'] <= 2
        passed('V1 and V2 both run; V2 provides a longer story without loading every film at startup')

        assert not report['errors'], report['errors']
        passed('No runtime errors during the targeted production review')
    except Exception as error:
        report['failure'] = str(error)
        page.screenshot(path=str(OUT / 'failure.png'))
        raise
    finally:
        (OUT / 'results.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
        browser.close()
