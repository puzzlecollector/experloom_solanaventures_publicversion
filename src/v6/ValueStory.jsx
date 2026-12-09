import { useEffect, useId, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Coins,
  FileCheck2,
  KeyRound,
  LockKeyhole,
  LockKeyholeOpen,
  Wallet,
} from 'lucide-react'
import { useSound } from '../v5/Sound'
import { useMotion } from '../motion'
import { Film, filmPath, say, useScrollScene } from './media'
import './ledger.css'

const makers = [
  ['robot-factory', 'Sewing operator', '봉제사'],
  ['robot-kitchen', 'Cook', '요리사'],
  ['robot-watch', 'Watchmaker', '시계 장인'],
]

const lanes = ['M50 0 C50 37 148 26 150 66', 'M150 0 L150 66', 'M250 0 C250 37 152 26 150 66']

function Flow({ open, still }) {
  const { paused, reduced } = useMotion()
  const animate = !still && !paused && !reduced
  return (
    <svg
      className="v6-ledger-lanes"
      viewBox="0 0 300 68"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {lanes.map((d, i) => (
        <g key={d}>
          <path className="v6-ledger-track" d={d} pathLength="100" />
          <path
            className="v6-ledger-pulse"
            d={d}
            pathLength="100"
            style={{ animationDelay: i * -0.42 + 's' }}
          />
          <path
            className="v6-ledger-arrow"
            d={
              open
                ? `M${50 + i * 100 - 4} 10 l4 -6 4 6`
                : i === 1
                  ? 'M145 55 l5 7 5 -7'
                  : i === 0
                    ? 'M132 46 l7 2 1 -7'
                    : 'M160 41 l1 7 7 -2'
            }
          />
          <g
            key={open ? 'coin' : 'film'}
            transform={animate ? undefined : `translate(${50 + i * 100},6)`}
          >
            {animate && (
              <animateMotion
                dur="3.2s"
                begin={`${-0.55 - i * 0.31}s`}
                repeatCount="indefinite"
                path={d}
                keyPoints={open ? '1;0' : '0;1'}
                keyTimes="0;1"
                calcMode="linear"
              />
            )}
            {open ? (
              <>
                <circle r="5.4" fill="#ffdc87" stroke="#735326" strokeWidth="1" />
                <circle r="3.3" fill="none" stroke="#bb883a" strokeWidth=".75" />
              </>
            ) : (
              <>
                <rect x="-8" y="-4.8" width="16" height="9.6" rx="1" fill="#efe2bd" />
                <image
                  href={filmPath(makers[i][0], false, 'webp')}
                  x="-6"
                  y="-3.8"
                  width="12"
                  height="7.6"
                  preserveAspectRatio="xMidYMid slice"
                />
              </>
            )}
          </g>
        </g>
      ))}
    </svg>
  )
}

function CoinsInTray({ count }) {
  return (
    <div className="v6-ledger-cointray" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < count ? 'has-coin' : ''} />
      ))}
    </div>
  )
}

function LedgerScene({ open, interactive, onSwitch }) {
  const titleId = useId()
  return (
    <figure
      className="v6-ledger-scene"
      data-ownership={open ? 'creator' : 'company'}
      aria-labelledby={titleId}
    >
      <figcaption className="v6-ledger-narration">
        <div className="v6-ledger-kicker">
          <span />
          {open
            ? say('When the makers hold the keys', '만든 사람이 열쇠를 쥔다면')
            : say('A monopoly on human knowledge?', 'AI가 사람들의 지식을 독점한다면?')}
        </div>
        <h2 id={titleId}>
          {open ? (
            <>
              {say('Your skill.', '내가 쌓은 기술.')}{' '}
              <em>{say('Your say.', '내가 정하는 조건.')}</em>
            </>
          ) : (
            <>
              {say('Three people.', '세 사람의 기술.')}{' '}
              <em>{say('One owner.', '열쇠는 한 기업에.')}</em>
            </>
          )}
        </h2>
        <p>
          {open
            ? say(
                'On Experloom, each person sets a price for their recording. A buyer pays the maker for permission to use it.',
                'Experloom에서는 각자 자기 기록의 가격과 이용 조건을 정합니다. 구매자가 그 조건으로 기록을 사면 대금이 만든 사람에게 갑니다.',
              )
            : say(
                'Imagine one company learning from all three and charging for access. Without a deal, the people who taught it can earn zero.',
                '한 기업이 세 사람의 기술을 배워 AI 이용료를 받는다고 해 보세요. 대가를 약속하지 않았다면, 가르친 사람이 받는 돈은 0일 수 있습니다.',
              )}
        </p>
        {interactive && (
          <button
            type="button"
            data-value-switch=""
            onClick={onSwitch}
            aria-pressed={open}
            className="v6-ledger-switch"
          >
            {open ? <LockKeyhole size={17} /> : <KeyRound size={17} />}
            {open
              ? say('Replay the monopoly', '독점 장면 다시 보기')
              : say('Give the makers the keys', '만든 사람에게 열쇠 돌려주기')}
          </button>
        )}
      </figcaption>
      <div className="v6-ledger-board">
        <div className="v6-ledger-people">
          {makers.map(([film, en, ko]) => (
            <div className="v6-ledger-person" key={film}>
              <div className="v6-ledger-portrait">
                <img src={filmPath(film, false, 'webp')} alt="" loading="lazy" />
                {open && <KeyRound className="v6-ledger-key" size={22} />}
              </div>
              <span>{say(en, ko)}</span>
              <b className="v6-ledger-share">
                <Wallet size={17} />
                <strong>{open ? 0.1 : 0}</strong>
                <span>SOL</span>
              </b>
            </div>
          ))}
        </div>
        <div className="v6-ledger-flow">
          <Flow open={open} still={!interactive} />
          <span>
            {open ? <ArrowUp size={15} /> : <ArrowDown size={15} />}{' '}
            {open
              ? say('Payment to each maker', '각자에게 돌아가는 대금')
              : say('Three recordings go in', '세 사람의 기록을 수집')}
          </span>
        </div>
        <div className="v6-ledger-vault">
          <Film
            key={open ? 'permission' : 'concentration'}
            name={open ? 'permission' : 'concentration'}
            controls={false}
            label={
              open
                ? say(
                    'People record the work they control.',
                    '사람들이 자기 작업을 직접 기록합니다.',
                  )
                : say(
                    'Three records disappear into a private archive.',
                    '세 사람의 기록이 기업 보관소 안으로 들어갑니다.',
                  )
            }
          />
          <div className="v6-ledger-vault-identity">
            {open ? <LockKeyholeOpen /> : <LockKeyhole />}
            <strong>
              {open
                ? say('Licensed buyer', '이용권 구매자')
                : say('One AI company', '하나의 AI 기업')}
            </strong>
          </div>
          <div className="v6-ledger-owner-total">
            {open ? <FileCheck2 /> : <Coins />}
            <span>{open ? say('3 receipts', '영수증 3건') : '0.3 SOL'}</span>
          </div>
          {!open && <CoinsInTray count={3} />}
        </div>
        <div className="v6-ledger-legend">
          {say('Example · three sales, 0.1 SOL each', '예시 · 한 건에 0.1 SOL씩, 총 세 건의 판매')}
        </div>
      </div>
    </figure>
  )
}

export default function ValueStory() {
  const root = useRef(null)
  const { index, staticMode } = useScrollScene(root, 2)
  const [override, setOverride] = useState(null)
  const { cue } = useSound()
  useEffect(() => setOverride(null), [index, staticMode])
  const open = override ?? index === 1
  return (
    <section
      id="why-it-matters"
      ref={root}
      aria-label={say('Who owns human knowledge?', '지식의 주인')}
      className={
        staticMode
          ? 'v6-ledger-story v6-ledger-static v6-static-story'
          : 'v6-ledger-story v6-ledger-scroll'
      }
    >
      {staticMode ? (
        <>
          <LedgerScene open={false} />
          <LedgerScene open />
        </>
      ) : (
        <div className="v6-ledger-pin">
          <LedgerScene
            open={open}
            interactive
            onSwitch={() => {
              setOverride(!open)
              cue('success')
            }}
          />
        </div>
      )}
    </section>
  )
}
