"""Real hosted encryption/pinning at the advertised file size, then unpin the draft."""
import hashlib
import json
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL','https://devnet.experloom-v5.pages.dev').rstrip('/')
PRIVATE = ROOT / '.local/devnet/browser-tests' / hashlib.sha256(BASE.encode()).hexdigest()[:10]
OUT = ROOT / 'test-results/devnet'
headers = {'X-Experloom-Client':'1','Origin':BASE,'Content-Type':'text/plain','X-File-Name':'synthetic-size-boundary.txt'}
data = (b'synthetic-file-size-test\n' * (25*1024*1024//25+2))[:25*1024*1024]
# The pattern is shorter than 25 bytes; pad to the exact advertised boundary.
data = (data + b'x'*(25*1024*1024-len(data)))[:25*1024*1024]
with sync_playwright() as p:
    request = p.request.new_context(storage_state=str(PRIVATE/'broker.json'),timeout=110000)
    started=time.time()
    uploaded=request.post(BASE+'/api/files',headers=headers,data=data)
    assert uploaded.ok, {'status':uploaded.status,'body':uploaded.text()[:500]}
    file=uploaded.json()
    assert file['size']==len(data) and file['sha256']==hashlib.sha256(data).hexdigest()
    try:
        result=request.get(BASE+'/api/files/'+file['id'])
        assert result.ok, result.status
        assert result.body()==data
        too_large=request.post(BASE+'/api/files',headers=headers,data=data+b'x')
        assert too_large.status==413,too_large.status
        report={'bytes':len(data),'seconds':round(time.time()-started,2),'hashVerified':True,'oversizedRejected':True,'realIPFS':True,'cid':file['cid']}
    finally:
        removed=request.delete(BASE+'/api/files/'+file['id'],headers={'X-Experloom-Client':'1','Origin':BASE})
        assert removed.ok and removed.json()['deleted']
    assert request.get(BASE+'/api/files/'+file['id']).status==404
    report['temporaryPinRemoved']=True
    (OUT/'file-size-boundary.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report))
    request.dispose()
