"""Film the real bilingual campaign form with isolated example data and no writes."""

import argparse
import importlib.util
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright, expect
import requests

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("editorial", ROOT / "scripts/v6-editorial.py")
editorial = importlib.util.module_from_spec(spec)
spec.loader.exec_module(editorial)
BASE = os.environ.get("EXPERLOOM_TEST_URL", "http://127.0.0.1:4178").rstrip("/")
FPS = 12
COPY = {
    "en": [
        "Show one fold from above",
        "Textile Robotics Lab",
        "Film one shirt from the first fold to the finished stack.",
        "Keep both hands in view.\nExplain one adjustment.",
        "I lifted the sleeve again when the edge slipped.",
    ],
    "ko": [
        "옷 한 벌을 접는 과정을 위에서 찍어주세요",
        "섬유 로봇 연구팀",
        "옷을 펼친 순간부터 다 접을 때까지 한 번에 촬영해주세요. 소매가 밀리면 어떻게 다시 잡는지도 보여주세요.",
        "양손이 보이게 촬영해주세요.\n옷감을 다시 잡은 이유를 설명해주세요.",
        "소매 끝이 밀려서 다시 잡고 접었습니다.",
    ],
}


def fixture(lang):
    from copy import deepcopy

    data = deepcopy(requests.get(BASE + "/api/state", timeout=20).json())
    title, team, description, criteria, note = COPY[lang]
    task = {
        **data["requests"][0],
        "id": "film-fold",
        "title": title,
        "team": team,
        "description": description,
        "requirements": criteria.splitlines(),
        "category": "Robotics",
        "scope": "research",
        "reward": 12.5,
        "slots": 4,
        "claimed": 1,
        "closed": False,
        "isOwn": True,
        "status": "open",
    }
    application = {
        "id": "film-review",
        "requestId": task["id"],
        "status": "Submitted",
        "note": note,
        "sample": True,
        "submittedAt": "2026-12-08T00:00:00Z",
        "files": [],
        "revision": 1,
    }
    state = data["state"]
    state.update(
        {
            "address": "film-example",
            "profile": {**state["profile"], "organization": team},
            "companyWallet": {"balance": 50},
            "requests": [task],
            "applications": [application],
            "taskFunding": {
                task["id"]: {
                    "funded": True,
                    "remaining": 50,
                    "paid": 0,
                    "accepted": 0,
                    "refunded": 0,
                }
            },
        }
    )
    data["requests"] = [task]
    return data


class Take:
    def __init__(self, page, name, lang, phone):
        self.page = page
        self.stem = f"campaign-{name}-{lang}" + ("-mobile" if phone else "")
        self.poster_time = {"brief": 3.8, "budget": 5.8, "review": 1.0}[name]
        self.master = editorial.RAW / (self.stem + "-capture.mp4")
        width, height = (660, 696) if phone else (1056, 720)
        self.ratio = width / height
        self.process = subprocess.Popen(
            [
                editorial.FF,
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "image2pipe",
                "-vcodec",
                "mjpeg",
                "-framerate",
                str(FPS),
                "-i",
                "pipe:0",
                "-an",
                "-vf",
                f"scale={width}:{height},setsar=1,fps=24",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-threads",
                "2",
                "-preset",
                "ultrafast",
                "-crf",
                "17",
                str(self.master),
            ],
            stdin=subprocess.PIPE,
        )

    def shot(self, element, seconds, align=0.45):
        rect = element.evaluate(
            """(el, [ratio,align])=>{
          const dlg=el.closest('dialog'), d=dlg.getBoundingClientRect();
          const w=Math.floor(d.width-8), h=Math.floor(w/ratio);
          const r=el.getBoundingClientRect();
          dlg.scrollTop+=r.top+r.height*.45-d.top-d.height*.47;
          const target=el.getBoundingClientRect();
          return {x:Math.floor(d.left+(d.width-w)/2),y:Math.round(Math.max(d.top+6,Math.min(d.bottom-h-6,target.top+target.height*align-h*.46))),width:w,height:h};
        }""",
            [self.ratio, align],
        )
        self.page.evaluate(
            "()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))"
        )
        frame = self.page.screenshot(
            type="jpeg", quality=87, clip=rect, scale="device", timeout=15000
        )
        self.process.stdin.write(frame * max(1, round(seconds * FPS)))

    def type_text(self, field, text):
        field.focus()
        self.shot(field, 0.5)
        for pos in range(1, len(text) + 3, 2):
            field.fill(text[:pos])
            self.shot(field, 0.14)
        self.shot(field, 1.25)

    def close(self):
        self.process.stdin.close()
        if self.process.wait():
            raise RuntimeError("Could not encode " + self.stem)
        editorial.renditions(self.stem, self.master, self.poster_time)
        print("Captured", self.stem, flush=True)


def record(browser, lang, phone):
    data = fixture(lang)
    width, height = (430, 830) if phone else (1080, 880)
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=1.5,
        reduced_motion="reduce",
        is_mobile=phone,
        has_touch=phone,
    )
    writes = []

    def api(route):
        if route.request.method == "GET" and route.request.url.split("?")[0].endswith("/api/state"):
            route.fulfill(json=data)
        else:
            if route.request.method != "GET":
                writes.append(route.request.method)
            route.fulfill(status=401, json={"error": "Sign in required for this operation."})

    ctx.route("**/api/**", api)
    page = ctx.new_page()
    page.set_default_timeout(15000)
    url = BASE + ("/ko" if lang == "ko" else "") + "/companies"
    page.goto(url + "?create=1", wait_until="domcontentloaded")
    form = page.locator(".market-create-form")
    form.wait_for()
    page.evaluate("document.fonts.ready")
    page.add_style_tag(
        content="*{scroll-behavior:auto!important;caret-color:#3b650c}dialog :focus{outline:2px solid #81a13f;outline-offset:1px}"
    )
    title, team, description, criteria, _ = COPY[lang]
    text_inputs = form.locator("input")
    brief = Take(page, "brief", lang, phone)
    text_inputs.nth(1).fill(team)
    form.locator("select").first.select_option("Robotics")
    brief.shot(page.locator(".modal-head"), 1)
    brief.type_text(text_inputs.nth(0), title)
    form.locator("textarea").first.fill(description)
    brief.type_text(form.locator("textarea").last, criteria)
    next_step = form.locator("button[type=submit]")
    brief.shot(next_step, 0.8)
    next_step.click()
    reward = form.locator("input[type=number]").nth(0)
    expect(reward).to_be_visible()
    brief.close()
    budget = Take(page, "budget", lang, phone)
    budget.shot(reward, 1)
    reward.fill("12.5")
    budget.shot(reward, 1.3)
    slots = form.locator("input[type=number]").nth(1)
    slots.fill("4")
    budget.shot(slots, 1.4)
    form.locator("select").filter(
        has=page.locator('option[value="Video + reflection"]')
    ).select_option("Video + reflection")
    preview = form.locator(".task-budget-preview")
    expect(preview).to_contain_text("50")
    budget.shot(preview, 2)
    next_step.click()
    terms = form.locator("input[type=checkbox]").last
    terms.check()
    budget.shot(form.locator(".task-publish-review dl"), 1.8)
    budget.shot(next_step, 2.1)
    budget.close()
    page.goto(url + "?review=film-review", wait_until="domcontentloaded")
    form = page.locator(".review-task-modal")
    form.wait_for()
    review = Take(page, "review", lang, phone)
    review.shot(form.locator(".task-submission-text"), 2)
    review.shot(form.locator(".task-requirements"), 1.8)
    decisions = form.locator(".task-review-form")
    review.shot(decisions.locator("fieldset"), 1.5)
    decisions.locator("input[type=checkbox]").check()
    review.shot(decisions.locator("input[type=checkbox]"), 1.1)
    button = decisions.locator("button[type=submit]")
    expect(button).to_contain_text("12.5")
    button.focus()
    review.shot(button, 2.6)
    review.close()
    assert not writes, "Rehearsal attempted a write"
    ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--language", choices=["en", "ko", "both"], default="both")
    parser.add_argument("--size", choices=["desktop", "phone", "both"], default="both")
    args = parser.parse_args()
    editorial.RAW.mkdir(parents=True, exist_ok=True)
    editorial.OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for lang in ["en", "ko"] if args.language == "both" else [args.language]:
            for phone in [False, True] if args.size == "both" else [args.size == "phone"]:
                record(browser, lang, phone)
        browser.close()
