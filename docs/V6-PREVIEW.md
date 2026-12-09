# Experloom V6

V6 is the `v6` branch in `common-intelligence-web-v6`. The live marketplace uses the existing Solana devnet backend, D1 database and encrypted IPFS originals. Production V5 is available for comparison.

| Open | English | 한국어 |
| --- | --- | --- |
| V6 homepage | [Home](https://v6.experloom-v5.pages.dev/) | [홈](https://v6.experloom-v5.pages.dev/ko/) |
| Knowledge and payment | [Who owns the knowledge?](https://v6.experloom-v5.pages.dev/#why-it-matters) | [지식의 주인](https://v6.experloom-v5.pages.dev/ko/#why-it-matters) |
| Manufacturing, cooking and watchmaking | [Data for robotics](https://v6.experloom-v5.pages.dev/#robotics) | [로봇을 위한 데이터](https://v6.experloom-v5.pages.dev/ko/#robotics) |
| A performer's unique experience | [The artist's story](https://v6.experloom-v5.pages.dev/#signature) | [아티스트의 경험](https://v6.experloom-v5.pages.dev/ko/#signature) |
| Request and fund four demonstrations | [Campaign walkthrough](https://v6.experloom-v5.pages.dev/#for-builders) | [캠페인 운영 과정](https://v6.experloom-v5.pages.dev/ko/#for-builders) |

[V5 production](https://experloom-v5.pages.dev/) · [V6 source branch](https://github.com/kimkevin2657/experloom/tree/v6)

## Run

```sh
npm ci
npm run dev
```

Open http://localhost:5178/ or http://localhost:5178/ko/. The development server proxies API calls to the shared devnet deployment.

## What visitors see

Scroll from three recordings entering one company’s vault to three makers keeping their keys and receiving a payment. A sewing operator, cook and watchmaker show the kinds of work a robotics team can request. Lady Gaga’s actual 2021 national anthem performance has optional original sound and captions. The next scene follows a different, fictional singer licensing a private rehearsal. Change one word in the singer’s note to compare its SHA-256 fingerprint with the original and follow a separate confirmed Solana devnet receipt.

AI teams and data brokers can follow a four-step campaign as they scroll, watch the uninterrupted bilingual demonstration, or go directly to the live campaign form. The example reserves 50 test LIVD for four recordings and leaves 37.5 after the first 12.5-LIVD approval. The chapter links to an independent, finalized example payment.

Opening the full walkthrough downloads the selected phone or desktop cut. Its native playback controls can seek directly to the review and payment, including when a static host answers a byte-range request with an entire file.

On wide screens each artist and campaign chapter changes the adjacent film as its text passes. Phone, short-screen and reduced-motion layouts present every film with its own caption. Videos load near the viewport, pause offscreen, and have a poster and manual playback control. Buyers and contributors leave the story through the existing product routes.

## Media and validation

[Film sources and editor commands](../design/V6-MEDIA-PROVENANCE.md) · [Browser checks](V6-VALIDATION.md)

```sh
npm test
npm run test:marketplace
npm run format:check
npm run build
python tests/v6_story_audit.py --layout-only
python tests/v6_media_checks.py
python tests/v6_chapters.py
```

Set `EXPERLOOM_TEST_URL` to the running preview for browser tests. The film-production scripts use only local server-side credentials. The fal production plan, requester and spending estimates are documented alongside the footage credits.
