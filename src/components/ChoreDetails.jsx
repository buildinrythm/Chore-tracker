import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, MoreHorizontal, Repeat2 } from 'lucide-react'
import QuickAddSheet from './QuickAddSheet.jsx'
import { useChoreData } from '../hooks/useChoreData.js'
import {
  CHORE_STATUS_COLORS,
  choreStatus,
  displayName,
  frequencyLabel,
  initials,
  isOpenTask,
  personColor,
  personTextColor,
  roomIcons,
} from '../lib/chores.js'
import '../styles/ChoreDetails.css'

function formatHistoryDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function repeatDescription(frequency) {
  if (frequency === 1) return 'Every day'
  if (frequency === 7) return 'Every week'
  if (frequency === 30) return 'Every month'
  return frequencyLabel(frequency)
}

function MemberAvatar({ member, members }) {
  const index = members.findIndex((item) => item.id === member.id)
  const avatar = member.avatar && member.avatar !== '🙂' ? member.avatar : initials(member)

  return (
    <span
      className="details-avatar"
      style={{ backgroundColor: personColor(index), color: personTextColor(index) }}
      aria-hidden="true"
    >
      {avatar}
    </span>
  )
}

function ChoreDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const {
    tasks,
    rooms,
    members,
    logs,
    me,
    loading,
    addRoom,
    completeChore,
    deleteChore,
    skipTurn,
    updateChore,
  } = useChoreData()
  const [menuOpen, setMenuOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [working, setWorking] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (loading) return null

  const chore = tasks.find((task) => task.id === id)
  if (!chore) {
    return (
      <main className="chore-details">
        <Link to="/chores" className="chore-details-back">
          <ArrowLeft size={22} /> Chores
        </Link>
        <p>That chore doesn&rsquo;t exist any more.</p>
      </main>
    )
  }

  const room = rooms.find((item) => item.id === chore.room_id)
  const assignee = members.find((item) => item.id === chore.assigned_to)
  const status = choreStatus(chore)
  const choreIsOpen = isOpenTask(chore)
  const choreLogs = logs
    .filter((log) => log.task_id === chore.id)
    .sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at))
    .slice(0, 5)
  const storedRotationMembers = (chore.rotation || [])
    .map((memberId) => members.find((member) => member.id === memberId))
    .filter(Boolean)
  const currentTurnIndex = storedRotationMembers.findIndex((member) => member.id === chore.assigned_to)
  const rotationMembers = currentTurnIndex > 0
    ? [...storedRotationMembers.slice(currentTurnIndex), ...storedRotationMembers.slice(0, currentTurnIndex)]
    : storedRotationMembers

  async function handleComplete() {
    setWorking(true)
    setErrorMessage('')
    const { error } = await completeChore(chore)
    setWorking(false)
    if (error) setErrorMessage('Could not mark this chore done. Please try again.')
  }

  async function handleSkip() {
    setWorking(true)
    setErrorMessage('')
    const { error } = await skipTurn(chore)
    setWorking(false)
    if (error) setErrorMessage('Could not skip this turn. Please try again.')
  }

  async function handleDelete() {
    setMenuOpen(false)
    if (!window.confirm(`Delete "${chore.name}"? This cannot be undone.`)) return

    setWorking(true)
    setErrorMessage('')
    const { error } = await deleteChore(chore.id)
    setWorking(false)
    if (error) setErrorMessage('Could not delete this chore. Please try again.')
    else navigate('/chores')
  }

  async function handleTurnsChange(enabled) {
    setWorking(true)
    setErrorMessage('')

    let rotation = null
    let assignedTo = chore.assigned_to
    if (enabled && members.length > 0) {
      const currentIndex = members.findIndex((member) => member.id === chore.assigned_to)
      const startIndex = currentIndex >= 0 ? currentIndex : Math.max(0, members.findIndex((member) => member.id === me.id))
      const orderedMembers = [...members.slice(startIndex), ...members.slice(0, startIndex)]
      rotation = orderedMembers.map((member) => member.id)
      assignedTo = rotation[0]
    }

    const { error } = await updateChore(chore.id, {
      name: chore.name,
      roomId: chore.room_id,
      assignedTo,
      dueDate: chore.due_date,
      frequency: chore.frequency,
      rotation,
      description: chore.description,
    })
    setWorking(false)
    if (error) setErrorMessage('Could not update turn-taking. Please try again.')
  }

  async function handleSheetSubmit(fields) {
    const result = await updateChore(chore.id, fields)
    if (result.error) setErrorMessage('Could not update this chore. Please try again.')
    else setSheetOpen(false)
    return result
  }

  return (
    <main className="chore-details">
      <header className="details-topbar">
        <Link to="/chores" className="chore-details-back">
          <ArrowLeft size={22} /> Chores
        </Link>
        <div className="details-menu-wrap">
          <button
            type="button"
            className="details-menu-button"
            aria-label="Chore options"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <MoreHorizontal size={26} />
          </button>
          {menuOpen && (
            <div className="details-menu">
              <button type="button" onClick={() => { setMenuOpen(false); setSheetOpen(true) }}>Edit</button>
              <button type="button" className="details-menu-delete" onClick={handleDelete}>Delete</button>
            </div>
          )}
        </div>
      </header>

      <section className="details-intro">
        {room && (
          <span className="chore-details-room">
            {roomIcons[room.name] ? `${roomIcons[room.name]} ` : ''}{room.name}
          </span>
        )}
        <h1>{chore.name}</h1>
        <p className="chore-details-status" style={{ color: CHORE_STATUS_COLORS[status.state] }}>
          {status.label}{assignee ? ` · ${displayName(assignee)}'s turn` : ''}
        </p>
        {chore.description && <p className="chore-details-description">{chore.description}</p>}
      </section>

      {chore.frequency ? (
        <section className="details-repeat-card">
          <span className="details-repeat-icon"><Repeat2 size={26} /></span>
          <div>
            <span className="details-kicker">Repeats</span>
            <strong>{repeatDescription(chore.frequency)}</strong>
          </div>
          <ChevronRight className="details-repeat-chevron" size={24} />
        </section>
      ) : (
        <section className="details-repeat-card">
          <span className="details-repeat-icon"><Repeat2 size={26} /></span>
          <div>
            <span className="details-kicker">Schedule</span>
            <strong>{status.label}</strong>
          </div>
        </section>
      )}

      <section className="details-turns">
        <div className="details-section-heading">
          <h2>Takes turns</h2>
          <label className="details-switch">
            <span>{rotationMembers.length > 0 ? 'On' : 'Off'}</span>
            <input
              type="checkbox"
              checked={rotationMembers.length > 0}
              disabled={working || !chore.frequency || members.length < 2}
              onChange={(event) => handleTurnsChange(event.target.checked)}
              aria-label="Enable taking turns"
            />
            <span className="details-switch-track" aria-hidden="true" />
          </label>
        </div>
        {rotationMembers.length > 0 ? (
          <div className="details-member-list">
            {rotationMembers.map((member, index) => (
              <div className={`details-member-row${member.id === chore.assigned_to ? ' details-member-current' : ''}`} key={member.id}>
                <MemberAvatar member={member} members={members} />
                <strong>{displayName(member)}</strong>
                <span className="details-turn-position">
                  {index === 0 ? 'This week' : index === 1 ? 'Next week' : `In ${index} weeks`}
                </span>
                {member.id === chore.assigned_to && <span className="details-now-pill">Now</span>}
              </div>
            ))}
          </div>
        ) : (
          <p className="details-muted">Turn-taking is off for this chore.</p>
        )}
        {rotationMembers.length > 0 && (
          <p className="details-turn-note">When someone ticks it off, it moves to the next person automatically.</p>
        )}
      </section>

      <section className="details-history">
        <h2>History</h2>
        {choreLogs.length > 0 ? (
          <div className="details-history-list">
            {choreLogs.map((log) => {
              const member = members.find((item) => item.id === log.user_id)
              if (!member) return null
              return (
                <div className="details-history-row" key={log.id}>
                  <MemberAvatar member={member} members={members} />
                  <strong>{displayName(member)}</strong>
                  <time dateTime={log.completed_at}>{formatHistoryDate(log.completed_at)}</time>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="details-muted">No completions yet.</p>
        )}
      </section>

      {errorMessage && <p className="details-error" role="alert">{errorMessage}</p>}

      <div className="details-actions">
        <button type="button" className="details-complete-button" disabled={working || !choreIsOpen} onClick={handleComplete}>
          <Check size={24} strokeWidth={2.75} />
          {working ? 'Working…' : choreIsOpen ? 'Mark as done' : 'Completed'}
        </button>
        {rotationMembers.length > 0 && choreIsOpen && (
          <button type="button" className="details-skip-button" disabled={working} onClick={handleSkip}>
            Skip this week
          </button>
        )}
      </div>
      {rotationMembers.length > 0 && choreIsOpen && (
        <p className="details-turn-note">
          Passes this turn to the next person — no one gets credit for it, and it&rsquo;ll come back around next cycle.
        </p>
      )}

      {sheetOpen && (
        <QuickAddSheet
          onClose={() => setSheetOpen(false)}
          initialChore={chore}
          rooms={rooms}
          members={members}
          me={me}
          addRoom={addRoom}
          onSubmit={handleSheetSubmit}
        />
      )}
    </main>
  )
}

export default ChoreDetails
