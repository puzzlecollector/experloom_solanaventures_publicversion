"""Local delivery, initial phone load and configuration boundaries."""
from pathlib import Path
import hashlib
import json
import requests
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
report={'urls':[]}
log_paths=[ROOT/'design'/name for name in ['dev-server.err.log','preview-server.err.log']]
initial_logs={path.name:path.read_text(encoding='utf-8') for path in log_paths}
report['existing_server_log_lines']={name:len(value.splitlines()) for name,value in initial_logs.items()}
for url in ['http://127.0.0.1:5176/','http://127.0.0.1:5177/','http://127.0.0.1:4177/','http://192.168.55.55:5176/','http://192.168.55.55:5177/']:
    response=requests.get(url,timeout=15)
    assert response.status_code==200 and 'Experloom' in response.text
    report['urls'].append({'url':url,'status':response.status_code})
for url in ['http://127.0.0.1:5177/.env.fal.local','http://127.0.0.1:4177/.env.fal.local','http://192.168.55.55:5177/.env.fal.local']:
    response=requests.get(url,timeout=10)
    assert response.status_code==403
report['private_configuration']='403 on development, production preview and LAN'
response=requests.get('http://192.168.55.55:5177/media/story/v4-driving-mobile.mp4',headers={'Range':'bytes=0-1023'},timeout=20)
assert response.status_code==206 and len(response.content)==1024
report['range_requests']={'status':response.status_code,'bytes':len(response.content)}
assets=list((ROOT/'dist/assets').glob('*.js'))
assert all(b'fal_sk_' not in path.read_bytes() for path in assets)
report['built_secret_key_prefix_found']=False
report['build_scripts']=[path.name for path in assets]
report['source_hashes']={str(path.relative_to(ROOT)):hashlib.sha256(path.read_bytes()).hexdigest() for path in [ROOT/'src/main.jsx',ROOT/'src/story.jsx',ROOT/'src/viewport.js',ROOT/'src/v5/mobile.css',ROOT/'src/v5/mobile-fit.css',ROOT/'src/v5/Home.jsx',ROOT/'src/v5/ExperienceStories.jsx',ROOT/'src/v5/MobileStory.jsx',ROOT/'src/v5/TouchViewportAnchor.jsx']}
with sync_playwright() as p:
    browser=p.chromium.launch();context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page=context.new_page();media=[];errors=[];console_errors=[]
    page.on('request',lambda request:media.append(request.url) if '/media/story/' in request.url and request.url.endswith(('.mp4','.webm')) else None)
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda message:console_errors.append(message.text) if message.type=='error' else None)
    page.goto('http://192.168.55.55:5177/',wait_until='domcontentloaded');page.wait_for_selector('h1')
    page.wait_for_function("document.querySelector('#beginning video')?.currentTime>.1")
    report['initial_phone']=page.evaluate("()=>({videoCount:document.querySelectorAll('video').length,currentTime:document.querySelector('#beginning video').currentTime,ready:document.querySelector('#beginning video').readyState,scrollWidth:document.documentElement.scrollWidth})")
    report['initial_phone']['video_urls']=sorted(set(media))
    report['runtime_errors']=errors
    report['fresh_page_console_errors']=console_errors
    assert len(set(media))==1 and report['initial_phone']['videoCount']==1 and not errors and not console_errors
    browser.close()
report['new_server_error_output']={path.name:path.read_text(encoding='utf-8')[len(initial_logs[path.name]):] for path in log_paths}
assert not any(value.strip() for value in report['new_server_error_output'].values()),report['new_server_error_output']
(ROOT/'test-results/v5-server-checks.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps({key:value for key,value in report.items() if key!='source_hashes'},indent=2))
