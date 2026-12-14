import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import {
  CHORE_STATUS_COLORS,
  choreStatus,
  initials,
  isOpenTask,
  personColor,
  personTextColor,
} from '../lib/chores.js'
import '../styles/QuickAddSheet.css'
import '../styles/ChoreListSheet.css'

// Shared by the Household tab's room and person drill-downs - tapping a
// room or a member both just want "which chores point at this", rendered
// the same way, so there's one sheet instead of two near-identical ones.
function ChoreListSheet({ title, chores, members, onClose }) {
  return (
    <div className="sheet-overlay" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {chores.length === 0 ? (
          <p className="sheet-hint">No chores here yet.</p>
        ) : (
          <div className="chore-list-sheet">
            {chores.map((chore) => {
              const assigneeIndex = members.findIndex((member) => member.id === chore.assigned_to)
              const assignee = members[assigneeIndex]
              const status = choreStatus(chore)
              const open = isOpenTask(chore)
              return (
                <Link
                  key={chore.id}
                  to={`/chores/${chore.id}`}
                  className="chore-list-sheet-row"
                  onClick={onClose}
                >
                  {assignee ? (
                    <span
                      className="chore-list-sheet-avatar"
                      style={{ backgroundColor: personColor(assigneeIndex), color: personTextColor(assigneeIndex) }}
                      aria-hidden="true"
                    >
                      {assignee.avatar && assignee.avatar !== '🙂' ? assignee.avatar : initials(assignee)}
                    </span>
                  ) : (
                    <span className="chore-list-sheet-avatar chore-list-sheet-avatar-unassigned" aria-hidden="true" />
                  )}
                  <span className="chore-list-sheet-copy">
                    <strong className={open ? '' : 'chore-list-sheet-done'}>{chore.name}</strong>
                    <span style={{ color: CHORE_STATUS_COLORS[status.state] }}>{status.label}</span>
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default ChoreListSheet
