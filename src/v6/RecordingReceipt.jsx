import { useEffect, useState } from 'react'
import {
  AudioLines,
  Check,
  FileCheck2,
  Fingerprint,
  Link2,
  PencilLine,
  RotateCcw,
  Unlink2,
} from 'lucide-react'
import { say } from './media'

const original = ['I waited one beat to breathe.', '한 박자 기다렸다가 숨을 쉬었다.']
const revision = ['I waited two beats to breathe.', '두 박자 기다렸다가 숨을 쉬었다.']
// SHA-256 of the exact UTF-8 original note in each language.
const originalHash = [
  '72a0d50423cae56a76ec17c63546eedc1ad4f5fa9f431eb9aa8824d76774b0a9',
  'fa01fb9ad1e011fb45bcb8aa0f7beb41358115a81d0ac552a74cd0a16d02555e',
]
const explorer =
  'https://explorer.solana.com/tx/4bafg9TV4S7w1QbCj8x6kA8ei6eR9YXsRSERgqirmryFjsyjdosEXRxFiYP1Rf2uYcAqJ23z7Mi7VPG1Erw91X8w?cluster=devnet'
const shorten = (hash) => hash.slice(0, 8) + '…' + hash.slice(-6)

export default function RecordingReceipt() {
  const [edited, setEdited] = useState(false)
  const [result, setResult] = useState(null)
  const note = edited ? say(...revision) : say(...original)
  const baseline = say(...originalHash)
  useEffect(() => {
    let current = true
    const digest = async () => {
      try {
        const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(note))
        const hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join(
          '',
        )
        if (current) setResult({ note, hash })
      } catch {
        if (current) setResult({ note, hash: null })
      }
    }
    digest()
    return () => {
      current = false
    }
  }, [note])
  const hash = result?.note === note ? result.hash : undefined
  const matches = hash === baseline
  return (
    <aside className="v6-recording-proof" aria-labelledby="v6-recording-proof-title">
      <div className="v6-receipt-intro">
        <div className="v6-receipt-kicker">
          <Link2 size={18} />
          {say('What the blockchain keeps', '블록체인에 남는 것')}
        </div>
        <h3 id="v6-recording-proof-title">
          {say('Can you still check the original?', '나중에도 원본인지 확인할 수 있을까요?')}
        </h3>
        <p>
          {say(
            'A broadcast preserves a performance. A buyer also needs to know which version the artist agreed to share. Try changing one word in this example.',
            '방송은 공연을 남깁니다. 구매자에게는 가수가 어떤 버전을 허락했는지도 중요합니다. 아래 예시에서 단어 하나를 바꿔 보세요.',
          )}
        </p>
      </div>
      <div className="v6-receipt-demo">
        <div className="v6-receipt-duo">
          <div className="v6-receipt-note">
            <span>
              <AudioLines />
              {say('Singer’s note', '가수의 메모')}
            </span>
            <q>{note}</q>
            <code aria-label={say('Current fingerprint', '현재 지문')}>
              {hash ? shorten(hash) : '…'}
            </code>
          </div>
          <div className="v6-receipt-link" aria-hidden="true">
            {hash && !matches ? <Unlink2 /> : <Link2 />}
          </div>
          <div className="v6-receipt-stub">
            <span>
              <FileCheck2 />
              {say('Original receipt', '원본 영수증')}
            </span>
            <Fingerprint className="v6-receipt-print" />
            <code aria-label={say('Original fingerprint', '원본 지문')}>{shorten(baseline)}</code>
          </div>
        </div>
        <div className="v6-receipt-controls">
          <button
            type="button"
            className="v6-receipt-switch"
            aria-pressed={edited}
            onClick={() => setEdited(!edited)}
          >
            {edited ? <RotateCcw size={17} /> : <PencilLine size={17} />}
            {edited
              ? say('Restore original', '원문으로 되돌리기')
              : say('Change one word', '단어 하나 바꾸기')}
          </button>
          <output data-match={hash ? String(matches) : 'pending'}>
            {hash && (matches ? <Check size={18} /> : <Unlink2 size={18} />)}
            {hash === undefined
              ? say('Checking…', '확인 중…')
              : hash === null
                ? say('Fingerprint unavailable', '지문 확인 불가')
                : matches
                  ? say('Fingerprints match', '원본과 일치')
                  : say('Different fingerprint', '원본과 다른 지문')}
          </output>
        </div>
      </div>
      <footer>
        <p>
          {say(
            'This example checks a note on your device. In a sale, the encrypted recording stays on IPFS while it is pinned. A signed Solana payment records a fingerprint linking the sale to its terms and files.',
            '이 예시는 기기에서 메모의 지문을 비교합니다. 실제 판매에서는 암호화한 파일을 IPFS에 고정해 보관합니다. 솔라나에 서명해 남긴 결제 기록에는 거래 조건과 파일을 연결하는 지문이 담깁니다.',
          )}
        </p>
        <a href={explorer} target="_blank" rel="noreferrer">
          <FileCheck2 size={17} />
          {say('See a separate test purchase on Solana', '솔라나에서 별도 테스트 구매 영수증 보기')}
        </a>
      </footer>
    </aside>
  )
}
