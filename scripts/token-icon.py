from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path('public/favicon.svg').read_text(encoding='utf-8')
target = Path('public/token/livd.png')
target.parent.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width':512,'height':512}, device_scale_factor=1)
    page.set_content('<style>body{margin:0;background:transparent}svg{width:512px;height:512px;display:block}</style>' + source)
    page.screenshot(path=str(target), omit_background=True)
    browser.close()
print('Rendered existing Experloom vector mark to public/token/livd.png (512 x 512).')
