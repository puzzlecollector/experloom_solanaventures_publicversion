"""Play the use-case films inline and in the watchmaking dialog, including a live fold/unfold."""

import argparse
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get("EXPERLOOM_TEST_URL", "http://127.0.0.1:4178").rstrip("/")
DEVICES = [
    ("chromium", 320, 568), ("chromium", 360, 740), ("webkit", 390, 844),
    ("chromium", 440, 956), ("chromium", 540, 720), ("webkit", 768, 1024),
    ("chromium", 820, 1180), ("chromium", 853, 1100), ("chromium", 956, 440),
    ("chromium", 1440, 900),
]

# Both a bad video and a missing poster can return HTTP 200 from the SPA.
# Check pixels from two decoded frames and the visibility of the actual video.
READ_FRAMES = """async video => {
    const canvas = document.createElement('canvas');
    canvas.width = 48; canvas.height = 32;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    const poster = video.parentElement.querySelector('img');
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    let previous, previousTime;
    const deadline = performance.now() + 18000;
    while (performance.now() < deadline) {
        if (video.error) throw Error(video.dataset.originalSrc + ': ' + video.error.code);
        const rect = video.getBoundingClientRect();
        if (video.readyState >= 2 && video.videoWidth && !video.paused &&
            Number(getComputedStyle(video).opacity) > .9 && poster.complete && poster.naturalWidth &&
            rect.width > 100 && rect.height > 100 && rect.bottom > 0 && rect.top < innerHeight) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            if (previous && Math.abs(video.currentTime - previousTime) > .09 &&
                pixels.some((channel, i) => i % 4 !== 3 && Math.abs(channel - previous[i]) > 5)) {
                return {src: video.currentSrc, width: video.videoWidth, seconds: video.duration};
            }
            if (!previous || Math.abs(video.currentTime - previousTime) > .7) {
                previous = pixels; previousTime = video.currentTime;
            }
        }
        await sleep(90);
    }
    throw Error([video.dataset.originalSrc, 'ready=' + video.readyState, 'paused=' + video.paused,
                 'poster=' + poster.naturalWidth, 'time=' + video.currentTime].join(' '));
}"""


def play(film, width):
    film.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
    movie = film.locator("video")
    expect(movie).to_be_in_viewport()
    playback = movie.evaluate(READ_FRAMES)
    path = urlsplit(playback["src"]).path
    assert ("-mobile." in path) == (width <= 760), (width, path)
    assert playback["seconds"] > 0
    return path


def check_width(page):
    assert page.evaluate("""() => {
        const dialog = document.querySelector('dialog[open]');
        return document.documentElement.scrollWidth <= innerWidth + 1 &&
               (!dialog || dialog.scrollWidth <= dialog.clientWidth + 1);
    }"""), f"Horizontal overflow at {page.viewport_size}"


def gallery(page, path, width, screenshot=None):
    page.goto(BASE + path, wait_until="domcontentloaded")
    cards = page.locator("#possibilities .v6-possibility-card")
    expect(cards).to_have_count(4)
    for card in cards.all():
        film = card.locator("[data-film]")
        play(film, width)
        if film.get_attribute("data-film") != "watchmaker":
            continue
        button = film.locator(".v6-film-control")
        button.click()
        expect(film.locator("video")).to_have_js_property("paused", True)
        button.click()
        play(film, width)
        card.locator(".v6-card-bottom button").click()
        dialog = page.get_by_role("dialog")
        play(dialog.locator('[data-film="watchmaker"]'), width)
        check_width(page)
        if screenshot:
            page.screenshot(path=screenshot, scale="css")
        dialog.locator(".modal-head button").click()
        expect(dialog).to_have_count(0)
    check_width(page)


def unfold(page):
    page.goto(BASE + "/ko/use-cases", wait_until="domcontentloaded")
    card = page.locator(".v6-possibility-card").first
    play(card.locator("[data-film]"), 344)
    card.locator(".v6-card-bottom button").click()
    dialog = page.get_by_role("dialog")
    film = dialog.locator('[data-film="watchmaker"]')
    play(film, 344)
    for width, height in [(884, 832), (344, 882)]:
        page.set_viewport_size({"width": width, "height": height})
        expect(dialog).to_be_visible()
        play(film, width)
        check_width(page)
    dialog.locator(".modal-head button").click()
    play(card.locator("[data-film]"), 344)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--smoke", action="store_true")
    args = parser.parse_args()
    specs = [DEVICES[i] for i in (2, 3, 5)] if args.smoke else DEVICES
    out = ROOT / "test-results" / "v6-gallery"
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        for engine in ("chromium", "webkit"):
            browser = getattr(p, engine).launch()
            for browser_name, width, height in specs:
                if browser_name != engine:
                    continue
                context = browser.new_context(viewport={"width": width, "height": height},
                                              is_mobile=width < 1000, has_touch=width < 1000)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                for url in ("/#possibilities", "/ko/use-cases"):
                    screenshot = out / f"{engine}-{width}.png" if url == "/ko/use-cases" else None
                    gallery(page, url, width, screenshot)
                assert not errors, errors
                print(f"PASS {engine} {width}x{height}: both galleries, dialogs and controls", flush=True)
                context.close()
            if engine == "chromium":
                page = browser.new_page(viewport={"width": 344, "height": 882}, is_mobile=True, has_touch=True)
                unfold(page)
                print("PASS open dialog while folding 344 → 884 → 344", flush=True)
            browser.close()
