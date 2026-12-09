"""Verify the public assets and devnet backend configuration before Pages deploy."""
from datetime import datetime, timezone
from pathlib import Path
import hashlib
import json
import os
import re

ROOT = Path(__file__).resolve().parents[1]
PRIVATE_ROOT = Path(os.environ.get('EXPERLOOM_PRIVATE_CONFIG_ROOT', str(ROOT))).resolve()
DIST = ROOT / 'dist'
OUT = ROOT / 'test-results/devnet'
OUT.mkdir(parents=True, exist_ok=True)
files = [p for p in DIST.rglob('*') if p.is_file()]
assert files and len(files) < 20000
assert not (DIST / '404.html').exists(), 'Keep the SPA fallback available.'
assert not (DIST / '_worker.js').exists() and not (DIST / 'functions').exists()
assert (ROOT / 'functions/api/[[path]].js').exists()
private = json.loads((PRIVATE_ROOT / '.local/devnet/secrets.json').read_text(encoding='utf-8'))
environment = json.loads((PRIVATE_ROOT / '.local/devnet/cloudflare-secrets.json').read_text(encoding='utf-8'))
public = json.loads((PRIVATE_ROOT / '.local/devnet/public.json').read_text(encoding='utf-8'))
assert public.get('deployed') and environment['DEPLOYMENT_READY'] == 'true'
assert environment.get('PINATA_JWT')
assert environment['LIVD_MINT'] == public['mint']
config = (ROOT / 'wrangler.jsonc').read_text(encoding='utf-8')
assert json.loads(config)['vars']['SOLANA_NETWORK'] == 'devnet'
assert '00000000-0000-0000-0000-000000000000' not in config
assert 'nodejs_compat' in config and '"binding": "DB"' in config
secret_values = [v.encode() for k,v in environment.items() if k in {'PINATA_JWT','SOLANA_PAYER_SEED','SOLANA_ESCROW_SEED','FILE_ENCRYPTION_KEY','ADMIN_TOKEN','SOLANA_RPC_URL'}]
from urllib.parse import urlsplit, parse_qs
secret_values.extend(value.encode() for values in parse_qs(urlsplit(environment['SOLANA_RPC_URL']).query).values() for value in values if len(value) > 10)
secret_values.extend(v.encode() for v in private.get('creators',[]))
secret_values.extend(private[k].encode() for k in ['company','mint'])
for path in files:
    relative = path.relative_to(DIST)
    assert all(not part.startswith('.') for part in relative.parts), relative
    assert path.suffix not in {'.map', '.toml', '.env', '.log', '.py'}, relative
    assert path.stat().st_size < 25 * 1024 * 1024, relative
    if path.suffix in {'.js', '.css', '.html', '.json'}:
        content = path.read_bytes()
        assert not re.search(rb'fal_sk_[A-Za-z0-9]{15,}', content), relative
        assert all(value not in content for value in secret_values), f'Private value in public asset: {relative}'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

korean = sorted((DIST / 'ko').rglob('index.html'))
assert len(korean) == 18
assert (DIST / 'ko/companies/index.html').exists()
for path in korean:
    html = path.read_text(encoding='utf-8')
    assert '<html lang="ko">' in html
    assert '당신은 압니다.' in html and 'experloom-share-ko.jpg' in html
    assert html.count('rel="canonical"') == 1
    assert 'hreflang="en"' in html and 'hreflang="ko"' in html
assert (DIST / 'licenses/noto-sans-kr-OFL.txt').exists()
largest = max(files, key=lambda p: p.stat().st_size)
report = {
    'checked_at_utc': datetime.now(timezone.utc).isoformat(),
    'file_count': len(files),
    'total_bytes': sum(p.stat().st_size for p in files),
    'largest_asset': largest.relative_to(DIST).as_posix(),
    'largest_bytes': largest.stat().st_size,
    'backend': 'Cloudflare Pages Functions + D1 + encrypted IPFS + Solana devnet',
    'devnet_mint': public['mint'],
    'private_value_scan_passed': True,
    'spa_ready': True,
    'private_files_absent': True,
    'html_sha256': digest(DIST / 'index.html'),
    'korean_entries': {p.relative_to(DIST).as_posix(): digest(p) for p in korean},
    'bundles': {p.relative_to(DIST).as_posix(): digest(p) for p in sorted((DIST / 'assets').iterdir()) if p.suffix in {'.js', '.css'}},
}
(OUT / 'preflight.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
print(json.dumps({k: v for k, v in report.items() if k not in {'korean_entries', 'bundles'}}, indent=2))
