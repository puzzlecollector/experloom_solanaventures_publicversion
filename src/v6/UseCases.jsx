import { Link } from 'react-router-dom'
import { Possibilities, Action } from './Home'
import { StoryLinks } from './FeatureStories'
import { say } from './media'

export default function UseCases() {
  return (
    <div className="v6-home">
      <Possibilities standalone />
      <StoryLinks fromAnotherPage />
      <section className="v6-section v6-usecase-end">
        <h2>
          {say('Something you do.', '당신이 하는 일.')}
          <br />
          <em>{say('Something AI can learn.', 'AI에게는 새로운 배움.')}</em>
        </h2>
        <p>
          {say(
            'See a brief that fits you, or make your own experience available.',
            '내게 맞는 요청을 찾거나, 나만의 경험을 등록하세요.',
          )}
        </p>
        <div className="v6-actions">
          <Action to="/requests">{say('Find paid tasks', '보상받는 작업 찾기')}</Action>
          <Action to="/contribute">{say('Offer an experience', '내 경험 등록하기')}</Action>
        </div>
        <Link className="v6-text-link" to="/">
          {say('Back to the human story', '사람의 경험 이야기로 돌아가기')} →
        </Link>
      </section>
    </div>
  )
}
