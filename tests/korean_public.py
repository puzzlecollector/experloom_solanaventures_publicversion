"""Verify both published languages, exact bundles, deep links and share assets."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
import hashlib
import json
import os
import requests

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL', 'https://experloom-v5.pages.dev').rstrip('/')
assert BASE.startswith('https://')
OUT = ROOT / 'test-results/korean-deploy'
OUT.mkdir(parents=True, exist_ok=True)
DIST = ROOT / 'dist'
paths = [DIST / 'index.html', *sorted((DIST / 'ko').rglob('index.html'))]
paths += [p for p in (DIST / 'assets').iterdir() if p.suffix in {'.js', '.css'}]
paths += [DIST / 'media/experloom-share-ko.jpg', DIST / 'media/experloom-share-en.jpg', DIST / 'licenses/noto-sans-kr-OFL.txt']
paths += [next((DIST / 'assets').glob('noto-sans-kr-*-normal-*.woff2'))]

def check(path):
    relative = path.relative_to(DIST).as_posix()
    route = '/' + relative.removesuffix('index.html') if relative.endswith('index.html') else '/' + relative
    response = requests.get(BASE + route, timeout=60)
    assert response.status_code == 200, (route, response.status_code)
    assert response.content == path.read_bytes(), route
    if path.suffix == '.html':
        assert 'text/html' in response.headers.get('content-type', '')
    return {'route': route, 'resolved_url': response.url, 'status': response.status_code, 'sha256': hashlib.sha256(response.content).hexdigest(), 'matches_local_build': True}

with ThreadPoolExecutor(max_workers=4) as pool:
    results = list(pool.map(check, paths))

for route in ['/ko', '/ko/explore?q=블랙박스', '/ko/workspace/ownership', '/ko/experience/road-009', '/experience/road-009', '/requests?brief=req-road', '/companies?create=1', '/ko/requests?brief=req-road', '/ko/companies?create=1']:
    response = requests.get(BASE + route, timeout=60)
    assert response.status_code == 200 and 'id="root"' in response.text, route
    results.append({'route': route, 'resolved_url': response.url, 'status': response.status_code, 'spa_ready': True})

report = {'base': BASE, 'checked_at_utc': datetime.now(timezone.utc).isoformat(), 'checks': results}
(OUT / 'public-checks.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'base': BASE, 'checks': len(results), 'byte_identical_assets': len(paths)}, indent=2))
