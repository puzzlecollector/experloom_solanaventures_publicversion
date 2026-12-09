"""Exercise acquisition, content-address verification, ownership transfer and ERC-20 demo balances.

This creates an isolated browser context and never sends a real transaction.
"""
from pathlib import Path
import base64
import hashlib
import json
import os
from playwright.sync_api import sync_playwright, expect

BASE=os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:5177')
OUT=Path(__file__).resolve().parents[1]/'test-results'/'v5-ownership'
OUT.mkdir(parents=True,exist_ok=True)
RECIPIENT='0x1111111111111111111111111111111111111111'
ACCOUNT='0x7a3e' + '0'*32 + '9b12'
checks=[]

def state(page):
    return page.evaluate('JSON.parse(localStorage.getItem("experloom.workspace.v5"))')

def passed(name):
    checks.append(name)
    print('PASS:',name,flush=True)

def download(page,button,name):
    with page.expect_download() as info: button.click()
    path=OUT/name
    info.value.save_as(str(path))
    return path

def main():
    errors=[]
    with sync_playwright() as p:
        browser=p.chromium.launch()
        context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
        page=context.new_page()
        page.on('pageerror',lambda error:errors.append(str(error)))
        try:
            page.goto(BASE+'/experience/api-003',wait_until='networkidle')
            expect(page.locator('input[name=license][value=ownership]')).to_be_checked()
            page.get_by_role('button',name='Add to knowledge bag',exact=True).click()
            cart=page.get_by_role('dialog',name='Your knowledge bag (1)')
            cart.get_by_label('Buyer / organization').fill('Synodynamics acquisition test')
            cart.get_by_role('checkbox').check()
            cart.get_by_role('button',name='Open a preview wallet',exact=True).click()
            page.get_by_role('dialog',name='A workspace, ready for you').get_by_role('button',name='Open preview wallet',exact=True).click()
            cart.get_by_role('button',name='Pay with demo LIVD',exact=True).click()
            success=page.get_by_role('dialog',name='A new connection, made.')
            expect(success).to_be_visible()
            receipt=json.loads(download(page,success.get_by_role('button',name='Download receipt',exact=True),'acquisition.json').read_text('utf-8'))
            assert receipt['total']==256 and receipt['token']=='LIVD' and receipt['paymentStandard']=='ERC-20'
            assert receipt['items'][0]['ownershipTransferred'] is True
            assert state(page)['wallet']['balance']==244
            assert state(page)['knowledgeOwners']['api-003']==ACCOUNT
            assert len(state(page)['assetTransfers'])==1
            passed('ERC-20 demo payment updates balance, ownership, and source-linked receipt')
            success.get_by_role('button',name='Manage knowledge ownership',exact=True).click()
            expect(page.locator('.owned-asset')).to_have_count(1)
            page.get_by_role('button',name='Access knowledge',exact=True).click()
            access=page.get_by_role('dialog',name='The knowledge behind the asset.')
            expect(access.locator('.asset-sample-code')).to_contain_text('action')
            cid=access.locator('.content-reference-box>code').inner_text()
            manifest=download(page,access.get_by_role('button',name='Download content manifest',exact=True),'manifest.json')
            raw=cid[1:].upper(); decoded=base64.b32decode(raw+'='*((8-len(raw)%8)%8))
            assert decoded[:4]==bytes([1,0x55,0x12,0x20])
            assert decoded[4:]==hashlib.sha256(manifest.read_bytes()).digest()
            assert json.loads(manifest.read_text('utf-8'))['assetId']=='api-003'
            assert cid==receipt['items'][0]['contentReference']
            access.get_by_role('button',name='Close dialog').click()
            passed('Downloaded manifest bytes independently verify against the actual CIDv1')
            page.goto(BASE+'/experience/api-003',wait_until='networkidle')
            expect(page.get_by_role('link',name='Manage your ownership',exact=True)).to_be_visible()
            expect(page.get_by_role('button',name='Add to knowledge bag',exact=True)).to_have_count(0)
            passed('An owned asset cannot be purchased twice')
            page.goto(BASE+'/workspace/ownership',wait_until='networkidle')
            page.get_by_role('button',name='Transfer ownership',exact=True).click()
            transfer=page.get_by_role('dialog',name='Transfer knowledge ownership.')
            transfer.get_by_label('Recipient wallet address').fill('invalid')
            transfer.get_by_role('checkbox').check()
            transfer.get_by_role('button',name='Transfer ownership',exact=True).click()
            expect(transfer.get_by_role('alert')).to_contain_text('valid 0x wallet')
            transfer.get_by_label('Recipient wallet address').fill(ACCOUNT)
            transfer.get_by_role('button',name='Transfer ownership',exact=True).click()
            expect(transfer.get_by_role('alert')).to_contain_text('different recipient')
            transfer.get_by_label('Recipient wallet address').fill(RECIPIENT)
            transfer.get_by_role('button',name='Transfer ownership',exact=True).click()
            result=page.get_by_role('dialog',name='The transfer is recorded.')
            expect(result).to_be_visible()
            record=json.loads(download(page,result.get_by_role('button',name='Download transfer record',exact=True),'ownership-transfer.json').read_text('utf-8'))
            assert record['from']==ACCOUNT and record['to']==RECIPIENT and record['contentReference']==cid
            assert record['originalSource']==receipt['items'][0]['seller']
            result.get_by_role('button',name='Return to my ownership',exact=True).click()
            expect(page.locator('.owned-asset')).to_have_count(0)
            assert state(page)['knowledgeOwners']['api-003']==RECIPIENT
            assert len(state(page)['assetTransfers'])==2
            passed('Address validation and transfer retain original source while changing current ownership')
            page.goto(BASE+'/workspace/library',wait_until='networkidle')
            expect(page.get_by_role('button',name='Ownership transferred',exact=True)).to_be_disabled()
            page.goto(BASE+'/experience/api-003',wait_until='networkidle')
            expect(page.locator('.asset-unavailable')).to_contain_text('not listed for a further sale')
            expect(page.get_by_role('button',name='Add to knowledge bag',exact=True)).to_have_count(0)
            passed('Transferred ownership revokes new local owner-only downloads and prevents unauthorized resale')
            page.goto(BASE+'/workspace/ownership',wait_until='networkidle')
            page.get_by_role('button',name='Send LIVD',exact=True).click()
            send=page.get_by_role('dialog',name='Send Lived tokens.')
            send.get_by_label('Recipient wallet address').fill(RECIPIENT)
            send.get_by_label('Amount in LIVD').fill('34.5')
            send.get_by_role('checkbox').check()
            send.get_by_role('button',name='Transfer demo LIVD',exact=True).click()
            result=page.get_by_role('dialog',name='The transfer is recorded.')
            expect(result).to_be_visible()
            token=json.loads(download(page,result.get_by_role('button',name='Download transfer record',exact=True),'token-transfer.json').read_text('utf-8'))
            assert token['token']=='LIVD' and token['standard']=='ERC-20' and token['amount']==34.5
            assert state(page)['wallet']['balance']==209.5
            result.get_by_role('button',name='Return to my ownership',exact=True).click()
            page.reload(wait_until='networkidle')
            assert state(page)['wallet']['balance']==209.5
            assert state(page)['knowledgeOwners']['api-003']==RECIPIENT
            expect(page.locator('.ownership-history')).to_have_count(2)
            passed('LIVD token transfers update the balance and persist separately from knowledge ownership')
            page.screenshot(path=str(OUT/'ownership-desktop.png'))
            page.set_viewport_size({'width':390,'height':844})
            page.wait_for_timeout(300)
            assert page.evaluate('document.documentElement.scrollWidth')==390
            page.screenshot(path=str(OUT/'ownership-mobile.png'))
            assert not errors,errors
            passed('Ownership workspace remains responsive with completed transfers and no runtime errors')
            (OUT/'results.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'errors':errors},indent=2),encoding='utf-8')
        except Exception as error:
            page.screenshot(path=str(OUT/'failure.png'))
            (OUT/'results.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'failure':str(error),'errors':errors},indent=2),encoding='utf-8')
            raise
        finally: browser.close()

if __name__=='__main__': main()
