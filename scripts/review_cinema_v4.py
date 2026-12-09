"""Create a compact desktop/phone poster review from the completed V4 films."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
plan = json.loads((ROOT/'design/cinema-v4-plan.json').read_text(encoding='utf-8'))
font = ImageFont.truetype(r'C:\Windows\Fonts\consola.ttf',14)
for offset in range(0,len(plan['films']),8):
    batch=plan['films'][offset:offset+8]
    sheet=Image.new('RGB',(1280,((len(batch)+1)//2)*215),'#0b100d')
    draw=ImageDraw.Draw(sheet)
    for index,film in enumerate(batch):
        x=index%2*640;y=index//2*215
        for suffix,left,box in [('',x,(420,180)),('-mobile',x+430,(128,180))]:
            with Image.open(ROOT/'public/media/story'/(film['id']+suffix+'.webp')) as frame:
                frame.thumbnail(box);sheet.paste(frame,(left,y))
        draw.text((x+8,y+187),film['id'],font=font,fill='#c6ff45')
    sheet.save(ROOT/'design'/f'v4-film-review-{offset//8+1}.jpg',quality=90)
print('Reviewed poster collection prepared for',len(plan['films']),'films and their phone renditions.')
