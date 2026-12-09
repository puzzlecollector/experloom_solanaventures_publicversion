# V5 mobile readability correction

The reported environment is a PC browser using the iPhone 16 Pro Max device viewport. This revision targets **440 × 956 CSS pixels at device scale factor 3**, as well as smaller phones and tablets. It also tests enabling mobile emulation on an already-rendered desktop page.

## What was wrong

The first V5 restored missing content but still inherited many 6–13px labels, buttons and form details from older stylesheets. A responsive document width was not enough to make those interfaces readable.

Horizontal card strips and navigation rows left content partly outside the screen. Long content identifiers were truncated, and some newly enlarged controls needed a different arrangement. An account toolbar could push its notification button outside the phone, increasing `innerWidth` beyond the requested device width and shifting fixed elements and dialogs.

The earlier check compared `document.scrollWidth` with `innerWidth`. When both expanded, that comparison could pass. It also did not inspect individual text lines clipped by ancestors or unreadable font sizes.

## The corrected presentation

- Main paragraphs use 18px type; the opening and case introductions use 20px. Controls use 16–18px; metadata uses at least 14px.
- Headings wrap within their containers. Form controls retain at least 18px text and ordinary touch targets are at least 48px tall.
- Use-case cards form complete rows. Categories, workspace navigation, chapter steps and detail tabs wrap into grids or vertical lists.
- Buyer briefs, payouts, ownership records, receipt details and contribution summaries use natural vertical layouts.
- Content IDs and sample code wrap. Dialogs use the actual viewport width; account toolbar actions stay inside it.
- The chapter panel sits above its control in normal layout, accounting for a wrapped chapter title. Chapter numbers retain their own space.
- All names, approved films, desktop presentation and browser-local workflows remain in place.

The active correction is **`src/v5/mobile-fit.css`**, imported after `mobile.css`. Every rule is restricted to the existing compact viewport query. No runtime font resizing, forced zoom or blanket overflow hiding was added.

## Verification

`tests/mobile_readability_audit.py` traverses the full page to reveal sections, inspects the actual text line rectangles, checks clipping ancestors and flags type smaller than 14px. The strict mode also compares both `innerWidth` and document width against the requested device width. It covers 16 routes at 320, 390, 440 and 768px.

`tests/mobile_interaction_readability.py` performs real interactions at 320 and 440px, inspecting the menu, sound settings, chapter list, filters, all detail tabs, checkout, preview wallet, receipt, acquired asset, content access, all four contribution stages and publication.

`tests/review_v5_mobile_fix.py` captures the iPhone-sized and narrow-phone screens and switches a desktop page into mobile mode using the Chrome DevTools protocol. It uses a context without a Playwright-owned viewport so taking a screenshot does not silently restore the old desktop dimensions.

Playback, scrubbing, chapter selection, rotation and content parity are checked separately by `tests/v5_mobile_parity.py`. Desktop appearance is compared with V4 by `tests/v5_desktop_preservation.py`.

The earlier V5 reports are retained as history. Current release results are recorded in **`design/VALIDATION.md`**.
