"""Port the approved V4 regression suite without changing its media expectations."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for source, target in [('smoke.py','v5_smoke.py'),('ownership.py','v5_ownership.py'),('v4_experience.py','v5_experience.py'),('v4_responsive.py','v5_responsive.py')]:
    text = (ROOT/'tests'/source).read_text(encoding='utf-8-sig')
    text = text.replace('5176','5177').replace('4176','4177')
    text = text.replace('experloom.workspace.v4','experloom.workspace.v5').replace('experloom-files-v4','experloom-files-v5')
    text = text.replace("'v4-experience'","'v5-experience'").replace("'v4-responsive'","'v5-responsive'")
    text = text.replace('edition 04','edition 05').replace('smoke-results.json','v5-smoke-results.json')
    if source == 'ownership.py': text = text.replace("'ownership'","'v5-ownership'",1)
    (ROOT/'tests'/target).write_text(text,encoding='utf-8')
print('Created V5 smoke, ownership, cross-browser and responsive checks.')
