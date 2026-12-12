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
// pages without needing a color stored on the row itself.
const PERSON_COLORS = ['#FCA5A5', '#5EEAD4', '#FDE68A', '#67E8F9', '#C4B5FD', '#FDBA74']

export function personColor(index) {
  return PERSON_COLORS[index % PERSON_COLORS.length]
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
  if (!frequency) return 'One-time'
  if (frequency === 1) return 'Daily'
  if (frequency === 7) return 'Weekly'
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

export function isSameDay(a, b) {
  return a.toDateString() === b.toDateString()
}

export const STATUS_TONE_COLORS = {
  overdue: '#DC2626',
  due: '#D97706',
  fresh: '#16A34A',
  done: '#1F4D3A',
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
