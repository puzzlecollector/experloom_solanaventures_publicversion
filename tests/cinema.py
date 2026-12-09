"""V2 public interactions, media decoding, and real opt-in Web Audio behavior.

No paid calls, chain transactions, or changes to the user's browser profile.
"""
from pathlib import Path
import json
import re
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:5176'
OUT = Path(__file__).resolve().parents[1] / 'test-results' / 'cinema'
OUT.mkdir(parents=True, exist_ok=True)
checks = []
errors = []

AUDIO_PROBE = r'''(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  window.__audioProbes = [];
  if (!Audio) return;
  window.AudioContext = class extends Audio {
    constructor(...args) {
      super(...args);
      const record = {context: this, gains: [], oscillators: 0, analyser: null};
      window.__audioProbes.push(record);
      const gain = this.createGain.bind(this);
      this.createGain = () => {const node = gain(); record.gains.push(node); return node};
      const oscillator = this.createOscillator.bind(this);
      this.createOscillator = () => {record.oscillators++; return oscillator()};
      const compressor = this.createDynamicsCompressor.bind(this);
      this.createDynamicsCompressor = () => {
        const node = compressor(); const analyser = this.createAnalyser();
        analyser.fftSize = 2048; node.connect(analyser); record.analyser = analyser;
        return node;
      };
    }
  };
  window.__audioPeak = () => {
    const a = window.__audioProbes[0]?.analyser;
    if (!a) return 0;
    const values = new Float32Array(a.fftSize); a.getFloatTimeDomainData(values);
    return Math.max(...values.map(v => Math.abs(v)));
  };
})();'''


def passed(name, details=None):
    checks.append({'name': name, 'passed': True, 'details': details})
    print('PASS:', name, details or '', flush=True)


def chapter(page, identifier, fraction=.35):
    page.locator('#' + identifier).evaluate('''(el, fraction) => {
        const top = el.getBoundingClientRect().top + scrollY;
        const sticky = el.querySelector('.story-sticky');
        const pinned = sticky && getComputedStyle(sticky).position === 'sticky';
        window.scrollTo({top: top + (pinned ? (el.offsetHeight-innerHeight)*fraction : -88), behavior:'instant'});
    }''', fraction)
    page.wait_for_timeout(350)


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={'width': 1440, 'height': 1000})
    context.add_init_script(AUDIO_PROBE)
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    try:
        page.goto(BASE, wait_until='networkidle')
        assert page.locator('video').count() <= 2, 'Offscreen chapters should not load every film at startup'
        assert page.evaluate('window.__audioProbes.length') == 0
        expect(page.get_by_role('button', name='Enable sound', exact=True)).to_have_attribute('aria-pressed', 'false')
        page.get_by_role('button', name='Sound settings', exact=True).click()
        preferences = page.get_by_role('group', name='Sound preferences')
        preferences.get_by_label('Background score', exact=True).uncheck()
        preferences.get_by_role('slider', name='Sound volume').fill('20')
        preferences.get_by_role('button', name='Close sound settings').click()
        assert page.evaluate('window.__audioProbes.length') == 0
        page.get_by_role('button', name='Enable sound', exact=True).click()
        page.wait_for_timeout(200)
        peak = page.evaluate('window.__audioPeak()')
        assert peak > .00001, peak
        assert page.evaluate('window.__audioProbes[0].context.state') == 'running'
        assert page.evaluate('window.__audioProbes[0].gains[1].gain.value') == 0
        page.wait_for_timeout(200)
        assert abs(page.evaluate('window.__audioProbes[0].gains[0].gain.value') - .2) < .005
        passed('Sound requires opt-in and respects preferences set before enabling', {'peak': peak})

        count = page.evaluate('window.__audioProbes[0].oscillators')
        page.get_by_role('button', name='Browse story chapters', exact=True).click()
        assert page.evaluate('window.__audioProbes[0].oscillators') > count
        expect(page.get_by_role('navigation', name='Jump to a chapter')).to_be_visible()
        page.keyboard.press('Escape')
        expect(page.get_by_role('navigation', name='Jump to a chapter')).to_have_count(0)
        page.get_by_role('button', name='Sound settings', exact=True).click()
        page.get_by_label('Background score', exact=True).check()
        page.wait_for_timeout(550)
        assert page.evaluate('window.__audioPeak()') > .000001
        page.get_by_label('Background score', exact=True).uncheck()
        page.wait_for_timeout(750)
        assert page.evaluate('window.__audioProbes[0].gains[1].gain.value') < .0001
        page.get_by_role('button', name='Close sound settings', exact=True).click()
        page.get_by_role('button', name='Mute sound', exact=True).click()
        page.wait_for_timeout(800)
        assert page.evaluate('window.__audioPeak()') < .00001
        passed('Clicks produce sound; ambient score and master mute respond immediately')

        chapter(page, 'fresh-knowledge')
        api = page.locator('#fresh-knowledge')
        api.get_by_role('button', name='Try the request', exact=True).click()
        expect(api.locator('.api-response')).to_contain_text('409')
        api.get_by_role('checkbox', name=re.compile('Add the human experience')).check()
        api.get_by_role('button', name='Try the request', exact=True).click()
        expect(api.locator('.api-response')).to_contain_text('200 / SUCCESS')
        expect(api.locator('code')).to_contain_text('idempotency_key')
        passed('API example changes the action and response when a human fix is supplied')

        chapter(page, 'physical-intelligence')
        robot = page.locator('#physical-intelligence')
        robot.get_by_role('button', name='Add support from below', exact=True).click()
        expect(robot.get_by_role('img', name='Object supported from below')).to_be_visible()
        expect(robot.get_by_role('slider', name='Gripper pressure')).to_have_value('25')
        robot.get_by_role('slider', name='Gripper pressure').fill('80')
        expect(robot.locator('.grasp-visual')).to_contain_text('ADJUST THE PRESSURE')
        robot.get_by_role('slider', name='Gripper pressure').fill('25')
        expect(robot.locator('.grasp-visual')).to_contain_text('SUPPORTED / STABLE')
        passed('Physical-skill example responds to correction and pressure changes')

        chapter(page, 'professional-judgment')
        expert = page.locator('#professional-judgment')
        expert.get_by_role('button', name=re.compile('Ask what feels unresolved')).click()
        expect(expert.locator('.expert-insight')).to_contain_text('The issue was trust.')
        expert.get_by_role('button', name=re.compile('Repeat the explanation')).click()
        expect(expert.locator('.expert-insight')).to_contain_text('Same hesitation.')
        passed('Professional judgment example makes the consequence of each choice visible')

        chapter(page, 'human-perspectives')
        perspective = page.locator('#human-perspectives')
        before = perspective.locator('.perspective-reading').inner_text()
        perspective.get_by_role('button', name='I want energy.', exact=True).click()
        assert before != perspective.locator('.perspective-reading').inner_text()
        perspective.get_by_role('button', name='I need quiet.', exact=True).click()
        assert before == perspective.locator('.perspective-reading').inner_text()
        passed('The same setting preserves different people\'s perspectives')

        chapter(page, 'everyday-discovery')
        wearable = page.locator('#everyday-discovery')
        wearable.get_by_role('button', name='After the update', exact=True).click()
        expect(wearable.locator('.device-feedback')).to_contain_text('I knew it heard me.')
        wearable.get_by_role('button', name='Before the update', exact=True).click()
        expect(wearable.locator('.device-feedback')).to_contain_text('Did it hear me?')
        passed('Product feedback changes with the selected release')

        page.get_by_role('button', name='Browse story chapters', exact=True).click()
        page.get_by_role('navigation', name='Jump to a chapter').get_by_role('link', name=re.compile('Follow the LIVD payment')).click()
        page.wait_for_timeout(1100)
        assert page.evaluate('location.hash') == '#the-exchange'
        expect(page.get_by_role('navigation', name='Jump to a chapter')).to_have_count(0)
        chapter(page, 'the-exchange', .94)
        expect(page.locator('#the-exchange .creator-party .machine-amount strong')).to_have_text('108')
        passed('Chapter navigation reaches the animated LIVD settlement and 90/10 example')

        chapter(page, 'beginning', .1)
        page.wait_for_function('document.querySelector("#beginning video")?.readyState >= 2')
        returned_time = page.locator('#beginning video').evaluate('v => v.currentTime')
        assert abs(returned_time - 3.194) < .3, returned_time
        page.get_by_role('button', name=re.compile('Watch the story')).click()
        film = page.get_by_role('dialog', name='The human source. An Experloom film.')
        expect(film).to_be_visible()
        page.wait_for_function('document.querySelector(".cinema-player-screen video")?.readyState >= 2')
        assert film.locator('video').evaluate('v => v.duration') == 32
        film.get_by_role('button', name=re.compile('Play chapter 5')).click()
        expect(film.locator('.cinema-player-caption')).to_contain_text('PROFESSIONAL')
        assert film.locator('video').evaluate('v => v.currentTime') >= 16
        page.keyboard.press('Escape')
        expect(film).to_have_count(0)
        assert page.evaluate('document.body.style.overflow') != 'hidden'
        passed('32-second film opens, plays, seeks between chapters, and closes with Escape')

        page.goto(BASE + '/use-cases#possibilities', wait_until='networkidle')
        expect(page.locator('.case-scene')).to_have_count(5)
        page.get_by_role('group', name='Use case audience').get_by_role('button', name='Robotics', exact=True).click()
        expect(page.locator('.case-scene')).to_have_count(1)
        expect(page.locator('.case-scene')).to_have_attribute('id', 'physical-intelligence')
        page.get_by_role('group', name='Use case audience').get_by_role('button', name='Product teams', exact=True).click()
        expect(page.locator('.case-scene')).to_have_attribute('id', 'everyday-discovery')
        page.get_by_role('group', name='Use case audience').get_by_role('button', name='All possibilities', exact=True).click()
        expect(page.locator('.case-scene')).to_have_count(5)
        passed('Use-case page filters stories by audience')

        metadata = json.loads((OUT.parents[1] / 'design' / 'cinema-v2-films.json').read_text('utf-8'))
        media = []
        for entry in metadata['films']:
            probe = page.evaluate('''async (name) => {
                const v = document.createElement('video'); v.muted = true; v.preload = 'auto';
                v.style.display = 'none'; document.body.append(v);
                try {
                  const ready = new Promise((resolve, reject) => {
                    v.onloadeddata = resolve; v.onerror = () => reject(new Error('Decode failed: '+name));
                  });
                  v.src = '/media/story/' + name + '.webm'; await ready;
                  const sought = new Promise(resolve => v.onseeked = resolve);
                  v.currentTime = v.duration * .6; await sought;
                  return {name, duration:v.duration, time:v.currentTime, ready:v.readyState, width:v.videoWidth, height:v.videoHeight};
                } finally { v.removeAttribute('src'); v.load(); v.remove(); }
            }''', entry['name'])
            assert abs(probe['duration'] - entry['duration']) < .1, probe
            assert probe['ready'] >= 2 and probe['width'] == 1600, probe
            media.append(probe)
        passed('All nine longer WebM films decode and seek successfully', media)
        assert not errors, errors
        passed('No runtime errors in the cinematic interactions')
    except Exception as error:
        page.screenshot(path=str(OUT / 'failure.png'))
        (OUT / 'results.json').write_text(json.dumps({'passed': len(checks), 'checks': checks, 'failure': str(error), 'errors': errors}, indent=2), encoding='utf-8')
        raise
    finally:
        browser.close()

(OUT / 'results.json').write_text(json.dumps({'passed': len(checks), 'checks': checks, 'errors': errors}, indent=2), encoding='utf-8')
