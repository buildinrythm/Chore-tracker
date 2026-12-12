import '../styles/TeamMember.css'
import { Crown } from 'lucide-react'

function TeamMember({ avatar, name, tasksCompleted, color, textColor, crown }) {
  return (
    <div className="tm-container">
      <div className="tm-avatar-wrap">
        <div className="tm-avatar-circle" style={{ backgroundColor: color, color: textColor }}>
          <span className="tm-avatar">{avatar}</span>
        </div>
        {crown && <Crown className="tm-crown" aria-label="Top this week" size={18} fill="#E8B23A" color="#B9841B" />}
      </div>
      <h2>{name}</h2>
      <p>{tasksCompleted} done</p>
    </div>
  )
}

export default TeamMember
