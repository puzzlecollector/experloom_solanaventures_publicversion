# V6 validation

Edition dated 9 December 2026 in Korea. V5 baseline is `bfb616c88090a9b6e7b2a53c30cedc4c304c674d`.

The production preview passed 160 scene-playback observations across 12 language/browser/viewport combinations. Each combination also exercised four timed captions, the direct campaign form and the contributor route. The media-control suite passed 27 checks. File-level inspection verified all 38 language/composition sets in both video codecs with matching poster dimensions. The English walkthrough runs 39.04 seconds and the Korean version runs 38.21 seconds.

Touch-swipe input on an emulated 440×956 Korean phone played all three robotics films in order. With whole-file HTTP 200 responses, Chromium sought to the payout using the buffered movie and WebKit used the native source. The localized caption at that point showed the 12.5-LIVD payment in both browsers.

The hosted V6 alias served both release HTML files, all 118 new media/caption assets and the live task catalog. The public chapter suite passed in English and Korean on Chromium at 1440×1000 and 440×956, and WebKit at 390×844. It checked 86 scene-playback observations, localized timed captions, campaign creation entry and the contributor route. [Live V6](https://v6.experloom-v5.pages.dev/)

## What the checks exercise

| Area | Checks |
| --- | --- |
| Robotics | Scroll to the factory, kitchen and watchmaker. Confirm that three different movies decode, advance, last at least nine seconds each and pick the correct composition. Follow the contributor link. |
| Knowledge and payment | Scroll from the private model to the contributor's payment, then back. Short screens and the reduced-motion preference expose both sides in document order. |
| The performer | Move forward and backward through the archive, rehearsal and listening room. Check the historical source and the link to the contributor workflow. |
| Companies and brokers | Follow the brief, reward, submission and review. Open the uninterrupted film, load all four caption cues, seek to the payout and open the real campaign form. |
| Mobile and Korean | Check actual text bounds, horizontal overflow, a 14px touch-text floor and Korean word boundaries. Load a shared chapter URL and navigate from use cases into robotics. |
| Other controls | Play, pause, scrub, mute, recover from blocked autoplay, inspect licenses, change a model example, open a case, and expand an FAQ. |
| Marketplace | The backend and wallet regression suite passed 23 tests. The task marketplace suite passed 15, including budget reservation and decimal reward conservation. |

All 408 homepage layout states passed across 320–1920px in English and Korean. The 70 product-route states also passed. Both audits reported zero horizontal overflow, clipped text, sub-14px touch text, broken Korean words and browser errors. Browser playback covered desktop Chromium, emulated touch Chromium and mobile-size WebKit. Playwright's Windows WebKit build exposes no Web Audio API, so its disabled sound control is tested there. Chromium tests measure the opt-in sound signal.

## What is real in the walkthrough

The funded-project and review screens are the production React components, recorded in both languages with an isolated sample. The capture script checks that it sent zero write requests. The independent Solana devnet receipt linked from the story was checked at finalized commitment. It moved 12.5 LIVD between the two token accounts. The example project's four slots, 50-LIVD pool and 37.5-LIVD balance illustrate the same reward mechanism. [Public transaction](https://explorer.solana.com/tx/2JHhnFNVKiFAdTuTfBJVG8VM398c4D5jvLWAmYwoj9t93zfoH3oJVuF47A96AbgvHtHdQirM52eHHpvF63LoE5y6?cluster=devnet)

The 11 editorial cuts, three newly recorded product steps and full captioned walkthrough are credited separately. Fal's direct generation request returned HTTP 401. No job was accepted and generation spend was USD 0. [Film sources](../design/V6-MEDIA-PROVENANCE.md)

## Reproduce

Build with `npm ci` and `npm run build`, then start `npm run preview` on port 4178. The browser checks use Python Playwright with Chromium and WebKit installed.

```powershell
$env:EXPERLOOM_TEST_URL='http://127.0.0.1:4178'
python tests/v6_story_audit.py --layout-only
python tests/v6_media_checks.py
python tests/v6_chapters.py
$env:EXPERLOOM_LAYOUT_WIDTHS='390,440,820,1440'
$env:EXPERLOOM_LAYOUT_ROUTES='/requests,/explore,/companies,/contribute,/use-cases,/workspace'
python tests/devnet_layout_audit.py
```

Reports and screenshots are written to ignored `test-results/`. The browser tests use device emulation. A comprehension study with real viewers would be needed to measure understanding. The deployment preflight reads private configuration outside the public build and scans the release assets. V6 uses the existing devnet backend, marketplace, migrations and store from V5.
