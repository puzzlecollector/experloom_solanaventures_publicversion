// Only translate the project's known synthetic seed copy, not user-authored data.
import { readFile, writeFile } from 'node:fs/promises'
import { seedExperiences, seedRequests } from '../src/data.js'
const path = new URL('../src/i18n/live.ko.json', import.meta.url)
const live = JSON.parse(await readFile(path, 'utf8'))
const dictionary = Object.assign({}, ...await Promise.all(['ko','marketplace.ko','live.ko'].map(async name => JSON.parse(await readFile(new URL('../src/i18n/' + name + '.json', import.meta.url), 'utf8')))))
for (const item of seedExperiences) {
  const description = `A synthetic teaching episode: ${item.context} Includes actual downloadable JSON and an event trace.${item.id === 'road-009' ? ' Also includes a four-second programmatically drawn video, not real road footage.' : item.id === 'voice-011' ? ' The audio file is a calibration tone, not human speech.' : ''} No real participant data is included.`
  if (!dictionary[item.context]) throw new Error('Translate the seed context first: ' + item.id)
  live[description] = `합성 학습 예시입니다. ${dictionary[item.context]} 실제로 내려받을 수 있는 JSON과 사건 기록을 포함합니다.${item.id === 'road-009' ? ' 영상은 실제 도로 촬영물이 아닌, 프로그램으로 그린 4초짜리 시뮬레이션입니다.' : item.id === 'voice-011' ? ' 음원은 사람의 음성이 아닌 보정용 신호입니다.' : ''} 실제 참여자의 데이터는 포함하지 않습니다.`
  live[description.slice(0,90)] = '합성 예시 · ' + dictionary[item.context]
}
for (const item of seedRequests) {
  const description = `Fictional devnet brief for demonstrating the company-to-contributor workflow. ${item.description} This sample buyer is operated by the project; it is not evidence of external commercial demand.`
  if (!dictionary[item.description]) throw new Error('Translate the seed brief first: ' + item.id)
  live[description] = `기업과 기여자의 거래 과정을 시연하는 가상의 개발망 의뢰입니다. ${dictionary[item.description]} 이 예시 구매자는 프로젝트에서 운영하며, 실제 외부 기업의 구매 수요를 뜻하지 않습니다.`
}
await writeFile(path, JSON.stringify(live, null, 2) + '\n')
console.log('Translated all 11 synthetic descriptions, 11 card summaries and 7 sample briefs.')
