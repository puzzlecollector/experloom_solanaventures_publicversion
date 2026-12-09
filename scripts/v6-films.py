"""Offline, resumable V6 film production. Never embeds credentials in the website.

The user authorized a maximum of USD 20. The ledger reserves the full quoted
cost before submission, including ambiguous network failures. An explicit
authentication rejection can be retried. Accepted or uncertain jobs keep their
reservation so a lost response cannot cause an accidental duplicate.
Prices verified against fal's official model page on 2026-12-08 (Asia/Seoul).
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import datetime
import hashlib
import json
import os
import subprocess
import shutil
import requests

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / '.local' / 'v6-films'
LEDGER = PRIVATE / 'ledger.json'
MEDIA = ROOT / 'public' / 'media' / 'v6'
MODEL = 'fal-ai/kling-video/v2.5-turbo/pro/text-to-video'
PRICE = .07
LIMIT = 20.00
STYLE = ('Ultra-realistic premium documentary cinema, shot on a large-format cinema camera, '
         'natural skin and material textures, gentle film grain, warm window light, deep charcoal '
         'shadows, beautiful restrained amber highlights, quiet dignity. Real physical actions, '
         'believable anatomy and contact. No fantasy, no holograms, no floating graphics, no words, '
         'no lettering, no logos, no watermarks, no captions. 16:9 framing, keep the meaningful '
         'action inside the central 45 percent so it remains visible in a portrait crop. ')
SCENES = {
    'creator-keys': {
        'use': 'Three makers each hold a key to their own recording.',
        'prompt': 'Overhead documentary insert on a charcoal workbench. Three separate real hands reach into frame from different sides. Each person picks up exactly one little brass key from beside one of three photographic prints: a sewing machine, a dumpling, a watch movement. Each key leaves with its own person. Keep all three prints visibly separated. Quiet sunlight catches the brass; slow pull back. No screens, letters or writing.',
    },
    'robot-seam': {
        'use': 'Illustrative manufacturing trial paired with a real sewing operator.',
        'prompt': 'Entire shot from a fixed close overhead inspection camera. In a practical manufacturing research workshop a small industrial robotic parallel-jaw gripper with soft pads at the tip settles onto the outer edge of a piece of blue cotton on a sewing table, makes one small sideways correction to align two fabric edges, then releases. Cloth wrinkles and settles naturally. No human hand or people. Show the tool, the contact and the seam clearly, keep all in center. No science fiction.',
    },
    'robot-dumpling': {
        'use': 'Illustrative cooking trial paired with a real manual dumpling fold.',
        'prompt': 'A small stationary food-science laboratory setup photographed extremely close at table level. An open handmade dumpling rests upright on floured wood, white dough folded around the filling. Two flat soft silicone pads on a single robotic gripper come together once, pressing the two lips of dough closed, then open and leave a visible crimp. One settled camera, side light, neutral background, real industrial tool, no human hands, no people, no text. Focus on the pinch.',
    },
    'robot-jewel': {
        'use': 'Illustrative precision-assembly trial paired with real watchmaking footage.',
        'prompt': 'Photoreal macro of a precision assembly test bench. A two-tipped steel micro-gripper on a visible vertical linear stage slowly lowers one tiny brass cogwheel onto one central fixed alignment pin in a silver watch movement held in a jig. Slight adjustment, seating, release. Stationary camera, visible gripper jaws and cog, practical side lighting, shallow but useful optical depth, no people and no hands. Center the movements and keep scale believable.',
    },
    'closed-vault': {
        'use': 'A practical close-up of the moment several workers’ recordings disappear behind a single lock.',
        'prompt': 'One unbroken macro dolly shot of a real steel archive drawer in a dark private vault. Three photographic negatives, showing sewing hands, a watch movement and fingers pinching dough, lie just inside on an illuminated light table. A hand pulls the thick smoked-glass archive door shut across them. The images fade behind the dark glass, a single brass lock turns once, and a cold row of cabinets comes into focus behind it. Center the visible lock and the sliding door. Rich metal and amber reflections, tense, human-scale practical photography.',
    },
    'artist-session': {
        'use': 'Illustrative private rehearsal that a living artist could offer independently of any public performance.',
        'prompt': 'A fictional adult professional vocalist in a recording booth after a show, in a simple dark shirt, headphones around the neck. Camera starts close on two fingers making a quiet breath mark on an unlettered score, then racks focus to an unbranded studio microphone and the singer taking a measured breath before a second take. Warm red studio lamps. Same voice coach is silhouetted behind glass. Intimate, deliberate camera, fully invented person, no likeness of an identifiable artist. No typography.',
    },
    'signature': {
        'use': 'A champion shares the private footwork behind a signature return.',
        'prompt': 'A fictional adult championship tennis player in a plain dark teal shirt rehearses alone on a blue indoor tennis court after the crowd has gone. Ground-level lateral camera, both shoes and racket visible. A single split step, left foot planting, then one clean backhand return. Cut to the same athlete showing the foot placement slowly to a small side-on camera. Soft overhead pools of light, crisp texture of the court and the green tennis ball. A private lesson in timing. No real celebrity likeness, commercial marks, lettering or crowds.',
    },
    'hero': {
        'use': 'Opening: an ordinary skill has extraordinary value.',
        'prompt': 'A beautiful adult white woman in her early thirties with loosely tied dark blonde hair, wearing a plain charcoal work shirt, in a real garment workshop. Medium-close framing from her waist to face. She is concentrating while carefully smoothing and folding one cream linen shirt on a wooden workbench. The camera slowly pushes toward her hands and then her calm, proud face. Sewing machines and evening window light softly blurred behind her. Authentic skilled work, no posing, no glamour styling. One continuous graceful shot.',
    },
    'hands': {
        'use': 'The skill: tacit pressure, timing, and correction.',
        'prompt': 'Extreme tactile close-up of the hands of an experienced female garment worker smoothing a wrinkle from a pale blue cotton shirt on a worn dark workbench, then gently folding its sleeve inward. The texture of the cotton, finger pressure and subtle wrist movement are clearly visible. Camera follows the hands very slowly. Only two hands, anatomically correct, one simple action. Real small clothing factory, warm side light. No tools needed, no strange objects.',
    },
    'record': {
        'use': 'Record: a phone captures work without special equipment.',
        'prompt': 'Over-the-shoulder documentary shot of an adult East Asian woman in a modest textile workshop carefully folding a cream towel. A plain smartphone is already held steady by a small tabletop clamp just above the workbench, its camera aimed at her working hands. The back of the phone is visible, no readable screen. Slowly move sideways to reveal her hands, the phone and neatly folded towels together in the same frame. Ordinary accessible tools, believable natural motion. Single continuous shot.',
    },
    'robot': {
        'use': 'A potential buyer: robotic manipulation training.',
        'prompt': 'Real industrial robotics research studio. Two compact silver robotic arms with soft two-finger grippers gently pinch opposite corners of a small pale blue cotton towel lying flat on a dark table. The arms slowly lift one edge and begin a simple fold, physically plausible movement, cloth sagging naturally under gravity. One adult Korean engineer watches quietly out of focus behind the table. Warm laboratory lighting, close cinematic side angle, camera gently tracking. No humanoid head, no fantasy technology, no glowing circuits.',
    },
    'reward': {
        'use': 'Return: pride and payment go back to the person.',
        'prompt': 'Medium close-up of an adult Southeast Asian woman in her forties at the end of a workday in a small tidy garment studio. She looks at her smartphone held naturally near her chest, and her expression slowly becomes a warm understated smile of pride and relief. Stacks of neatly folded clothing behind her. Show the back of the phone only. Golden late afternoon light brushes her face, gentle camera push. One real person, authentic emotion, no exaggerated celebration, no dialogue.',
    },
    'watchmaker': {
        'use': 'Precision: craftsmanship beyond a written manual.',
        'prompt': 'An elderly East Asian master watchmaker with silver hair and a small jeweller loupe, at an intimate wooden workshop bench. Macro focus on his steady hands using fine tweezers to carefully position one tiny brass gear in a mechanical wristwatch movement held in a small vice. Warm amber task lamp, brass glinting in the shallow depth of field, slow delicate lateral camera move. Physically precise, real craft, no floating components. His experienced face is softly visible above the work.',
    },
    'driving': {
        'use': 'A useful driving moment: real conditions and judgment.',
        'prompt': 'A photorealistic dashcam perspective from a car moving very slowly down a rain-soaked city street at blue hour. The car smoothly decelerates before a clearly marked pedestrian crossing while one pedestrian with an umbrella crosses safely. Raindrops on windshield, one gentle wiper pass, reflections in wet asphalt, realistic Korean urban atmosphere without readable signage or license plates. Fixed dashcam camera, natural perspective, no collision or dangerous driving. The car remains behind the crossing.',
    },
    'athlete': {
        'use': 'Sell an individual skill: a distinctive athletic technique.',
        'prompt': 'A fictional adult professional female tennis player with light skin and dark hair tied back, wearing unbranded white athletic clothing on a clay court at dawn. A beautiful controlled slow-motion medium full-body shot of her practising the beginning of a tennis serve: she sets her feet, raises her left arm to toss one ball, and smoothly brings the racket back. Real sports biomechanics, realistic ball trajectory, no acrobatics. Dramatic warm rim light, clay dust, camera slowly follows the movement. Not a celebrity likeness.',
    },
    'voice': {
        'use': 'Everyday voices and expression can help speech systems.',
        'prompt': 'An adult Black father with short hair and a young adult East Asian woman sitting across a kitchen table, having an animated friendly conversation. Warm expressive smiles, listening carefully, natural small hand gestures, one plain phone recording on a compact table stand between them. Intimate documentary portrait at eye level, natural morning sunlight, comfortable real home, gentle camera movement. Faces and expressions visible, no performance or staged interview, no text on devices.',
    },
    'repair': {
        'use': 'Professional judgment: noticing what a manual misses.',
        'prompt': 'Close documentary portrait of a middle-aged South Asian woman repairing a small household electric fan in a practical neighborhood workshop. Power cord clearly unplugged. With a simple screwdriver she gently tightens a single screw on the stationary protective housing, then points to the repaired part to explain it to a person just outside frame. Authentic tools on a worn table, warm light, confident real expertise, slow cinematic camera slide. No sparks, no dangerous electrical contact.',
    },
    'power': {
        'use': 'The stakes: who benefits from accumulated knowledge?',
        'prompt': 'A long symmetrical aisle of a real modern data center, dark metal server racks on both sides with small restrained white indicator lights, overhead industrial architecture, a single tiny technician in silhouette far away. Very slow steady camera push down the corridor. Moody charcoal black, subtle copper reflected light, monumental scale. No glowing brains, no holograms, no blue neon, no legible brand labels. Realistic, solemn and cinematic, not dystopian science fiction.',
    },
    'seller': {
        'use': 'Self-published experience: a cook demonstrates tacit timing.',
        'prompt': 'An experienced older Korean woman chef in an authentic warm small restaurant kitchen, her short grey hair and calm expression visible. Close view as she gently pinches the edge of a single dumpling closed using both hands, with a tray of completed dumplings nearby. A plain smartphone on a discreet stand records the hand technique. A single continuous slow camera push, realistic flour dust and warm window light. No fast gestures, no morphing food, no extra fingers.',
    },
    'campaign': {
        'use': 'Paid request: follow a buyer brief and record a practical task.',
        'prompt': 'An adult Latino man in a neat everyday warehouse workspace preparing a small cardboard parcel. He carefully folds the two top flaps of a plain cardboard box shut while an unbranded smartphone on a simple tripod records his hands from the side. Ordinary cotton work shirt, natural focused expression, minimal clutter, warm industrial afternoon light. Medium-wide shot with a slow dolly move, one physically simple action. No readable shipping labels.',
    },
    'buyer': {
        'use': 'AI teams: seeing the human source behind useful data.',
        'prompt': 'A small robotics startup team, an adult white female researcher and adult East Asian male researcher, watching a demonstration on a laptop in a real workshop lab. Behind them a compact industrial robotic arm rests on a table. They point to something on the screen and exchange a thoughtful nod, warm natural lighting and practical surroundings. Screen stays angled away and out of focus, no readable text or charts. Slow cinematic dolly, no sci-fi setting.',
    },
    'closing': {
        'use': 'Human agency: the future belongs to its contributors.',
        'prompt': 'A hopeful cinematic close-up of an older Korean craftswoman with natural grey hair and a warm lined face, in the doorway of her workshop at sunrise. She pauses with her hands resting gently on a wooden workbench, then looks toward the camera with a quiet, deeply proud smile. Golden side light, dust in sunlight, shallow depth of field, honest documentary beauty. Very slow camera push, no dialogue, no text, one continuous human moment.',
    },
}

def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False)+'\n', encoding='utf-8', newline='\n')
    temporary.replace(path)

def key():
    configured = os.environ.get('FAL_KEY', '').strip()
    if configured:
        return configured
    for path in [ROOT / '.env.fal.local', ROOT.parent / 'common-intelligence-web' / '.env.fal.local']:
        if not path.exists():
            continue
        raw = path.read_bytes()
        value = raw.decode('utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig')
        for line in value.splitlines():
            if line.strip().startswith('FAL_KEY='):
                result = line.split('=', 1)[1].strip().strip('"\'')
                if result and result not in ('your_key', 'your_key_here'):
                    return ''.join(result.split())
    return ''

def queue_get(session, url):
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or parsed.hostname != 'queue.fal.run':
        raise RuntimeError('Unexpected queue host; credential not sent.')
    return session.get(url, timeout=40, allow_redirects=False)

def encode(source, scene):
    MEDIA.mkdir(parents=True, exist_ok=True)
    ff = shutil.which('ffmpeg')
    if not ff:
        raise SystemExit('Install FFmpeg and put it on PATH to encode completed films.')

    def render(destination, arguments):
        if destination.is_file() and destination.stat().st_size:
            return
        temp = destination.with_name(destination.stem + '-working' + destination.suffix)
        subprocess.run([ff, '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', *arguments, str(temp)], check=True)
        temp.replace(destination)

    # The vault is a wide inset on phones too. Retain the hands at the edges.
    mobile = (896, 504) if scene in ('closed-vault', 'creator-keys') else (720, 900)
    poster_time = {'closed-vault': '8.4', 'creator-keys': '5.4', 'artist-session': '6.4'}.get(scene, '3.4')
    for suffix, width, height in [('', 1600, 900), ('-mobile', *mobile)]:
        stem = MEDIA / (scene + suffix)
        scale = f'scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},setsar=1'
        if suffix and scene in ('robot', 'campaign'):
            # Both grippers, or the phone and parcel, must be visible together.
            # A portrait centre crop drops the very object that explains the shot.
            scale = (f'split[back][action];[back]{scale},gblur=sigma=32,'
                     f'eq=brightness=-0.18:saturation=0.65[matte];'
                     f'[action]scale={width}:-2[wide];[matte][wide]overlay=(W-w)/2:(H-h)/2,setsar=1')
        video = ['-i', str(source), '-vf', scale, '-an', '-r', '24']
        render(stem.with_suffix('.mp4'), [*video, '-c:v', 'libx264', '-crf', '23' if suffix else '21',
               '-threads', '4', '-preset', 'fast', '-g', '12', '-keyint_min', '12', '-sc_threshold', '0',
               '-pix_fmt', 'yuv420p', '-movflags', '+faststart'])
        render(stem.with_suffix('.webm'), [*video, '-c:v', 'libvpx-vp9', '-crf', '33', '-b:v', '0', '-g', '12',
               '-threads', '4', '-row-mt', '1', '-deadline', 'realtime', '-cpu-used', '5'])
        render(stem.with_suffix('.webp'), ['-ss', poster_time, '-i', str(source), '-vf', scale,
               '-frames:v', '1', '-quality', '86'])

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--login', action='store_true', help='Use a saved official fal CLI login instead of an API key.')
    parser.add_argument('--submit', action='store_true')
    parser.add_argument('--collect', action='store_true')
    parser.add_argument('--publish', action='store_true')
    parser.add_argument('--scene', default='all')
    args = parser.parse_args()
    names = list(SCENES) if args.scene == 'all' else args.scene.split(',')
    if any(n not in SCENES for n in names):
        raise SystemExit('Unknown scene.')
    ledger = json.loads(LEDGER.read_text('utf-8')) if LEDGER.exists() else {'max_usd': LIMIT, 'jobs': {}}
    # Earlier ledgers retained an estimate even for explicit authentication rejections.
    # A rejected request without a queue ID never started a billable job.
    for entry in ledger['jobs'].values():
        if entry.get('state') in ('rejected-http-401', 'rejected-http-403') and not entry.get('request_id'):
            entry['reserved_usd'] = 0
    if args.plan:
        write(ROOT / 'design' / 'v6-film-plan.json', {
            'model': MODEL, 'price_per_second_usd': PRICE, 'budget_usd': LIMIT,
            'pricing_source': 'https://fal.ai/models/'+MODEL, 'duration_each_seconds': 10,
            'first_pass_estimated_usd': round(len(SCENES)*10*PRICE, 2),
            'status': 'prompts prepared; consult local ledger for submissions',
            'scenes': {k: {**v, 'prompt': STYLE+v['prompt']} for k, v in SCENES.items()},
        })
        print('Plan saved. First pass maximum: $%.2f.' % (len(SCENES)*10*PRICE), flush=True)
    if args.publish:
        published = {}
        ready = [name for name, entry in ledger['jobs'].items() if name in names and entry.get('state') == 'downloaded']
        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs = {name: pool.submit(encode, PRIVATE / (name+'.mp4'), name) for name in ready}
            for name, job in jobs.items():
                job.result()
                entry = ledger['jobs'][name]
                file = MEDIA / (name+'.mp4')
                published[name] = {'provider': 'fal.ai', 'model': MODEL, 'request_id': entry['request_id'],
                    'sha256': hashlib.sha256(file.read_bytes()).hexdigest(), 'bytes': file.stat().st_size,
                    'estimated_cost_usd': entry['reserved_usd'], 'purpose': SCENES[name]['use']}
                print(name+': desktop and mobile ready.', flush=True)
        manifest = ROOT / 'design' / 'v6-generated-media.json'
        old = json.loads(manifest.read_text('utf-8')) if manifest.exists() else {}
        write(manifest, {**old, **published})
        write(ROOT / 'src' / 'v6' / 'generated.json', {name: True for name in {**old, **published}})
        print('Published %d new films with separate phone encodes.' % len(published), flush=True)
    if not any([args.check, args.submit, args.collect]):
        return
    session = requests.Session()
    if args.login:
        from fal_client.auth import fetch_auth_credentials
        session.headers.update(fetch_auth_credentials().as_headers())
    else:
        secret = key()
        if not secret:
            raise SystemExit('No fal key configured. No generation submitted.')
        session.headers['Authorization'] = 'Key '+secret
    if args.check:
        response = session.get('https://api.fal.ai/v1/models', params={'endpoint_id': MODEL}, timeout=25, allow_redirects=False)
        print('Model catalog HTTP', response.status_code, flush=True)
        if not (args.submit or args.collect) and not response.ok:
            raise SystemExit('Catalog authentication was unsuccessful. No generation was requested.')
    if args.submit:
        for name in names:
            previous = ledger['jobs'].get(name, {})
            auth_rejected = previous.get('state') in ('rejected-http-401', 'rejected-http-403') and not previous.get('request_id')
            if previous and not auth_rejected:
                print(name+': existing reservation retained; no duplicate.', flush=True)
                continue
            reserved = round(sum(x['reserved_usd'] for job, x in ledger['jobs'].items() if job != name), 2)
            cost = round(10*PRICE, 2)
            if reserved+cost > LIMIT:
                raise SystemExit('Budget limit reached. No additional job submitted.')
            entry = {'state': 'reserved', 'reserved_usd': cost,
                     'created_utc': datetime.datetime.now(datetime.timezone.utc).isoformat()}
            ledger['jobs'][name] = entry
            write(LEDGER, ledger)
            payload = {'prompt': STYLE+SCENES[name]['prompt'], 'duration': '10',
                       'aspect_ratio': '16:9', 'cfg_scale': .5,
                       'negative_prompt': 'text, logos, captions, watermarks, CGI, animation, deformed hands, extra fingers, unnatural physics, morphing, abrupt jump cuts'}
            response = session.post('https://queue.fal.run/'+MODEL, json=payload, timeout=50, allow_redirects=False)
            if response.status_code not in (200, 201, 202):
                entry['state'] = 'rejected-http-'+str(response.status_code)
                if response.status_code in (401, 403):
                    entry['reserved_usd'] = 0
                write(LEDGER, ledger)
                raise SystemExit(name+': HTTP '+str(response.status_code)+'. Stopped submissions.')
            job = response.json()
            entry.update({k: job[k] for k in ['request_id', 'status_url', 'response_url']})
            entry['state'] = 'queued'
            write(LEDGER, ledger)
            print(name+': queued; cumulative reserved $%.2f' % (reserved+cost), flush=True)
    if args.collect:
        for name, entry in ledger['jobs'].items():
            if name not in names or entry['state'] == 'downloaded' or not entry.get('status_url'):
                continue
            response = queue_get(session, entry['status_url'])
            if not response.ok:
                print(name+': status HTTP '+str(response.status_code), flush=True)
                continue
            status = response.json().get('status')
            print(name+': '+str(status), flush=True)
            if status != 'COMPLETED':
                continue
            response = queue_get(session, entry['response_url'])
            if not response.ok:
                print(name+': result HTTP '+str(response.status_code), flush=True)
                continue
            url = response.json().get('video', {}).get('url')
            if not url or urlsplit(url).scheme != 'https':
                continue
            media = requests.get(url, timeout=90)
            if media.ok:
                (PRIVATE / (name+'.mp4')).write_bytes(media.content)
                entry['state'] = 'downloaded'
                entry['bytes'] = len(media.content)
                write(LEDGER, ledger)
        print('Total reserved: $%.2f / $20.00.' % sum(x['reserved_usd'] for x in ledger['jobs'].values()), flush=True)

if __name__ == '__main__':
    main()
