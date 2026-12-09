"""Verify the V4 backup, the untouched approved workspace, and unchanged V5 films."""
from pathlib import Path
import hashlib
import json
import zipfile

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-results'
OUT.mkdir(exist_ok=True)
snapshot=json.loads((ROOT/'design/v4-snapshot.json').read_text(encoding='utf-8'))
source=Path(snapshot['source'])
archive=Path(snapshot['archive'])
def sha(path):
    with path.open('rb') as handle:return hashlib.file_digest(handle,'sha256').hexdigest()
changed=[entry['path'] for entry in snapshot['files'] if not (source/entry['path']).is_file() or sha(source/entry['path'])!=entry['sha256']]
assert not changed,changed
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert len(z.infolist())==len(snapshot['files'])
assert sha(archive)==snapshot['archive_sha256']
films=[entry for entry in snapshot['files'] if entry['path'].startswith('public/media/story/v4-') and Path(entry['path']).suffix in {'.mp4','.webm'}]
assert len(films)==164,len(films)
assert all(sha(ROOT/entry['path'])==entry['sha256'] for entry in films)
private=[str(path.relative_to(ROOT)) for path in ROOT.glob('.env*') if path.name!='.env.example']
assert not private,private
result={'v4_files_unchanged':len(snapshot['files']),'archive':str(archive),'archive_sha256':snapshot['archive_sha256'],'archive_crc_passed':True,'unchanged_video_files':len(films),'private_env_files':private,'passed':True}
(OUT/'v5-preservation.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result))
