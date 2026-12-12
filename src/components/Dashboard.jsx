import BottomNav from './BottomNav.jsx'
import TeamMember from './TeamMember.jsx'
import QuickAddSheet from './QuickAddSheet.jsx'
import { Bell, Check, Plus, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useChoreData } from '../hooks/useChoreData.js'
import {
  isSameDay, isOpenTask, isCompletedInCurrentCycle, isDoneRecently, roomIcons, roomColors, personColor,
  startOfWeek, displayName, initials, guessRoom, choreStatus, choreDueDate,
  compareChoresByUrgency, CHORE_STATUS_COLORS, roomFreshness,
} from '../lib/chores.js'
import '../styles/Dashboard.css'

function greetingForHour(hour) {
  if (hour < 12) return 'Morning'
  if (hour < 18) return 'Afternoon'
  return 'Evening'
}

function avatarFor(member) {
  return member.avatar && member.avatar !== '🙂' ? member.avatar : initials(member)
}

function choreContextLine(chore, room, creator, me) {
  const parts = []
  if (creator && creator.id !== me.id) parts.push(`${displayName(creator)} asked you`)
  parts.push(choreStatus(chore).label)
  if (room) parts.push(room.name)
  return parts.join(' · ')
}

function leastLoadedMember(members, tasks, excludeId) {
  const candidates = members.filter((member) => member.id !== excludeId)
  if (candidates.length === 0) return null
  return candidates.reduce((best, member) => {
    const load = tasks.filter((task) => task.assigned_to === member.id && isOpenTask(task)).length
    const bestLoad = tasks.filter((task) => task.assigned_to === best.id && isOpenTask(task)).length
    return load < bestLoad ? member : best
  })
}

function UpNextCard({ chore, room, contextLine, onComplete }) {
  return (
    <div className="up-next-card">
      {room && (
        <span className="up-next-icon" style={{ backgroundColor: roomColors[room.name] || '#DCFCE6' }}>
          {roomIcons[room.name] || '🏠'}
        </span>
      )}
      <div className="up-next-body">
        <span className="up-next-eyebrow">Up Next</span>
        <h2>{chore.name}</h2>
        <p className="up-next-status">{contextLine}</p>
      </div>
      <button type="button" className="up-next-done" onClick={onComplete}>✓ Mark as done</button>
    </div>
  )
}

function ChoreRow({ chore, room, action }) {
  const status = choreStatus(chore)
  return (
    <div className="chore-row">
      <div className="chore-row-text">
        <p className="chore-row-name">{chore.name}</p>
        <p className="chore-row-meta" style={{ color: CHORE_STATUS_COLORS[status.state] }}>
          {status.label}{room ? ` · ${room.name}` : ''}
        </p>
      </div>
      {action}
    </div>
  )
}

function Dashboard() {
  const {
    rooms, tasks, members, logs, me,
    addRoom, addChore, updateChore, completeChore, claimChore, assignChore,
  } = useChoreData()
  const [quickAddText, setQuickAddText] = useState('')
  const [toast, setToast] = useState(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingChore, setEditingChore] = useState(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  async function handleQuickAdd(e) {
    e.preventDefault()
    const name = quickAddText.trim()
    if (!name) return

    const guessedRoom = guessRoom(name, rooms)
    const { error, data } = await addChore({ name, roomId: guessedRoom?.id })
    if (!error && data) {
      setQuickAddText('')
      setToast({ choreId: data.id })
    }
  }

  function handleOpenSheet() {
    setEditingChore(null)
    setSheetOpen(true)
  }

  function handleEditToast() {
    const chore = tasks.find((task) => task.id === toast.choreId)
    setToast(null)
    if (chore) {
      setEditingChore(chore)
      setSheetOpen(true)
    }
  }

  function handleSheetSubmit(fields) {
    return editingChore ? updateChore(editingChore.id, fields) : addChore(fields)
  }

  const roomById = Object.fromEntries(rooms.map((room) => [room.id, room]))
  const memberById = Object.fromEntries(members.map((member) => [member.id, member]))

  const today = new Date()
  const completedToday = tasks.filter((task) => task.last_completed && isSameDay(new Date(task.last_completed), today)).length
  const overdueTasks = tasks.filter((task) => choreStatus(task).state === 'late')

  const myOpenChores = tasks
    .filter((task) => task.assigned_to === me.id && isOpenTask(task))
    .sort(compareChoresByUrgency)

  const nextUpcoming = tasks
    .filter((task) => task.assigned_to === me.id && isCompletedInCurrentCycle(task))
    .map((task) => ({ task, due: choreDueDate(task) }))
    .filter((entry) => entry.due)
    .sort((a, b) => a.due - b.due)[0]

  const needsDoing = tasks.filter((task) => !task.assigned_to && isOpenTask(task)).sort(compareChoresByUrgency)

  const waitingOnOthers = tasks.filter((task) => {
    if (task.created_by !== me.id || task.assigned_to === me.id) return false
    if (!task.frequency && isCompletedInCurrentCycle(task) && !isDoneRecently(task, today)) return false
    return true
  })

  const roomsToCleanCount = rooms.filter((room) => roomFreshness(room, tasks).state === 'overdue').length

  const weekStart = startOfWeek()
  const weeklyCounts = members.map((member) => ({
    member,
    count: logs.filter((log) => log.user_id === member.id && new Date(log.completed_at) >= weekStart).length,
  }))
  const topWeeklyCount = Math.max(0, ...weeklyCounts.map((w) => w.count))

  const dateLabel = today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  const firstName = (me?.name || '').split(' ')[0] || 'there'

  return (
    <div className="home-page">
      <div className="home-top">
        <div>
          <p className="home-date">{dateLabel}</p>
          <h1 className="home-greeting">{greetingForHour(today.getHours())}, {firstName}</h1>
        </div>
        <button type="button" className="home-bell" aria-label="Notifications">
          <Bell size={20} />
        </button>
      </div>

      <form className="home-quickadd" onSubmit={handleQuickAdd}>
        <button type="button" className="home-quickadd-more" onClick={handleOpenSheet} aria-label="More options">
          <SlidersHorizontal size={18} />
        </button>
        <input
          type="text"
          placeholder="What needs doing?"
          value={quickAddText}
          onChange={(e) => setQuickAddText(e.target.value)}
        />
        <button type="submit" className="home-quickadd-btn" aria-label="Add chore">
          <Plus size={20} />
        </button>
      </form>

      {toast && (
        <div className="home-toast">
          <span>Added to Needs doing</span>
          <button type="button" className="home-toast-edit" onClick={handleEditToast}>Edit</button>
        </div>
      )}

      <div className="home-chips">
        <span className="home-chip chip-alert">{roomsToCleanCount} room{roomsToCleanCount === 1 ? '' : 's'} to clean</span>
        <span className="home-chip chip-alert">{overdueTasks.length} task{overdueTasks.length === 1 ? '' : 's'} late</span>
        <span className="home-chip">{completedToday} done today</span>
      </div>

      <div className="home-section-header">
        <h2>Your chores</h2>
      </div>

      {myOpenChores.length > 0 ? (
        <div className="home-room-list">
          <UpNextCard
            chore={myOpenChores[0]}
            room={roomById[myOpenChores[0].room_id]}
            contextLine={choreContextLine(myOpenChores[0], roomById[myOpenChores[0].room_id], memberById[myOpenChores[0].created_by], me)}
            onComplete={() => completeChore(myOpenChores[0])}
          />
          {myOpenChores.slice(1).map((chore) => (
            <ChoreRow
              key={chore.id}
              chore={chore}
              room={roomById[chore.room_id]}
              action={(
                <button type="button" className="chore-tick-btn" onClick={() => completeChore(chore)} aria-label={`Mark ${chore.name} done`}>
                  <Check size={20} />
                </button>
              )}
            />
          ))}
        </div>
      ) : (
        <div className="home-free-card">
          <p>You're free 🎉</p>
          {nextUpcoming && <p className="home-free-next">Next up: {nextUpcoming.task.name}</p>}
        </div>
      )}

      {needsDoing.length > 0 && (
        <>
          <div className="home-section-header">
            <h2>Needs doing</h2>
          </div>
          <div className="home-room-list">
            {needsDoing.map((chore) => (
              <ChoreRow
                key={chore.id}
                chore={chore}
                room={roomById[chore.room_id]}
                action={<button type="button" className="btn-secondary chore-action-btn" onClick={() => claimChore(chore)}>I'll do it</button>}
              />
            ))}
          </div>
        </>
      )}

      {waitingOnOthers.length > 0 && (
        <>
          <div className="home-section-header">
            <h2>Waiting on others</h2>
          </div>
          <div className="home-room-list">
            {waitingOnOthers.map((chore) => {
              const assignee = memberById[chore.assigned_to]
              const status = isDoneRecently(chore, today) ? 'done' : assignee ? 'claimed' : 'unclaimed'
              const askTarget = status === 'unclaimed' ? leastLoadedMember(members, tasks, me.id) : null

              return (
                <div key={chore.id} className="chore-row">
                  <div className="chore-row-text">
                    <p className="chore-row-name">{chore.name}</p>
                    <p className="chore-row-meta">{assignee ? displayName(assignee) : 'Nobody yet'}</p>
                  </div>
                  <span className={`status-pill status-${status}`}>
                    {status === 'done' ? 'Done' : status === 'claimed' ? 'Claimed' : 'Unclaimed'}
                  </span>
                  {askTarget && (
                    <button type="button" className="btn-secondary chore-action-btn" onClick={() => assignChore(chore, askTarget.id)}>
                      Ask {displayName(askTarget)}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      <div className="home-section-header">
        <h2>This week</h2>
        <Link to="/household">See all →</Link>
      </div>
      <div id="team-grid">
        {weeklyCounts.map(({ member, count }, index) => (
          <TeamMember
            key={member.id}
            avatar={avatarFor(member)}
            name={displayName(member)}
            tasksCompleted={count}
            color={personColor(index)}
            crown={count > 0 && count === topWeeklyCount}
          />
        ))}
      </div>

      <div className="home-section-header">
        <h2>Around the house</h2>
      </div>
      <div className="home-room-list">
        {rooms.map((room) => {
          const freshness = roomFreshness(room, tasks)
          return (
            <Link key={room.id} to="/household" className="home-room-compact">
              <span className="home-room-compact-icon" style={{ backgroundColor: roomColors[room.name] || '#DCFCE6' }}>
                {roomIcons[room.name] || '🏠'}
              </span>
              <span className="home-room-compact-name">{room.name}</span>
              <span className={`freshness-pill freshness-${freshness.state}`}>{freshness.label}</span>
            </Link>
          )
        })}
      </div>

      <BottomNav />

      {sheetOpen && (
        <QuickAddSheet
          onClose={() => setSheetOpen(false)}
          initialChore={editingChore}
          rooms={rooms}
          members={members}
          me={me}
          addRoom={addRoom}
          onSubmit={handleSheetSubmit}
        />
      )}
    </div>
  )
}

export default Dashboard
