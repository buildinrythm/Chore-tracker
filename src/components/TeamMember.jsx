import '../styles/TeamMember.css'

function TeamMember({ avatar, name, tasksCompleted, color, crown }) {
  return (
    <div className="tm-container">
      <div className="tm-avatar-wrap">
        <div className="tm-avatar-circle" style={{ backgroundColor: color }}>
          <span className="tm-avatar">{avatar}</span>
        </div>
        {crown && <span className="tm-crown" aria-label="Top this week">👑</span>}
      </div>
      <h2>{name}</h2>
      <p>{tasksCompleted} done</p>
    </div>
  )
}

export default TeamMember
