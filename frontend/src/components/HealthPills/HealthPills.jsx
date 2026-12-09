import { IconAlertTriangle, IconCheckCircle, IconClock } from '../Icons/Icons.jsx'

const names = {
  database: 'Database',
  headcount: 'Headcount AI',
  person_count: 'Occupancy AI',
  cry_detection: 'Cry Audio AI'
}

export default function HealthPills({ health, error }) {
  if (error) {
    return (
      <ul className="pills" aria-label="Service health">
        <li className="pill pill-red">
          <IconAlertTriangle size={13} />
          <span>Backend unreachable</span>
        </li>
      </ul>
    )
  }
  const services = health?.services || {}
  return (
    <ul className="pills" aria-label="Service health">
      {Object.keys(names).map((key) => {
        const known = key in services
        const up = services[key] === true
        const tone = !health || !known ? 'gray' : up ? 'green' : 'red'
        const state = !health || !known ? 'Checking' : up ? 'Operational' : 'Offline'
        return (
          <li key={key} className={`pill pill-${tone}`}>
            {tone === 'green' ? (
              <IconCheckCircle size={13} />
            ) : tone === 'red' ? (
              <IconAlertTriangle size={13} />
            ) : (
              <IconClock size={13} />
            )}
            <span className="pill-name">{names[key]}</span>
            <span className="pill-state">{state}</span>
          </li>
        )
      })}
    </ul>
  )
}
