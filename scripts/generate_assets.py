"""Offline fal asset generation. Read FAL_KEY from the environment or .env.fal.local.

Never import this script in the web app. Generated media is saved locally; the
frontend never calls fal. Run with --images, --video, or --collect.
"""
import argparse
import datetime
import json
import os
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'design' / 'raw'
MEDIA = ROOT / 'public' / 'media'
MANIFEST = ROOT / 'design' / 'generation-manifest.json'
RAW.mkdir(parents=True, exist_ok=True)
MEDIA.mkdir(parents=True, exist_ok=True)

STYLE = ('Premium editorial photography for a human experience exchange. '
         'Warm cinematic amber sunlight, tactile real materials, subtle film grain, '
         'muted olive and terracotta tones, rich contrast, authentic lived-in detail. '
         'No writing, no typography, no logos, no watermarks. ')

PROMPTS = {
    'hero': {
        'aspect_ratio': '16:9',
        'prompt': ('Use case: luxury technology brand campaign, photorealistic conceptual key visual. '
            'Wide cinematic studio photograph on a nearly black warm charcoal background. '
            'On the right half of the image, a real human hand and wrist emerge gracefully from the lower right corner, '
            'palm upward, fingers relaxed and anatomically natural. Hundreds of incredibly fine luminous copper-orange '
            'and warm ivory silk filaments float above the palm and arc upward into a large flowing ribbon, '
            'like a physical long-exposure light painting or a softly illuminated fiber-optic sculpture. '
            'The flowing ribbon makes an elegant open loop on the right, gently extending toward the center. '
            'Photographic skin texture, amber light reflecting on the hand, dark sleeve. '
            'Soft volumetric light, macro optical detail, deep blacks, restrained burnt-orange highlights, '
            'expensive art direction, 35mm film. Keep the entire left 45 percent almost pure dark negative space '
            'for a headline. The hand is not cropped off on the right. No planets, no blue neon, no brain, no robot, '
            'no text, no lettering, no UI, no logos, no watermarks. Wide, carefully balanced composition.'),
    },
    'craft': {
        'aspect_ratio': '4:3',
        'prompt': STYLE + ('Close-up of an experienced ceramic artist\'s two clay-covered hands shaping a small terracotta '
            'vessel on a pottery wheel in a sunlit workshop. Face outside frame. Beautiful dust motes, tactile wet clay, '
            'side light, documentary authenticity. Diagonal composition, hands and vessel in center. 50mm lens.'),
    },
    'city': {
        'aspect_ratio': '4:3',
        'prompt': STYLE + ('First-person view of a person discovering a lively Busan side street at golden hour, '
            'a market with warm awnings, blurred pedestrians, distant sea. Foreground hand gently holds a pair of '
            'unbranded elegant dark smart glasses, seen from behind the lenses. Quiet documentary travel photograph. '
            'No readable shop signs. Main subject center, cinematic depth.'),
    },
    'developer': {
        'aspect_ratio': '4:3',
        'prompt': STYLE + ('Over-the-shoulder close-up of a developer in a warm evening studio, hands on a compact '
            'unbranded laptop keyboard, monitor showing abstract blurred lines of programming code, desk with a small '
            'notebook and a glass of water. Cropped natural human silhouette, no face, no readable text. '
            'Olive shadows, amber desk light, candid intelligent creative atmosphere.'),
    },
    'robotics': {
        'aspect_ratio': '4:3',
        'prompt': STYLE + ('Close-up of a real engineer\'s hand demonstrating how to gently grasp a ripe tomato '
            'beside an elegant small white robotic gripper on a wooden laboratory bench. A real modern research lab, '
            'soft daylight, tiny green plants in background, no futuristic science fiction. Beautiful industrial '
            'design, fingertips and gripper in focus, tactile human teaching moment. No text.'),
    },
    'conversation': {
        'aspect_ratio': '4:3',
        'prompt': STYLE + ('Candid documentary photograph of two young adult friends with different backgrounds '
            'listening closely to each other at a small sunlit cafe table, three-quarter side view, authentic subtle '
            'human emotion, one gesturing with a hand, focus on the listener. Warm amber afternoon light, '
            'soft olive walls, cups and a notebook, 35mm analogue film, not a posed stock photograph.'),
    },
    'kitchen': {
        'aspect_ratio': '4:3',
        'prompt': STYLE + ('Intimate close-up of an experienced chef\'s hands preparing a bowl of colorful vegetables '
            'in a small lived-in restaurant kitchen, steam rising softly, one hand using wooden cooking chopsticks. '
            'Warm copper pans out of focus, natural side lighting, rich textures, documentary cooking photograph, '
            'no visible brand names, believable hands.'),
    },
}

VIDEO_PROMPT = ('A single continuous cinematic shot. The real human hand gently lifts and slowly opens its fingers. '
    'The hundreds of fine luminous copper-orange and ivory filaments above the palm flow like silk in a gentle breeze, '
    'unfurling into a larger elegant curved ribbon. Tiny warm sparks travel along the strands from the hand outward, '
    'like human knowledge being shared. The camera makes a very slow smooth dolly to the right, keeping the hand '
    'and luminous ribbon on the right half. Physical natural human hand movement, consistent fingers and anatomy, '
    'warm reflections on skin, realistic photographic lighting, black background. Left half stays dark and clear. '
    'Fluid sophisticated motion, expensive cinema, no cuts, no sudden changes, no text or graphics, no logos.')


def save(data):
    MANIFEST.write_text(json.dumps(data, indent=2), encoding='utf-8')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--images', action='store_true')
    parser.add_argument('--hero-only', action='store_true')
    parser.add_argument('--video', action='store_true')
    parser.add_argument('--collect', action='store_true')
    args = parser.parse_args()
    key = ''.join(os.environ.get('FAL_KEY', '').split())
    if not key:
        env_file = ROOT / '.env.fal.local'
        if env_file.exists():
            raw = env_file.read_bytes()
            contents = raw.decode('utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig')
            lines = [line.strip() for line in contents.splitlines() if line.strip() and not line.lstrip().startswith('#')]
            value = next((line.split('=', 1)[1].strip().strip('\"\'') for line in lines if line.startswith('FAL_KEY=')), None)
            if value is None and len(lines) == 1 and '=' not in lines[0]:
                value = lines[0].strip('\"\'')
            key = ''.join((value or '').split())
    if not key:
        raise SystemExit('FAL_KEY is missing. Set it only in the offline generation environment.')
    session = requests.Session()
    session.headers.update({'Authorization': 'Key ' + key})
    data = json.loads(MANIFEST.read_text('utf-8')) if MANIFEST.exists() else {'provider': 'fal.ai', 'assets': {}}

    def submit(name, model, payload):
        if name in data['assets']:
            print(f'{name}: already submitted; skipped', flush=True)
            return
        response = session.post('https://queue.fal.run/' + model, json=payload, timeout=40)
        if response.status_code not in (200, 201, 202):
            print(f'{name}: API returned HTTP {response.status_code}', flush=True)
            # Never output request headers, credentials, or arbitrary provider error bodies.
            raise SystemExit(1)
        queued = response.json()
        data['assets'][name] = {
            'model': model, 'input': payload,
            'submitted_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
            'request_id': queued['request_id'],
            'status_url': queued['status_url'], 'response_url': queued['response_url'],
            'status': 'QUEUED',
        }
        save(data)
        print(f'{name}: queued', flush=True)

    if args.images or args.hero_only:
        for name, prompt in PROMPTS.items():
            if args.hero_only and name != 'hero':
                continue
            submit(name, 'fal-ai/flux-pro/v1.1-ultra', {
                **prompt, 'num_images': 1, 'output_format': 'jpeg', 'safety_tolerance': '2',
                'seed': 82106 + list(PROMPTS).index(name),
            })

    if args.video:
        hero = data['assets'].get('hero', {})
        if not hero.get('output_url'):
            raise SystemExit('Collect the hero image before generating its video.')
        submit('hero-film', 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video', {
            'prompt': VIDEO_PROMPT, 'image_url': hero['output_url'], 'duration': '10',
            'negative_prompt': 'distorted fingers, extra fingers, extra hands, blurry, low quality, text, logos, sudden cuts, camera shake',
            'cfg_scale': 0.5,
        })

    if args.collect:
        for name, item in data['assets'].items():
            if item.get('status') == 'DOWNLOADED':
                continue
            response = session.get(item['status_url'], timeout=35)
            if response.status_code != 200:
                print(f'{name}: status HTTP {response.status_code}', flush=True)
                continue
            status = response.json()
            print(f'{name}: {status.get("status", "unknown")}', flush=True)
            item['status'] = status.get('status', 'UNKNOWN')
            if status.get('status') != 'COMPLETED':
                continue
            result = session.get(item['response_url'], timeout=40)
            if result.status_code != 200:
                print(f'{name}: result HTTP {result.status_code}', flush=True)
                continue
            result_data = result.json()
            is_video = 'video' in result_data
            url = result_data['video']['url'] if is_video else result_data['images'][0]['url']
            # Download CDN assets without forwarding the API authorization header.
            media = requests.get(url, timeout=120)
            media.raise_for_status()
            destination = RAW / (name + ('.mp4' if is_video else '.jpg'))
            destination.write_bytes(media.content)
            item.update({'status': 'DOWNLOADED', 'output_url': url, 'raw_file': str(destination.relative_to(ROOT)), 'bytes': len(media.content)})
            print(f'{name}: saved {len(media.content)} bytes', flush=True)
        save(data)


if __name__ == '__main__':
    main()
