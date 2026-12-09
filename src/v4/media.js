// A listing keeps its own film across the gallery and detail page. Other story
// sections use separate edits, with exclusive source clips recorded in the plan.
const experienceFilms = {
  'craft-001': 'v4-detail-craft',
  'city-002': 'v4-detail-city',
  'api-003': 'v4-detail-software',
  'robot-004': 'v4-detail-robot',
  'human-005': 'v4-perspective',
  'kitchen-006': 'v4-detail-kitchen',
  'professional-007': 'v4-expertise',
  'wearable-008': 'v4-wearable',
  'road-009': 'v4-driving',
  'task-010': 'v4-tasks',
  'voice-011': 'v4-voices',
}

export const experienceFilm = (id) => experienceFilms[id] || 'v4-contribute'
