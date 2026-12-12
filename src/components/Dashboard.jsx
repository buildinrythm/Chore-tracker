import BottomNav from './BottomNav.jsx'
import RoomCard from './RoomCard.jsx'
import TeamMember from './TeamMember.jsx'
import { Bell } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useChoreData } from '../hooks/useChoreData.js'
import { isOverdue, isOpenTask, isSameDay, roomIcons, roomColors, personColor, roomStatusInfo, startOfWeek } from '../lib/chores.js'
import '../styles/Dashboard.css'

const STATUS_PRIORITY = { overdue: 0, due: 1, fresh: 2, done: 3 }

function greetingForHour(hour) {
  if (hour < 12) return 'Morning'
  if (hour < 18) return 'Afternoon'
  return 'Evening'
}

function Dashboard() {
  const { rooms, tasks, members, logs, me, addRoom, updateRoom, deleteRoom, markRoomCleaned } = useChoreData()
  const [addingRoom, setAddingRoom] = useState(false)
  const [newRoomName, setNewRoomName] = useState('')

  async function handleAddRoom(e) {
    e.preventDefault()
    if (!newRoomName.trim()) return

    const { error } = await addRoom(newRoomName.trim())
    if (!error) {
      setNewRoomName('')
      setAddingRoom(false)
    }
  }

  const today = new Date()
  const completedToday = tasks.filter((task) => task.last_completed && isSameDay(new Date(task.last_completed), today)).length
  const overdueTasks = tasks.filter(isOverdue)

  const roomsWithStatus = useMemo(
    () => rooms.map((room) => ({ room, status: roomStatusInfo(room) })),
    [rooms]
  )

  const upNext = useMemo(() => {
    if (roomsWithStatus.length === 0) return null
    return [...roomsWithStatus].sort((a, b) => STATUS_PRIORITY[a.status.tone] - STATUS_PRIORITY[b.status.tone])[0]
  }, [roomsWithStatus])

  const roomsToCleanCount = roomsWithStatus.filter((r) => r.status.tone === 'overdue').length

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

      {upNext && (
        <div className="up-next-card">
          <span className="up-next-icon" style={{ backgroundColor: roomColors[upNext.room.name] || '#DCFCE6' }}>
            {roomIcons[upNext.room.name] || '🏠'}
          </span>
          <div className="up-next-body">
            <span className="up-next-eyebrow">Up Next</span>
            <h2>{upNext.room.name}</h2>
            <p className={`up-next-status tone-${upNext.status.tone}`}>{upNext.status.label}</p>
          </div>
          <button type="button" className="up-next-done" onClick={() => markRoomCleaned(upNext.room.id)}>
            ✓ Mark as done
          </button>
        </div>
      )}

      <div className="home-chips">
        <span className="home-chip chip-alert">{roomsToCleanCount} room{roomsToCleanCount === 1 ? '' : 's'} to clean</span>
        <span className="home-chip chip-alert">{overdueTasks.length} task{overdueTasks.length === 1 ? '' : 's'} late</span>
        <span className="home-chip">{completedToday} done today</span>
      </div>

      <div className="home-section-header">
        <h2>Rooms <span className="home-count">{rooms.length}</span></h2>
      </div>

      <div className="home-room-list">
        {rooms.map((room) => {
          const openTasksCount = tasks.filter((task) => task.room_id === room.id && isOpenTask(task)).length

          return (
            <RoomCard
              key={room.id}
              room={room}
              color={roomColors[room.name] || '#DCFCE6'}
              icon={roomIcons[room.name] || '🏠'}
              openTasksCount={openTasksCount}
              onMarkCleaned={() => markRoomCleaned(room.id)}
              onUpdate={(fields) => updateRoom(room.id, fields)}
              onDelete={() => deleteRoom(room.id)}
            />
          )
        })}

        {addingRoom ? (
          <form className="add-room-form" onSubmit={handleAddRoom}>
            <input
              autoFocus
              type="text"
              placeholder="Room name"
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
            />
            <button type="submit" className="btn-primary">Save</button>
            <button type="button" className="btn-secondary" onClick={() => { setAddingRoom(false); setNewRoomName('') }}>Cancel</button>
          </form>
        ) : (
          <button type="button" className="add-room-dashed" onClick={() => setAddingRoom(true)}>+ Add a room</button>
        )}
      </div>

      <div className="home-section-header">
        <h2>This week</h2>
        <Link to="/household">See all →</Link>
      </div>
      <div id="team-grid">
        {weeklyCounts.map(({ member, count }, index) => (
          <TeamMember
            key={member.id}
            avatar={member.avatar}
            name={member.name}
            tasksCompleted={count}
            color={personColor(index)}
            crown={count > 0 && count === topWeeklyCount}
          />
        ))}
      </div>

      <BottomNav />
    </div>
  )
}

export default Dashboard
