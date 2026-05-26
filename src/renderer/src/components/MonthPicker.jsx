import { useMemo, memo } from 'react'

export default memo(function MonthPicker({ value, onChange }) {
  const options = useMemo(() => {
    const opts = []
    const now = new Date()
    for (let i = 0; i <= 24; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      opts.push({ key, label })
    }
    return opts
  }, [])

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="bg-warm-white border border-mist text-bark text-sm rounded px-2 py-1 focus:outline-none focus:border-moss cursor-pointer transition-colors duration-150"
    >
      {options.map(({ key, label }) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  )
})
