"""Load the real MetaMask SDK in a clean desktop browser without an extension."""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('EXPERLOOM_TEST_URL','https://devnet.experloom-v5.pages.dev').rstrip('/')
OUT=Path('test-results/devnet/wallet-installation');OUT.mkdir(parents=True,exist_ok=True)
report={'base':BASE,'browserErrors':[],'extensionInstalled':False}
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':1440,'height':1000},reduced_motion='reduce')
    page.route(re.compile(r'/media/.*\.(mp4|webm)'),lambda route:route.abort())
    page.on('pageerror',lambda error:report['browserErrors'].append(str(error)))
    page.goto(BASE+'/workspace',wait_until='domcontentloaded')
    page.get_by_role('button',name='Manage test wallet',exact=True).first.click()
    expect(page.locator('a[data-wallet="Phantom"]')).to_have_attribute('href','https://phantom.com/download')
    page.locator('button[data-wallet="MetaMask"]').click()
    page.wait_for_timeout(12000)
    report['installUI']=page.locator('mm-install-modal, mm-install-modal-desktop').count()>0
    report['visibleError']=page.locator('.live-wallet-modal .live-error').all_text_contents()
    report['bodyExcerpt']=page.locator('body').inner_text()[-1800:]
    page.screenshot(path=str(OUT/'metamask-install.png'))
    (OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({key:value for key,value in report.items() if key!='bodyExcerpt'}))
    assert not report['browserErrors'],report['browserErrors']
    assert not report['visibleError'],report['visibleError']
    assert report['installUI'] or 'Install MetaMask' in report['bodyExcerpt'],report['bodyExcerpt']
    browser.close()
