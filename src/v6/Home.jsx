import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  Fingerprint,
  LockKeyhole,
  Mic,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Video,
  Wallet,
  Volume2,
  VolumeX,
  Car,
  Wrench,
  Trophy,
  FileCheck2,
  Network,
  RotateCcw,
} from 'lucide-react'
import { Accordion, Modal } from '../components'
import { MAINNET } from '../network'
import { useSound } from '../v5/Sound'
import { Film, filmPath, say, useScrollScene, clamp } from './media'
import ValueStory from './ValueStory'
import { ArtistStory, CampaignStory, RoboticsStory, StoryLinks } from './FeatureStories'

function Label({ number, children, light = false }) {
  return (
    <div className={`v6-label ${light ? 'v6-label-light' : ''}`}>
      <span>{number || <Sparkles size={14} strokeWidth={1.5} />}</span>
      {children}
    </div>
  )
}

export function Action({ to, children, secondary = false, onClick, ...props }) {
  const body = (
    <>
      {children}
      <ArrowUpRight size={19} />
    </>
  )
  const className = `v6-action ${secondary ? 'v6-action-secondary' : ''}`
  return to ? (
    <Link to={to} className={className} {...props}>
      {body}
    </Link>
  ) : (
    <button onClick={onClick} className={className} type="button" {...props}>
      {body}
    </button>
  )
}

function Hero() {
  const { enabled, toggle, unavailable } = useSound()
  return (
    <section className="v6-hero" id="hello">
      <Film
        name="hero"
        priority
        label={say(
          'A skilled garment worker carefully works with fabric.',
          '숙련된 작업자가 원단을 섬세하게 다룹니다.',
        )}
        position="58% center"
      />
      <div className="v6-hero-shade" />
      <div className="v6-hero-content">
        <Label light>
          {say('A marketplace for human experience', '사람의 경험을 사고파는 곳')}
        </Label>
        <h1>
          {say('You know', '당신은 압니다.')}
          <br />
          {say('something', '아직 AI가')}
          <br />
          <em>{say('AI doesn’t.', '모르는 것을.')}</em>
        </h1>
        <p>
          {say(
            'Record how you work. AI teams can buy a lesson from you.',
            '일하는 모습을 찍어 보세요. AI 팀이 그 경험을 구매할 수 있습니다.',
          )}
          <br />
          <strong>
            {say(
              'You set the terms. A purchase pays you.',
              '조건은 내가 정하고, 판매 대금은 내게 돌아옵니다.',
            )}
          </strong>
        </p>
        <div className="v6-actions">
          <Action to="/requests">{say('Find paid tasks', '보상받는 작업 찾기')}</Action>
          <Action to="/contribute" secondary>
            {say('Sell what you know', '내 경험 판매하기')}
          </Action>
        </div>
      </div>
      <div className="v6-hero-stamp">
        <div className="v6-record-dot" />
        <span>
          {say('Ordinary to you.', '나에게는 일상.')}
          <br />
          <b>{say('Extraordinary to AI.', 'AI에게는 새로운 배움.')}</b>
        </span>
        <Fingerprint size={34} strokeWidth={1} />
      </div>
      <div className="v6-hero-bottom">
        <a href="#why-it-matters">
          <ArrowDown size={18} />
          <span>
            {say('Who gets paid when AI learns?', 'AI가 배울 때, 보상은 누구에게 갈까요?')}
          </span>
        </a>
        <button onClick={toggle} disabled={unavailable} aria-pressed={enabled} data-sound="off">
          {enabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          <span>
            {unavailable
              ? say('Sound unavailable', '사운드 지원 안 됨')
              : say(enabled ? 'Sound on' : 'Sound on?', enabled ? '사운드 켜짐' : '사운드 켜기')}
          </span>
        </button>
      </div>
      <span className="v6-hero-edition" aria-hidden="true">
        EXPERLOOM / HUMAN SOURCE / 006
      </span>
    </section>
  )
}

const lesson = [
  {
    name: 'hands',
    title: ['It’s just a fold.', '그저 옷을 접는 일?'],
    accent: ['Until you look closer.', '자세히 보면 다릅니다.'],
    text: [
      'The pressure. The timing. That tiny correction. Your hands know things a manual can’t fully show.',
      '누르는 힘. 적절한 타이밍. 미세한 수정. 설명서만으로 전하기 어려운 것을 당신의 손은 알고 있습니다.',
    ],
    tab: ['Your skill', '당신의 기술'],
    badge: ['HUMAN KNOW-HOW', '손끝에 쌓인 경험'],
  },
  {
    name: 'fold-camera',
    title: ['Press record.', '녹화를 누르세요.'],
    accent: ['Keep doing you.', '평소처럼 해주세요.'],
    text: [
      'Follow a company’s brief, or record a skill of your own. A phone can be the starting point.',
      '기업이 요청한 작업을 촬영하거나, 나만의 기술을 기록하세요. 시작은 휴대폰 하나로 충분할 수 있습니다.',
    ],
    tab: ['Record it', '경험 기록'],
    badge: ['YOUR DEMONSTRATION', '당신이 만든 시연 영상'],
  },
  {
    name: 'robot',
    title: ['Your routine.', '당신의 일상이,'],
    accent: ['A robot’s next lesson.', '로봇의 다음 수업으로.'],
    text: [
      'A robotics team could use approved demonstrations to teach a machine how to grip, fold and recover.',
      '로봇 개발팀은 사용 허락을 받은 시연으로 물건을 잡고, 접고, 실수를 바로잡는 방법을 가르칠 수 있습니다.',
    ],
    tab: ['AI learns', 'AI의 배움'],
    badge: ['POSSIBLE TRAINING USE', '이렇게 활용할 수 있어요'],
  },
  {
    name: 'reward',
    title: ['The lesson travels.', '배움이 전달되면,'],
    accent: ['The value comes back.', '가치는 당신에게.'],
    text: [
      'When a buyer licenses your work, or approves your task, SOL or USDC goes straight to your wallet.',
      '구매자가 경험을 구매하거나 제출한 작업을 승인하면, SOL 또는 USDC가 바로 당신의 지갑으로 지급됩니다.',
    ],
    tab: ['Get paid', '보상 받기'],
    badge: ['YOUR WORK. YOUR REWARD.', '내 경험에 대한 나의 보상'],
  },
]

function LessonFrame({ item, index, progress }) {
  return (
    <div className={`v6-lesson-frame v6-lesson-frame-${index}`}>
      <Film name={item.name} progress={progress} label={say(...item.text)} />
      <div className="v6-film-vignette" />
      <span className="v6-scene-badge">
        {index === 3 ? <CheckCheck size={16} /> : <span className="v6-record-dot" />}
        {say(...item.badge)}
      </span>
      {index === 0 && (
        <div className="v6-skill-trace" aria-hidden="true">
          <span className="v6-trace-point p1">
            <i />
            {say('pressure', '힘 조절')}
          </span>
          <span className="v6-trace-point p2">
            <i />
            {say('timing', '타이밍')}
          </span>
          <span className="v6-trace-point p3">
            <i />
            {say('correction', '미세한 수정')}
          </span>
          <svg viewBox="0 0 800 500" preserveAspectRatio="none">
            <path d="M 200 280 Q 350 120 470 255 T 640 200" />
          </svg>
        </div>
      )}
      {index === 1 && (
        <div className="v6-record-frame" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <span>
            REC <b>{`00:${String(Math.round(4 + (progress || 0) * 25)).padStart(2, '0')}`}</b>
          </span>
          <small>{say('One task. Your point of view.', '하나의 작업. 당신의 시선.')}</small>
        </div>
      )}
      {index === 2 && (
        <div className="v6-lesson-transfer">
          <div>
            <img src={filmPath('hands', false, 'webp')} alt="" />
            <span>{say('Learned from a person', '사람에게서 배우는 기술')}</span>
          </div>
          <ArrowRight size={22} />
          <span className="v6-ai-label">
            <Sparkles size={19} />
            {say('A new capability', '새로운 능력으로')}
          </span>
        </div>
      )}
      {index === 3 && (
        <div className="v6-reward">
          <span className="v6-reward-icon">
            <Wallet size={24} />
          </span>
          <span>
            {say('Example task approved', '작업 승인 예시')}
            <strong>
              +12.5 <small>USDC</small>
            </strong>
            <em>{say('Illustrative task reward', '설명용 과제 보상 예시')}</em>
          </span>
          <Check size={24} />
        </div>
      )}
    </div>
  )
}

function LearningStory() {
  const root = useRef(null)
  const { index, progress, local, jump, staticMode } = useScrollScene(root, lesson.length)
  const { cue } = useSound()
  const lastChapter = useRef(-1)
  useEffect(() => {
    if (lastChapter.current !== index) {
      lastChapter.current = index
      cue('chapter', index)
    }
  }, [index, cue])
  return (
    <section
      ref={root}
      id="a-simple-fold"
      className={`v6-learning v6-scroll-story ${staticMode ? 'v6-static-story' : ''}`}
      style={{ '--story-progress': progress }}
      aria-label={say(
        'From a human skill to an AI lesson, in four steps',
        '사람의 기술이 AI의 배움이 되는 네 단계',
      )}
    >
      <div className="v6-learning-sticky">
        <div className="v6-story-heading">
          <Label number="02">
            {say('YOU ARE THE MISSING LESSON.', 'AI에게 필요한 배움, 당신에게 있습니다.')}
          </Label>
          <span className="v6-count">
            {staticMode ? '01 — 04' : `${String(index + 1).padStart(2, '0')} / 04`}
          </span>
        </div>
        <div className="v6-lesson-stages">
          {lesson.map((item, i) => (
            <article
              key={item.name}
              hidden={!staticMode && index !== i}
              className="v6-lesson-stage"
              data-stage={i}
            >
              <div className="v6-lesson-copy">
                <h2>
                  {say(...item.title)}
                  <br />
                  <em>{say(...item.accent)}</em>
                </h2>
                <p>{say(...item.text)}</p>
              </div>
              <LessonFrame item={item} index={i} progress={staticMode ? undefined : local} />
            </article>
          ))}
        </div>
        {!staticMode && (
          <nav
            className="v6-lesson-nav"
            aria-label={say('Choose a story chapter', '이야기 단계 선택')}
          >
            {lesson.map((item, i) => (
              <button
                key={item.name}
                className={i === index ? 'is-current' : ''}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => jump(i)}
              >
                <span>0{i + 1}</span>
                <b>{say(...item.tab)}</b>
                <i
                  style={{
                    transform: `scaleX(${i < index ? 1 : i === index ? Math.max(0.05, local) : 0})`,
                  }}
                />
              </button>
            ))}
          </nav>
        )}
        <div className="v6-story-foot">
          <span>
            {say('A possible use case, illustrated.', '가능한 활용 사례를 보여주는 예시입니다.')}
          </span>
          <span>
            <ArrowDown size={14} />
            {say('Scroll to follow the value', '스크롤하며 가치의 흐름을 따라가세요')}
          </span>
        </div>
      </div>
    </section>
  )
}

export const possibilities = [
  {
    name: 'watchmaker',
    icon: Wrench,
    eyebrow: ['A LIFETIME IN YOUR FINGERTIPS', '손끝에 쌓인 수십 년의 경험'],
    title: ['A touch no textbook can teach.', '책으로 전하기 어려운 손끝의 감각.'],
    give: [
      'A close-up repair, with your explanation.',
      '수리 과정을 가까이서 촬영하고 설명해주세요.',
    ],
    need: ['Robotics teams studying delicate manipulation.', '정밀한 작업을 연구하는 로봇 개발팀.'],
    question: ['Why did you stop and adjust?', '왜 멈추고, 어떻게 조절했나요?'],
    label: ['Craft & repair', '제작과 수리'],
  },
  {
    name: 'driving',
    icon: Car,
    eyebrow: ['A MOMENT THAT MAKES A DIFFERENCE', '한순간의 판단이 만드는 차이'],
    title: ['The moment you knew to slow down.', '속도를 줄여야 한다고 느낀 그 순간.'],
    give: [
      'A permitted dashcam clip, with private details removed.',
      '촬영·공유 권한이 있고 개인정보를 가린 주행 영상.',
    ],
    need: [
      'Driving teams testing rare, real-world situations.',
      '현실의 드문 상황을 검증하는 자율주행 개발팀.',
    ],
    question: [
      'What did you notice before the car stopped?',
      '차가 멈추기 전에 무엇을 알아차렸나요?',
    ],
    label: ['Driving & judgment', '주행과 판단'],
  },
  {
    name: 'athlete',
    icon: Trophy,
    eyebrow: ['SOMETHING ONLY YOU DO YOUR WAY', '당신만의 방식으로 해내는 것'],
    title: ['Your signature move. Your terms.', '나만의 기술을, 내가 정한 조건으로.'],
    give: [
      'A movement breakdown from an athlete or coach.',
      '선수나 코치가 직접 설명하는 동작의 비결.',
    ],
    need: [
      'Motion-analysis and coaching tools learning technique.',
      '기술을 배우는 동작 분석·코칭 AI 개발팀.',
    ],
    question: ['Where does the timing come from?', '완벽한 타이밍은 어디서 나오나요?'],
    label: ['Sport & movement', '스포츠와 움직임'],
  },
  {
    name: 'voice',
    icon: Mic,
    eyebrow: ['THE WAY ONLY YOU SAY IT', '당신만이 들려줄 수 있는 목소리'],
    title: ['An accent. A pause. A little irony.', '억양. 잠깐의 침묵. 미묘한 반어법.'],
    give: [
      'A consented recording, with context and meaning.',
      '참여자 모두가 동의한 녹음과 상황 설명.',
    ],
    need: [
      'Speech teams learning language as people use it.',
      '사람들이 실제로 쓰는 언어를 배우는 음성 AI 팀.',
    ],
    question: ['What did you mean, beyond the words?', '말 너머에 어떤 뜻이 담겨 있었나요?'],
    label: ['Voice & expression', '목소리와 표현'],
  },
]

export function Possibilities({ standalone = false }) {
  const [selected, setSelected] = useState(null)
  const Heading = standalone ? 'h1' : 'h2'
  return (
    <section
      className={`v6-possibilities v6-section ${standalone ? 'v6-standalone' : ''}`}
      id="possibilities"
    >
      <div className="v6-section-intro">
        <Label number={standalone ? '↗' : '04'}>
          {say('MORE HUMAN THAN YOU THINK.', '생각보다 가까운 곳에, 사람의 가치가.')}
        </Label>
        <div>
          <Heading>
            {say('You don’t need', '특별한 직함이')}
            <br />
            {say('a special title.', '필요한 건 아닙니다.')}
          </Heading>
          <p>
            {say(
              'The world needs the parts of life that never made it into a book.',
              '세상에는 아직 책에 담기지 못한 배움이 필요합니다.',
            )}
          </p>
        </div>
      </div>
      <div className="v6-possibility-grid">
        {possibilities.map((item, index) => (
          <article key={item.name} className="v6-possibility-card">
            <div className="v6-possibility-film">
              <Film name={item.name} label={say(...item.title)} />
              <div className="v6-card-wash" />
              <span className="v6-card-number">
                0{index + 1} / <item.icon size={17} />
              </span>
              <div className="v6-card-caption">
                <span>{say(...item.label)}</span>
                <h3>{say(...item.title)}</h3>
              </div>
            </div>
            <div className="v6-card-bottom">
              <p>{say(...item.need)}</p>
              <button
                onClick={() => setSelected(item)}
                aria-label={
                  say('See how this experience could be useful: ', '활용 방법 알아보기: ') +
                  say(...item.label)
                }
              >
                <span>{say('See the value', '활용 방법')}</span>
                <ArrowUpRight size={20} />
              </button>
            </div>
          </article>
        ))}
      </div>
      <div className="v6-possibility-note">
        <span>
          {say(
            'A few possibilities. Never a promise that every recording will sell.',
            '가능한 활용 예시입니다. 모든 기록이 판매되거나 보상받는 것은 아닙니다.',
          )}
        </span>
        <Link to="/requests">
          {say('See what buyers are asking for', '구매자가 요청한 작업 보기')}
          <ArrowRight size={18} />
        </Link>
      </div>
      {selected && (
        <Modal
          title={say(...selected.label)}
          onClose={() => setSelected(null)}
          wide
          className="v6-example-modal"
        >
          <div className="v6-example-layout">
            <Film name={selected.name} label={say(...selected.title)} />
            <div>
              <Label>{say(...selected.eyebrow)}</Label>
              <h3>{say(...selected.question)}</h3>
              <dl>
                <div>
                  <dt>{say('You share', '내가 공유하는 것')}</dt>
                  <dd>{say(...selected.give)}</dd>
                </div>
                <div>
                  <dt>{say('Who could use it', '필요로 하는 사람')}</dt>
                  <dd>{say(...selected.need)}</dd>
                </div>
              </dl>
              <Action to="/contribute">{say('Offer an experience', '내 경험 등록하기')}</Action>
              <p className="v6-fine">
                {say(
                  'Illustrative scenario. Only share material you have permission to offer.',
                  '이해를 돕기 위한 예시입니다. 공유할 권한이 있는 자료만 등록하세요.',
                )}
              </p>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}

function TwoWays() {
  return (
    <section id="start" className="v6-paths v6-section">
      <div className="v6-section-intro">
        <Label number="03">
          {say('TWO WAYS TO BE PART OF IT.', '당신이 참여하는 두 가지 방법.')}
        </Label>
        <div>
          <h2>
            {say('Bring your own.', '내 경험을 팔거나.')}
            <br />
            <em>{say('Or answer a need.', '필요한 경험을 만들거나.')}</em>
          </h2>
          <p>
            {say(
              'Start with what you know, or with what an AI team needs.',
              '내가 잘 아는 것에서, 또는 AI 팀이 필요로 하는 것에서 시작하세요.',
            )}
          </p>
        </div>
      </div>
      <div className="v6-path-grid">
        <article className="v6-path">
          <div className="v6-path-film">
            <Film
              name="headliner"
              label={say(
                'An audience raises its hands, then a performer steps up to a microphone.',
                '관객이 손을 들고, 가수가 마이크 앞에 섭니다.',
              )}
            />
            <span className="v6-path-badge">
              <Fingerprint size={18} />
              {say('Your idea. Your offer.', '내 아이디어. 내가 정한 제안.')}
            </span>
          </div>
          <div className="v6-path-copy">
            <span className="v6-path-type">
              {say('01 / SELL AN EXPERIENCE', '01 / 내 경험 판매하기')}
            </span>
            <h3>
              {say('“I know how.', '“이건 내가 잘 알아요.')}
              <br />
              {say('Let me show you.”', '직접 보여줄게요.”')}
            </h3>
            <p>
              {say(
                'A pop star can offer a private rehearsal. A watchmaker can offer a repair lesson. Each sets a price and tells the buyer what it may do with the recording.',
                '팝스타는 비공개 리허설을, 시계 장인은 수리 시연을 올릴 수 있습니다. 각자가 가격과 구매자의 이용 범위를 정합니다.',
              )}
            </p>
            <ol>
              <li>
                <Video size={17} />
                {say('Your recording', '내가 만든 기록')}
              </li>
              <li>
                <FileCheck2 size={17} />
                {say('Your terms', '내가 정한 조건')}
              </li>
              <li>
                <Wallet size={17} />
                {say('A paid license', '판매 후 보상')}
              </li>
            </ol>
            <Action to="/contribute">{say('Sell an experience', '내 경험 판매하기')}</Action>
          </div>
        </article>
        <article className="v6-path">
          <div className="v6-path-film">
            <Film
              name="campaign"
              label={say(
                'A person records a packing task for a company brief.',
                '참여자가 기업의 요청에 맞춰 포장 작업을 촬영합니다.',
              )}
            />
            <span className="v6-path-badge">
              <CheckCheck size={18} />
              {say('A clear brief. A stated reward.', '명확한 요청. 미리 정해진 보상.')}
            </span>
          </div>
          <div className="v6-path-copy">
            <span className="v6-path-type">
              {say('02 / COMPLETE A PAID TASK', '02 / 요청받은 작업 수행하기')}
            </span>
            <h3>
              {say('“We need this.', '“이런 경험이 필요해요.')}
              <br />
              {say('Can you help?”', '도와주실 수 있나요?”')}
            </h3>
            <p>
              {say(
                'AI teams post what they need and fund the reward. Follow the brief. Submit your work. Get paid if approved.',
                'AI 팀이 필요한 데이터를 요청하고 보상을 예치합니다. 안내에 따라 기록을 제출하고, 승인되면 보상받으세요.',
              )}
            </p>
            <ol>
              <li>
                <ScanLine size={17} />
                {say('Find a brief', '요청 찾기')}
              </li>
              <li>
                <Video size={17} />
                {say('Make a recording', '기록 제출')}
              </li>
              <li>
                <Wallet size={17} />
                {say('Approval → reward', '승인 후 보상')}
              </li>
            </ol>
            <Action to="/requests">{say('Find paid tasks', '보상받는 작업 찾기')}</Action>
          </div>
        </article>
      </div>
      <div className="v6-testnet-note">
        <span>
          <span className="v6-status-dot" />
          {MAINNET
            ? say('Live on Solana mainnet (beta).', 'Solana 메인넷에서 운영 중 (베타).')
            : say('Try the working demo for free.', '무료로 실제 작동하는 데모를 체험하세요.')}
        </span>
        <p>
          {MAINNET
            ? say(
                'Experiences are paid in SOL; company tasks in USDC, USDT or SOL. Experloom pays every network fee. Want to practise first? Try the free devnet demo.',
                '경험 판매는 SOL, 기업 과제는 USDC·USDT·SOL로 정산됩니다. 네트워크 수수료는 Experloom이 냅니다. 먼저 연습해 보고 싶다면 무료 devnet 데모를 이용하세요.',
              )
            : say(
                'This demo uses free Solana devnet test tokens with no cash value. The live marketplace runs on Solana mainnet.',
                '이 데모는 현금 가치가 없는 무료 Solana devnet 테스트 토큰을 사용합니다. 실제 마켓은 Solana 메인넷에서 운영됩니다.',
              )}
        </p>
      </div>
    </section>
  )
}

function Ownership() {
  const root = useRef(null)
  const { progress, staticMode } = useScrollScene(root, 3)
  const [transfers, setTransfers] = useState(false)
  const stage = staticMode ? 2 : Math.min(2, Math.floor(progress * 3))
  return (
    <section
      id="your-terms"
      ref={root}
      className={`v6-ownership-story ${staticMode ? 'v6-static-story' : ''}`}
    >
      <div className="v6-ownership-sticky">
        <div className="v6-ownership-heading">
          <Label number="05">
            {say('THE TECHNOLOGY SHOULD PROTECT THE HUMAN.', '기술은 사람의 가치를 지켜야 합니다.')}
          </Label>
          <h2>
            {say('Your work.', '내 경험.')} <em>{say('Your terms.', '내가 정한 조건.')}</em>
          </h2>
          <p>
            {say(
              'A clear agreement. A protected original. A payment you can check.',
              '명확한 약속. 보호되는 원본. 직접 확인할 수 있는 결제.',
            )}
          </p>
        </div>
        <div
          className="v6-rights-switch"
          role="group"
          aria-label={say('Compare license and ownership transfer', '사용 허락과 권리 이전 비교')}
        >
          <button
            className={!transfers ? 'selected' : ''}
            aria-pressed={!transfers}
            onClick={() => setTransfers(false)}
          >
            {say('License a use', '사용 허락하기')}
          </button>
          <button
            className={transfers ? 'selected' : ''}
            aria-pressed={transfers}
            onClick={() => setTransfers(true)}
          >
            {say('Transfer defined rights', '정해진 권리 이전')}
          </button>
        </div>
        <div className="v6-receipt-flow" data-step={stage}>
          <div className={`v6-source-card ${stage >= 0 ? 'v6-card-active' : ''}`}>
            <div className="v6-source-image">
              <img
                src={filmPath('repair', false, 'webp')}
                alt={say('A repair demonstration', '수리 시연')}
                loading="lazy"
              />
              <span>
                <LockKeyhole size={16} />
                {say('Protected original', '보호되는 원본')}
              </span>
            </div>
            <div className="v6-receipt-card-copy">
              <span>01 / {say('THE RECORDING', '원본 기록')}</span>
              <h3>{say('Made by you.', '당신이 만든 기록.')}</h3>
              <p>
                {say(
                  'Encrypted files stored on IPFS. Access is given under the agreed terms.',
                  '파일은 암호화되어 IPFS에 저장됩니다. 합의한 조건에 따라 접근 권한이 제공됩니다.',
                )}
              </p>
            </div>
          </div>
          <div className={`v6-license-card ${stage >= 1 ? 'v6-card-active' : ''}`}>
            <div className="v6-license-top">
              <Fingerprint size={43} strokeWidth={1.1} />
              <span>
                {say('EXPERIENCE LICENSE', '경험 이용 계약')}
                <small>{say('An illustrative agreement', '이용 조건 예시')}</small>
              </span>
            </div>
            <div className="v6-license-terms">
              <div>
                <span>{say('Original creator', '원작자')}</span>
                <b>{say('You', '나')}</b>
              </div>
              <div>
                <span>{say('What the buyer receives', '구매자가 받는 것')}</span>
                <b>
                  {transfers
                    ? say('The defined ownership rights', '명시된 소유권')
                    : say('Permission for the agreed use', '합의한 범위의 사용 권한')}
                </b>
              </div>
              <div>
                <span>{say('Rights holder after purchase', '구매 후 권리자')}</span>
                <b className="v6-license-owner">
                  {transfers
                    ? say('Buyer, for the transferred rights', '이전한 권리는 구매자')
                    : say('You keep the original rights', '원본 권리는 내가 보유')}
                </b>
              </div>
            </div>
            <div className="v6-license-seal">
              <ShieldCheck size={19} />
              {say('The permission is specific.', '허락하는 범위를 명확하게.')}
            </div>
          </div>
          <div className={`v6-payment-card ${stage >= 2 ? 'v6-card-active' : ''}`}>
            <div className="v6-chain-mark">
              <Network size={43} strokeWidth={1.1} />
              <span>{say('A SHARED PUBLIC RECEIPT', '함께 확인하는 공개 결제 기록')}</span>
            </div>
            <div className="v6-payment-amount">
              <span>{say('Illustrative purchase', '구매 예시')}</span>
              <strong>
                0.5 <small>SOL</small>
              </strong>
              <div>
                <CheckCheck size={17} />
                {say('Buyer → your wallet', '구매자 → 내 지갑')}
              </div>
            </div>
            <p>
              {say(
                'The blockchain records the payment, so you can verify it outside this website.',
                '블록체인에 결제가 기록되어, 이 웹사이트 밖에서도 거래를 확인할 수 있습니다.',
              )}
            </p>
            <Link to="/protocol">
              {say('See how payments work', '결제 작동 방식 보기')}
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
        <div className="v6-ownership-foot">
          <p>
            {transfers
              ? say(
                  'A separate choice to transfer specified rights. Existing licenses remain valid.',
                  '명시된 권리를 이전하는 별도의 선택입니다. 이전에 발급된 이용 허락은 유지됩니다.',
                )
              : say(
                  'Selling a license can let someone learn from your work while you keep the original rights.',
                  '사용 허락을 판매하면 원본 권리를 유지하면서 구매자가 내 경험을 활용하게 할 수 있습니다.',
                )}
          </p>
          <span>
            {say(
              MAINNET
                ? 'Solana mainnet · on-chain escrow, licenses and royalties'
                : 'Solana devnet · on-chain escrow, licenses and royalties',
              MAINNET
                ? 'Solana 메인넷 · 온체인 에스크로, 이용권, 로열티'
                : 'Solana devnet · 온체인 에스크로, 이용권, 로열티',
            )}
          </span>
        </div>
      </div>
    </section>
  )
}

function Research() {
  const [selected, setSelected] = useState(0)
  const examples = [
    {
      name: ['A craftsperson', '숙련된 작업자'],
      before: ['The fabric slips.', '옷감이 미끄러집니다.'],
      inside: ['“Less force. Try another grip.”', '“힘을 줄이고, 다르게 잡아보자.”'],
      after: ['A better fold.', '더 나은 접기 방법.'],
    },
    {
      name: ['An expert', '전문가'],
      before: ['The usual fix fails.', '평소의 해결책이 통하지 않습니다.'],
      inside: ['“I’ve seen this exception before.”', '“이런 예외를 전에 본 적이 있어.”'],
      after: ['A different approach.', '다른 접근으로 해결.'],
    },
    {
      name: ['A person', '한 사람'],
      before: ['A new, unfamiliar situation.', '낯설고 새로운 상황.'],
      inside: ['“I’m uncertain. I need reassurance.”', '“확신이 없어. 안심할 근거가 필요해.”'],
      after: ['A choice shaped by feeling.', '감정이 영향을 준 선택.'],
    },
  ]
  const sample = examples[selected]
  return (
    <section className="v6-research v6-section" id="experience-model">
      <div className="v6-research-title">
        <Label number="07">{say('THE BIGGER IDEA.', '우리가 그리는 더 큰 미래.')}</Label>
        <h2>
          {say('Experience Model.', '경험 모델.')}
          <br />
          <em>{say('Learning the human part.', '사람의 경험에서 배우는 AI.')}</em>
        </h2>
        <p>
          {say(
            'Our research direction: AI that learns how situations change people—and how people change what happens next.',
            '우리가 연구하는 방향은, 상황이 사람을 어떻게 바꾸는지, 그리고 사람이 다음 상황을 어떻게 바꾸는지 배우는 AI입니다.',
          )}
        </p>
      </div>
      <div className="v6-model-console">
        <div
          className="v6-model-tabs"
          role="group"
          aria-label={say('Choose an experience example', '경험 사례 선택')}
        >
          {examples.map((example, index) => (
            <button
              key={index}
              onClick={() => setSelected(index)}
              className={selected === index ? 'selected' : ''}
              aria-pressed={selected === index}
            >
              {say(...example.name)}
            </button>
          ))}
        </div>
        <div className="v6-model-loop" key={selected}>
          <div>
            <span>01 / {say('SITUATION', '상황')}</span>
            <p>{say(...sample.before)}</p>
          </div>
          <ArrowRight className="v6-loop-arrow" />
          <div className="v6-model-human">
            <Fingerprint size={34} />
            <span>02 / {say('LIVED RESPONSE', '경험에서 나온 반응')}</span>
            <p>{say(...sample.inside)}</p>
          </div>
          <ArrowRight className="v6-loop-arrow" />
          <div>
            <span>03 / {say('WHAT CHANGES', '달라지는 결과')}</span>
            <p>{say(...sample.after)}</p>
          </div>
        </div>
        <div className="v6-loop-back">
          <RotateCcw size={17} />
          {say(
            'The outcome becomes part of the next experience.',
            '그 결과가 다시 다음 경험의 일부가 됩니다.',
          )}
        </div>
      </div>
      <div className="v6-research-foot">
        <span>
          {say(
            'A research vision, illustrated—not a claim of machine consciousness.',
            '연구 방향을 설명하는 예시이며, 기계의 의식이나 감각을 입증한 것은 아닙니다.',
          )}
        </span>
        <Link to="/experience-model">
          {say('Explore the research vision', '경험 모델 연구 방향 보기')}
          <ArrowUpRight size={18} />
        </Link>
      </div>
    </section>
  )
}

function Questions() {
  const items = [
    {
      question: say(
        'I’m not an expert. Is there a place for me?',
        '전문가가 아니어도 참여할 수 있나요?',
      ),
      answer: say(
        'Yes. A task might ask for packing, folding, speaking, or explaining what you noticed. Start with a brief that matches your abilities and check its requirements before recording. Buyers choose what they need; participation does not guarantee a purchase.',
        '네. 포장이나 옷 접기, 말하기, 알아차린 상황을 설명하는 것처럼 일상에서 할 수 있는 작업도 가능합니다. 내 능력에 맞는 요청을 찾고 촬영 전에 요구사항을 확인하세요. 구매자가 필요한 자료를 선택하며, 참여만으로 구매나 보상이 보장되지는 않습니다.',
      ),
    },
    {
      question: say(
        'Do I need to understand crypto first?',
        '블록체인이나 코인을 먼저 알아야 하나요?',
      ),
      answer: say(
        'You can explore the site without a wallet. To sell, buy or complete tasks, connect a supported Solana wallet such as Phantom, Solflare or Backpack. Experloom pays every network fee, so you never need SOL just to use the app. To practise first, the free devnet demo gives you test tokens.',
        '지갑 없이도 사이트를 둘러볼 수 있습니다. 판매, 구매, 과제 참여는 Phantom, Solflare, Backpack 같은 Solana 지갑을 연결하면 됩니다. 네트워크 수수료는 Experloom이 내므로 앱을 쓰려고 SOL을 살 필요가 없습니다. 먼저 연습하고 싶다면 무료 devnet 데모에서 테스트 토큰을 받을 수 있습니다.',
      ),
    },
    {
      question: say('When would I actually receive a reward?', '보상은 언제 받나요?'),
      answer: say(
        'For an experience you list, you are paid in SOL the moment a buyer completes the purchase. For a company task, the reward is already locked in on-chain escrow; it is sent to your wallet as soon as the company approves your submission.',
        '직접 등록한 경험은 구매자가 구매를 완료하는 즉시 SOL로 정산됩니다. 기업 과제는 보상이 이미 온체인 에스크로에 예치되어 있고, 기업이 제출물을 승인하는 즉시 당신의 지갑으로 지급됩니다.',
      ),
    },
    {
      question: say(
        'Does selling mean giving everything away?',
        '판매하면 모든 권리를 넘기는 건가요?',
      ),
      answer: say(
        'No. Licensing a specified use and transferring defined ownership rights are different choices. Read the terms before publishing or purchasing. The on-chain receipt records a transaction; it does not by itself establish copyright or prevent someone copying a downloaded file.',
        '아닙니다. 특정 용도의 사용을 허락하는 것과 명시된 소유권을 이전하는 것은 서로 다른 선택입니다. 등록이나 구매 전에 조건을 확인하세요. 블록체인 기록은 거래를 남기지만, 그 자체로 저작권을 확정하거나 다운로드한 파일의 복사를 막아주지는 않습니다.',
      ),
    },
  ]
  return (
    <section className="v6-questions v6-section">
      <div>
        <Label>{say('A LITTLE CLARITY.', '처음이라면, 이것부터.')}</Label>
        <h2>{say('Good questions.', '궁금한 점이 있나요?')}</h2>
      </div>
      <Accordion items={items.map((item) => [item.question, item.answer])} />
    </section>
  )
}

function Closing() {
  return (
    <section className="v6-closing">
      <Film
        name="closing"
        label={say(
          'An experienced craftswoman looks ahead with quiet pride.',
          '숙련된 장인이 자부심 어린 표정으로 앞을 바라봅니다.',
        )}
        controls={false}
      />
      <div className="v6-closing-wash" />
      <div className="v6-closing-content">
        <Label light>
          {say('THE FUTURE HAS A HUMAN SOURCE.', '미래의 지능, 그 시작에는 사람이 있습니다.')}
        </Label>
        <h2>
          {say('Let it have', '그 미래에')}
          <br />
          <em>{say('your fingerprints.', '당신의 흔적을.')}</em>
        </h2>
        <p>
          {say(
            'The things you’ve learned shouldn’t disappear into someone else’s future.',
            '당신이 배워온 것들이 다른 누군가의 미래 속으로 사라지지 않도록.',
          )}
        </p>
        <div className="v6-actions">
          <Action to="/requests">{say('Find your first task', '첫 번째 작업 찾기')}</Action>
          <Action to="/contribute" secondary>
            {say('Share what you know', '내 경험 공유하기')}
          </Action>
        </div>
        <span>
          {say(
            'A Common Intelligence project · Built around people.',
            'Common Intelligence 프로젝트 · 사람을 중심에 두고 만듭니다.',
          )}
        </span>
      </div>
    </section>
  )
}

function ReadingProgress() {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let frame
    const update = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = null
        setProgress(
          clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)),
        )
      })
    }
    window.addEventListener('scroll', update, { passive: true })
    return () => {
      window.removeEventListener('scroll', update)
      cancelAnimationFrame(frame)
    }
  }, [])
  return (
    <div className="v6-reading-progress" aria-hidden="true">
      <i style={{ transform: `scaleX(${progress})` }} />
    </div>
  )
}

export default function Home() {
  return (
    <div className="v6-home">
      <ReadingProgress />
      <Hero />
      <StoryLinks />
      <ValueStory />
      <LearningStory />
      <TwoWays />
      <ArtistStory />
      <RoboticsStory />
      <CampaignStory />
      <Possibilities />
      <Ownership />
      <Research />
      <Questions />
      <Closing />
      <p className="v6-film-disclosure">
        {say(
          'Films illustrate possible uses. People shown are not claimed contributors or endorsers. Example rewards are not earnings promises.',
          '영상은 가능한 활용 사례를 보여줍니다. 등장인물을 실제 참여자나 추천인으로 소개하지 않으며, 예시 보상은 수익을 보장하지 않습니다.',
        )}
      </p>
    </div>
  )
}
