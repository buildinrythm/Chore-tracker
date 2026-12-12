import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useChoreData } from '../hooks/useChoreData.js'
import { choreStatus, frequencyLabel, displayName } from '../lib/chores.js'
import '../styles/ChoreDetails.css'

const STATUS_COLORS = { late: 'var(--danger)', today: 'var(--accent-ink)', soon: 'var(--accent-ink)', later: 'var(--ink-2)', done: 'var(--primary-dark)' }

// Minimal stand-in for Phase 5's real chore details screen (repeats editor,
// rotation/turn order, history, "..." menu, skip/swap). This just proves
// the /chores/:id route and gives completeChore somewhere to be tapped
// from before Phase 5 builds the real UI.
function ChoreDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { tasks, rooms, members, loading, completeChore, deleteChore } = useChoreData()

  if (loading) return null

  const chore = tasks.find((task) => task.id === id)
  if (!chore) {
    return (
      <div className="chore-details">
        <Link to="/chores" className="chore-details-back"><ArrowLeft size={18} /> Back to Chores</Link>
        <p>That chore doesn't exist any more.</p>
      </div>
    )
  }

  const room = rooms.find((r) => r.id === chore.room_id)
  const assignee = members.find((m) => m.id === chore.assigned_to)
  const status = choreStatus(chore)

  async function handleComplete() {
    await completeChore(chore)
  }

  async function handleDelete() {
    if (window.confirm(`Delete "${chore.name}"?`)) {
      await deleteChore(chore.id)
      navigate('/chores')
    }
  }

  return (
    <div className="chore-details">
      <Link to="/chores" className="chore-details-back"><ArrowLeft size={18} /> Back to Chores</Link>

      {room && <span className="chore-details-room">{room.name}</span>}
      <h1>{chore.name}</h1>
      <p className="chore-details-status" style={{ color: STATUS_COLORS[status.state] }}>
        {status.label}{assignee ? ` · ${displayName(assignee)}'s turn` : ''}
      </p>

      {chore.frequency && (
        <p className="chore-details-row">Repeats: {frequencyLabel(chore.frequency)}</p>
      )}

      <div className="chore-details-actions">
        <button type="button" className="btn-primary" onClick={handleComplete}>Mark as done</button>
        <button type="button" className="btn-secondary" onClick={handleDelete}>Delete</button>
      </div>
    </div>
  )
}

export default ChoreDetails
