import { useState, useEffect, useMemo, useCallback } from 'react'
import { useUsers } from '../context/UsersContext'

const sumType = (person, type) => (person?.[type] ?? []).reduce((a, i) => a + (i.amount || 0), 0)

function getTotals(month, peopleIds) {
  if (!month) return { income: 0, assets: 0, debt: 0, netWorth: 0 }
  const income = peopleIds.reduce((a, p) => a + sumType(month[p], 'income'), 0)
  const assets = peopleIds.reduce((a, p) => a + sumType(month[p], 'assets'), 0)
  const debt   = peopleIds.reduce((a, p) => a + sumType(month[p], 'debt'), 0)
  return { income, assets, debt, netWorth: assets - debt }
}

const _currencyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const fmtCurrency = (val) => _currencyFmt.format(val || 0)

const fmtMonthKey = (key) => {
  const [year, month] = key.split('-')
  return new Date(year, month - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

function calcSavingsRate(monthData, prevMonthData, income, exclusions, peopleIds) {
  if (!prevMonthData || income <= 0) return null
  const nwDelta = getTotals(monthData, peopleIds).netWorth - getTotals(prevMonthData, peopleIds).netWorth
  let excludedDelta = 0
  for (const person of peopleIds) {
    for (const label of (exclusions?.[person] ?? [])) {
      const cur  = (monthData?.[person]?.assets  ?? []).find((i) => i.label === label)?.amount ?? 0
      const prev = (prevMonthData?.[person]?.assets ?? []).find((i) => i.label === label)?.amount ?? 0
      excludedDelta += cur - prev
    }
  }
  return ((nwDelta - excludedDelta) / income) * 100
}

export default function History() {
  const { allPeople, loaded: usersLoaded } = useUsers()
  const peopleIds = useMemo(() => allPeople.map(p => p.id), [allPeople])
  const [allMonths, setAllMonths] = useState({})
  const [archived, setArchived] = useState({})
  const [exclusions, setExclusions] = useState({})
  const [loading, setLoading] = useState(true)
  const [visibleCount, setVisibleCount] = useState(12)

  useEffect(() => {
    Promise.all([window.budget.getAllMonths(), window.budget.getTemplates()]).then(([months, templates]) => {
      const archivedState = {}
      for (const [key, month] of Object.entries(months ?? {})) {
        if (month._archived) archivedState[key] = true
      }
      setAllMonths(months ?? {})
      setArchived(archivedState)
      setExclusions(templates?.excludeFromSavingsRate ?? {})
      setLoading(false)
    })
  }, [])

  const toggleArchive = useCallback(async (key) => {
    const newVal = !archived[key]
    await window.budget.setArchived(key, newVal)
    setArchived((prev) => ({ ...prev, [key]: newVal }))
  }, [archived])

  const rows = useMemo(
    () => Object.entries(allMonths)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, month], i, arr) => {
        const t = getTotals(month, peopleIds)
        const prevMonth = arr[i + 1]?.[1] ?? null
        const nwChange = prevMonth ? t.netWorth - getTotals(prevMonth, peopleIds).netWorth : null
        const savingsRate = prevMonth ? calcSavingsRate(month, prevMonth, t.income, exclusions, peopleIds) : null
        return { key, label: fmtMonthKey(key), ...t, nwChange, savingsRate: savingsRate !== null ? Math.round(savingsRate) : null }
      }),
    [allMonths, exclusions, peopleIds]
  )

  if (loading || !usersLoaded) return <div className="p-6 text-stone text-sm">loading...</div>

  if (rows.length === 0) {
    return (
      <div className="p-6">
        <div className="text-stone text-xs uppercase tracking-widest mb-4">history</div>
        <div className="bg-warm-white border border-mist rounded-[14px] p-8 text-center">
          <p className="text-stone text-sm mb-2">no data yet</p>
          <p className="text-stone text-sm opacity-60">go to data entry to add your first month</p>
        </div>
      </div>
    )
  }

  const handleExport = async () => {
    const XLSX = await import('xlsx')
    const outputRows = [['Month', 'Person', 'Type', 'Label', 'Amount']]
    for (const [monthKey, month] of Object.entries(allMonths).sort(([a], [b]) => a.localeCompare(b))) {
      for (const person of peopleIds) {
        for (const type of ['income', 'assets', 'debt']) {
          for (const item of (month[person]?.[type] ?? [])) {
            if (item.label) outputRows.push([monthKey, person, type, item.label, item.amount])
          }
        }
      }
    }
    const ws = XLSX.utils.aoa_to_sheet(outputRows)
    ws['!cols'] = [{ wch: 10 }, { wch: 12 }, { wch: 8 }, { wch: 24 }, { wch: 14 }]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Budget Export')
    const date = new Date().toISOString().slice(0, 10)
    XLSX.writeFile(wb, `budget-backup-${date}.xlsx`)
  }

  const visibleRows = rows.slice(0, visibleCount)
  const allLoaded   = visibleCount >= rows.length

  const th = 'px-4 py-2.5 text-stone text-xs uppercase tracking-widest font-medium'

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-5">
        <div className="text-stone text-xs uppercase tracking-widest">history</div>
        <button
          onClick={handleExport}
          className="text-sm text-stone hover:text-bark border border-mist hover:border-stone rounded px-3 py-1 transition-colors duration-150"
        >↓ export</button>
      </div>
      <div className="bg-warm-white border border-mist rounded-[14px] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-mist">
              <th className={`${th} text-left`}>month</th>
              <th className={`${th} text-right`}>income</th>
              <th className={`${th} text-right`}>assets</th>
              <th className={`${th} text-right text-amber`}>debt</th>
              <th className={`${th} text-right`}>net worth</th>
              <th className={`${th} text-right`}>mom</th>
              <th className={`${th} text-right`}>savings rate</th>
              <th className={`${th} text-right`}></th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, i) => (
              <tr key={row.key} className={`border-b border-mist last:border-0 ${i % 2 === 1 ? 'bg-cream/40' : ''}`}>
                <td className="px-4 py-2.5 text-bark">
                  {row.label}
                  {archived[row.key] && (
                    <span className="ml-2 text-stone text-xs opacity-60">archived</span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-right text-bark">{fmtCurrency(row.income)}</td>
                <td className="px-4 py-2.5 text-right text-sage">{fmtCurrency(row.assets)}</td>
                <td className="px-4 py-2.5 text-right text-amber">{row.debt > 0 ? fmtCurrency(row.debt) : '—'}</td>
                <td className="px-4 py-2.5 text-right text-bark font-medium">{fmtCurrency(row.netWorth)}</td>
                <td className={`px-4 py-2.5 text-right ${
                  row.nwChange === null ? 'text-stone opacity-40'
                  : row.nwChange >= 0   ? 'text-sage'
                  : 'text-amber'
                }`}>
                  {row.nwChange === null ? '—' : `${row.nwChange >= 0 ? '+' : ''}${fmtCurrency(row.nwChange)}`}
                </td>
                <td className={`px-4 py-2.5 text-right ${
                  row.savingsRate === null ? 'text-stone opacity-40'
                  : row.savingsRate >= 0  ? 'text-sage'
                  : 'text-amber'
                }`}>
                  {row.savingsRate === null ? '—' : `${row.savingsRate >= 0 ? '+' : ''}${row.savingsRate}%`}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    onClick={() => toggleArchive(row.key)}
                    title={archived[row.key] ? 'unarchive' : 'archive'}
                    className="text-stone opacity-40 hover:opacity-80 text-xs px-1 transition-all duration-150"
                  >
                    {archived[row.key] ? '⊟' : '⊡'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!allLoaded && (
        <button
          onClick={() => setVisibleCount(c => c + 12)}
          className="mt-4 w-full py-2 text-sm text-stone hover:text-bark border border-mist hover:border-stone rounded-[14px] transition-colors duration-150"
        >load more ({rows.length - visibleCount} remaining)</button>
      )}
    </div>
  )
}
