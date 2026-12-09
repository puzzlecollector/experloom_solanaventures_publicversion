# V6 film provenance

This edition combines documentary footage, original fal-generated films, an excerpt of the 2021 inauguration broadcast and recordings of Experloom's bilingual interface. The people on screen illustrate possible uses. The films are presentation assets and carry no offer to buy the depicted person's data.

## The new cut

| Sequence | Footage |
| --- | --- |
| Who controls human knowledge | Two original fal films show one archive door shutting over three records, and three makers taking keys to their records. The moving film strips, visible balances, keys and return payments are drawn by the website. The monetary example illustrates two possible arrangements. See the [fal asset manifest](v6-generated-media.json). |
| A maker records and submits a fold | Different cuts show an overhead fold and people folding at work. [Overhead garment demonstration](https://www.pexels.com/video/a-person-folding-a-crop-top-and-putting-in-the-box-9594584/), [William Fortunato's footage](https://www.pexels.com/video/woman-folding-clothes-6391698/), [Ron Lach's footage](https://www.pexels.com/video/a-woman-folding-clothes-9862356/) |
| Lady Gaga singing the national anthem | A 26.55-second excerpt from the JCCIC camera feed, published by the U.S. Department of State, with original live sound. Source performance on January 20, 2021, at the 59th U.S. presidential inauguration. Only this public performance is attributed to Lady Gaga. The subsequent rehearsal, offer and singer’s note are a separate illustrative scenario. [Official program](https://www.inaugural.senate.gov/59th-inaugural-ceremonies/), [archived State Department broadcast](https://archive.org/details/yt_mj_tVmL6Kl4), [congressional footage record](https://commons.wikimedia.org/wiki/File:Lady_Gaga_performs_%22The_Star-Spangled_Banner%22.webm) |
| A recording artist's rehearsal | A separately generated studio scene follows the public concert excerpt. The subsequent listener footage depicts a possible research buyer. The singer, first-person note and 40-LIVD license are illustrative. [Mixing board](https://www.pexels.com/video/a-person-using-an-audio-mixer-8118126/), [fal asset manifest](v6-generated-media.json) |
| Manufacturing robotics | The cut opens on hands guiding fabric beside an industrial sewing needle, reveals the factory floor and returns to the seam. [Industrial sewing operator](https://www.pexels.com/video/4622334/), [hands at the sewing machine](https://www.pexels.com/video/35144735/) |
| Kitchen robotics | A cook pinches dough around a dumpling. The phone and desktop cuts keep the fingers and the edge in frame. [Making dumplings](https://www.pexels.com/video/making-dumplings-7355412/) |
| Precision robotics | A watchmaker works on a pocket watch and exposed movements. [Watch repair](https://www.pexels.com/video/a-person-repairing-a-watch-8322149/), [watchmaker at work](https://www.pexels.com/video/a-man-fixing-a-pocket-watch-8321929/), [timepiece close-up](https://www.pexels.com/video/a-person-repairing-a-timepiece-8322160/) |
| Buyer campaign | Three original recordings show the real brief, budget and review interfaces. Both languages have separate desktop and phone takes. An isolated sample project supplies the text, four slots and 12.5-LIVD reward. Filming sends no payments. The public receipt linked from the chapter belongs to a separate, completed devnet payout. [Demo receipt](https://explorer.solana.com/tx/2JHhnFNVKiFAdTuTfBJVG8VM398c4D5jvLWAmYwoj9t93zfoH3oJVuF47A96AbgvHtHdQirM52eHHpvF63LoE5y6?cluster=devnet) |

The robotics examples describe recordings buyers could commission. The mistakes, corrections and observations in the briefs are specifications for future contributors. The research link shows how a lab collected demonstrations for robot policies using an instrumented gripper. [Universal Manipulation Interface](https://umi-gripper.github.io/), [Open X-Embodiment](https://robotics-transformer-x.github.io/)

The Pexels license covers editing and publishing the original stock footage for this presentation. Previous scenes, the tailoring opener and athletic example retain their earlier credits. [Pexels license](https://www.pexels.com/license/), [original source list](ASSET_PROVENANCE.md), [opening and earlier scene credits](v6-reference-media.json)

## Reproduction

From the repository root, with FFmpeg, ffprobe, Python requests and Playwright installed, run the following against a running production preview.

```sh
python scripts/v6-editorial.py
python scripts/v6-performance.py
python scripts/v6-campaign-capture.py
python scripts/v6-assemble-walkthrough.py
```

The editorial script records source IDs, cuts and focal points. Each film has an H.264 MP4, VP9 WebM and a poster for each composition. The uninterrupted campaign walkthrough also has English and Korean WebVTT captions. Original downloads and intermediate renders live in ignored `.local/v6-director/`. Only the finished presentation assets ship.

## fal production

The film plan contains 22 ten-second concepts. The production limit is USD 20. The site only labels a film as generated after the fal queue returns the completed video and the presentation builds have been encoded. Actual published shots and desktop hashes are recorded in the [asset manifest](v6-generated-media.json). At the posted rate of USD 0.07 per second, eleven ten-second shots are estimated at USD 7.70. The private job ledger records accepted requests and prevents duplicate submissions. [Kling endpoint and pricing](https://fal.ai/models/fal-ai/kling-video/v2.5-turbo/pro/text-to-video)

With FFmpeg, Python requests and an authorized fal login, run `python scripts/v6-films.py --login --collect` and then `python scripts/v6-films.py --publish` for queued work. A new submission requires explicitly selecting `--submit`. The creator and archive sequences, individual rehearsals, and proposed robot trials are dramatizations. The product campaign and the historic broadcast use their respective recorded sources.
