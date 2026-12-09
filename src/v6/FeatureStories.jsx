import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Play, ScanLine } from 'lucide-react'
import RecordingReceipt from './RecordingReceipt'
import { Modal } from '../components'
import { isKorean } from '../locale'
import { acquireVideo } from '../media'
import { useMotion } from '../motion'
import { Film, filmPath, preferredVideoFormat, say, useMediaQuery } from './media'
import generated from './generated.json'

const campaignURL = '/companies#company-console'
// The signed payout from docs/devnet-validation.json, independently readable on devnet.
const payoutURL =
  'https://explorer.solana.com/tx/2JHhnFNVKiFAdTuTfBJVG8VM398c4D5jvLWAmYwoj9t93zfoH3oJVuF47A96AbgvHtHdQirM52eHHpvF63LoE5y6?cluster=devnet'
const artist = [
  {
    film: 'live-performance',
    originalAudio: true,
    caption: [
      'Lady Gaga sings the U.S. national anthem · January 20, 2021 · JCCIC broadcast',
      '레이디 가가의 미국 국가 공연 · 2021년 1월 20일 · 미국 의회 취임식 방송',
    ],
    title: ['We all heard the same note.', '같은 무대를 함께 들었습니다.'],
    body: [
      'Lady Gaga steps up to a gold microphone and sings. The broadcast kept the sound of that moment. Only the performer could tell us what it felt like to sing it.',
      '레이디 가가가 금빛 마이크 앞에 서서 노래합니다. 방송은 그날의 목소리를 남겼습니다. 그 소절을 부르는 순간 어떤 느낌이었는지는 가수 자신만이 들려줄 수 있습니다.',
    ],
    link: 'https://www.inaugural.senate.gov/59th-inaugural-ceremonies/',
    linkText: ['View the official performance program', '미국 의회 공식 공연 기록 보기'],
  },
  {
    film: 'private-take',
    caption: [
      'A different singer in rehearsal · illustrative scene',
      '다른 가수의 리허설 · 가상 사례',
    ],
    title: ['What did the microphone miss?', '마이크에 담기지 않은 것은?'],
    body: [
      'Imagine another singer recording two takes. “Here I waited one beat to breathe.” That note tells a vocal coach exactly what to listen for. The singer decides whether to share it.',
      '다른 가수가 두 번 녹음한다고 해 보세요. “여기서는 한 박자 기다렸다가 숨을 쉬었어요.” 보컬 코치는 이 설명을 듣고 두 녹음의 어느 부분을 비교할지 압니다. 공개 여부는 가수가 정합니다.',
    ],
    detail: ['Two takes and one first-person note', '두 번의 녹음과 가수가 직접 남긴 메모'],
  },
  {
    film: 'listening',
    caption: [
      'A vocal-coaching team compares the takes · illustrative scene',
      '두 버전을 듣는 보컬 코칭팀 · 가상 사례',
    ],
    title: ['The artist sets the price.', '가격도 가수가 정합니다.'],
    body: [
      'The singer offers the rehearsal to a vocal-coaching team for 0.4 SOL. The team buys research access to the takes and notes. The recording rights stay with the artist.',
      '가수가 리허설을 연구용으로 0.4 SOL에 내놓습니다. 보컬 코칭팀은 대가를 지불하고 두 녹음과 메모를 받습니다. 원본의 권리는 가수에게 남습니다.',
    ],
    detail: ['Example license · research use · 0.4 SOL', '이용 허락 예시 · 연구용 · 0.4 SOL'],
    to: '/contribute',
    linkText: ['Offer my own experience', '내 경험 판매하기'],
  },
]

const campaign = [
  {
    film: 'campaign-brief',
    ui: true,
    caption: ['The real campaign form · example brief', '실제 캠페인 등록 화면 · 요청 예시'],
    title: ['Ask for a recording people can make.', '누구나 따라 할 수 있게 요청하세요.'],
    body: [
      'A robotics team needs four overhead clips of a shirt being folded. It asks for both hands in view and one sentence explaining a correction.',
      '로봇 개발팀이 옷 접는 영상을 네 건 요청합니다. 양손이 보이도록 위에서 찍고, 옷감을 다시 잡았다면 그 이유를 한 문장으로 적어 달라고 합니다.',
    ],
    detail: ['Wanted · four clips and four short notes', '모집 내용 · 영상 4건과 짧은 설명 4건'],
  },
  {
    film: 'campaign-budget',
    ui: true,
    caption: ['Terms and funding · example campaign', '이용 조건과 예산 · 캠페인 예시'],
    title: ['Set the reward. Fund the campaign.', '건당 보상을 정하고 예산을 예치하세요.'],
    body: [
      'Choose research use and offer 12.5 USDC per approved clip. Four places reserve 60 USDC, including Experloom’s 20% margin. The budget is locked in on-chain escrow when the task is published.',
      '연구용으로 허락받고, 승인한 영상 한 건에 12.5 USDC를 지급합니다. 네 건의 예산은 Experloom 수수료 20%를 포함해 60 USDC입니다. 과제를 공개할 때 이 금액이 온체인 에스크로에 예치됩니다.',
    ],
    detail: [
      '4 × 12.5 USDC rewards + 20% margin = 60 USDC',
      '4건 × 12.5 USDC 보상 + 수수료 20% = 총 60 USDC',
    ],
  },
  {
    film: 'worker-submit',
    caption: ['The contributor’s view · recording the task', '참여자의 시선 · 작업 촬영'],
    title: ['Someone who knows the job answers.', '그 일에 익숙한 사람이 응답합니다.'],
    body: [
      'A worker joins, records the fold and adds a note about the slipping sleeve. The team receives the clip and the reason for the adjustment.',
      '참여자가 요청에 지원해 옷을 접는 모습을 찍고, 소매가 밀려 다시 잡았다고 적습니다. 팀은 손의 움직임과 판단의 이유를 함께 받습니다.',
    ],
    detail: ['Contributor submits · buyer reviews', '참여자가 제출하고 구매자가 검토'],
  },
  {
    film: 'campaign-review',
    ui: true,
    caption: ['The real review screen · example submission', '실제 검토 화면 · 제출물 예시'],
    title: ['Approve one clip. Pay its maker.', '한 건을 승인하면 만든 사람에게 보상이 갑니다.'],
    body: [
      'The reviewer checks the agreed criteria. Approval sends 12.5 USDC to the contributor’s wallet right away. The other three places stay funded in escrow.',
      '검토자가 약속한 기준을 확인하고 승인하면 참여자의 지갑에 12.5 USDC가 바로 들어옵니다. 남은 세 건의 예산은 에스크로에 그대로 남습니다.',
    ],
    detail: ['12.5 USDC paid · 3 places still funded', '12.5 USDC 지급 · 남은 3건 예산 유지'],
    link: payoutURL,
    linkText: [
      'Check a real test payout on Solana devnet',
      '솔라나 devnet에서 실제 테스트 지급 기록 확인',
    ],
  },
]

const robots = [
  {
    film: 'robot-factory',
    trial: 'robot-seam',
    label: ['Manufacturing', '제조 현장'],
    title: ['When the fabric drifts.', '원단이 옆으로 밀리는 순간.'],
    body: [
      'A sewing operator guides fabric past the needle. A factory robotics team can request overhead footage of the edge drifting, the hand correction and the finished seam.',
      '봉제 작업자는 원단 가장자리를 보며 천을 밀어 넣습니다. 제조 로봇팀은 천이 밀리는 순간, 손으로 바로잡는 동작, 완성된 솔기를 한 번에 담아 달라고 요청할 수 있습니다.',
    ],
    evidence: ['Fabric edge → adjustment → seam', '원단 가장자리 → 손의 보정 → 완성된 솔기'],
  },
  {
    film: 'robot-kitchen',
    trial: 'robot-dumpling',
    label: ['Cooking', '요리'],
    title: ['How much of a pinch closes the edge?', '만두피는 어디까지 집어야 잘 붙을까요?'],
    body: [
      'A cook pinches a dumpling shut. A kitchen robotics team can compare where the fingers meet and whether the seal holds or tears.',
      '요리사가 만두피를 손끝으로 붙입니다. 주방 로봇팀은 손가락이 닿은 위치와 만두피가 잘 붙었는지, 찢어졌는지를 비교할 수 있습니다.',
    ],
    evidence: ['Finger position → sealed or torn', '손가락 위치 → 봉합 또는 찢어짐'],
  },
  {
    film: 'robot-watch',
    trial: 'robot-jewel',
    label: ['Watchmaking', '시계 제작'],
    title: ['The moment a tiny part sits right.', '작은 부품이 제자리에 앉는 순간.'],
    body: [
      'A watchmaker guides a tool into a mechanism. A precision robotics team can ask for close-ups of good alignment, a failed attempt and the correction.',
      '시계 장인이 작은 부품 사이로 공구를 가져갑니다. 정밀 조립 로봇팀은 정렬에 성공한 장면과 어긋난 장면, 다시 맞추는 손길을 가까이서 찍어 달라고 요청할 수 있습니다.',
    ],
    evidence: ['Alignment → correction → fit', '정렬 → 미세 조정 → 맞물림'],
  },
]

export function StoryLinks({ fromAnotherPage = false }) {
  return (
    <nav className="v6-story-links" aria-label={say('Explore the stories', '이야기 바로가기')}>
      {[
        ['why-it-matters', 'Who owns the knowledge?', '지식의 주인은 누구일까요?'],
        ['robotics', 'Teach a robot', '로봇에게 가르치기'],
        ['signature', 'Only the performer knows', '아티스트만 아는 경험'],
        ['for-builders', 'Run a data campaign', '데이터 수집 캠페인 열기'],
      ].map(([id, en, ko]) => (
        <Link key={id} to={(fromAnotherPage ? '/' : '') + '#' + id}>
          {say(en, ko)} {fromAnotherPage ? <ArrowUpRight size={16} /> : <ArrowDown size={16} />}
        </Link>
      ))}
    </nav>
  )
}

function PageLink({ to, children }) {
  return (
    <Link to={to} className="v6-action">
      {children}
      <ArrowUpRight size={18} />
    </Link>
  )
}

function Frame({ step }) {
  return (
    <figure className={'v6-evidence-frame' + (step.ui ? ' v6-screen-recording' : '')}>
      <div className="v6-evidence-image">
        <Film name={step.film} label={say(...step.caption)} originalAudio={step.originalAudio} />
      </div>
      <figcaption>{say(...step.caption)}</figcaption>
    </figure>
  )
}

// The text stays in document order. A wide view pins a single film alongside it.
// Compact and reduced-motion views put each film next to its own explanation.
function Reel({ steps }) {
  const root = useRef(null)
  const [index, setIndex] = useState(0)
  const { reduced } = useMotion()
  const wide = useMediaQuery('(min-width: 1001px) and (min-height: 700px)')
  const pinned = wide && !reduced
  useEffect(() => {
    if (!pinned) return
    const items = [...root.current.querySelectorAll('[data-beat]')]
    let frame = 0
    const measure = () => {
      frame = 0
      const trigger = 88 + (innerHeight - 88) * 0.53
      let current = 0
      for (let i = 1; i < items.length; i++)
        if (items[i].getBoundingClientRect().top <= trigger) current = i
      setIndex(current)
    }
    const request = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const resize = new ResizeObserver(request)
    resize.observe(root.current)
    addEventListener('scroll', request, { passive: true })
    addEventListener('resize', request)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      removeEventListener('scroll', request)
      removeEventListener('resize', request)
    }
  }, [pinned])
  return (
    <div ref={root} className={'v6-reel ' + (pinned ? 'v6-reel-pinned' : 'v6-reel-linear')}>
      {pinned && (
        <div className="v6-reel-rail">
          <Frame key={steps[index].film} step={steps[index]} />
        </div>
      )}
      <div className="v6-reel-text">
        {steps.map((step, i) => (
          <article
            key={step.film}
            data-beat={step.film}
            className={pinned && index === i ? 'is-current' : undefined}
          >
            <h3>{say(...step.title)}</h3>
            {!pinned && <Frame step={step} />}
            <p>{say(...step.body)}</p>
            {step.detail && (
              <strong className="v6-evidence-note">
                <Check size={18} />
                {say(...step.detail)}
              </strong>
            )}
            {step.link && (
              <a className="v6-evidence-link" href={step.link} target="_blank" rel="noreferrer">
                {say(...step.linkText)}
                <ArrowUpRight size={16} />
              </a>
            )}
            {step.to && <PageLink to={step.to}>{say(...step.linkText)}</PageLink>}
          </article>
        ))}
      </div>
    </div>
  )
}

export function ArtistStory() {
  return (
    <section id="signature" className="v6-feature v6-signature">
      <header className="v6-feature-heading">
        <span>{say('Selling an experience', '내 경험 판매하기')}</span>
        <h2>
          {say('The part only', '그 사람만이')} <em>{say('the star knows.', '아는 순간.')}</em>
        </h2>
        <p>
          {say(
            'The audience gets the performance. Imagine what the artist could add from inside it.',
            '관객에게 남는 건 무대입니다. 무대 위의 당사자는 거기에 무엇을 더 들려줄 수 있을까요?',
          )}
        </p>
      </header>
      <Reel steps={artist} />
      <RecordingReceipt />
    </section>
  )
}

function RobotDemonstration({ example }) {
  const [view, setView] = useState('human')
  const [chosen, setChosen] = useState(false)
  const { paused, reduced } = useMotion()
  const hasTrial = Boolean(generated[example.trial])
  const human = view === 'human'
  const name = human ? example.film : example.trial
  const options = [
    ['human', example.film, say('Human demonstration', '사람의 시범')],
    ['robot', example.trial, say('Robot concept film', '로봇 활용 예시 영상')],
  ]
  return (
    <div className="v6-robot-comparison">
      <div className="v6-robot-film">
        <Film
          key={name}
          name={name}
          label={
            human
              ? say(...example.title)
              : say('Generated illustration of the robot task', '로봇 작업을 보여 주는 생성 영상')
          }
          onFinish={
            hasTrial && human && !chosen && !paused && !reduced ? () => setView('robot') : undefined
          }
        />
        <div className="v6-lab-label">
          <ScanLine size={18} />
          {human ? say(...example.label) : say('Simulated robot trial', '로봇 실험을 그린 예시')}
        </div>
      </div>
      {hasTrial && (
        <div
          className="v6-robot-selector"
          role="group"
          aria-label={say('Compare the movements', '동작 비교하기')}
        >
          {options.map(([mode, film, label]) => (
            <button
              type="button"
              key={mode}
              data-robot-view={mode}
              aria-pressed={view === mode}
              onClick={() => {
                setChosen(true)
                setView(mode)
              }}
            >
              <img src={filmPath(film, true, 'webp')} loading="lazy" alt="" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function RoboticsStory() {
  return (
    <section id="robotics" className="v6-feature v6-robotics">
      <header className="v6-feature-heading">
        <span>{say('Data for robotics', '로봇을 위한 데이터')}</span>
        <h2>
          {say('A robot needs to see', '로봇이 배워야 할 것은')}{' '}
          <em>{say('the correction.', '손이 바로잡는 순간입니다.')}</em>
        </h2>
        <p>
          {say(
            'Robotics teams need more recordings of real work. A finished shirt hides the moment a factory worker stopped the seam from slipping. That moment is worth teaching.',
            '로봇 개발팀에는 실제 작업을 담은 영상이 더 필요합니다. 완성된 옷만 봐서는 작업자가 솔기가 틀어지려는 순간 어떻게 바로잡았는지 알기 어렵습니다. 바로 그 순간이 배울 거리입니다.',
          )}
        </p>
      </header>
      <div className="v6-robot-grid">
        {robots.map((r) => (
          <article key={r.film}>
            <RobotDemonstration example={r} />
            <div className="v6-robot-copy">
              <h3>{say(...r.title)}</h3>
              <p>{say(...r.body)}</p>
              <strong>{say(...r.evidence)}</strong>
            </div>
          </article>
        ))}
      </div>
      <aside className="v6-robot-foot">
        <p>
          {say(
            'A phone can show the motion and result. To learn grip force or tool position, a team can request synchronized sensor readings too.',
            '휴대폰으로는 움직임과 결과를 기록할 수 있습니다. 쥐는 힘이나 공구 위치까지 배우려면 팀이 영상과 시점을 맞춘 센서 측정값을 함께 요청할 수 있습니다.',
          )}
        </p>
        <div>
          <Link to="/contribute">
            {say('Offer a recording of my work', '내 작업 영상 등록하기')}{' '}
            <ArrowUpRight size={16} />
          </Link>
          <a href="#for-builders">
            {say('See how a team commissions four recordings', '팀이 영상 네 건을 의뢰하는 과정')}{' '}
            <ArrowRight size={16} />
          </a>
          <a href="https://umi-gripper.github.io/" target="_blank" rel="noreferrer">
            {say(
              'Research film · a person teaches a robot',
              '연구 영상 · 사람이 로봇에게 동작을 가르치는 과정',
            )}{' '}
            <ArrowUpRight size={15} />
          </a>
        </div>
      </aside>
    </section>
  )
}

function WalkthroughFilm({ onClose }) {
  const compact = useMediaQuery('(max-width: 760px)')
  const [format] = useState(preferredVideoFormat)
  const movie = filmPath('campaign-film', compact, format)
  const [source, setSource] = useState(null)
  const ready = source?.movie === movie
  useEffect(() => {
    // The full walkthrough is explicitly requested. A complete local copy lets
    // visitors jump between captions even on hosts that ignore range requests.
    const download = acquireVideo(movie)
    let open = true
    download.promise.then(
      (url) => {
        if (open) setSource({ movie, url })
      },
      () => {
        if (open) setSource({ movie, url: movie })
      },
    )
    return () => {
      open = false
      download.release()
    }
  }, [movie])
  return (
    <Modal
      title={say('How a data campaign works', '데이터 수집 캠페인 운영 방법')}
      onClose={onClose}
      wide
      className="v6-walk-modal"
    >
      <video
        src={ready ? source.url : undefined}
        controls={ready}
        playsInline
        autoPlay
        muted
        poster={filmPath('campaign-film', compact, 'webp')}
        onError={() => {
          if (ready && source.url !== movie) setSource({ movie, url: movie })
        }}
        onLoadedMetadata={(event) => {
          const captions = event.currentTarget.textTracks[0]
          if (captions) captions.mode = 'showing'
        }}
      >
        <track
          kind="captions"
          srcLang={isKorean ? 'ko' : 'en'}
          label={say('English', '한국어')}
          default
          src={
            '/media/v6/stories/campaign-' +
            (isKorean ? 'ko' : 'en') +
            (compact ? '-mobile' : '') +
            '.vtt'
          }
        />
      </video>
      {!ready && <p role="status">{say('Opening the film…', '영상을 불러오는 중입니다…')}</p>}
      <p>
        {say(
          'Actual Experloom screens with an example project, recorded on the free devnet demo with test tokens.',
          '실제 Experloom 화면에 예시 프로젝트를 입력했습니다. 무료 devnet 데모에서 테스트 토큰으로 촬영했습니다.',
        )}
      </p>
    </Modal>
  )
}

export function CampaignStory() {
  const [playing, setPlaying] = useState(false)
  return (
    <section id="for-builders" className="v6-feature v6-campaign">
      <header className="v6-feature-heading">
        <span>{say('For AI teams and data brokers', 'AI 기업과 데이터 중개사를 위한 안내')}</span>
        <h2>
          {say('Start a data', '필요한 데이터를')}{' '}
          <em>{say('collection campaign.', '직접 의뢰하세요.')}</em>
        </h2>
        <p>
          {say(
            'Describe what your model is missing. People who do that work can record it for you.',
            '모델에 부족한 경험이 무엇인지 알려주세요. 그 일을 해 본 사람들이 직접 기록해 보내드립니다.',
          )}
        </p>
        <div className="v6-campaign-actions">
          <PageLink to={campaignURL}>{say('Start a campaign', '캠페인 등록하기')}</PageLink>
          <button className="v6-watch-walk" onClick={() => setPlaying(true)}>
            <Play size={17} />
            {say('Watch the whole walkthrough', '전체 영상으로 보기')}
          </button>
        </div>
      </header>
      <Reel steps={campaign} />
      <div className="v6-campaign-end">
        <p>
          {say(
            'Both sides can check the payment on the blockchain, even outside Experloom. Tasks are paid in USDC, USDT or SOL.',
            '구매자와 참여자는 Experloom 밖에서도 블록체인 결제 기록을 확인할 수 있습니다. 과제 보상은 USDC, USDT 또는 SOL로 지급됩니다.',
          )}
        </p>
        <PageLink to={campaignURL}>
          {say('Open the campaign form', '캠페인 등록 화면 열기')}
        </PageLink>
      </div>
      {playing && <WalkthroughFilm onClose={() => setPlaying(false)} />}
    </section>
  )
}
