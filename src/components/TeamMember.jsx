import '../styles/TeamMember.css'

function TeamMember({ avatar, name, tasksCompleted, color }) {
  return (
    <div className="tm-container">
      <div className="tm-avatar-circle" style={{ backgroundColor: color }}>
        <span className="tm-avatar">{avatar}</span>
      </div>
      <h2>{name}</h2>
      <p>{tasksCompleted} done</p>
    </div>
  )
}

export default TeamMember
