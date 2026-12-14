export const roomIcons = {
  'Kitchen': '🍽️',
  'Bathroom': '🛁',
  'Living Room': '🛋️',
  'Bedroom': '👔',
  'Laundry Room': '🧺',
  'Garage': '🚗',
}

// Cycled by a member's position in the household's member list, so each
// person keeps a consistent color across the dashboard, people, and stats
// pages without needing a color stored on the row itself. Paired text
// colors are a matching dark shade of the same hue, not plain black.
const PERSON_COLORS = ['#F4C7B8', '#BFE0D3', '#DCCDEB', '#FCA5A5', '#67E8F9', '#FDE68A']
const PERSON_TEXT_COLORS = ['#4A2A20', '#1F4436', '#3A3046', '#7C2D12', '#164E63', '#78350F']

export function personColor(index) {
  return PERSON_COLORS[index % PERSON_COLORS.length]
}

export function personTextColor(index) {
  return PERSON_TEXT_COLORS[index % PERSON_TEXT_COLORS.length]
}

// users.name may just be the email-local-part fallback set at signup
// (join_household/create_household) rather than a real display name - this
// is the one place that decision should be made, so the UI never shows a
// raw username or email directly.
export function displayName(member) {
  return member?.name?.trim() || 'Someone'
}

export function initials(member) {
  const name = member?.name?.trim()
  if (!name) return '?'
  const parts = name.split(/\s+/)
  const first = parts[0]?.[0] || ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toUpperCase()
}

export function plural(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

export const roomColors = {
  'Kitchen': '#DCFCE6',
  'Bathroom': '#DBEAFF',
  'Living Room': '#F3E8FE',
  'Bedroom': '#FEFAE4',
  'Laundry Room': '#FEE2E2',
  'Garage': '#F3E8FE',
}

export function startOfToday() {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

export function startOfWeek() {
  const date = startOfToday()
  date.setDate(date.getDate() - date.getDay())
  return date
}

export function endOfWeek() {
  const date = startOfWeek()
  date.setDate(date.getDate() + 6)
  return date
}

export function getDecayPercentage(lastCleanedDate, maxDays = 7) {
  const now = new Date()
  const lastCleaned = new Date(lastCleanedDate)
  const diffMs = Math.max(0, now - lastCleaned)
  const daysSinceCleaned = diffMs / (1000 * 60 * 60 * 24)
  return Math.round(Math.min((daysSinceCleaned / maxDays) * 100, 100))
}

export function timeAgo(date) {
  const now = new Date()
  const then = new Date(date)
  const diffMs = Math.max(0, now - then)
  const daysSince = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (daysSince === 0) return 'today'
  if (daysSince === 1) return '1 day ago'
  return `${daysSince} days ago`
}

// frequency is null/0 for a one-time task (scheduled via due_date), or a
// positive integer N meaning "repeat every N days" - same unit as
// rooms.decay_rate, so the two share the same mental model.
export function frequencyLabel(frequency) {
  if (!frequency) return 'One-off'
  if (frequency === 1) return 'Daily'
  if (frequency === 7) return 'Weekly'
  if (frequency === 30) return 'Monthly'
  return `Every ${frequency} days`
}

// Recurring tasks stay on the list forever - completing one just logs a
// completion timestamp, and it becomes "due" again once its cadence elapses.
export function isCompletedInCurrentCycle(task) {
  if (!task.last_completed) return false
  if (!task.frequency) return true
  const diffDays = (Date.now() - new Date(task.last_completed).getTime()) / (1000 * 60 * 60 * 24)
  return diffDays < task.frequency
}

export function isOverdue(task) {
  if (isCompletedInCurrentCycle(task)) return false
  if (!task.frequency) {
    return Boolean(task.due_date) && new Date(task.due_date) < startOfToday()
  }
  const reference = new Date(task.last_completed || task.created_at).getTime()
  const diffDays = (Date.now() - reference) / (1000 * 60 * 60 * 24)
  return diffDays > task.frequency
}

export function isOpenTask(task) {
  return !isCompletedInCurrentCycle(task)
}

// "Done" is only shown as a fresh confirmation for a little while after
// completion - `now` is passed in rather than read here so a render stays
// pure (no Date.now()/new Date() call inside component bodies).
export function isDoneRecently(chore, now, withinMs = 24 * 60 * 60 * 1000) {
  if (!chore.last_completed) return false
  return now - new Date(chore.last_completed) < withinMs
}

export function isSameDay(a, b) {
  return a.toDateString() === b.toDateString()
}

// Red means late, and nothing else; due soon/today is amber; fresh or just
// done is green. Matches STATUS_COLORS in ChoreDetails.jsx.
export const STATUS_TONE_COLORS = {
  overdue: 'var(--danger)',
  due: 'var(--accent-ink)',
  fresh: 'var(--primary)',
  done: 'var(--primary-dark)',
}

// Human-readable version of a room's decay state, for display in place of
// a raw percentage - tone drives both the text color and the "up next"
// room's priority ordering (overdue > due soon > fresh > just cleaned).
export function roomStatusInfo(room) {
  const lastCleaned = new Date(room.last_cleaned)
  const now = new Date()
  const daysSince = Math.floor(Math.max(0, now - lastCleaned) / (1000 * 60 * 60 * 24))
  const daysRemaining = room.decay_rate - daysSince

  if (daysSince === 0) return { label: 'Cleaned today', tone: 'done' }
  if (daysRemaining < 0) {
    const overdueBy = -daysRemaining
    return { label: `Overdue by ${overdueBy} day${overdueBy === 1 ? '' : 's'}`, tone: 'overdue' }
  }
  if (daysRemaining === 0) return { label: 'Due today', tone: 'due' }
  if (daysRemaining === 1) return { label: 'Due in 1 day', tone: 'due' }
  return { label: `Fresh, due in ${daysRemaining} days`, tone: 'fresh' }
}

// Same unit as frequencyLabel but phrased for a room's decay_rate rather
// than a task's repeat frequency (rooms don't have a "one-time" case).
export function roomCadenceLabel(decayRate) {
  if (decayRate === 1) return 'Daily'
  if (decayRate === 7) return 'Weekly'
  if (decayRate % 7 === 0) return `Every ${decayRate / 7} weeks`
  return `Every ${decayRate} days`
}

// A one-off chore's due date is due_date itself; a repeating chore's next
// due date is its last cycle's anchor (last_completed, or created_at before
// it's ever been done) plus its cadence.
export function choreDueDate(chore) {
  if (!chore.frequency) {
    return chore.due_date ? new Date(chore.due_date) : null
  }
  const anchor = new Date(chore.last_completed || chore.created_at)
  const due = new Date(anchor)
  due.setDate(due.getDate() + chore.frequency)
  return due
}

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function formatDueDay(date) {
  const diffDays = Math.round((date - startOfToday()) / (1000 * 60 * 60 * 24))
  if (diffDays === 1) return 'tomorrow'
  if (diffDays > 1 && diffDays < 7) return WEEKDAY_NAMES[date.getDay()]
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

// late | today | soon | later | done, plus a short human label for display.
export function choreStatus(chore) {
  if (isCompletedInCurrentCycle(chore)) {
    return { state: 'done', label: `Done ${timeAgo(chore.last_completed)}` }
  }

  const due = choreDueDate(chore)
  if (!due) return { state: 'later', label: 'No due date' }

  const diffDays = Math.round((due - startOfToday()) / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    const days = -diffDays
    return { state: 'late', label: `${days} day${days === 1 ? '' : 's'} late` }
  }
  if (diffDays === 0) return { state: 'today', label: 'Due today' }
  if (diffDays <= 2) return { state: 'soon', label: `Due ${formatDueDay(due)}` }
  return { state: 'later', label: `Due ${formatDueDay(due)}` }
}

// late | today | soon | later | done colors - red for late only, amber for
// due soon/today, green/grey for fresh or just done. "Red means late, and
// nothing else."
export const CHORE_STATUS_COLORS = {
  late: 'var(--danger)',
  today: 'var(--accent-ink)',
  soon: 'var(--accent-ink)',
  later: 'var(--ink-2)',
  done: 'var(--primary-dark)',
}

const CHORE_STATE_PRIORITY = { late: 0, today: 1, soon: 2, later: 3, done: 4 }

// Most urgent first: by status (late before today before soon...), then by
// due date within the same status. Shared by Home's chore lists and the
// Chores page's Late/This week/Later groups.
export function compareChoresByUrgency(a, b) {
  const sa = choreStatus(a)
  const sb = choreStatus(b)
  if (CHORE_STATE_PRIORITY[sa.state] !== CHORE_STATE_PRIORITY[sb.state]) {
    return CHORE_STATE_PRIORITY[sa.state] - CHORE_STATE_PRIORITY[sb.state]
  }
  const dueA = choreDueDate(a)
  const dueB = choreDueDate(b)
  if (!dueA && !dueB) return 0
  if (!dueA) return 1
  if (!dueB) return -1
  return dueA - dueB
}

// Turns a notifications row into display text - currently only
// 'turn_passed' (from skip_turn) exists, so this is the one case.
export function notificationMessage(notification, { members, tasks }) {
  const actor = members.find((member) => member.id === notification.actor_id)
  const task = tasks.find((item) => item.id === notification.task_id)
  const taskName = task ? `"${task.name}"` : 'a chore'
  if (notification.type === 'turn_passed') {
    return `${displayName(actor)} skipped their turn on ${taskName} - it's your turn now.`
  }
  return `${displayName(actor)} updated ${taskName}.`
}

const ROOM_KEYWORDS = {
  Kitchen: ['cupboard', 'dish', 'fridge', 'counter', 'kitchen', 'oven', 'sink', 'stove'],
  Bathroom: ['shower', 'toilet', 'bathroom', 'tub', 'bath'],
  Bedroom: ['sheets', 'bed', 'bedroom', 'wardrobe', 'closet'],
  'Laundry Room': ['washing', 'laundry', 'clothes', 'dryer'],
  'Living Room': ['living room', 'sofa', 'couch', 'lounge'],
  Garage: ['garage', 'car'],
}

// Matches a typed chore name against common household vocabulary, then
// against the rooms this household actually has - lets the quick-add box
// pre-fill a sensible room instead of leaving every chore roomless.
export function guessRoom(name, rooms) {
  const lower = name.toLowerCase()
  for (const [roomName, keywords] of Object.entries(ROOM_KEYWORDS)) {
    if (keywords.some((keyword) => lower.includes(keyword))) {
      const match = rooms.find((room) => room.name === roomName)
      if (match) return match
    }
  }
  return null
}

// A room's freshness is driven by its REPEATING chores specifically -
// one-off chores don't represent an ongoing cleaning cadence for the room.
// `percent` drives the progress bar: 100 = just done, 0 = at/past due,
// taken from whichever repeating chore is closest to (or past) due.
export function roomFreshness(room, chores) {
  const repeating = chores.filter((chore) => chore.room_id === room.id && chore.frequency)
  if (repeating.length === 0) return { state: 'none', label: 'No chores yet', percent: 0 }

  let state = 'fresh'
  let minRatio = 1

  for (const chore of repeating) {
    const due = choreDueDate(chore)
    if (!due) continue
    const diffDays = (due - new Date()) / (1000 * 60 * 60 * 24)
    const ratio = diffDays / chore.frequency
    if (ratio < minRatio) minRatio = ratio
    if (diffDays < 0) state = 'overdue'
    else if (diffDays <= chore.frequency / 3 && state !== 'overdue') state = 'soon'
  }

  const percent = Math.round(Math.max(0, Math.min(1, minRatio)) * 100)
  const label = state === 'overdue' ? 'Overdue' : state === 'soon' ? 'Soon' : 'Fresh'
  return { state, label, percent }
}
