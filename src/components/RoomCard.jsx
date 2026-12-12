import '../styles/RoomCard.css'
import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal, Pencil, Trash2, Check } from 'lucide-react'
import { roomStatusInfo, roomCadenceLabel, getDecayPercentage, STATUS_TONE_COLORS } from '../lib/chores.js'

function RoomMenu({ roomName, onEdit, onDelete }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div className="rc-menu" ref={ref}>
      <button type="button" className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label={`Options for ${roomName}`}>
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div className="rc-menu-dropdown">
          <button type="button" onClick={() => { setOpen(false); onEdit() }}>
            <Pencil size={14} /> Edit
          </button>
          <button type="button" className="rc-menu-danger" onClick={() => { setOpen(false); onDelete() }}>
            <Trash2 size={14} /> Delete
          </button>
        </div>
      )}
    </div>
  )
}

function RoomCard({ room, icon, color, openTasksCount, onMarkCleaned, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(room.name)
  const [editDecayRate, setEditDecayRate] = useState(room.decay_rate)

  function startEditing() {
    setEditName(room.name)
    setEditDecayRate(room.decay_rate)
    setEditing(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!editName.trim()) return
    const { error } = await onUpdate({ name: editName.trim(), decayRate: Number(editDecayRate) || 7 })
    if (!error) setEditing(false)
  }

  function handleDelete() {
    if (window.confirm(`Delete ${room.name}? This also deletes its tasks.`)) {
      onDelete()
    }
  }

  if (editing) {
    return (
      <form className="rc-cont rc-edit-form" onSubmit={handleSave}>
        <input
          autoFocus
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          placeholder="Room name"
        />
        <label className="rc-edit-label">
          Cleaning cadence (days)
          <input
            type="number"
            min="1"
            value={editDecayRate}
            onChange={(e) => setEditDecayRate(e.target.value)}
          />
        </label>
        <div className="rc-edit-actions">
          <button type="submit" className="btn-primary">Save</button>
          <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </form>
    )
  }

  const status = roomStatusInfo(room)
  const toneColor = STATUS_TONE_COLORS[status.tone]
  const decayPercent = getDecayPercentage(room.last_cleaned, room.decay_rate)
  const cleanedToday = status.tone === 'done'

  return (
    <div className="rc-cont">
      <div className="rc-cont-top">
        <span className="rc-icon" style={{ backgroundColor: color }}>{icon}</span>
        <div className="rc-name-pt">
          <h2>{room.name}</h2>
          <p className="rc-status" style={{ color: toneColor }}>{status.label}</p>
        </div>
        <RoomMenu roomName={room.name} onEdit={startEditing} onDelete={handleDelete} />
      </div>
      <div className="decay-bar-bg">
        <div className="decay-bar-fill" style={{ width: `${decayPercent}%`, backgroundColor: toneColor }} />
      </div>
      <div className="rc-last-cleaned-row">
        <p>{roomCadenceLabel(room.decay_rate)} · {openTasksCount} open task{openTasksCount === 1 ? '' : 's'}</p>
        <button
          type="button"
          className={cleanedToday ? 'rc-done-btn rc-done-btn-filled' : 'rc-done-btn'}
          onClick={onMarkCleaned}
          aria-label={cleanedToday ? `${room.name} cleaned today` : `Mark ${room.name} as done`}
        >
          <Check size={16} />
        </button>
      </div>
    </div>
  )
}

export default RoomCard
