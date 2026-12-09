"""Generate credits from the actual source allocation and completed edit report."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
plan = json.loads((ROOT/'design/cinema-v4-plan.json').read_text(encoding='utf-8'))
report = json.loads((ROOT/'design/cinema-v4-films.json').read_text(encoding='utf-8'))
sources = json.loads((ROOT/'design/cinema-v4-sources.json').read_text(encoding='utf-8'))
legacy = json.loads((ROOT/'design/cinema-v3-sources.json').read_text(encoding='utf-8'))
legacy = {str(meta['id']):meta for meta in legacy.values()}
edits = {f['id']:f for f in report['films']}

lines = ['# Experloom V4 - media provenance', '',
    '## Separate footage for each story', '',
    f'The active collection contains {len(plan["films"])} films made from {len(report["source_allocation"])} exclusive source clips. '
    'The approved 36-second opening is preserved exactly. Every other film uses different footage; the eight opening sources are reserved for that opening.', '',
    'The same named experience intentionally keeps its own film when reached from the home story, use-case gallery or asset detail. '
    'Preview tiles use separate footage from the stories they introduce. Both research-page modes, all three homepage model modes, '
    'the ownership journey, supporting pages, about-page sections and closing each have their own source allocation.', '',
    'These are locally edited licensed videos, not AI-generated media. The V4 work made no fal generation requests or charges. '
    'The people shown are illustrative subjects, not claimed contributors, customers or endorsers. '
    'Stock footage is not packaged as participant data being sold in the example marketplace.', '',
    '## Delivery', '',
    'Each film has a 1440 x 810 desktop rendition and a separately cropped 640 x 900 phone rendition, in both H.264/MP4 and VP9/WebM. '
    'All run at 24 fps with half-second keyframes for forward and backward scroll seeking. Each rendition has its own WebP poster. '
    'Clips are trimmed to their actual length; they are not padded with frozen frames or repeated shots. '
    'Playback loops where the existing interface calls for ambient video.', '',
    '| Film | Duration | Section / use |', '| --- | ---: | --- |']

for film in plan['films']:
    seconds=edits[film['id']]['versions'][0]['seconds']
    lines.append(f'| {film["id"]} | {seconds:.2f} s | {film["section"]} |')

lines += ['', '## Source credits', '',
    'All sources use the [Pexels license](https://www.pexels.com/license/). Source pages are linked for contributor credit and context.', '',
    '| Used in | Creator | Source |', '| --- | --- | --- |']
for film in plan['films']:
    for ident in film['source_ids']:
        source=legacy[ident] if film.get('preserve') else sources[ident]
        title=source.get('title',source.get('slug',ident)).replace('|','-')
        creator=source.get('author','Credit on linked source page').replace('|','-')
        lines.append(f'| {film["id"]} | {creator} | [{title}]({source["page"]}) |')

lines += ['', '## Scope of the footage', '',
    'Wearable sequences include illustrative VR-headset footage and overhead task views. They are not recordings of a Meta glasses study. '
    'The interface overlays are examples, not measured perception-model outputs. Locations and people in supporting footage are illustrative; '
    'dataset titles and contributor profiles are fictional local-demo records.', '',
    'The final selection was reviewed visually as well as by source ID. Alternate angles from the same coffee-table shoot and the same coding desk '
    'were rejected for the separate research-page films. Those films now use different people and settings.', '',
    '## Supporting images, sound and graphics', '',
    'Existing supporting photographs are retained:', '',
    '- [Craft listing - Aakash Goel](https://www.pexels.com/photo/close-up-of-artisan-hands-crafting-pottery-on-wheel-30147980/)',
    '- [Busan street - Bruna Santos](https://www.pexels.com/photo/vibrant-street-scene-in-busan-s-urban-center-29150600/)',
    '- [Developer - Mikhail Nilov](https://www.pexels.com/photo/a-person-using-laptop-7988114/)',
    '- [Robotic arm - Magda Ehlers](https://www.pexels.com/photo/robotic-arm-in-modern-industrial-setting-35280311/)',
    '- [Conversation - Ketut Subiyanto](https://www.pexels.com/photo/happy-multiracial-friends-having-fun-together-in-cafe-4350223/)',
    '- [Kitchen preparation](https://www.pexels.com/photo/chef-slicing-28133547/)', '',
    'The original Web Audio score, clicks and chapter cues are retained in src/v4/Sound.jsx. Sound remains opt-in. '
    'Interface diagrams use HTML, CSS and SVG; icons are from Lucide. Fontsource packages serve the fonts locally with their distributed licenses.', '',
    '## Reproduce and audit', '',
    '- design/cinema-v4-plan.json: section allocation, cut decisions and crop overrides.',
    '- design/cinema-v4-sources.json: actual download metadata and source SHA-256 values.',
    '- design/cinema-v4-films.json: completed cuts, durations, dimensions and encoded file sizes.',
    '- scripts/prepare_cinema_v4.py: fetch, edit, encode and poster generation.',
    '- scripts/document_cinema_v4.py: this document.',
    '- tests/v4_media.py: source exclusivity, retained opening, file properties, actual page wiring and browser decoding/seeking.', '',
    'Historical media remain on disk for provenance and reproduction. Active V4 films use the v4- prefix; the player does not use the previous '
    'shared V3 aliases. Raw downloads and edit masters are ignored by source control. No private generation configuration was copied into this version.', '']
(ROOT/'design/ASSET_PROVENANCE.md').write_text('\n'.join(lines),encoding='utf-8')
print('Documented',len(plan['films']),'films and',len(report['source_allocation']),'source clips.')
