import { tr } from '../locale'
import { Link } from 'react-router-dom'
import { MAINNET } from '../network'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  Check,
  CheckCheck,
  Database,
  FileKey2,
  Fingerprint,
  HardDrive,
  LockKeyhole,
  Wallet,
  Download,
  ShieldCheck,
} from 'lucide-react'
import {
  Scene,
  PageFilm,
  IndexLabel,
  ChapterRail,
  MobileChapters,
  Reveal,
  Film,
  HashArt,
  range,
  mix,
} from '../story'
import { Settlement } from './Home'
import { Accordion, useUI } from '../components'
import { useStore } from '../store'

function OwnershipTransfer() {
  return (
    <Scene
      id="ownership-path"
      name="A SOL purchase transfers knowledge ownership"
      className="registry-scene"
      travel={230}
    >
      {({ progress, seek, manual, resume }) => {
        const bought = progress > 0.46
        const access = progress > 0.75
        return (
          <>
            <div className="scene-topline">
              <IndexLabel number="01">{tr('THE KNOWLEDGE CHANGES HANDS')}</IndexLabel>
              <span>{tr('PAYMENT + REGISTRY + CONTENT')}</span>
            </div>
            <div className="registry-heading">
              <h2>
                {tr('Your SOL moves.')}
                <br />
                <span>{tr('Ownership moves with it.')}</span>
              </h2>
              <p>
                {tr(
                  'One Solana transaction pays the seller, the creator royalty and the 10% platform fee, and updates the on-chain owner. The asset keeps its original human source attached.',
                )}
              </p>
            </div>
            <MobileChapters
              labels={['Human source', 'Pay SOL', 'New owner', 'IPFS access']}
              descriptions={[
                'The contributor owns the defined asset rights before the exchange.',
                'The buyer signs one transaction; the Experloom program enforces the listed price and royalty.',
                'The program records the buyer as owner on-chain and preserves the original creator.',
                'The buyer can retrieve the agreed knowledge package. A public content reference alone does not unlock it.',
              ]}
              progress={progress}
              seek={seek}
              manual={manual}
              resume={resume}
              label="Explore ownership transfer"
            />
            <div className="registry-stage">
              <div className={`registry-person ${!bought ? 'current-holder' : ''}`}>
                <img src="/media/story/human.webp" alt={tr('')} />
                <span>{tr('THE CONTRIBUTOR')}</span>
                <strong>{tr('Original human source')}</strong>
                <small>{tr('Creator wallet')}</small>
                <div>
                  {tr(
                    bought ? (
                      <>
                        <Check size={13} />
                        {tr(' PAYMENT RECEIVED')}
                      </>
                    ) : (
                      <>
                        <Fingerprint size={13} />
                        {tr(' CURRENT OWNER')}
                      </>
                    ),
                  )}
                </div>
              </div>
              <div className="registry-record">
                <div className="registry-record-header">
                  <Database size={15} />
                  <span>{tr('EXPERLOOM PROGRAM · ON-CHAIN RECORD')}</span>
                  <i />
                </div>
                <div className="registry-asset-id">
                  <span>{tr('KNOWLEDGE ASSET')}</span>
                  <strong>{tr('KNO—00412')}</strong>
                  <HashArt seed={3} size={11} />
                </div>
                <dl>
                  <div>
                    <dt>{tr('Original source')}</dt>
                    <dd>{tr('Human contributor')}</dd>
                  </div>
                  <div className={bought ? 'changed' : ''}>
                    <dt>{tr('Current owner')}</dt>
                    <dd>{tr(bought ? 'AI buyer ↗' : 'Human contributor')}</dd>
                  </div>
                  <div>
                    <dt>{tr('Content')}</dt>
                    <dd>{tr('Encrypted on IPFS')}</dd>
                  </div>
                  <div>
                    <dt>{tr('Payment')}</dt>
                    <dd>{tr('1.2 SOL · one transaction')}</dd>
                  </div>
                  <div>
                    <dt>{tr('Rights')}</dt>
                    <dd>{tr('As defined in the sale')}</dd>
                  </div>
                </dl>
                <div className={`registry-file ${access ? 'unlocked' : ''}`}>
                  {tr(access ? <FileKey2 size={23} /> : <LockKeyhole size={23} />)}
                  <span>
                    {tr(access ? 'ACCESS GRANTED TO THE BUYER' : 'CONTENT ACCESS LOCKED')}
                    <small>
                      {tr(
                        access
                          ? 'Retrieve the agreed knowledge package.'
                          : 'The public content reference is not the decryption key.',
                      )}
                    </small>
                  </span>
                  {tr(access && <CheckCheck size={17} />)}
                </div>
              </div>
              <div className={`registry-person buyer-record ${bought ? 'current-holder' : ''}`}>
                <div className="registry-buyer-art">
                  <span>{tr('AI')}</span>
                  <i />
                  <i />
                  <i />
                </div>
                <span>{tr('THE BUYER')}</span>
                <strong>{tr('New knowledge owner')}</strong>
                <small>{tr('Buyer wallet')}</small>
                <div>
                  {tr(
                    bought ? (
                      <>
                        <Fingerprint size={13} />
                        {tr(' OWNERSHIP RECORDED')}
                      </>
                    ) : (
                      <>
                        <Wallet size={13} />
                        {tr(' READY TO PURCHASE')}
                      </>
                    ),
                  )}
                </div>
              </div>
              <div
                className="registry-transfer-arrow"
                style={{ '--transfer': range(progress, 0.25, 0.65) }}
              >
                <span>{tr('SOL PAYMENT')}</span>
                <ArrowRight size={20} />
                <span>{tr('OWNERSHIP TRANSFER')}</span>
              </div>
            </div>
            <ChapterRail
              labels={[
                'The human owns the asset',
                'The buyer pays SOL',
                'The program changes owner',
                'IPFS content becomes accessible',
              ]}
              progress={progress}
              onJump={seek}
            />
          </>
        )
      }}
    </Scene>
  )
}

function StorageScene() {
  return (
    <Scene
      id="ipfs-content"
      name="IPFS content and blockchain ownership"
      className="storage-scene"
      travel={200}
    >
      {({ progress, seek }) => (
        <>
          <div className="scene-topline">
            <IndexLabel number="03" light>
              {tr('THE CONTENT HAS A HOME')}
            </IndexLabel>
            <span>{tr('INTERPLANETARY FILE SYSTEM')}</span>
          </div>
          <div className="storage-heading">
            <h2>
              {tr('IPFS holds the knowledge.')}
              <br />
              <span>{tr('The chain records who owns it.')}</span>
            </h2>
            <p>
              {tr('Large files belong in content-addressed storage.')}
              <br />
              {tr('Ownership, escrow and payment belong on Solana.')}
            </p>
          </div>
          <div className="storage-layers">
            {[
              {
                n: '01',
                label: 'THE CONTENT',
                title: 'Encrypted knowledge.',
                subtitle: 'Text. Video. Audio. Actions. Context.',
                icon: HardDrive,
                tag: 'IPFS / CONTENT IDENTIFIER',
                rows: ['experience.mp4', 'knowledge.json', 'action_trace.csv'],
              },
              {
                n: '02',
                label: 'THE OWNERSHIP',
                title: 'A portable record.',
                subtitle: 'Source. Owner. Rights. Transfer history.',
                icon: Database,
                tag: 'EXPERLOOM SOLANA PROGRAM',
                rows: ['original_source', 'current_owner', 'content_reference'],
              },
              {
                n: '03',
                label: 'THE EXCHANGE',
                title: 'Value, returned.',
                subtitle: 'Escrowed tasks. Direct sales. Automatic royalties.',
                icon: Wallet,
                tag: 'SOL · USDC · USDT',
                rows: [
                  'escrow the task budget',
                  'pay contributor + royalty',
                  'release content access',
                ],
              },
            ].map((item, index) => (
              <div
                className={`storage-layer ${progress > index * 0.26 ? 'layer-active' : ''}`}
                key={item.n}
                style={{
                  transform: `translateY(${mix(45, 0, range(progress, index * 0.18, index * 0.18 + 0.3))}px)`,
                }}
              >
                <span className="storage-number">{tr(item.n)}</span>
                <item.icon size={31} strokeWidth={1.2} />
                <span className="storage-label">{tr(item.label)}</span>
                <h3>{tr(item.title)}</h3>
                <p>{tr(item.subtitle)}</p>
                <div className="storage-file-list">
                  {item.rows.map((row) => (
                    <span key={row}>
                      <i />
                      {tr(row)}
                      <Check size={11} />
                    </span>
                  ))}
                </div>
                <div className="storage-standard">{tr(item.tag)}</div>
              </div>
            ))}
          </div>
          <div className="storage-bottom">
            <LockKeyhole size={15} />
            <span>{tr('ENCRYPTED FILES. CONTROLLED ACCESS. A VERIFIABLE CONTENT REFERENCE.')}</span>
            <span>{tr('PROTOCOL VISION / DEVNET IMPLEMENTATION')}</span>
          </div>
        </>
      )}
    </Scene>
  )
}

function TokenSection() {
  const { config } = useStore()
  const program = config?.program?.id
  return (
    <section className="token-section">
      <Reveal className="token-section-copy">
        <IndexLabel number="04">{tr('PAYMENT RAILS')}</IndexLabel>
        <h2>
          {tr('Three currencies. ')}
          <span>{tr('One program.')}</span>
        </h2>
        <p>
          {tr(
            'Companies fund tasks in USDC, USDT or SOL — their choice. Experience sales settle in SOL. The platform pays every network fee, so contributors never need SOL just to use Experloom.',
          )}
        </p>
        <div className="token-use-lines">
          <span>
            <b>{tr('01')}</b>
            {tr('Task budgets are locked in on-chain escrow before anyone works.')}
          </span>
          <span>
            <b>{tr('02')}</b>
            {tr('Approved work is paid automatically from escrow.')}
          </span>
          <span>
            <b>{tr('03')}</b>
            {tr('Every resale pays the original creator a royalty.')}
          </span>
        </div>
        <Link className="story-button ink-button" to="/requests">
          {tr('Find paid tasks')}
          <ArrowUpRight size={19} />
        </Link>
        {program && (
          <a
            className="story-text-link dark-link"
            href={`https://explorer.solana.com/address/${program}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
          >
            {tr('Verify the Experloom program')}
            <ArrowUpRight size={17} />
          </a>
        )}
      </Reveal>
      <Reveal className="token-spec">
        <div className="token-symbol-art">
          <span aria-hidden="true">{tr('◎')}</span>
          <div>{tr('SOL')}</div>
          <small>{tr('EXPERLOOM / HUMAN DATA EXCHANGE')}</small>
        </div>
        <dl>
          <div>
            <dt>{tr('TASK PAYMENTS')}</dt>
            <dd>{tr('USDC · USDT · SOL')}</dd>
          </div>
          <div>
            <dt>{tr('EXPERIENCE SALES')}</dt>
            <dd>{tr('SOL')}</dd>
          </div>
          <div>
            <dt>{tr('PLATFORM FEE')}</dt>
            <dd>{tr('10%')}</dd>
          </div>
          <div>
            <dt>{tr('CREATOR ROYALTY')}</dt>
            <dd>{tr('Up to 10%, set by the creator')}</dd>
          </div>
          <div>
            <dt>{tr('NETWORK FEES')}</dt>
            <dd>{tr('Sponsored by Experloom')}</dd>
          </div>
          <div>
            <dt>{tr('LIVED (LIVD) TOKEN')}</dt>
            <dd>{tr('Coming soon')}</dd>
          </div>
          <div>
            <dt>{tr('CURRENT STATUS')}</dt>
            <dd>{tr(MAINNET ? 'Live on Solana mainnet (beta)' : 'Live on Solana devnet')}</dd>
          </div>
        </dl>
      </Reveal>
    </section>
  )
}

const questions = [
  [
    'What does the Experloom program do?',
    'It is a Solana program that holds company task budgets in escrow, pays approved contributors, records who created and who owns each experience, issues licenses (view, commercial, AI training) and splits every sale between seller, creator royalty and the 10% platform fee — all in one transaction.',
  ],
  [
    'Which currencies can I use?',
    'Companies choose USDC, USDT or SOL when they post a task, and contributors are paid in that currency. Experiences are priced and sold in SOL. Lived (LIVD) is planned and shown as coming soon.',
  ],
  [
    'Do I need SOL for network fees?',
    'No. Experloom sponsors the network fee on every transaction. You only sign; your wallet keeps its private keys.',
  ],
  [
    'Is content on IPFS automatically private?',
    'No. Files are encrypted with AES-256-GCM before they are pinned to public IPFS. A download is decrypted only for a signed-in wallet whose on-chain ownership or license allows it. Authorized buyers can keep copies they download.',
  ],
  [
    'Does the blockchain prove that someone legally owns the original knowledge?',
    'It records the creator, the agreement and the transfer history. It cannot by itself establish authorship, copyright or consent. Those require evidence, contributor agreements and review.',
  ],
  [
    'What works in this devnet release?',
    'Sign in with any Solana wallet or a test account, get free test USDC, USDT and SOL, publish an encrypted contribution, buy or license experiences, fund a company task, submit work, approve it and see the payout on Solana Explorer. Test tokens have no monetary value; mainnet follows a security review.',
  ],
]
export default function Protocol() {
  return (
    <div className="protocol-page">
      <PageFilm
        eyebrow="THE EXPERLOOM PROGRAM / SOLANA + IPFS"
        title={
          <>
            {tr('Own the knowledge.')}
            <br />
            <span>{tr('Move the value.')}</span>
          </>
        }
        description="An on-chain program for human data: task escrow, ownership, licenses and royalties on Solana, with encrypted files on IPFS."
        film="v4-protocol"
        target="#ownership-path"
        action="Follow an ownership transfer"
      />
      <OwnershipTransfer />
      <Settlement standalone />
      <StorageScene />
      <TokenSection />
      <section className="story-faq">
        <Reveal>
          <IndexLabel number="?">{tr('HOW THE PIECES FIT')}</IndexLabel>
          <h2>
            {tr('Clear mechanics.')}
            <br />
            {tr('Clear ownership.')}
          </h2>
          <div className="protocol-source-links">
            <a href="https://solana.com/docs/core/programs" target="_blank" rel="noreferrer">
              {tr('Solana programs')}
              <ArrowUpRight size={13} />
            </a>
            <a
              href="https://docs.ipfs.tech/concepts/content-addressing/"
              target="_blank"
              rel="noreferrer"
            >
              {tr('IPFS content addressing')}
              <ArrowUpRight size={13} />
            </a>
          </div>
        </Reveal>
        <Accordion items={questions} />
      </section>
      <section className="protocol-final">
        <IndexLabel number="↗" light>
          {tr('FROM A HUMAN SOURCE. TO A SHARED FUTURE.')}
        </IndexLabel>
        <h2>
          {tr('The knowledge is yours.')}
          <br />
          <span>{tr('So is the next move.')}</span>
        </h2>
        <Link className="story-button" to="/contribute">
          {tr('Create a knowledge asset')}
          <ArrowUpRight size={18} />
        </Link>
      </section>
    </div>
  )
}
