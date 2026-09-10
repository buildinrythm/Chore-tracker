import '../styles/StatCard.css'

function StatCard({ title, count, valueColor }) {
  return (
    <div className="stat-card">
      <h2>{title}</h2>
      <p style={valueColor ? { color: valueColor } : undefined}>{count}</p>
    </div>
  )
}

export default StatCard
