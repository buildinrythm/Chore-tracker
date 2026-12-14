import { useRef, useState } from 'react'
import { Check, ChevronRight, Copy, GripVertical, LogOut, Pencil, Plus, X } from 'lucide-react'
import BottomNav from './BottomNav.jsx'
import PullToRefresh from './PullToRefresh.jsx'
import { supabase } from '../supabase.js'
import { useChoreData } from '../hooks/useChoreData.js'
import ChoreListSheet from './ChoreListSheet.jsx'
import {
  compareChoresByUrgency,
  displayName,
  initials,
  isOpenTask,
  isOverdue,
  personColor,
  personTextColor,
  roomFreshness,
  startOfWeek,
} from '../lib/chores.js'
import '../styles/HouseholdPage.css'

function getWeekRange() {
  const start = startOfWeek()
  const end = new Date(start)
  end.setDate(end.getDate() + 7)

  const previousStart = new Date(start)
  previousStart.setDate(previousStart.getDate() - 7)

  return { start, end, previousStart }
}

function moveItem(list, fromIndex, toIndex) {
  const next = list.slice()
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

function MemberAvatar({ member, index, className = '' }) {
  const avatar = member.avatar && member.avatar !== '🙂' ? member.avatar : initials(member)
  return (
    <span
      className={`household-avatar${className ? ` ${className}` : ''}`}
      style={{ backgroundColor: personColor(index), color: personTextColor(index) }}
      aria-hidden="true"
    >
      {avatar}
    </span>
  )
}

function HouseholdPage() {
  const {
    household,
    me,
    members,
    rooms,
    tasks,
    logs,
    loading,
    addRoom,
    updateRoom,
    deleteRoom,
    reorderRooms,
    updateMyProfile,
    removeMember,
    refetch,
  } = useChoreData()
  const [copied, setCopied] = useState(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const [profileForm, setProfileForm] = useState({ name: '', avatar: '' })
  const [editingRoomId, setEditingRoomId] = useState(null)
  const [roomName, setRoomName] = useState('')
  const [addingRoom, setAddingRoom] = useState(false)
  const [newRoomName, setNewRoomName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const [choresSheet, setChoresSheet] = useState(null)
  const [draggedRoomOrder, setDraggedRoomOrder] = useState(null)
  const [draggedRoomId, setDraggedRoomId] = useState(null)
  const [dragOffset, setDragOffset] = useState(0)
  const roomDrag = useRef(null)

  if (loading || !household || !me) return null

  const { start, end, previousStart } = getWeekRange()
  const currentWeekLogs = logs.filter((log) => {
    const completedAt = new Date(log.completed_at)
    return completedAt >= start && completedAt < end
  })
  const previousWeekCount = logs.filter((log) => {
    const completedAt = new Date(log.completed_at)
    return completedAt >= previousStart && completedAt < start
  }).length
  const currentWeekCount = currentWeekLogs.length
  const difference = currentWeekCount - previousWeekCount
  const maxMemberCount = Math.max(1, ...members.map((member) => (
    currentWeekLogs.filter((log) => log.user_id === member.id).length
  )))
  // rooms already arrives ordered by position; while a drag is in progress
  // draggedRoomOrder (an array of room ids) overrides it for live preview.
  const displayedRooms = draggedRoomOrder
    ? draggedRoomOrder.map((id) => rooms.find((room) => room.id === id)).filter(Boolean)
    : rooms

  // Open chores first (most urgent first), done ones after (most recent
  // first) - shared by both the room and person drill-down sheets below.
  function sortChoresForSheet(list) {
    const open = list.filter(isOpenTask).sort(compareChoresByUrgency)
    const done = list.filter((chore) => !isOpenTask(chore))
      .sort((a, b) => new Date(b.last_completed) - new Date(a.last_completed))
    return [...open, ...done]
  }

  function openRoomChores(room) {
    setChoresSheet({
      title: room.name,
      chores: sortChoresForSheet(tasks.filter((task) => task.room_id === room.id)),
    })
  }

  function openMemberChores(member) {
    setChoresSheet({
      title: `${displayName(member)}'s chores`,
      chores: sortChoresForSheet(tasks.filter((task) => task.assigned_to === member.id)),
    })
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setMessage({ type: 'error', text: 'Could not sign out. Please try again.' })
  }

  // Anyone can remove anyone - it's a trusted household, not an org with
  // admins. Removing myself is "leave household", below.
  async function handleRemoveMember(member) {
    if (!window.confirm(`Remove ${displayName(member)} from this household?`)) return
    setBusy(true)
    setMessage(null)
    const { error } = await removeMember(member.id)
    setBusy(false)
    if (error) setMessage({ type: 'error', text: `Could not remove ${displayName(member)}. Please try again.` })
    else setMessage({ type: 'success', text: `${displayName(member)} removed from the household.` })
  }

  async function handleLeaveHousehold() {
    if (!window.confirm('Leave this household? You can rejoin later with an invite code.')) return
    setBusy(true)
    setMessage(null)
    const { error } = await removeMember(me.id)
    setBusy(false)
    // On success, useChoreData's next fetch sees household_id is null and
    // treats it the same as having no profile - App.jsx swaps to
    // Onboarding on its own, no navigation needed here.
    if (error) setMessage({ type: 'error', text: 'Could not leave the household. Please try again.' })
  }

  async function handleCopyInvite() {
    setMessage(null)
    try {
      await navigator.clipboard.writeText(household.invite_code)
      setCopied(true)
      setMessage({ type: 'success', text: 'Invite code copied.' })
      window.setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Could not copy household invite code:', error)
      setCopied(false)
      setMessage({ type: 'error', text: 'Could not copy the code. You can select and copy it manually.' })
    }
  }

  function beginEditProfile() {
    setProfileForm({ name: me.name || '', avatar: me.avatar || '🙂' })
    setEditingProfile(true)
    setMessage(null)
  }

  async function handleSaveProfile(event) {
    event.preventDefault()
    if (!profileForm.name.trim()) {
      setMessage({ type: 'error', text: 'Enter a display name before saving.' })
      return
    }

    setBusy(true)
    setMessage(null)
    const { error } = await updateMyProfile({
      name: profileForm.name.trim(),
      avatar: profileForm.avatar.trim() || '🙂',
    })
    setBusy(false)
    if (error) setMessage({ type: 'error', text: 'Could not save your profile. Please try again.' })
    else {
      setEditingProfile(false)
      setMessage({ type: 'success', text: 'Profile updated.' })
    }
  }

  async function handleAddRoom(event) {
    event.preventDefault()
    const name = newRoomName.trim()
    if (!name) return

    setBusy(true)
    setMessage(null)
    const { error } = await addRoom(name)
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: 'Could not add that room. Please try again.' })
      return
    }
    setNewRoomName('')
    setAddingRoom(false)
    setMessage({ type: 'success', text: 'Room added.' })
  }

  function beginEditRoom(room) {
    setEditingRoomId(room.id)
    setRoomName(room.name)
    setMessage(null)
  }

  async function handleSaveRoom(event, room) {
    event.preventDefault()
    const name = roomName.trim()
    if (!name) {
      setMessage({ type: 'error', text: 'Room name cannot be empty.' })
      return
    }
    setBusy(true)
    setMessage(null)
    const { error } = await updateRoom(room.id, { name, decayRate: room.decay_rate })
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: 'Could not rename this room. Please try again.' })
      return
    }
    setEditingRoomId(null)
    setMessage({ type: 'success', text: 'Room renamed.' })
  }

  async function handleDeleteRoom(room) {
    if (!window.confirm(`Delete "${room.name}"?`)) return
    setBusy(true)
    setMessage(null)
    const { error } = await deleteRoom(room.id)
    setBusy(false)
    if (error) {
      setMessage({ type: 'error', text: `Could not delete ${room.name}. Chores may still be linked to it.` })
      return
    }
    setMessage({ type: 'success', text: 'Room deleted.' })
  }

  function handleRoomDragStart(event, room, index) {
    if (editingRoomId) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const rowEl = event.currentTarget.closest('.household-room-row')
    roomDrag.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startIndex: index,
      rowHeight: rowEl.getBoundingClientRect().height,
    }
    setDraggedRoomId(room.id)
    setDraggedRoomOrder(rooms.map((item) => item.id))
    setDragOffset(0)
  }

  function handleRoomDragMove(event) {
    const drag = roomDrag.current
    if (!drag || event.pointerId !== drag.pointerId) return
    const delta = event.clientY - drag.startY
    setDragOffset(delta)

    const baseIds = rooms.map((item) => item.id)
    const steps = Math.round(delta / drag.rowHeight)
    const targetIndex = Math.min(Math.max(drag.startIndex + steps, 0), baseIds.length - 1)
    setDraggedRoomOrder(moveItem(baseIds, drag.startIndex, targetIndex))
  }

  async function handleRoomDragEnd(event) {
    const drag = roomDrag.current
    if (!drag || event.pointerId !== drag.pointerId) return
    roomDrag.current = null
    setDragOffset(0)
    setDraggedRoomId(null)

    const finalOrder = draggedRoomOrder
    setDraggedRoomOrder(null)
    const originalOrder = rooms.map((item) => item.id)
    if (finalOrder && finalOrder.some((id, index) => originalOrder[index] !== id)) {
      const { error } = await reorderRooms(finalOrder)
      if (error) setMessage({ type: 'error', text: 'Could not save the new room order. Please try again.' })
    }
  }

  function handleRoomDragCancel() {
    roomDrag.current = null
    setDragOffset(0)
    setDraggedRoomId(null)
    setDraggedRoomOrder(null)
  }

  const freshnessColors = {
    overdue: 'var(--danger)',
    soon: 'var(--accent)',
    fresh: 'var(--primary)',
    none: 'var(--line)',
  }

  return (
    <PullToRefresh onRefresh={refetch}>
    <main className="household-page">
      <header className="household-heading">
        <p>{members.length} {members.length === 1 ? 'person' : 'people'} · {rooms.length} {rooms.length === 1 ? 'room' : 'rooms'}</p>
        <h1>Our house</h1>
      </header>

      {message && (
        <p className={`household-message household-message-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.text}
        </p>
      )}

      <section className="household-week-card" aria-labelledby="household-week-title">
        <p className="household-eyebrow" id="household-week-title">This week</p>
        <h2>{currentWeekCount} {currentWeekCount === 1 ? 'chore' : 'chores'} done</h2>
        <p className={`household-week-delta${difference < 0 ? ' household-week-delta-down' : ''}`}>
          {difference === 0
            ? 'Same as last week'
            : `${Math.abs(difference)} ${difference < 0 ? 'fewer' : 'more'} than last week`}
        </p>
        <div className="household-week-members">
          {members.map((member, index) => {
            const count = currentWeekLogs.filter((log) => log.user_id === member.id).length
            return (
              <div className="household-week-member" key={member.id}>
                <MemberAvatar member={member} index={index} className="household-week-avatar" />
                <strong>{displayName(member)}</strong>
                <span className="household-week-track" aria-hidden="true">
                  <span style={{ width: `${(count / maxMemberCount) * 100}%` }} />
                </span>
                <span className="household-week-count">{count}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="household-section" aria-labelledby="household-people-title">
        <h2 id="household-people-title">People</h2>
        <div className="household-card">
          {members.map((member, index) => {
            const openChores = tasks.filter((task) => task.assigned_to === member.id && isOpenTask(task))
            const lateCount = openChores.filter(isOverdue).length
            return (
              <div
                className="household-person-row"
                key={member.id}
                role="button"
                tabIndex={0}
                onClick={() => openMemberChores(member)}
                onKeyDown={(e) => { if (e.key === 'Enter') openMemberChores(member) }}
              >
                <MemberAvatar member={member} index={index} />
                <div className="household-person-copy">
                  <strong>
                    {displayName(member)}
                    {member.id === me.id && <span className="household-you-badge">You</span>}
                  </strong>
                  <span className={lateCount > 0 ? 'household-person-late' : ''}>
                    {openChores.length} {openChores.length === 1 ? 'chore' : 'chores'} on
                    {lateCount > 0 ? ` · ${lateCount} late` : ''}
                  </span>
                </div>
                {member.id === me.id ? (
                  <ChevronRight className="household-chevron" size={22} aria-hidden="true" />
                ) : (
                  <button
                    type="button"
                    className="household-room-delete"
                    onClick={(e) => { e.stopPropagation(); handleRemoveMember(member) }}
                    disabled={busy}
                    aria-label={`Remove ${displayName(member)}`}
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            )
          })}
          <div className="household-invite-row">
            <div className="household-invite-copy">
              <strong>Invite someone</strong>
              <span>Code <code>{household.invite_code}</code></span>
            </div>
            <button type="button" className="household-copy-button" onClick={handleCopyInvite}>
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </section>

      <section className="household-section" aria-labelledby="household-rooms-title">
        <div className="household-section-heading">
          <h2 id="household-rooms-title">Rooms</h2>
          <button type="button" className="household-add-room" onClick={() => { setAddingRoom((value) => !value); setMessage(null) }}>
            {addingRoom ? <X size={18} /> : <Plus size={18} />}
            {addingRoom ? 'Cancel' : 'Add room'}
          </button>
        </div>

        {addingRoom && (
          <form className="household-room-add-form" onSubmit={handleAddRoom}>
            <input
              type="text"
              value={newRoomName}
              onChange={(event) => setNewRoomName(event.target.value)}
              placeholder="Room name"
              aria-label="New room name"
              autoFocus
            />
            <button type="submit" className="household-inline-primary" disabled={busy || !newRoomName.trim()}>
              Add
            </button>
          </form>
        )}

        {displayedRooms.length > 0 ? (
          <div className="household-card household-room-list">
            {displayedRooms.map((room, index) => {
              const freshness = roomFreshness(room, tasks)
              const isEditing = editingRoomId === room.id
              const isDragging = draggedRoomId === room.id
              return (
                <div
                  className={`household-room-row${isDragging ? ' household-room-row-dragging' : ''}`}
                  key={room.id}
                  role={isEditing ? undefined : 'button'}
                  tabIndex={isEditing ? undefined : 0}
                  onClick={isEditing ? undefined : () => openRoomChores(room)}
                  onKeyDown={isEditing ? undefined : (e) => { if (e.key === 'Enter') openRoomChores(room) }}
                  style={isDragging ? { transform: `translateY(${dragOffset}px)` } : undefined}
                >
                  {isEditing ? (
                    <form className="household-room-edit-form" onSubmit={(event) => handleSaveRoom(event, room)}>
                      <input
                        type="text"
                        value={roomName}
                        onChange={(event) => setRoomName(event.target.value)}
                        aria-label={`Rename ${room.name}`}
                        autoFocus
                      />
                      <button type="submit" className="household-inline-primary" disabled={busy}>Save</button>
                      <button type="button" className="household-inline-secondary" disabled={busy} onClick={() => setEditingRoomId(null)}>Cancel</button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="household-room-drag"
                        aria-label={`Reorder ${room.name}`}
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={(e) => handleRoomDragStart(e, room, index)}
                        onPointerMove={handleRoomDragMove}
                        onPointerUp={handleRoomDragEnd}
                        onPointerCancel={handleRoomDragCancel}
                      >
                        <GripVertical size={18} />
                      </button>
                      <button type="button" className="household-room-name" onClick={(e) => { e.stopPropagation(); beginEditRoom(room) }} aria-label={`Edit ${room.name}`}>
                        {room.name}
                      </button>
                      <span className="household-room-track" aria-hidden="true">
                        <span
                          className={`household-room-fill household-room-fill-${freshness.state}`}
                          style={{ width: `${freshness.percent}%`, backgroundColor: freshnessColors[freshness.state] }}
                        />
                      </span>
                      <span className={`household-room-status household-room-status-${freshness.state}`}>{freshness.label}</span>
                      <button type="button" className="household-room-delete" onClick={(e) => { e.stopPropagation(); handleDeleteRoom(room) }} aria-label={`Delete ${room.name}`} disabled={busy}>
                        <X size={18} />
                      </button>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <p className="household-empty">No rooms yet. Add one to organize chores.</p>
        )}
        <p className="household-room-note">
          Based on this room&rsquo;s recurring chores: full right after one is done, fading to Overdue by its next due date. One-off chores don&rsquo;t affect it. Drag the handle to reorder rooms.
        </p>
      </section>

      <section className="household-section" aria-labelledby="household-settings-title">
        <h2 id="household-settings-title">Settings</h2>
        <div className="household-card household-settings-card">
          {editingProfile ? (
            <form className="household-profile-form" onSubmit={handleSaveProfile}>
              <label>
                Display name
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(event) => setProfileForm((current) => ({ ...current, name: event.target.value }))}
                  autoFocus
                />
              </label>
              <label>
                Emoji
                <input
                  type="text"
                  maxLength={8}
                  value={profileForm.avatar}
                  onChange={(event) => setProfileForm((current) => ({ ...current, avatar: event.target.value }))}
                />
              </label>
              <div className="household-profile-actions">
                <button type="submit" className="household-inline-primary" disabled={busy}>Save profile</button>
                <button type="button" className="household-inline-secondary" disabled={busy} onClick={() => setEditingProfile(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <button type="button" className="household-setting-row" onClick={beginEditProfile}>
              <strong>Your profile</strong>
              <span>{displayName(me)} <Pencil size={16} /></span>
            </button>
          )}
          <button
            type="button"
            className="household-setting-row"
            onClick={() => setMessage({ type: 'success', text: 'Notification settings are coming in a future update.' })}
          >
            <strong>Notifications</strong>
            <span>Coming soon <ChevronRight size={20} /></span>
          </button>
          <button type="button" className="household-setting-row" onClick={handleSignOut}>
            <strong>Sign out</strong>
            <span><LogOut size={18} /></span>
          </button>
          <button
            type="button"
            className="household-setting-row household-leave-button"
            onClick={handleLeaveHousehold}
            disabled={busy}
          >
            <strong>Leave household</strong>
          </button>
        </div>
      </section>

      <BottomNav />

      {choresSheet && (
        <ChoreListSheet
          title={choresSheet.title}
          chores={choresSheet.chores}
          members={members}
          onClose={() => setChoresSheet(null)}
        />
      )}
    </main>
    </PullToRefresh>
  )
}

export default HouseholdPage
