# Luke 브랜치 — 진행 내용 정리 (2026-12-08)

`main`(devnet 마켓, 백엔드 에스크로, LIVD 토큰)을 기반으로, **온체인 Anchor 프로그램 + 다중 통화 결제 + 메인넷 운영 + Solana dApp Store 앱**까지 확장한 작업입니다.
부산 블록체인 해커톤 Track 02(Solana) 출품작입니다.

## 1. 지금 돌아가는 것

| 주소 | 네트워크 | 용도 |
|---|---|---|
| https://experloom.com | **Solana mainnet (beta)** | 실서비스. 실제 SOL·USDC·USDT |
| https://devnet.experloom.com | Solana devnet | 무료 데모. 테스트 토큰 받기, 샘플 데이터 (검색엔진 noindex) |
| Solana dApp Store | mainnet | Android 앱 `com.experloom.app` v1.0 — **심사 중** |

- 온체인 프로그램: `Ga5PYNfgJVZHaTpanoNoTTaThsecwhGhpHhisfJkuk6m` (devnet·mainnet 같은 주소)
- 메인넷 Config `ETT4spjEHhxRvDcyim56MaDomnbiqpyZWnULfBL1sxsW`: 수수료 10%, 과제 최소 마진 20%, 로열티 최대 10%
- 호스팅: AWS Lightsail(도쿄) · Node + SQLite · nginx · Let's Encrypt. Cloudflare Workers 경로(`functions/`, `wrangler.jsonc`)도 계속 호환됩니다.

## 2. 결제 모델

- **기업 과제(Task)**: USDC / USDT / SOL 중 선택. 예산은 **프로그램 금고(PDA)**에 잠기고, 승인되면 기여자에게 바로 지급, 남은 예산은 기업이 회수.
- **경험 자료(Experience)**: **SOL로만 판매**. 라이선스(연구/상업 학습/평가) 또는 소유권 구매. 크리에이터는 귀속·동의 권한과 재판매 로열티(≤10%)를 유지.
- **LIVD**: "Coming soon"으로만 표시(현재 결제에 사용하지 않음).
- **네트워크 수수료**: 서버 지갑이 대납(fee payer). 사용자는 지갑에서 서명만 합니다.

## 3. 디렉터리

| 경로 | 내용 |
|---|---|
| `backend/` | API. `program.mjs`(Anchor 명령 생성), `currency.mjs`(SOL/USDC/USDT), `network.mjs`(devnet/mainnet 전환), `emailauth.mjs`(이메일 로그인, devnet 전용) |
| `server/` | 자체 호스팅용 Node 서버(`node-server.mjs`), SQLite D1 호환 레이어(`runtime.mjs`), SEO/AEO 서버 렌더(`seo.mjs`) |
| `migrations/0005–0007` | 온체인 상태, 통화별 수익, 이메일 계정 |
| `solana-program/` | **Anchor 프로그램**(`programs/experloom/src/lib.rs`), 테스트 19개, `scripts/init-config.ts`, `rotate-admin.ts` |
| `dapp-android/` | **dApp Store 앱**: Capacitor 8 셸(experloom.com 로드) + 네이티브 MWA 플러그인(`MwaPlugin.kt`) |
| `scripts/e2e-program.mjs` | 백엔드 ↔ 실제 프로그램 E2E (`MAINNET_MODE=1`로 메인넷 설정 검증) |
| `scripts/seed-demo.mjs` | devnet 데모 데이터 (메인넷에서는 실행 거부 — 샘플은 실제 파일이 없음) |

## 4. 주요 변경 사항

### 온체인 프로그램 (`solana-program/`)
- 과제 에스크로(생성·예치·지급·환불), 경험 등록, 라이선스/소유권 구매, 재판매 로열티, 크리에이터 동의 관리, `approve_direct`, 관리자 대리 등록, **네이티브 SOL 경로** 추가.
- **보안 수정(메인넷 배포 전)**: `init_config`/`update_config`를 **프로그램 업그레이드 권한자만** 호출 가능하게 변경(ProgramData 검증). 배포 직후 제3자가 먼저 초기화해 금고를 가로채는 공격, 서버(핫) 키로 금고 주소를 바꾸는 것을 차단.
- 메인넷은 SBPF v3를 받지 않아 기본 아키텍처 + `opt-level = "z"`로 빌드(526,744 B). 테스트 19/19 통과.

### 메인넷 모드 (`backend/network.mjs`, `src/network.js`)
- `SOLANA_NETWORK=mainnet` + `MAINNET_ENABLED=true`일 때만 메인넷. genesis 해시로 RPC 네트워크 검증.
- 메인넷에서: 테스트 토큰 받기 비활성, **베타 한도**(자료 ≤ 20 SOL, 과제 예산 ≤ 2,000 USDC/USDT 또는 10 SOL), 경험 온체인 등록은 첫 구매 때(스팸 등록으로 수수료 지갑이 털리지 않게), 이메일 로그인 비활성(순수 지갑 로그인 — 비수탁 유지).
- 프런트: 지갑 체인 ID, MetaMask 스코프, Explorer 링크, 화면 문구가 네트워크에 맞게 자동 전환(`mainnetText`).

### 로그인 / 지갑
- Wallet Standard로 **모든 솔라나 지갑** 자동 감지(Phantom, Solflare, Backpack 등) + MetaMask(Solana), Android 브라우저용 Mobile Wallet Adapter.
- dApp Store 앱 안에서는 WebView가 MWA를 못 쓰므로 **네이티브 MWA 플러그인**(authorize / signMessage / signTransaction)을 Wallet Standard 지갑("Mobile Wallet")으로 노출 — `src/live/nativeWallet.js`.
- devnet: 이메일 6자리 코드 로그인(이메일마다 암호화된 임베디드 지갑), SMTP 또는 Resend.

### 화면 · SEO
- `/protocol` 재작성(결제 레일, FAQ), 홈 정산 예시를 SOL 기준으로 수정, 한국어 번역 보강.
- 글자 겹침, 짧은 화면 높이, 폰 헤더 넘침, 모바일 메뉴 대비 수정.
- 서버 측 SEO: 페이지별 title/description/OG/hreflang/canonical, JSON-LD(Organization, WebSite, WebApplication, Dataset, FAQPage), robots.txt(AI 크롤러 허용), sitemap.xml, llms.txt, manifest, 아이콘.
- 이용약관 / 개인정보처리방침을 메인넷 기준 실제 문서로 교체(운영 주체 LINKHASH CORP).

## 5. 검증

- Anchor 테스트 19/19 (업그레이드 권한 검사 포함, 업그레이더블 배포 상태로 실행).
- 백엔드 테스트 23 + 마켓 테스트 15 통과.
- `MAINNET_MODE=1` E2E: 메인넷 바이너리로 USDC/USDT/SOL 과제 전 과정 + SOL 라이선스/소유권 구매 통과, faucet 차단·예산 한도 확인.
- **실제 메인넷 시뮬레이션**: 앱 코드가 만든 USDC·SOL 과제 예치 트랜잭션을 배포된 프로그램에 `simulateTransaction` → 성공(전송하지 않음).

## 6. 실행 방법

```bash
npm ci && npx vite build
ENV_FILE=.dev.vars node server/node-server.mjs          # http://127.0.0.1:8788
# 메인넷 설정으로 로컬 검증(로컬 validator + 프로그램 필요)
MAINNET_MODE=1 REPO=$PWD node scripts/e2e-program.mjs
# 프로그램
cd solana-program && anchor build && anchor test
```

필요한 환경 변수 이름은 `server/runtime.mjs`의 `ENV_KEYS`를 참고하세요. **키·시드·RPC 키는 저장소에 없습니다**(서버 `.env.*`와 오프라인 백업에만 보관).

## 7. 남은 일

- dApp Store 심사 결과 대응. 앱 안 결제 서명은 실제 지갑 앱으로 한 번 더 확인할 것.
- 업그레이드 권한을 Squads 멀티시그로 이전.
- 메인넷 실제 자료 등록(현재 메인넷 마켓은 비어 있음), 이메일 로그인이 필요하면 비수탁 임베디드 지갑(Privy/Web3Auth) 검토.
