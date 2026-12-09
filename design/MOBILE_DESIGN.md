# V5 touch presentation

The request was to keep V4's approved desktop experience while giving phones the same depth. The change is a separate edition, not a rewrite of the desktop brand or a new set of videos.

The subsequent readability correction is documented in [MOBILE_REPAIR.md](MOBILE_REPAIR.md). It enlarges type, replaces partially visible horizontal strips with complete rows, and fixes the viewport expansion found in the user's DevTools environment.

## What the audit found

The initial V4 audit found 78 directly text-bearing homepage elements hidden at 390px, including the second hero message, human-source widget, case phases, some protocol labels, chapter controls and contributor attribution. Other pages hid IPFS fields, learning-loop explanations, contribution guidance and workspace controls. Some surviving diagrams used 7–11px text to fit multiple desktop columns onto a phone.

`v4-mobile-content-audit.json` records the baseline. The count includes labels and individual spans, not 78 separate features.

## Mobile equivalents

| Desktop feature | V5 touch presentation |
| --- | --- |
| Two-stage opening | Both messages appear in reading order, followed by the source card and chain identity. |
| Background case films | Full-width cinema frames, scroll seeking, play/pause and native range controls. |
| Scroll-driven story state | Scroll remains the default; touch buttons select a state without jumping past the diagram. An explanation updates immediately. “Follow scroll” releases the selection. |
| Buyer / contract / seller columns | A vertical transaction diagram, readable amounts and every check, wire label, fee and content-access detail. |
| Asset creation | Source files, context, rights choice, registry card and source attribution remain in the document. |
| Research loop | All four node explanations remain visible; touch steps and example modes still work. |
| Three overlapping manifesto beats | Three sequential stories, each retaining its own film, copy and link. |
| Marketplace attribution column | A contributor row beside the formats, ownership/license status and price. |
| Desktop chapter control | A bottom control with current chapter name, progress and all twelve destinations. |
| Workspace sidebar | A wrapping navigation grid, visible wallet balance and contribution action. |

## Implementation

- `src/v5/mobile.css` and the final `src/v5/mobile-fit.css` are limited to compact viewports. Earlier desktop stylesheets are preserved.
- `useCompactExperience()` uses `(max-width: 1000px), (max-width: 1200px) and (max-height: 600px)`. Ordinary laptop and monitor layouts retain V4's presentation.
- `Scene` provides scroll progress and an optional manual selection on compact layouts. Desktop seeks keep their original behavior. Compact selections do not scroll the page away from the control.
- `MobileChapters` uses ordinary buttons and live explanatory text. Film controls use native range inputs. No touch-move or wheel handlers trap vertical scrolling.
- Each case retains one film instance. Phone files are selected below 761px; landscape rotation switches to the wider rendition. Video decoding and seek behavior remain in the shared `Film` component.
- Films mount near the viewport, unmount away from it, honor reduced motion and global pause, and keep posters on failure. The touch controls reflect loading, unavailable and paused states.
- The chapter panel sits above its bottom control in a height-bounded flex layout, accounts for wrapped titles and bottom safe-area space, and is hidden while a modal is open. Its chapter list scrolls within short viewports. Page content remains naturally scrollable.
- A compact-only viewport anchor preserves the current reading landmark on orientation changes. It ignores ordinary keyboard/toolbar height changes, and releases immediately for a new touch, key, wheel action or chapter navigation.
- After a viewport transition settles, scene and film observers remeasure visibility. This addresses a reproduced Chromium case where an old intersection result left an onscreen film unmounted after rotation.
- V5 has separate local storage and IndexedDB names. Tests run in isolated profiles and never use the user's stored workspace.

## Limits of validation

Desktop comparison freezes videos to identical posters and suppresses animation; it verifies layout and text, not frame-by-frame timing. Video playback and seeking are checked separately.

Chromium, WebKit and Firefox on this computer, including emulated touch sizes, do not substitute for testing every physical phone. Cellular bandwidth, mobile GPU thermals, battery use, browser chrome and hardware-specific playback restrictions have not been measured.
