"""Fresh visitor: public-site sign-in, faucet, actual purchase and Korean download."""
import hashlib
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE=os.environ.get('EXPERLOOM_TEST_URL','https://experloom-v5.pages.dev').rstrip('/')
OUT=ROOT/'test-results/devnet/production';OUT.mkdir(parents=True,exist_ok=True)
PRIVATE=ROOT/'.local/devnet/production-smoke';PRIVATE.mkdir(parents=True,exist_ok=True)
private_state=PRIVATE/'browser.json'
dictionary={}
for name in ['ko','marketplace.ko','live.ko']:dictionary.update(json.loads((ROOT/('src/i18n/'+name+'.json')).read_text(encoding='utf-8')))
report={'base':BASE,'browserErrors':[],'checks':[]}
with sync_playwright() as p:
    browser=p.chromium.launch()
    context=browser.new_context(viewport={'width':440,'height':956},is_mobile=True,has_touch=True,reduced_motion='reduce',accept_downloads=True,**({'storage_state':str(private_state)} if private_state.exists() else {}))
    context.route(re.compile(r'/media/.*\.(mp4|webm)'),lambda route:route.abort())
    page=context.new_page();page.set_default_timeout(30000)
    page.on('pageerror',lambda error:report['browserErrors'].append(str(error)))
    def state():return page.evaluate("async()=>{const r=await fetch('/api/state');if(!r.ok)throw new Error('State '+r.status);return r.json()}")
    def check(name):
        report['checks'].append(name);print('PASS '+name,flush=True)
        context.storage_state(path=str(private_state),indexed_db=True)
        (OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    try:
        health=context.request.get(BASE+'/api/health')
        assert health.status==200
        config=health.json()
        assert config['paymentsReady'] and config['network']=='solana:devnet' and config['storage']=='encrypted-ipfs'
        metadata=context.request.get(BASE+'/token/livd-devnet.json')
        assert metadata.status==200 and metadata.json()['symbol']=='LIVD'
        assert context.request.get(metadata.json()['image']).status==200
        korean=context.request.get(BASE+'/ko/')
        assert korean.status==200 and '<html lang="ko">' in korean.text()
        check('public-production-api-korean-entry-and-token-metadata')

        page.goto(BASE+'/workspace',wait_until='domcontentloaded')
        page.get_by_role('button',name='Manage test wallet',exact=True).first.click()
        modal=page.get_by_role('dialog')
        if not state()['state']['address']:
            modal.get_by_role('button',name='AI team',exact=False).click()
            expect(modal.locator('.live-wallet-identity code')).to_be_visible(timeout=60000)
        report['address']=state()['state']['address']
        if not any(tx['type']=='faucet' for tx in state()['state']['transactions']):
            modal.get_by_role('button',name='Get 1,000 test LIVD',exact=True).click()
            expect(page.locator('.live-payment-progress.complete')).to_be_visible(timeout=150000)
            expect(modal.locator('.live-working')).to_have_count(0)
        initial=state()['state']
        assert initial['wallet']['balance']>0
        report['faucetSignature']=next(tx['signature'] for tx in initial['transactions'] if tx['type']=='faucet')
        check('fresh-production-account-receives-real-test-livd')

        page.goto(BASE+'/experience/voice-011',wait_until='domcontentloaded')
        data=state()
        rights=[right for right in data['state']['rights'] if right['asset_id']=='voice-011' and right['scope']=='research']
        if not rights:
            page.get_by_role('button',name='Add to knowledge bag',exact=True).click()
            modal=page.get_by_role('dialog')
            modal.locator('select').select_option('research')
            modal.get_by_label('Licensee / organization',exact=True).fill('Production smoke test · synthetic data only')
            modal.get_by_role('checkbox').check()
            modal.get_by_role('button',name=re.compile('^Pay .+ on devnet$')).click()
            expect(modal.locator('.live-checkout-success')).to_be_visible(timeout=150000)
            page.screenshot(path=str(OUT/'mobile-purchase-finalized.png'),scale='css')
        data=state()
        receipt=next(item for item in data['state']['purchases'] if any(line['datasetId']=='voice-011' for line in item['items']))
        report['purchaseSignature']=receipt['signature']
        assert receipt['finalized'] and receipt['network']=='Solana devnet'
        assert data['state']['wallet']['balance']==1000-receipt['total']
        check('public-mobile-purchase-finalizes-and-unlocks-license')

        page.goto(BASE+'/ko/workspace/library',wait_until='domcontentloaded')
        card=page.locator('.live-library-card').filter(has=page.locator('a[href="/ko/experience/voice-011"]'))
        expect(card).to_be_visible()
        file=next(file for file in next(item for item in data['experiences'] if item['id']=='voice-011')['files'] if file['name']=='experience.json')
        with page.expect_download(timeout=60000) as downloaded:
            card.locator('li').filter(has_text='experience.json').filter(has_not_text='voice-011-experience.json').get_by_role('button',name=dictionary['Download file'],exact=True).click()
        downloaded_bytes=Path(downloaded.value.path()).read_bytes()
        assert hashlib.sha256(downloaded_bytes).hexdigest()==file['sha256']
        assert json.loads(downloaded_bytes)['synthetic'] is True
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        assert page.locator('html').get_attribute('lang')=='ko'
        report['sourceHash']=file['sha256']
        page.screenshot(path=str(OUT/'korean-mobile-library.png'),scale='css')
        check('korean-public-library-download-matches-source-hash')
        assert not report['browserErrors'],report['browserErrors']
    except Exception as error:
        report['failure']=str(error)[:2000]
        if page.url.startswith(BASE):page.screenshot(path=str(OUT/'failure.png'),scale='css')
        raise
    finally:
        context.storage_state(path=str(private_state),indexed_db=True)
        (OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
        browser.close()
