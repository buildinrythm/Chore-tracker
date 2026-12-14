import BottomNav from './BottomNav.jsx'
import PullToRefresh from './PullToRefresh.jsx'
import TeamMember from './TeamMember.jsx'
import QuickAddSheet from './QuickAddSheet.jsx'
import { Bell, Check, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useChoreData } from '../hooks/useChoreData.js'
import {
  isSameDay, isOpenTask, isCompletedInCurrentCycle, isDoneRecently, personColor, personTextColor,
  startOfWeek, displayName, initials, guessRoom, choreStatus, choreDueDate, frequencyLabel, timeAgo,
  compareChoresByUrgency, CHORE_STATUS_COLORS, roomFreshness, notificationMessage,
} from '../lib/chores.js'
import '../styles/Dashboard.css'

const WEEKDAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTH_NAMES_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const ROOM_FRESHNESS_COLORS = { overdue: 'var(--danger)', soon: 'var(--accent)', fresh: 'var(--primary)', none: 'var(--line)' }
const ROOM_FRESHNESS_LABEL_COLORS = { overdue: 'var(--danger)', soon: 'var(--accent-ink)', fresh: 'var(--primary)', none: 'var(--ink-2)' }

function formatDateHeading(date) {
  return `${WEEKDAY_NAMES_FULL[date.getDay()]} ${date.getDate()} ${MONTH_NAMES_FULL[date.getMonth()]}`
}

function greetingForHour(hour) {
  if (hour < 12) return 'Morning'
  if (hour < 18) return 'Afternoon'
  return 'Evening'
}

function avatarFor(member) {
  return member.avatar && member.avatar !== '🙂' ? member.avatar : initials(member)
}

function isMyTurn(chore, me) {
  return Boolean(chore.rotation && chore.rotation.length > 0 && chore.assigned_to === me.id)
}

// "Mum asked you · Due tomorrow · Kitchen" for a chore someone else asked
// for, or "Your turn · Due today" for one that reached me via rotation.
function choreContextLine(chore, room, creator, me) {
  const parts = []
  if (isMyTurn(chore, me)) parts.push('Your turn')
  else if (creator && creator.id !== me.id) parts.push(`${displayName(creator)} asked you`)
  parts.push(choreStatus(chore).label)
  if (room) parts.push(room.name)
  return parts.join(' · ')
}

// "Weekly · your turn this week" under a chore row - cadence, plus whose
// turn it is only when the chore actually rotates.
function choreCadenceLine(chore, me) {
  const cadence = frequencyLabel(chore.frequency)
  if (isMyTurn(chore, me)) return `${cadence} · your turn this week`
  return cadence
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

function UpNextCard({ chore, contextLine, onComplete }) {
  const navigate = useNavigate()
  return (
    <div className="up-next-card" onClick={() => navigate(`/chores/${chore.id}`)}>
      <div className="up-next-body">
        <span className="up-next-eyebrow">Up next</span>
        <h3>{chore.name}</h3>
        <p className="up-next-status">{contextLine}</p>
      </div>
      <button type="button" className="up-next-done" onClick={(e) => { e.stopPropagation(); onComplete() }}>
        <Check size={18} strokeWidth={2.75} /> Mark as done
      </button>
    </div>
  )
}

function MyChoreRow({ chore, me, onComplete }) {
  const navigate = useNavigate()
  const status = choreStatus(chore)
  return (
    <div className="chore-card" onClick={() => navigate(`/chores/${chore.id}`)}>
      <div className="chore-row-text">
        <p className="chore-row-name">{chore.name}</p>
        <p className="chore-row-status" style={{ color: CHORE_STATUS_COLORS[status.state] }}>{status.label}</p>
        <p className="chore-row-meta">{choreCadenceLine(chore, me)}</p>
      </div>
      <button type="button" className="chore-tick-btn" onClick={(e) => { e.stopPropagation(); onComplete() }} aria-label={`Mark ${chore.name} done`}>
        <Check size={20} strokeWidth={2.75} />
      </button>
    </div>
  )
}

function NeedsDoingRow({ chore, creator, onClaim, last }) {
  const navigate = useNavigate()
  return (
    <div
      className={last ? 'chore-group-row' : 'chore-group-row chore-group-row-divided'}
      onClick={() => navigate(`/chores/${chore.id}`)}
    >
      <div className="chore-row-text">
        <p className="chore-row-name">{chore.name}</p>
        <p className="chore-row-meta">{displayName(creator)} added this {timeAgo(chore.created_at)}</p>
      </div>
      <button type="button" className="pill-btn" onClick={(e) => { e.stopPropagation(); onClaim() }}>I&rsquo;ll do it</button>
    </div>
  )
}

function Dashboard() {
  const navigate = useNavigate()
  const {
    rooms, tasks, members, logs, notifications, me, refetch,
    addRoom, addChore, updateChore, completeChore, claimChore, assignChore,
    markNotificationRead, markAllNotificationsRead,
  } = useChoreData()
  const [quickAddText, setQuickAddText] = useState('')
  const [toast, setToast] = useState(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingChore, setEditingChore] = useState(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [pendingCompletions, setPendingCompletions] = useState([])
  const completionTimers = useRef(new Map())
  const mounted = useRef(false)
  const commitPendingCompletionRef = useRef(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.type === 'completion' ? 5000 : 4000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    mounted.current = true
    const timers = completionTimers.current
    return () => {
      mounted.current = false
      for (const pending of timers.values()) {
        clearTimeout(pending.timer)
        void commitPendingCompletionRef.current?.(pending)
      }
    }
  }, [])

  async function handleQuickAdd(e) {
    e.preventDefault()
    const name = quickAddText.trim()
    if (!name) {
      setEditingChore(null)
      setSheetOpen(true)
      return
    }

    const guessedRoom = guessRoom(name, rooms)
    const { error, data } = await addChore({ name, roomId: guessedRoom?.id })
    if (!error && data) {
      setQuickAddText('')
      setToast({ choreId: data.id })
    }
  }

  function handleEditToast() {
    const chore = tasks.find((task) => task.id === toast.choreId)
    setToast(null)
    if (chore) {
      setEditingChore(chore)
      setSheetOpen(true)
    }
  }

  async function commitPendingCompletion(pending) {
    if (completionTimers.current.get(pending.chore.id) !== pending) return
    clearTimeout(pending.timer)
    completionTimers.current.delete(pending.chore.id)

    const { error } = await completeChore(pending.chore)
    if (mounted.current) {
      setPendingCompletions((current) => current.filter((entry) => entry.chore.id !== pending.chore.id))
      setToast((current) => {
        if (error) {
          return {
            type: 'error',
            message: `Couldn't mark "${pending.chore.name}" done. Please try again.`,
          }
        }
        return current?.choreId === pending.chore.id ? null : current
      })
    }
  }
  useEffect(() => {
    commitPendingCompletionRef.current = commitPendingCompletion
  })

  function handleComplete(chore) {
    const previous = completionTimers.current.get(chore.id)
    if (previous) clearTimeout(previous.timer)
    const completedAt = new Date().toISOString()
    const pending = { chore, completedAt, timer: null }
    pending.timer = setTimeout(() => {
      void commitPendingCompletion(pending)
    }, 5000)
    completionTimers.current.set(chore.id, pending)
    setPendingCompletions((current) => [...current.filter((entry) => entry.chore.id !== chore.id), pending])
    setToast({ type: 'completion', choreId: chore.id, choreName: chore.name })
  }

  function handleUndoCompletion(choreId) {
    const pending = completionTimers.current.get(choreId)
    if (!pending) return
    clearTimeout(pending.timer)
    completionTimers.current.delete(choreId)
    setPendingCompletions((current) => current.filter((entry) => entry.chore.id !== choreId))
    setToast((current) => current?.choreId === choreId ? null : current)
  }

  function openQuickAddSheet() {
    setEditingChore(null)
    setSheetOpen(true)
  }

  function handleSheetSubmit(fields) {
    return editingChore ? updateChore(editingChore.id, fields) : addChore(fields)
  }

  const roomById = Object.fromEntries(rooms.map((room) => [room.id, room]))
  const memberById = Object.fromEntries(members.map((member) => [member.id, member]))
  const pendingByChoreId = new Map(pendingCompletions.map((pending) => [pending.chore.id, pending]))
  const visibleTasks = tasks.map((task) => {
    const pending = pendingByChoreId.get(task.id)
    return pending ? { ...task, last_completed: pending.completedAt } : task
  })
  const visibleLogs = [
    ...logs,
    ...pendingCompletions.map((pending) => ({
      task_id: pending.chore.id,
      user_id: me.id,
      completed_at: pending.completedAt,
    })),
  ]

  const today = new Date()
  const completedToday = visibleTasks.filter((task) => task.last_completed && isSameDay(new Date(task.last_completed), today)).length
  const overdueTasks = visibleTasks.filter((task) => choreStatus(task).state === 'late')

  const myOpenChores = visibleTasks
    .filter((task) => task.assigned_to === me.id && isOpenTask(task))
    .sort(compareChoresByUrgency)

  const nextUpcoming = visibleTasks
    .filter((task) => task.assigned_to === me.id && isCompletedInCurrentCycle(task))
    .map((task) => ({ task, due: choreDueDate(task) }))
    .filter((entry) => entry.due)
    .sort((a, b) => a.due - b.due)[0]

  const needsDoing = visibleTasks
    .filter((task) => !task.assigned_to && isOpenTask(task))
    .sort(compareChoresByUrgency)

  const waitingOnOthers = visibleTasks.filter((task) => {
    if (task.created_by !== me.id || task.assigned_to === me.id) return false
    if (!task.frequency && isCompletedInCurrentCycle(task) && !isDoneRecently(task, today)) return false
    return true
  })

  const roomsToCleanCount = rooms.filter((room) => roomFreshness(room, visibleTasks).state === 'overdue').length

  const weekStart = startOfWeek()
  const weeklyCounts = members.map((member) => ({
    member,
    count: visibleLogs.filter((log) => log.user_id === member.id && new Date(log.completed_at) >= weekStart).length,
  }))
  const topWeeklyCount = Math.max(0, ...weeklyCounts.map((w) => w.count))

  const dateLabel = formatDateHeading(today)
  const firstName = (me?.name || '').split(' ')[0] || 'there'
  const unreadCount = notifications.filter((notification) => !notification.read_at).length

  return (
    <PullToRefresh onRefresh={refetch}>
    <div className="home-page">
      <div className="home-top">
        <div>
          <p className="home-date">{dateLabel}</p>
          <h1 className="home-greeting">{greetingForHour(today.getHours())}, {firstName}</h1>
        </div>
        <div className="home-notif-wrap">
          <button
            type="button"
            className="home-bell"
            aria-label="Notifications"
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((open) => !open)}
          >
            <Bell size={20} />
            {unreadCount > 0 && <span className="home-notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          </button>
          {notifOpen && (
            <div className="home-notif-panel">
              <div className="home-notif-header">
                <strong>Notifications</strong>
                {unreadCount > 0 && (
                  <button type="button" onClick={markAllNotificationsRead}>Mark all read</button>
                )}
              </div>
              {notifications.length > 0 ? (
                <div className="home-notif-list">
                  {notifications.map((notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      className={`home-notif-item${notification.read_at ? '' : ' home-notif-item-unread'}`}
                      onClick={() => {
                        markNotificationRead(notification.id)
                        setNotifOpen(false)
                        if (notification.task_id) navigate(`/chores/${notification.task_id}`)
                      }}
                    >
                      <span>{notificationMessage(notification, { members, tasks })}</span>
                      <time>{timeAgo(notification.created_at)}</time>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="home-notif-empty">No notifications yet.</p>
              )}
            </div>
          )}
        </div>
      </div>

      <form className="home-quickadd" onSubmit={handleQuickAdd}>
        <input
          type="text"
          placeholder="What needs doing?"
          value={quickAddText}
          onChange={(e) => setQuickAddText(e.target.value)}
          onClick={(e) => {
            if (!quickAddText.trim()) {
              e.currentTarget.blur()
              openQuickAddSheet()
            }
          }}
        />
        <button type="submit" className="home-quickadd-btn" aria-label="Add chore">
          <Plus size={20} strokeWidth={2.5} />
        </button>
      </form>

      {toast && (
        <div className={`home-toast${toast.type === 'error' ? ' home-toast-error' : ''}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          {toast.type === 'completion' ? (
            <>
              <span>Marked &ldquo;{toast.choreName}&rdquo; done</span>
              <button type="button" className="home-toast-action" onClick={() => handleUndoCompletion(toast.choreId)}>Undo</button>
            </>
          ) : toast.type === 'error' ? (
            <span>{toast.message}</span>
          ) : (
            <>
              <span>Added to Needs doing</span>
              <button type="button" className="home-toast-action" onClick={handleEditToast}>Edit</button>
            </>
          )}
        </div>
      )}

      <div className="home-chips">
        <span className="home-chip chip-alert">{roomsToCleanCount} room{roomsToCleanCount === 1 ? '' : 's'} to clean</span>
        <span className="home-chip chip-alert">{overdueTasks.length} task{overdueTasks.length === 1 ? '' : 's'} late</span>
        <span className="home-chip">{completedToday} done today</span>
      </div>

      <div className="home-section-header">
        <h2>Your chores</h2>
        <span className="home-count">{myOpenChores.length}</span>
      </div>

      {myOpenChores.length > 0 ? (
        <div className="home-card-list">
          <UpNextCard
            chore={myOpenChores[0]}
            contextLine={choreContextLine(myOpenChores[0], roomById[myOpenChores[0].room_id], memberById[myOpenChores[0].created_by], me)}
            onComplete={() => handleComplete(myOpenChores[0])}
          />
          {myOpenChores.slice(1).map((chore) => (
            <MyChoreRow key={chore.id} chore={chore} me={me} onComplete={() => handleComplete(chore)} />
          ))}
        </div>
      ) : (
        <div className="home-free-card">
          <p>You&rsquo;re free 🎉</p>
          {nextUpcoming && <p className="home-free-next">Next up: {nextUpcoming.task.name}</p>}
        </div>
      )}

      {needsDoing.length > 0 && (
        <>
          <div className="home-section-header">
            <h2>Needs doing</h2>
            <span className="home-count">{needsDoing.length} up for grabs</span>
          </div>
          <div className="chore-group">
            {needsDoing.map((chore, index) => (
              <NeedsDoingRow
                key={chore.id}
                chore={chore}
                creator={memberById[chore.created_by]}
                onClaim={() => claimChore(chore)}
                last={index === needsDoing.length - 1}
              />
            ))}
          </div>
        </>
      )}

      {waitingOnOthers.length > 0 && (
        <>
          <div className="home-section-header">
            <h2>Waiting on others</h2>
            <span className="home-count">chores you asked for</span>
          </div>
          <div className="chore-group">
            {waitingOnOthers.map((chore, index) => {
              const assignee = memberById[chore.assigned_to]
              const assigneeIndex = members.findIndex((member) => member.id === chore.assigned_to)
              const status = isDoneRecently(chore, today) ? 'done' : assignee ? 'claimed' : 'unclaimed'
              const askTarget = status === 'unclaimed' ? leastLoadedMember(members, visibleTasks, me.id) : null

              let metaLine
              if (status === 'done') metaLine = `${displayName(assignee)} finished it ${timeAgo(chore.last_completed)}`
              else if (status === 'claimed') metaLine = `${displayName(assignee)} is on it · ${choreStatus(chore).label.toLowerCase()}`
              else metaLine = `Nobody yet · added ${timeAgo(chore.created_at)}`

              return (
                <div
                  key={chore.id}
                  className={`chore-group-row chore-group-row-waiting${index === waitingOnOthers.length - 1 ? '' : ' chore-group-row-divided'}`}
                  onClick={() => navigate(`/chores/${chore.id}`)}
                >
                  <div className="chore-row-top">
                    {assignee ? (
                      <span className="chore-row-avatar" style={{ backgroundColor: personColor(assigneeIndex), color: personTextColor(assigneeIndex) }}>
                        {initials(assignee)}
                      </span>
                    ) : (
                      <span className="chore-row-avatar chore-row-avatar-empty" />
                    )}
                    <div className="chore-row-text">
                      <p className="chore-row-name">{chore.name}</p>
                      <p className="chore-row-meta">{metaLine}</p>
                    </div>
                    <span className={`status-pill status-${status}`}>
                      {status === 'done' ? 'Done' : status === 'claimed' ? 'Claimed' : 'Unclaimed'}
                    </span>
                  </div>
                  {askTarget && (
                    <div className="chore-row-actions">
                      <button type="button" className="btn-secondary" onClick={(e) => { e.stopPropagation(); assignChore(chore, askTarget.id) }}>
                        Ask {displayName(askTarget)}
                      </button>
                      <button type="button" className="chore-row-remind" disabled>Remind everyone</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      <div className="home-section-header">
        <h2>This week</h2>
        <Link to="/household">See all</Link>
      </div>
      <div id="team-grid">
        {weeklyCounts.map(({ member, count }, index) => (
          <TeamMember
            key={member.id}
            avatar={avatarFor(member)}
            name={displayName(member)}
            tasksCompleted={count}
            color={personColor(index)}
            textColor={personTextColor(index)}
            crown={count > 0 && count === topWeeklyCount}
          />
        ))}
      </div>

      <div className="home-section-header">
        <h2>Around the house</h2>
        <Link to="/household">Rooms</Link>
      </div>
      <div className="room-bar-group">
        {rooms.map((room, index) => {
          const freshness = roomFreshness(room, visibleTasks)
          return (
            <div key={room.id} className={index === rooms.length - 1 ? 'room-bar-row' : 'room-bar-row room-bar-row-divided'}>
              <span className="room-bar-name">{room.name}</span>
              <span className="room-bar-track">
                <span className="room-bar-fill" style={{ width: `${freshness.percent}%`, backgroundColor: ROOM_FRESHNESS_COLORS[freshness.state] }} />
              </span>
              <span className="room-bar-label" style={{ color: ROOM_FRESHNESS_LABEL_COLORS[freshness.state] }}>{freshness.label}</span>
            </div>
          )
        })}
      </div>

      <BottomNav />

      {sheetOpen && (
        <QuickAddSheet
          onClose={() => {
            setSheetOpen(false)
            setEditingChore(null)
          }}
          initialChore={editingChore}
          rooms={rooms}
          members={members}
          me={me}
          addRoom={addRoom}
          onSubmit={handleSheetSubmit}
        />
      )}
    </div>
    </PullToRefresh>
  )
}

export default Dashboard
