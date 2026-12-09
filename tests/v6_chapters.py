"""Exercise the new editorial chapters through their real production routes."""

import argparse
import json
from hashlib import sha256
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get("EXPERLOOM_TEST_URL", "http://127.0.0.1:4178").rstrip("/")
OUT = ROOT / "test-results" / os.environ.get("EXPERLOOM_CHAPTER_REPORT", "v6-chapters")
OUT.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("--smoke", action="store_true")
args = parser.parse_args()
devices = [("chromium", 1440, 1000), ("chromium", 440, 956), ("webkit", 390, 844)]
if not args.smoke:
    devices.extend([("chromium", 320, 568), ("chromium", 853, 1100), ("chromium", 956, 440)])


def bring(loc, fraction=0.32):
    loc.evaluate(
        """(el,frac)=>scrollTo({top:scrollY+el.getBoundingClientRect().top-innerHeight*frac,behavior:'instant'})""",
        fraction,
    )


def play_scene(page, parent, name):
    film = parent.locator(f'[data-film="{name}"]')
    expect(film).to_be_visible()
    movie = film.locator("video")
    movie.evaluate("""v=>new Promise((ok,fail)=>{
      const deadline=performance.now()+20000;
      function check(){
        if(v.readyState>=2 && !v.paused && v.currentTime>.08 && v.videoWidth>0) return ok();
        if(performance.now()>deadline) return fail(new Error(v.dataset.originalSrc+' failed to play, ready='+v.readyState+', paused='+v.paused));
        setTimeout(check,70);
      } check();
    })""")
    return movie.evaluate(
        "v=>({file:v.dataset.originalSrc,seconds:v.duration,width:v.videoWidth,height:v.videoHeight})"
    )


def inspect(page, lang, width, height):
    home = BASE + ("/ko/" if lang == "ko" else "/")
    page.goto(home + "#robotics", wait_until="domcontentloaded")
    page.locator("#robotics .v6-robot-film").first.wait_for()
    # WebKit also applies a cold URL fragment when top-level resources finish.
    # Verify that final landing before exercising the next user navigation.
    page.wait_for_load_state("load")
    page.evaluate("document.fonts.ready")
    page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    page.wait_for_function(
        """()=>{const y=document.querySelector('#robotics').getBoundingClientRect().top; return y>=-12 && y<150}"""
    )
    page.add_style_tag(content="html{scroll-behavior:auto!important}")
    assert page.locator(".v6-story-links a").evaluate_all("els=>els.map(e=>e.hash)") == [
        "#why-it-matters",
        "#robotics",
        "#signature",
        "#for-builders",
    ]
    records = []
    for link in ["why-it-matters", "signature", "robotics", "for-builders"]:
        assert page.locator('[id="' + link + '"]').count() == 1
    # In the default scrolling view the transfer of value changes direction.
    philosophy = page.locator("#why-it-matters")
    nav_link = page.locator('.v6-story-links a[href$="#why-it-matters"]')
    bring(page.locator(".v6-story-links"), 0.3)
    expect(nav_link).to_be_in_viewport()
    if width < 1000:
        nav_link.tap()
    else:
        nav_link.click()
    page.wait_for_function(
        """()=>location.hash==='#why-it-matters' && Math.abs(document.querySelector('#why-it-matters').getBoundingClientRect().top)<150"""
    )
    if "v6-static-story" not in philosophy.get_attribute("class"):
        for portion, expected in [
            (0.16, "concentration"),
            (0.82, "permission"),
            (0.14, "concentration"),
        ]:
            philosophy.evaluate(
                """(el,p)=>{const h=document.querySelector('.site-header').offsetHeight;
              scrollTo({top:scrollY+el.getBoundingClientRect().top-h+(el.offsetHeight-innerHeight+h)*p,behavior:'instant'})}""",
                portion,
            )
            records.append(play_scene(page, philosophy, expected))
            expected_share = "1" if expected == "permission" else "0"
            assert philosophy.locator(".v6-ledger-person .v6-ledger-share strong").all_text_contents() == [expected_share] * 3
    else:
        for name in ["concentration", "permission"]:
            bring(philosophy.locator(f'[data-film="{name}"]'), 0.2)
            records.append(play_scene(page, philosophy, name))
    # Every chapter advances by ordinary scrolling without pressing play.
    for section, names in [
        ("#signature", ["live-performance", "private-take", "listening"]),
        (
            "#for-builders",
            ["campaign-brief", "campaign-budget", "worker-submit", "campaign-review"],
        ),
    ]:
        area = page.locator(section)
        pinned = area.locator(".v6-reel-pinned").count() > 0
        sequence = names + [names[-2], names[0]] if pinned else names
        for name in sequence:
            beat = area.locator(f'[data-beat="{name}"]')
            if pinned:
                bring(beat, 0.28)
                parent = area.locator(".v6-reel-rail")
            else:
                bring(beat.locator("figure"), 0.18)
                parent = beat
            record = play_scene(page, parent, name)
            assert (name in record["file"] or (name == "private-take" and "artist-session" in record["file"])) and (width > 760 or "-mobile." in record["file"]), record
            if name == "live-performance":
                movie = parent.locator('[data-film="live-performance"] video')
                listen = parent.locator(".v6-ledger-sound")
                assert movie.evaluate("v=>v.muted")
                cc = parent.locator(".v6-ledger-captions")
                cc.click()
                expect(cc).to_have_attribute("aria-pressed", "true")
                movie.evaluate("""v => new Promise((resolve,reject) => {
                  const start=performance.now();
                  function poll(){
                    if(v.textTracks[0]?.cues?.length===4 && v.textTracks[0].mode==='showing') return resolve();
                    if(performance.now()-start>12000) return reject(new Error('Captions unavailable'));
                    setTimeout(poll,80);
                  } poll();
                })""")
                assert movie.evaluate("v=>v.textTracks[0].language") == lang
                cc.click()
                listen.click()
                expect(listen).to_have_attribute("aria-pressed", "true")
                page.wait_for_function("()=>[...document.querySelectorAll('[data-film=live-performance] video')].some(v=>!v.muted&&!v.paused&&v.currentTime>0)")
                listen.click()
                expect(listen).to_have_attribute("aria-pressed", "false")
                assert movie.evaluate("v=>v.muted")
                if not pinned:
                    listen.click()
                    expect(listen).to_have_attribute("aria-pressed", "true")
                    # Tablet layouts can put the two performers side by side.
                    # Leave the whole chapter to verify the offscreen behaviour.
                    bring(page.locator('#robotics'), 0.1)
                    expect(movie).not_to_be_in_viewport()
                    expect(listen).to_have_attribute("aria-pressed", "false")
                    assert movie.evaluate("v=>v.muted && v.paused")
            if name.startswith("campaign-"):
                assert "-" + lang in record["file"]
            records.append(record)
    for i, name in enumerate(["robot-factory", "robot-kitchen", "robot-watch"]):
        panel = page.locator("#robotics .v6-robot-grid article").nth(i)
        bring(panel.locator(".v6-robot-film"), 0.22)
        record = play_scene(page, panel, name)
        assert ("-mobile." in record["file"]) == (width <= 760), record
        assert record["seconds"] >= 9 and panel.locator("p").inner_text().strip()
        records.append(record)
        target = panel.locator('[data-robot-view="robot"]')
        if target.count():
            target.click()
            expect(target).to_have_attribute("aria-pressed","true")
            trial = ["robot-seam", "robot-dumpling", "robot-jewel"][i]
            demo = play_scene(page, panel, trial)
            assert panel.locator('[data-film="'+trial+'"]').get_attribute("data-source") == "generated"
            assert (width > 760 or "-mobile." in demo["file"]) and demo["seconds"] >= 9
            records.append(demo)
            panel.locator('[data-robot-view="human"]').click()
            expect(panel.locator('[data-film="'+name+'"]')).to_be_visible()
    assert len({r["file"] for r in records if "/stories/robot-" in r["file"]}) == 3
    expect(page.locator('#signature a[href*="inaugural.senate.gov"]')).to_have_count(1)
    receipt = page.locator(".v6-recording-proof")
    bring(receipt)
    button = receipt.locator(".v6-receipt-switch")
    original_fingerprint = receipt.locator(".v6-receipt-stub code").inner_text()
    for changed in (False, True, False):
        if button.get_attribute("aria-pressed") != str(changed).lower():
            button.click()
        expect(receipt.locator("output")).to_have_attribute("data-match", str(not changed).lower())
        note = receipt.locator("q").text_content()
        digest = sha256(note.encode()).hexdigest()
        assert receipt.locator(".v6-receipt-note code").inner_text() == digest[:8]+"…"+digest[-6:]
        assert receipt.locator(".v6-receipt-stub code").inner_text() == original_fingerprint
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    payout = page.locator('#for-builders a[href*="explorer.solana.com"]').get_attribute("href")
    assert "cluster=devnet" in payout
    page.locator(".v6-watch-walk").click()
    movie = page.locator("dialog[open] video")
    expect(movie).to_be_visible()
    page.wait_for_function("""()=>{const v=document.querySelector('dialog video');
       return v.readyState>=2 && v.currentTime>.10 && v.textTracks[0]?.cues?.length===4;}""")
    info = movie.evaluate("""v=>({duration:v.duration,lang:v.textTracks[0].language,
      first:v.textTracks[0].cues[0].text,last:v.textTracks[0].cues[3].text,src:v.currentSrc})""")
    assert 37 < info["duration"] < 41 and info["lang"] == lang and "12.5" in info["last"], info
    movie.evaluate("v=>{v.pause();v.currentTime=v.duration-2;}")
    page.wait_for_function(
        """()=>document.querySelector('dialog video')?.textTracks[0]?.activeCues?.[0]?.text.includes('12.5')"""
    )
    close = page.locator("dialog[open] .modal-head button")
    close.click()
    expect(page.locator("dialog[open]")).to_have_count(0)
    buyer = page.locator("#for-builders .v6-campaign-actions a")
    buyer.click()
    expect(page.locator(".market-create-form")).to_be_visible()
    assert urlsplit(page.url).query == "create=1" and (lang == "en" or "/ko/" in page.url)
    page.locator("dialog[open] .modal-head button").click()
    page.goto(home + "use-cases", wait_until="domcontentloaded")
    page.locator('.v6-story-links a[href$="#robotics"]').click()
    page.wait_for_function(
        """()=>{const el=document.querySelector('#robotics');return el&&Math.abs(el.getBoundingClientRect().top)<150}"""
    )
    seller = page.locator('#robotics a[href$="/contribute"]')
    seller.click()
    page.wait_for_url("**/contribute")
    expect(page.get_by_role("heading", level=1).first).to_be_visible()
    return {
        "language": lang,
        "width": width,
        "height": height,
        "shots": records,
        "walkthrough": info,
    }


results, errors = [], []
with sync_playwright() as p:
    for engine, width, height in devices:
        b = getattr(p, engine).launch()
        for lang in ("en", "ko"):
            ctx = b.new_context(
                viewport={"width": width, "height": height},
                is_mobile=width < 1000,
                has_touch=width < 1000,
            )
            page = ctx.new_page()
            page.set_default_timeout(25000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            result = inspect(page, lang, width, height)
            results.append(dict(engine=engine, **result))
            print(
                f"{engine} {lang} {width}x{height}: {len(result['shots'])} films played, captions and both product routes checked",
                flush=True,
            )
            ctx.close()
        ctx = b.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page = ctx.new_page()
        page.goto(BASE + "/#signature", wait_until="domcontentloaded")
        expect(page.locator("#signature figure")).to_have_count(3)
        expect(page.locator("#why-it-matters figure")).to_have_count(2)
        expect(page.locator("#for-builders figure")).to_have_count(4)
        expect(page.locator("#robotics figure, #robotics .v6-robot-film")).to_have_count(3)
        assert page.locator(".v6-feature video").evaluate_all("vs=>vs.every(v=>v.paused)")
        ctx.close()
        b.close()
(OUT / "report.json").write_text(
    json.dumps(
        {"base": BASE, "results": results, "browserErrors": errors}, indent=2, ensure_ascii=False
    ),
    encoding="utf-8",
)
assert not errors, errors
print(f"{len(results)} bilingual viewport/browser combinations passed", flush=True)
