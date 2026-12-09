"""Render bilingual sharing cards from licensed/generated V6 footage and real type."""
from pathlib import Path
import json
import os
import re
import requests
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('EXPERLOOM_TEST_URL','http://127.0.0.1:4178').rstrip('/')
index=requests.get(BASE,timeout=20).text
styles=re.findall(r'<link[^>]+href="([^"]+\.css)"',index)
assert styles, 'Build and start the production preview before rendering sharing cards.'
generated=json.loads((ROOT/'src/v6/generated.json').read_text('utf-8'))
reference=json.loads((ROOT/'src/v6/reference.json').read_text('utf-8'))
poster='/media/v6/hero.webp' if generated.get('hero') else '/media/v6/licensed-hero.webp' if reference.get('hero') else '/media/story/v4-manifesto.webp'

with sync_playwright() as p:
    browser=p.chromium.launch()
    for lang in ['en','ko']:
        ko=lang=='ko'
        heading='당신은 압니다.<br>아직 AI가<br><em>모르는 것을.</em>' if ko else 'You know<br>something<br><em>AI doesn’t.</em>'
        caption='당신의 경험에서 AI가 배웁니다. 그 가치는 당신에게.' if ko else 'Show what you do. Let AI teams learn. Get paid for your experience.'
        tag='사람의 경험에, 사람의 몫을.' if ko else 'HUMAN EXPERIENCE. HUMAN REWARD.'
        html=f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8">
        {''.join(f'<link rel="stylesheet" href="{BASE}{s}">' for s in styles)}
        <style>
          *{{box-sizing:border-box}} body{{margin:0;background:#10150e}}
          #poster{{position:relative;width:1200px;height:630px;overflow:hidden;color:#f2f3e8;isolation:isolate}}
          #poster img{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1);z-index:-3}}
          #poster::before{{content:'';position:absolute;inset:0;z-index:-2;background:linear-gradient(90deg,rgba(9,15,6,.93),rgba(9,15,6,.60) 54%,rgba(9,15,6,.05)),linear-gradient(0deg,rgba(9,15,6,.8),transparent 40%)}}
          #poster .brand{{position:absolute;top:32px;left:48px;font:600 43px 'Archivo Variable',sans-serif;letter-spacing:-2px}}
          #poster .brand span{{color:#daff68}}
          #poster .edition{{position:absolute;top:45px;right:48px;border:1px solid #acb39e66;padding:7px 12px;font:500 14px 'Inter Variable',sans-serif;letter-spacing:2px}}
          #poster .tag{{position:absolute;top:120px;left:48px;font:600 16px 'Noto Sans KR','Inter Variable',sans-serif;letter-spacing:{'0' if ko else '1px'}}}
          #poster h1{{position:absolute;top:164px;left:45px;margin:0;font:{'600 79px/1.21' if ko else "500 93px/1.0"} {'Noto Sans KR' if ko else 'Archivo Variable'},sans-serif;letter-spacing:{'-3px' if ko else '-5px'};color:#f2f3e8}}
          #poster h1 em{{font-style:normal;color:#daff68}}
          #poster .caption{{position:absolute;left:48px;bottom:35px;right:48px;border-top:1px solid #c4d2b54d;padding-top:22px;font:500 22px/1.5 'Noto Sans KR','Inter Variable',sans-serif}}
        </style></head><body><main id="poster"><img src="{BASE}{poster}" alt=""><div class="brand">experloom<span>.</span></div><div class="edition">V6 / THE HUMAN SOURCE</div><div class="tag">{tag}</div><h1>{heading}</h1><p class="caption">{caption}</p></main></body></html>'''
        page=browser.new_page(viewport={'width':1200,'height':630},device_scale_factor=1)
        page.set_content(html,wait_until='networkidle')
        page.evaluate('document.fonts.ready')
        page.locator('#poster').screenshot(path=str(ROOT/f'public/media/experloom-share-{lang}.jpg'),type='jpeg',quality=92)
        page.close()
    browser.close()
print('Rendered English and Korean V6 sharing cards; licensed imagery stays illustrative.')
