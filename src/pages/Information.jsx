import { tr } from '../locale'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Fingerprint,
  Layers,
  ShieldCheck,
  LockKeyhole,
  Users,
  FileCheck2,
} from 'lucide-react'
import { Button, Eyebrow, EmptyState } from '../components'

const content = {
  about: {
    eyebrow: 'THE IDEA BEHIND EXPERLOOM',
    title: (
      <>
        {tr('Intelligence has')}
        <br />
        <em>{tr('a human beginning.')}</em>
      </>
    ),
    intro:
      'People create useful knowledge every day. Experloom is a working name for the Common Intelligence vision: an exchange where people can license that knowledge and experience to the teams building AI.',
    sections: [
      [
        'The knowledge that never became a textbook.',
        'A professional’s judgment. A developer’s workaround. A craftsperson’s correction. A person explaining why a familiar street feels different at night. These are sources of useful context that can be difficult to capture in generic training material.',
      ],
      [
        'A direct relationship with the source.',
        'Contributors share knowledge with context and choose its permitted uses. Buyers purchase the relevant rights with LIVD on Solana devnet. The seller receives the full listed price; this release charges no platform fee.',
      ],
      [
        'Why a shared protocol?',
        'The intended decentralized layer lets independent contributors, marketplaces, and AI teams use shared contribution references, license records, and payment agreements. Portable records and open interfaces can reduce dependence on a single marketplace operator. Smart contracts could settle agreed payments and splits.',
      ],
      [
        'What the ledger cannot do.',
        'A hash cannot establish legal ownership or informed consent by itself. A payment contract cannot automatically detect every use of data after a buyer exports it. Rights review, access controls, disputes, and enforceable agreements remain necessary. Private source files should stay off-chain.',
      ],
      [
        'A platform and a research question.',
        'The Experience Model direction studies the relationship between context, an individual’s state, actions, and outcomes. Experloom could support that research and other teams working on robotics, tool use, professional knowledge, and human-centered systems. The platform does not depend on claiming that a model has feelings.',
      ],
      [
        'What exists in this preview.',
        'Experloom runs on Solana with wallet sign-in, an on-chain program for task escrow, licenses, ownership and royalties, and encrypted IPFS files. Experiences sell in SOL; company tasks pay in USDC, USDT or SOL. The Experience Model lab remains an illustrative research interface, not a deployed trained model.',
      ],
    ],
  },
  privacy: {
    eyebrow: 'PRIVACY POLICY · EFFECTIVE 8 DECEMBER 2026',
    title: (
      <>
        {tr('Your perspective.')}
        <br />
        <em>{tr('Your boundaries.')}</em>
      </>
    ),
    intro:
      'This policy explains what Experloom (experloom.com, devnet.experloom.com and the Experloom Android app), operated by LINKHASH CORP, collects, why, and the choices you have. Experloom is non-custodial: we never hold your wallet’s private keys or your funds.',
    sections: [
      [
        'What we collect.',
        'Your public Solana wallet address and the profile details you choose to add; listings, task briefs, submissions and the license records and receipts they create; encrypted files you upload; and basic request logs (IP address, browser type, time) used for security and rate limiting. If you sign in by email on the devnet demo, we store your email address and an encrypted demo wallet for it. We do not collect government IDs, card numbers or bank details.',
      ],
      [
        'What is public by design.',
        'Payments, ownership records, licenses and creator consent are recorded on the Solana blockchain and can be read by anyone, permanently. Uploaded files are encrypted before they are pinned to public IPFS; only wallets that hold a valid license or ownership can obtain the decryption through Experloom. Titles, descriptions, prices and sample previews of listings are public.',
      ],
      [
        'How we use it.',
        'To run the marketplace: authenticate your wallet, show your listings and tasks, verify payments on Solana, grant file access after a finalized payment, prevent abuse, and answer support requests. We do not sell personal data and we do not use your uploads to train models of our own. The website does not run third-party advertising or cross-site tracking cookies; one HttpOnly cookie keeps you signed in.',
      ],
      [
        'Service providers.',
        'Amazon Web Services (Tokyo) hosts the application and database. Helius and public Solana RPC nodes relay blockchain requests. Pinata pins encrypted files to IPFS. An email provider delivers sign-in codes on the devnet demo. Each processes data only to provide its service and under its own policy.',
      ],
      [
        'Your choices and rights.',
        'You can edit your profile, pause or remove a listing, and disconnect your wallet at any time. You may ask us to delete the off-chain records linked to your wallet or email; we will do so unless we must keep them to meet legal obligations or to honour licenses already purchased. Records written to the blockchain and copies already obtained by licensed buyers cannot be erased by us. Depending on where you live (for example under the GDPR or Korea’s PIPA) you may also have rights of access, correction and objection.',
      ],
      [
        'Retention, security and contact.',
        'We keep account records while your account is active and for up to 5 years afterwards for legal and dispute purposes; request logs are kept for up to 90 days. Files are encrypted with AES-256-GCM and transport is protected by TLS. Experloom is not intended for children under 14. For privacy requests or questions contact {CONTACT}. We will post changes to this policy on this page.',
      ],
    ],
  },
  terms: {
    eyebrow: 'TERMS OF USE · EFFECTIVE 8 DECEMBER 2026',
    title: (
      <>
        {tr('Useful knowledge.')}
        <br />
        <em>{tr('Clear permission.')}</em>
      </>
    ),
    intro:
      'These terms govern your use of Experloom, a marketplace for human-origin experience data operated by LINKHASH CORP (Delaware, USA). By connecting a wallet or using the service you agree to them. The mainnet service is in beta; the devnet demo uses test tokens with no monetary value.',
    sections: [
      [
        'The service.',
        'Experloom lets creators list experience data, companies fund paid data tasks, and buyers acquire licenses or ownership. Settlement runs through the Experloom program on Solana (program Ga5PYNfgJVZHaTpanoNoTTaThsecwhGhpHhisfJkuk6m). Experloom is non-custodial: you sign every payment in your own wallet, and task budgets are held by the on-chain program, not by us. Experloom pays the network fee for transactions it relays.',
      ],
      [
        'Payments, fees and finality.',
        'Experiences are priced in SOL; tasks are funded in USDC, USDT or SOL. The platform fee is 10% of each sale or license, and creators may set a resale royalty of up to 10%. Task budgets include the reward paid to contributors plus the platform margin shown before you fund. Blockchain transactions are final and cannot be reversed by Experloom. During the beta, prices and task budgets are capped. You are responsible for any taxes that apply to you.',
      ],
      [
        'What you may upload.',
        'Upload only material you created or have the right to license, with the consent of any identifiable person in it. Do not upload unlawful content, personal data of others without a lawful basis, medical or financial records of third parties, malware, or material that infringes intellectual-property or privacy rights. You keep ownership of what you upload until you sell ownership; you grant Experloom the limited rights needed to store, encrypt, preview and deliver it to licensed buyers.',
      ],
      [
        'Licenses and ownership.',
        'Research, commercial-training and evaluation licenses are non-exclusive and non-transferable rights for the named buyer within the stated scope; raw-data redistribution or resale is not permitted unless you own the asset. An ownership purchase transfers the current-owner record and future sale proceeds; the creator keeps attribution, consent control and any royalty, and existing licenses remain valid. On-chain records prove a transaction, not copyright or the truth of a contribution.',
      ],
      [
        'Tasks and submissions.',
        'Companies describe acceptance criteria before funding. A contributor is paid when the company approves a submission; unused budget can be reclaimed by the company when the task closes. Uploading alone does not earn a reward. Submissions that do not meet the criteria may be declined.',
      ],
      [
        'Prohibited conduct.',
        'Do not use Experloom for fraud, money laundering, sanctions evasion, market manipulation, spam listings or attempts to drain sponsored fees, to interfere with the service or the program, or to impersonate others. We may remove listings, limit features or block access for accounts that break these terms or the law.',
      ],
      [
        'Disclaimers and liability.',
        'The service is provided “as is” during the beta. Smart contracts, wallets, RPC providers and blockchains can fail; you use them at your own risk. To the extent permitted by law, LINKHASH CORP is not liable for indirect or consequential losses, lost profits or lost data, and its total liability is limited to the platform fees you paid in the 12 months before the claim. Nothing here is investment, legal or tax advice.',
      ],
      [
        'Changes and contact.',
        'We may update these terms; the effective date above will change and continued use means acceptance. These terms are governed by the laws of the State of Delaware, USA, without prejudice to mandatory consumer protections where you live. Questions or notices: {CONTACT}.',
      ],
    ],
  },
}

export const LEGAL_CONTACT = 'lukkiezzang@gmail.com'

export default function Information({ type }) {
  if (!content[type])
    return (
      <div className="app-page">
        <div className="page-container">
          <EmptyState
            title={tr('A path we haven’t taken yet.')}
            text="That page isn’t part of this exchange. There’s plenty to discover from here."
          >
            <Button to="/" arrow>
              {tr('Back to the beginning')}
            </Button>
            <Button to="/explore" variant="dark-outline">
              {tr('Explore experiences')}
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  const page = content[type]
  return (
    <div className="app-page information-page">
      <div className="page-container">
        <div className="page-breadcrumb">
          <Link to="/">{tr('Experloom')}</Link>
          <span>{tr('/')}</span>
          <span>
            {tr(
              type === 'about'
                ? 'Our idea'
                : type === 'privacy'
                  ? 'Privacy policy'
                  : 'Terms of use',
            )}
          </span>
        </div>
        <div className="information-heading">
          <Eyebrow>{tr(page.eyebrow)}</Eyebrow>
          <h1>{tr(page.title)}</h1>
          <p>{tr(page.intro)}</p>
        </div>
        <div className="information-layout">
          <nav aria-label={tr('On this page')}>
            {page.sections.map(([heading], index) => (
              <a key={heading} href={`#principle-${index}`}>
                <span>
                  {tr('0')}
                  {tr(index + 1)}
                </span>
                {tr(heading)}
              </a>
            ))}
          </nav>
          <div>
            {page.sections.map(([heading, text], index) => (
              <section id={`principle-${index}`} key={heading}>
                <Eyebrow>
                  {tr('0')}
                  {tr(index + 1)}
                </Eyebrow>
                <h2>{tr(heading)}</h2>
                <p>{tr(text).replace('{CONTACT}', LEGAL_CONTACT)}</p>
              </section>
            ))}
          </div>
        </div>
        <div className="information-cta">
          <Fingerprint size={36} strokeWidth={1.2} />
          <div>
            <h2>{tr('A human source. A shared possibility.')}</h2>
            <p>{tr('Start with a real experience and see where it can go.')}</p>
          </div>
          <Button to="/contribute" variant="dark" arrow>
            {tr('Share an experience')}
          </Button>
        </div>
      </div>
    </div>
  )
}
