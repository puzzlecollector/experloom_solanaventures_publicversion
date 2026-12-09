"""Inspect actual mobile menus, checkout and contribution stages at readable sizes."""
from pathlib import Path
import ast
import json
import os
import re
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE=os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:5177')
OUT=ROOT/os.environ.get('EXPERLOOM_INTERACTION_OUT','test-results/mobile-readability/interactions')
OUT.mkdir(parents=True,exist_ok=True)
tree=ast.parse((ROOT/'tests/mobile_readability_audit.py').read_text(encoding='utf-8'))
AUDIT=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='AUDIT' for t in n.targets))
reports=[];errors=[]

def inspect(page,name,width):
 page.evaluate('document.fonts.ready');page.wait_for_timeout(80)
 report={'state':name,'expectedWidth':width,**page.evaluate(AUDIT)}
 reports.append(report)
 page.screenshot(path=str(OUT/f'{width}-{name}.png'),animations='disabled',scale='css')
 print(f'{width} {name}: {len(report["issues"])} clipped lines / {len(report["small"])} small nodes',flush=True)

with sync_playwright() as p:
 browser=p.chromium.launch()
 for width in [440,320]:
  context=browser.new_context(viewport={'width':width,'height':956 if width==440 else 700},is_mobile=True,has_touch=True,accept_downloads=True)
  context.route(re.compile(r'/media/story/.*\.(webm|mp4)'),lambda route:route.abort())
  page=context.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
  try:
   page.goto(BASE,wait_until='domcontentloaded')
   page.get_by_role('button',name='Open navigation',exact=True).click()
   inspect(page,'menu',width)
   page.get_by_role('dialog',name='Explore Experloom').get_by_role('button',name='Sound settings',exact=True).click()
   inspect(page,'sound-settings',width);page.keyboard.press('Escape')
   page.get_by_role('button',name='Browse story chapters',exact=True).click()
   inspect(page,'chapters',width);page.keyboard.press('Escape')
   page.goto(BASE+'/explore',wait_until='domcontentloaded')
   page.get_by_role('button',name='Filters',exact=True).click()
   inspect(page,'filters',width)
   page.goto(BASE+'/experience/road-009',wait_until='domcontentloaded')
   for i,button in enumerate(page.locator('.detail-tabs > button').all()):
    button.click();inspect(page,f'detail-tab-{i}',width)
   page.get_by_role('button',name='Add to knowledge bag',exact=True).click()
   cart=page.get_by_role('dialog',name='Your knowledge bag (1)')
   inspect(page,'checkout',width)
   cart.get_by_label('Buyer / organization').fill('Mobile layout review')
   cart.get_by_role('checkbox').check()
   cart.get_by_role('button',name='Open a preview wallet',exact=True).click()
   inspect(page,'wallet',width)
   page.get_by_role('dialog',name='A workspace, ready for you').get_by_role('button',name='Open preview wallet',exact=True).click()
   cart.get_by_role('button',name='Pay with demo LIVD',exact=True).click()
   inspect(page,'receipt',width)
   page.get_by_role('button',name='Manage knowledge ownership',exact=True).click()
   inspect(page,'owned-asset',width)
   page.get_by_role('button',name='Access knowledge',exact=True).click()
   inspect(page,'content-access',width);page.keyboard.press('Escape')
   page.goto(BASE+'/contribute',wait_until='domcontentloaded')
   page.get_by_role('button',name=re.compile('Try a sample experience')).click()
   page.locator('input[type=file]').set_input_files({'name':'mobile-experience.json','mimeType':'application/json','buffer':b'{"context":"mobile layout review","outcome":"readable"}'})
   inspect(page,'contribute-1',width)
   page.get_by_role('button',name='Continue',exact=True).click()
   inspect(page,'contribute-2',width)
   page.get_by_label('Give it a name',exact=True).fill('A readable human experience')
   page.get_by_role('button',name='Continue',exact=True).click()
   inspect(page,'contribute-3',width)
   page.get_by_label('Base price (LIVD)').fill('25')
   for box in page.locator('.consent-checks input[type=checkbox]').all():box.check()
   page.get_by_role('button',name='Continue',exact=True).click()
   inspect(page,'contribute-4',width)
   page.locator('.contribute-stage input[type=checkbox]').check()
   page.get_by_role('button',name='Publish experience',exact=True).click()
   expect(page.get_by_role('link',name='View your experience',exact=True)).to_be_visible()
   inspect(page,'published',width)
  finally:
   (OUT/'results.json').write_text(json.dumps({'base':BASE,'reports':reports,'errors':errors},indent=2),encoding='utf-8')
   context.close()
 browser.close()
summary={'states':len(reports),'clipped':sum(len(r['issues']) for r in reports),'small':sum(len(r['small']) for r in reports),'viewport_mismatches':[{'state':r['state'],'expected':r['expectedWidth'],'actual':r['width'],'scrollWidth':r['scrollWidth']} for r in reports if r['width']!=r['expectedWidth'] or r['scrollWidth']>r['expectedWidth']],'errors':errors}
print(json.dumps(summary),flush=True)
assert not summary['clipped'] and not summary['small'] and not summary['viewport_mismatches'] and not errors,summary
