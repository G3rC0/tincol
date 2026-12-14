/**
 * StatCard — tarjeta de un indicador (KPI)
 * @param {Component} icon   - ícono de Lucide
 * @param {string}    label  - nombre del indicador
 * @param {string}    value  - valor ya formateado
 * @param {string}    color  - 'yellow' | 'green' | 'coral' | 'blue'
 */
export default function StatCard({ icon: Icon, label, value, color = 'yellow' }) {
  return (
    <div className="stat-card">
      <span className={`stat-card-icon stat-${color}`}>
        <Icon size={20} />
      </span>
      <div>
        <p className="stat-card-label">{label}</p>
        <p className="stat-card-value">{value}</p>
      </div>
    </div>
  )
}