"""Compose localized link-preview artwork from the approved V4 poster."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT=Path(__file__).resolve().parents[1]
W,H=1200,630
poster=Image.open(ROOT/'public/media/story/v4-manifesto.webp').convert('RGB')
base=ImageOps.fit(poster,(W,H),centering=(.5,.45)).convert('RGBA')
shade=Image.new('RGBA',(W,H))
draw=ImageDraw.Draw(shade)
for x in range(W):
    draw.line((x,0,x,H),fill=(6,16,10,round(225-100*x/W)),width=1)
base=Image.alpha_composite(base,shade)
fonts=Path('C:/Windows/Fonts')
def font(name,size):return ImageFont.truetype(str(fonts/name),size)
for language in ['ko','en']:
    card=base.copy();draw=ImageDraw.Draw(card)
    acid='#c6ff45';paper='#f1f4e9'
    draw.text((62,40),'experloom.',font=font('arialbd.ttf',44),fill=paper)
    draw.line((64,117,1136,117),fill='#78915e',width=1)
    if language=='ko':
        draw.text((62,176),'당신의 경험이,',font=font('malgunbd.ttf',76),fill=paper)
        draw.text((62,278),'AI의 미래가 됩니다.',font=font('malgunbd.ttf',76),fill=acid)
        draw.text((65,418),'지식과 경험을 나누고, 그 가치를 돌려받으세요.',font=font('malgun.ttf',29),fill=paper)
        draw.text((65,544),'사람의 지식 · 경험 모델 · 블록체인 소유권',font=font('malgun.ttf',22),fill='#d0dabb')
    else:
        draw.text((62,176),'You lived it.',font=font('arialbd.ttf',92),fill=paper)
        draw.text((62,280),'AI needs it.',font=font('arialbd.ttf',92),fill=acid)
        draw.text((65,420),'Your knowledge. Your experience. Your value.',font=font('arial.ttf',31),fill=paper)
        draw.text((65,544),'HUMAN KNOWLEDGE  /  LIVD  /  ERC-20 + IPFS',font=font('arial.ttf',22),fill='#d0dabb')
    draw.line((64,516,1136,516),fill='#78915e',width=1)
    out=ROOT/f'public/media/experloom-share-{language}.jpg'
    card.convert('RGB').save(out,quality=91,optimize=True)
    print(out.name,out.stat().st_size)
