import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus, X } from 'lucide-react'
import Header from './Header.jsx'
import PullToRefresh from './PullToRefresh.jsx'
import QuickAddSheet from './QuickAddSheet.jsx'
import { useChoreData } from '../hooks/useChoreData.js'
import {
  CHORE_STATUS_COLORS,
  choreDueDate,
  choreStatus,
  compareChoresByUrgency,
  displayName,
  frequencyLabel,
  initials,
  isCompletedInCurrentCycle,
  isOpenTask,
  personColor,
  personTextColor,
  timeAgo,
} from '../lib/chores.js'
import '../styles/TasksPage.css'

const FILTERS = [
  { key: 'everyone', label: 'Everyone' },
  { key: 'mine', label: 'Mine' },
  { key: 'available', label: 'Up for grabs' },
]

const GROUPS = [
  { key: 'late', label: 'Late' },
  { key: 'thisWeek', label: 'This week' },
  { key: 'later', label: 'Later' },
  { key: 'done', label: 'Done recently' },
]

const RECENTLY_DONE_MS = 7 * 24 * 60 * 60 * 1000

function isDoneRecently(task, now) {
  if (!task.last_completed || !isCompletedInCurrentCycle(task)) return false
  const completedAt = new Date(task.last_completed).getTime()
  return completedAt <= now && now - completedAt <= RECENTLY_DONE_MS
}

function groupForChore(chore, now, endOfWeek) {
  if (isDoneRecently(chore, now)) return 'done'
  if (!isOpenTask(chore)) return null

  const status = choreStatus(chore)
  if (status.state === 'late') return 'late'

  const due = choreDueDate(chore)
  if (due && due <= endOfWeek) return 'thisWeek'
  return 'later'
}

function ChoreRow({ chore, members, room, now, onClaim, onComplete, onDelete, pending }) {
  const assigneeIndex = members.findIndex((member) => member.id === chore.assigned_to)
  const assignee = members[assigneeIndex]
  const creator = members.find((member) => member.id === chore.created_by)
  const status = choreStatus(chore)
  const completed = isDoneRecently(chore, now)

  return (
    <article className={`chores-row${completed ? ' chores-row-completed' : ''}`}>
      <Link to={`/chores/${chore.id}`} className="chores-row-link" aria-label={`View ${chore.name}`}>
        {assignee ? (
          <span
            className="chores-avatar"
            style={{ backgroundColor: personColor(assigneeIndex), color: personTextColor(assigneeIndex) }}
            aria-hidden="true"
          >
            {assignee.avatar && assignee.avatar !== '🙂' ? assignee.avatar : initials(assignee)}
          </span>
        ) : (
          <span className="chores-avatar chores-avatar-unassigned" aria-label="Unassigned" />
        )}
        <span className="chores-row-copy">
          <span className="chores-row-name">{chore.name}</span>
          <span className={`chores-row-due chores-due-${status.state}`}>
            {completed ? `Done ${timeAgo(chore.last_completed)}` : status.label}
          </span>
          <span className="chores-row-meta">
            {room && <>{room.name} · </>}
            {frequencyLabel(chore.frequency)}
            {chore.rotation?.length ? ' · takes turns' : ''}
            {creator ? ` · from ${displayName(creator)}` : ''}
          </span>
        </span>
      </Link>

      {isOpenTask(chore) && assignee ? (
        <button
          type="button"
          className="chores-complete-button"
          aria-label={`Mark ${chore.name} complete`}
          disabled={pending}
          onClick={() => onComplete(chore)}
        >
          <Check size={22} strokeWidth={2.5} />
        </button>
      ) : isOpenTask(chore) ? (
        <button
          type="button"
          className="chores-claim-button"
          disabled={pending}
          onClick={() => onClaim(chore)}
        >
          {pending ? 'Claiming…' : "I'll do it"}
        </button>
      ) : (
        <span className="chores-row-actions">
          <span className="chores-done-check" aria-label="Completed">
            <Check size={22} strokeWidth={2.5} />
          </span>
          <button
            type="button"
            className="chores-delete-button"
            aria-label={`Delete ${chore.name}`}
            disabled={pending}
            onClick={() => onDelete(chore)}
          >
            <X size={18} />
          </button>
        </span>
      )}
    </article>
  )
}

function TasksPage() {
  const {
    rooms,
    tasks,
    members,
    me,
    addRoom,
    addChore,
    claimChore,
    completeChore,
    deleteChore,
    refetch,
  } = useChoreData()
  const [filter, setFilter] = useState('everyone')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [pendingClaimIds, setPendingClaimIds] = useState([])
  const [errorMessage, setErrorMessage] = useState('')
  const [now] = useState(() => new Date())

  const weekEnd = new Date(now)
  weekEnd.setHours(23, 59, 59, 999)
  weekEnd.setDate(weekEnd.getDate() + (6 - weekEnd.getDay()))

  const matchingTasks = tasks.filter((task) => {
    if (filter === 'mine') return task.assigned_to === me.id
    if (filter === 'available') return !task.assigned_to && isOpenTask(task)
    return true
  })

  const groups = Object.fromEntries(GROUPS.map(({ key }) => [key, []]))
  for (const task of matchingTasks) {
    const group = groupForChore(task, now, weekEnd)
    if (group) groups[group].push(task)
  }

  groups.late.sort(compareChoresByUrgency)
  groups.thisWeek.sort(compareChoresByUrgency)
  groups.later.sort(compareChoresByUrgency)
  groups.done.sort((a, b) => new Date(b.last_completed) - new Date(a.last_completed))
  groups.done = groups.done.slice(0, 10)

  const filterCounts = {
    mine: tasks.filter((task) => task.assigned_to === me.id && isOpenTask(task)).length,
    available: tasks.filter((task) => !task.assigned_to && isOpenTask(task)).length,
  }

  async function handleClaim(chore) {
    setErrorMessage('')
    setPendingClaimIds((current) => [...current, chore.id])
    const { error } = await claimChore(chore)
    setPendingClaimIds((current) => current.filter((id) => id !== chore.id))
    if (error) setErrorMessage(`Couldn't claim "${chore.name}". Please try again.`)
  }

  async function handleComplete(chore) {
    setErrorMessage('')
    setPendingClaimIds((current) => [...current, chore.id])
    const { error } = await completeChore(chore)
    setPendingClaimIds((current) => current.filter((id) => id !== chore.id))
    if (error) setErrorMessage(`Couldn't complete "${chore.name}". Please try again.`)
  }

  async function handleDelete(chore) {
    if (!window.confirm(`Delete "${chore.name}"? This cannot be undone.`)) return
    setErrorMessage('')
    const { error } = await deleteChore(chore.id)
    if (error) setErrorMessage(`Couldn't delete "${chore.name}". Please try again.`)
  }

  function filterLabel(item) {
    if (item.key === 'mine') return `${item.label} ${filterCounts.mine}`
    if (item.key === 'available') return `${item.label} ${filterCounts.available}`
    return item.label
  }

  return (
    <PullToRefresh onRefresh={refetch}>
    <div className="chores-page">
      <Header
        className="chores-page-header"
        rightAction={(
          <button type="button" className="chores-add-button" onClick={() => setSheetOpen(true)} aria-label="Add chore">
            <Plus size={30} strokeWidth={2.25} />
          </button>
        )}
      />

      <div className="chores-filter" role="group" aria-label="Filter chores">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            id={`chores-filter-${item.key}`}
            type="button"
            aria-pressed={filter === item.key}
            className={`chores-filter-option${filter === item.key ? ' active' : ''}`}
            onClick={() => setFilter(item.key)}
          >
            {filterLabel(item)}
          </button>
        ))}
      </div>

      {errorMessage && <p className="chores-error" role="alert">{errorMessage}</p>}

      {GROUPS.map(({ key, label }) => {
        const groupTasks = groups[key]
        if (groupTasks.length === 0) return null

        return (
          <section className="chores-section" key={key} aria-labelledby={`chores-group-${key}`}>
            <h2 className="chores-section-title" id={`chores-group-${key}`}>
              {label} <span>{groupTasks.length}</span>
            </h2>
            <div className="chores-card">
              {groupTasks.map((chore) => (
                <ChoreRow
                  key={chore.id}
                  chore={chore}
                  members={members}
                  room={rooms.find((item) => item.id === chore.room_id)}
                  now={now}
                  pending={pendingClaimIds.includes(chore.id)}
                  onClaim={handleClaim}
                  onComplete={handleComplete}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </section>
        )
      })}

      {Object.values(groups).every((group) => group.length === 0) && (
        <p className="chores-empty">No chores to show here.</p>
      )}

      {sheetOpen && (
        <QuickAddSheet
          onClose={() => setSheetOpen(false)}
          initialChore={null}
          rooms={rooms}
          members={members}
          me={me}
          addRoom={addRoom}
          onSubmit={addChore}
        />
      )}
    </div>
    </PullToRefresh>
  )
}

export default TasksPage
