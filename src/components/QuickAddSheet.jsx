import { useState } from 'react'
import { X } from 'lucide-react'
import { guessRoom, initials, endOfWeek } from '../lib/chores.js'
import '../styles/QuickAddSheet.css'

const REPEAT_OPTIONS = [
  { value: 'never', label: 'Never' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Custom' },
]

function repeatFromFrequency(frequency) {
  if (!frequency) return 'never'
  if (frequency === 7) return 'weekly'
  if (frequency === 30) return 'monthly'
  return 'custom'
}

function frequencyFromRepeat(repeat, customDays) {
  if (repeat === 'never') return null
  if (repeat === 'weekly') return 7
  if (repeat === 'monthly') return 30
  return Number(customDays) || null
}

function dateInputValue(date) {
  return date.toISOString().slice(0, 10)
}

// Seeds the form's initial state from an existing chore (edit mode) or
// blank defaults (add mode). The component is only ever mounted while the
// sheet is open (the parent conditionally renders it), so this only needs
// to run once per mount via useState's lazy initializer - no effect needed
// to "reset" the form when it reopens.
function initialFieldsFor(initialChore, me) {
  if (!initialChore) {
    return {
      name: '', roomId: null, roomTouched: false, who: 'anyone',
      when: 'week', customDate: '', repeat: 'never', customDays: '', takeTurns: false, description: '',
    }
  }
  const repeat = repeatFromFrequency(initialChore.frequency)
  return {
    name: initialChore.name,
    roomId: initialChore.room_id || null,
    roomTouched: true,
    who: initialChore.assigned_to === me.id ? 'me' : (initialChore.assigned_to || 'anyone'),
    when: initialChore.frequency ? 'week' : 'date',
    customDate: initialChore.frequency ? '' : (initialChore.due_date || ''),
    repeat,
    customDays: repeat === 'custom' ? String(initialChore.frequency) : '',
    takeTurns: Boolean(initialChore.rotation && initialChore.rotation.length > 0),
    description: initialChore.description || '',
  }
}

// Used for both adding a new chore (initialChore null) and editing an
// existing one (initialChore set) - onSubmit decides which by calling
// either addChore or updateChore, this component only builds the fields.
// The parent must only render this while the sheet should be open (e.g.
// `{sheetOpen && <QuickAddSheet .../>}`), so each open is a fresh mount.
function QuickAddSheet({ onClose, initialChore, rooms, members, me, addRoom, onSubmit }) {
  const isEditing = Boolean(initialChore)
  const initial = initialFieldsFor(initialChore, me)

  const [name, setName] = useState(initial.name)
  const [roomId, setRoomId] = useState(initial.roomId)
  const [roomTouched, setRoomTouched] = useState(initial.roomTouched)
  const [pickingRoom, setPickingRoom] = useState(false)
  const [addingRoom, setAddingRoom] = useState(false)
  const [newRoomName, setNewRoomName] = useState('')
  const [who, setWho] = useState(initial.who)
  const [when, setWhen] = useState(initial.when)
  const [customDate, setCustomDate] = useState(initial.customDate)
  const [repeat, setRepeat] = useState(initial.repeat)
  const [customDays, setCustomDays] = useState(initial.customDays)
  const [takeTurns, setTakeTurns] = useState(initial.takeTurns)
  const [description, setDescription] = useState(initial.description)
  const [saving, setSaving] = useState(false)

  function handleNameChange(value) {
    setName(value)
    if (!roomTouched) {
      const guessed = guessRoom(value, rooms)
      setRoomId(guessed?.id || null)
    }
  }

  function selectRoom(id) {
    setRoomId(id)
    setRoomTouched(true)
    setPickingRoom(false)
  }

  // Not a <form> (see below) - nested forms are invalid HTML, and this one
  // is nested inside the chore form. The Android WebView here performs a
  // real default GET navigation on an inner form's submit, reloading the
  // whole page, even though both this and the outer handler call
  // preventDefault() - that's what was closing the sheet and silently
  // dropping the new room before the insert could finish.
  async function handleCreateRoom() {
    if (!newRoomName.trim()) return
    const { error, data } = await addRoom(newRoomName.trim())
    if (!error && data) selectRoom(data.id)
    setAddingRoom(false)
    setNewRoomName('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim() || saving) return

    const frequency = frequencyFromRepeat(repeat, customDays)
    let assignedTo = who === 'anyone' ? null : (who === 'me' ? me.id : who)

    let dueDate = null
    if (!frequency) {
      if (when === 'today') dueDate = dateInputValue(new Date())
      else if (when === 'tomorrow') {
        const tomorrow = new Date()
        tomorrow.setDate(tomorrow.getDate() + 1)
        dueDate = dateInputValue(tomorrow)
      } else if (when === 'date') dueDate = customDate || dateInputValue(endOfWeek())
      else dueDate = dateInputValue(endOfWeek())
    }

    let rotation = null
    if (frequency && takeTurns && members.length > 0) {
      // "Who" defaults to Anyone (assignedTo null), which doesn't mean
      // anything for a rotation - it needs a defined starting turn. Default
      // to the creator, matching ChoreDetails' handleTurnsChange, rather than
      // silently picking whichever member happens to be first in the list.
      const startId = assignedTo || me.id
      const startIndex = members.findIndex((member) => member.id === startId)
      const ordered = startIndex >= 0 ? [...members.slice(startIndex), ...members.slice(0, startIndex)] : members
      rotation = ordered.map((member) => member.id)
      assignedTo = rotation[0]
    }

    setSaving(true)
    const { error } = await onSubmit({ name: name.trim(), roomId, assignedTo, dueDate, frequency, rotation, description })
    setSaving(false)
    if (!error) onClose()
  }

  const selectedRoom = rooms.find((room) => room.id === roomId)
  const otherMembers = members.filter((member) => member.id !== me.id)

  return (
    <div className="sheet-overlay" onClick={onClose}>
      <form className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2>{isEditing ? 'Edit chore' : 'Quick add'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <input
          autoFocus
          type="text"
          className="sheet-name-input"
          placeholder="What needs doing?"
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
        />

        <div className="sheet-field">
          <span className="sheet-label">Room</span>
          {pickingRoom ? (
            <div className="sheet-chip-row">
              <button type="button" className={roomId === null ? 'sheet-chip active' : 'sheet-chip'} onClick={() => selectRoom(null)}>
                No room
              </button>
              {rooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  className={roomId === room.id ? 'sheet-chip active' : 'sheet-chip'}
                  onClick={() => selectRoom(room.id)}
                >
                  {room.name}
                </button>
              ))}
              {addingRoom ? (
                <div className="sheet-new-room">
                  <input
                    autoFocus
                    type="text"
                    placeholder="Room name"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); handleCreateRoom() }
                    }}
                  />
                  <button type="button" className="btn-primary" onClick={handleCreateRoom}>Add</button>
                </div>
              ) : (
                <button type="button" className="sheet-chip sheet-chip-dashed" onClick={() => setAddingRoom(true)}>
                  + New room
                </button>
              )}
            </div>
          ) : (
            <button type="button" className="sheet-room-summary" onClick={() => setPickingRoom(true)}>
              <span>{selectedRoom ? selectedRoom.name : 'No room'}{!roomTouched && selectedRoom ? ' (guessed)' : ''}</span>
              <span className="sheet-change-link">Change</span>
            </button>
          )}
        </div>

        <div className="sheet-field">
          <span className="sheet-label">Who</span>
          <div className="sheet-chip-row">
            <button type="button" className={who === 'anyone' ? 'sheet-chip active' : 'sheet-chip'} onClick={() => setWho('anyone')}>
              Anyone
            </button>
            <button type="button" className={who === 'me' ? 'sheet-chip active' : 'sheet-chip'} onClick={() => setWho('me')}>
              Me
            </button>
            {otherMembers.map((member) => (
              <button
                key={member.id}
                type="button"
                className={who === member.id ? 'sheet-chip active' : 'sheet-chip'}
                onClick={() => setWho(member.id)}
              >
                {initials(member)}
              </button>
            ))}
          </div>
          {who === 'anyone' && <p className="sheet-hint">It goes on Needs doing and anyone can claim it.</p>}
        </div>

        <div className="sheet-field">
          <span className="sheet-label">Description (optional)</span>
          <textarea
            className="sheet-description-input"
            placeholder="Any details worth knowing"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>

        {repeat === 'never' && (
          <div className="sheet-field">
            <span className="sheet-label">When</span>
            <div className="sheet-chip-row">
              <button type="button" className={when === 'today' ? 'sheet-chip active' : 'sheet-chip'} onClick={() => setWhen('today')}>
                Today
              </button>
              <button type="button" className={when === 'tomorrow' ? 'sheet-chip active' : 'sheet-chip'} onClick={() => setWhen('tomorrow')}>
                Tomorrow
              </button>
              <button type="button" className={when === 'week' ? 'sheet-chip active' : 'sheet-chip'} onClick={() => setWhen('week')}>
                This week
              </button>
              <button type="button" className={when === 'date' ? 'sheet-chip active' : 'sheet-chip'} onClick={() => setWhen('date')}>
                Pick a date
              </button>
            </div>
            {when === 'date' && (
              <input type="date" className="sheet-date-input" value={customDate} onChange={(e) => setCustomDate(e.target.value)} />
            )}
          </div>
        )}

        <div className="sheet-field">
          <span className="sheet-label">Repeat</span>
          <div className="sheet-chip-row">
            {REPEAT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={repeat === option.value ? 'sheet-chip active' : 'sheet-chip'}
                onClick={() => setRepeat(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          {repeat === 'custom' && (
            <input
              type="number"
              min="1"
              className="sheet-date-input"
              placeholder="Every how many days?"
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
            />
          )}
          {repeat !== 'never' && (
            <label className="sheet-toggle">
              <input type="checkbox" checked={takeTurns} onChange={(e) => setTakeTurns(e.target.checked)} />
              Take turns
            </label>
          )}
        </div>

        <button type="submit" className="sheet-submit" disabled={!name.trim() || saving}>
          {isEditing ? 'Save changes' : 'Add chore'}
        </button>
      </form>
    </div>
  )
}

export default QuickAddSheet
