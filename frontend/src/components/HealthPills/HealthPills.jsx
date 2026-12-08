const names = {
  database: 'Database',
  headcount: 'Headcount service',
  person_count: 'Person count',
  cry_detection: 'Cry detection service'
}

export default function HealthPills({ health, error }) {
  if (error) {
    return (
      <ul className="pills">
        <li className="pill pill-red">Backend unreachable</li>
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
        const state = !health || !known ? 'checking' : up ? 'up' : 'down'
        return (
          <li key={key} className={`pill pill-${tone}`}>
            <span className="pill-dot" aria-hidden="true" />
            {names[key]}: {state}
          </li>
        )
      })}
    </ul>
  )
}
