import { useState, useEffect, useMemo, useCallback } from 'react'
import AnimatedNumber from '../components/AnimatedNumber'
import { useUsers } from '../context/UsersContext'

const sumType = (person, type) => (person?.[type] ?? []).reduce((a, i) => a + (i.amount || 0), 0)

function getNetWorth(month, peopleIds) {
  if (!month) return 0
  const assets = peopleIds.reduce((a, p) => a + sumType(month[p], 'assets'), 0)
  const debt   = peopleIds.reduce((a, p) => a + sumType(month[p], 'debt'), 0)
  return assets - debt
}

function getAssets(month, peopleIds) {
  if (!month) return 0
  return peopleIds.reduce((a, p) => a + sumType(month[p], 'assets'), 0)
}

function amortizedBalance(principal, annualRate, remainingMonths, monthsAhead) {
  if (monthsAhead <= 0) return principal
  if (remainingMonths <= 0) return 0
  if (!annualRate) return Math.max(principal - (principal / remainingMonths) * monthsAhead, 0)
  const r   = annualRate / 100 / 12
  const pmt = principal * r / (1 - Math.pow(1 + r, -remainingMonths))
  const bal = principal * Math.pow(1 + r, monthsAhead)
            - pmt * (Math.pow(1 + r, monthsAhead) - 1) / r
  return Math.max(bal, 0)
}

function buildLoanMap(templates, peopleIds) {
  const map = {}
  for (const person of peopleIds) {
    for (const item of (templates?.[person]?.debt ?? [])) {
      if (typeof item === 'object' && (item.rate || item.period)) {
        map[`${person}/${item.label}`] = { rate: item.rate, period: item.period }
      }
    }
  }
  return map
}

function calcProjectedDebt(lastMonthData, loanMap, monthsAhead, peopleIds) {
  let total = 0
  for (const person of peopleIds) {
    for (const item of (lastMonthData?.[person]?.debt ?? [])) {
      const loan = loanMap[`${person}/${item.label}`]
      if (loan?.rate && loan?.period) {
        total += amortizedBalance(item.amount, loan.rate, loan.period, monthsAhead)
      } else {
        total += item.amount
      }
    }
  }
  return total
}

const _currencyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const fmtCurrency = (val) => _currencyFmt.format(val || 0)

function linearRegression(points) {
  const n = points.length
  const sumX  = points.reduce((a, p) => a + p.x, 0)
  const sumY  = points.reduce((a, p) => a + p.y, 0)
  const sumXY = points.reduce((a, p) => a + p.x * p.y, 0)
  const sumX2 = points.reduce((a, p) => a + p.x * p.x, 0)
  const denom = n * sumX2 - sumX * sumX
  if (denom === 0) return null
  const slope     = (n * sumXY - sumX * sumY) / denom
  const intercept = (sumY - slope * sumX) / n
  return { slope, intercept }
}

function buildForecast(model, trendData, loanMap, lastMonthData, peopleIds) {
  if (trendData.length < 2) return null
  const lastAssets = trendData[trendData.length - 1].assets
  const n = trendData.length
  const debtAt = (m) => calcProjectedDebt(lastMonthData, loanMap, m, peopleIds)

  if (model === 'linear') {
    const reg = linearRegression(trendData.map((d, i) => ({ x: i, y: d.assets })))
    if (!reg) return null
    const project = (m) => reg.slope * (n - 1 + m) + reg.intercept - debtAt(m)
    return {
      monthlyDelta: project(1) - project(0),
      yearlyDelta:  project(12) - project(0),
      monthsTo: (target) => {
        for (let m = 1; m <= 600; m++) if (project(m) >= target) return m
        return null
      },
    }
  }

  if (model === 'exp') {
    if (trendData.some(d => d.assets <= 0)) return { invalid: 'exponential requires all asset values to be positive' }
    const logPoints = trendData.map((d, i) => ({ x: i, y: Math.log(d.assets) }))
    const reg = linearRegression(logPoints)
    if (!reg) return null
    const projectAssets = (m) => Math.exp(reg.slope * (n - 1 + m) + reg.intercept)
    const project       = (m) => projectAssets(m) - debtAt(m)
    return {
      monthlyDelta: project(1) - project(0),
      yearlyDelta:  project(12) - project(0),
      monthsTo: (target) => {
        for (let m = 1; m <= 600; m++) if (project(m) >= target) return m
        return null
      },
    }
  }

  if (model === 'avg') {
    const deltas   = trendData.slice(1).map((d, i) => d.assets - trendData[i].assets)
    const avgDelta = deltas.reduce((a, b) => a + b, 0) / deltas.length
    const project  = (m) => lastAssets + avgDelta * m - debtAt(m)
    return {
      monthlyDelta: project(1) - project(0),
      yearlyDelta:  project(12) - project(0),
      monthsTo: (target) => {
        for (let m = 1; m <= 600; m++) if (project(m) >= target) return m
        return null
      },
    }
  }

  return null
}

const LOOKBACKS = [
  { label: '6 months', months: 6 },
  { label: '1 year',   months: 12 },
  { label: '2 years',  months: 24 },
  { label: 'all time', months: null },
]

const MODELS = [
  { id: 'linear', label: 'linear' },
  { id: 'exp',    label: 'exponential' },
  { id: 'avg',    label: 'moving avg' },
]

function SummaryCard({ label, value, numericValue, sub, subColor }) {
  return (
    <div className="bg-cream border border-mist rounded-[14px] p-4 flex-1">
      <div className="text-stone text-xs uppercase tracking-widest mb-2">{label}</div>
      <div className="text-2xl leading-tight">
        {numericValue != null
          ? <AnimatedNumber value={numericValue} />
          : <span className="financial-figure">{value}</span>
        }
      </div>
      {sub && <div className={`text-xs mt-1 ${subColor ?? 'text-stone'}`}>{sub}</div>}
    </div>
  )
}

function StatRow({ label, value, sub, subColor }) {
  return (
    <div className="flex items-baseline justify-between py-2.5 border-b border-mist last:border-0">
      <span className="text-stone text-sm">{label}</span>
      <div className="text-right">
        <span className="text-bark text-sm">{value}</span>
        {sub && <span className={`text-xs ml-2 ${subColor ?? 'text-stone'}`}>{sub}</span>}
      </div>
    </div>
  )
}

export default function FI() {
  const { allPeople, loaded: usersLoaded } = useUsers()
  const peopleIds = useMemo(() => allPeople.map(p => p.id), [allPeople])
  const [allMonths,    setAllMonths]    = useState({})
  const [templates,    setTemplates]    = useState({})
  const [planSettings, setPlanSettings] = useState({})
  const [loading,      setLoading]      = useState(true)
  const [fiInput,      setFiInput]      = useState('')
  const [editing,      setEditing]      = useState(false)
  const [lookback,     setLookback]     = useState(12)
  const [model,        setModel]        = useState('linear')

  useEffect(() => {
    Promise.all([
      window.budget.getAllMonths(),
      window.budget.getPlanSettings(),
      window.budget.getTemplates(),
    ]).then(([months, settings, tmpl]) => {
      setAllMonths(months ?? {})
      setPlanSettings(settings ?? {})
      setTemplates(tmpl ?? {})
      setFiInput(settings?.fiTarget != null ? String(settings.fiTarget) : '')
      setLoading(false)
    })
  }, [])

  const sortedMonths = useMemo(
    () => Object.entries(allMonths).sort(([a], [b]) => a.localeCompare(b)),
    [allMonths]
  )

  const historicalData = useMemo(
    () => sortedMonths.map(([key, month]) => ({
      key,
      netWorth: getNetWorth(month, peopleIds),
      assets:   getAssets(month, peopleIds),
    })),
    [sortedMonths, peopleIds]
  )

  const trendData = useMemo(
    () => lookback ? historicalData.slice(-lookback) : historicalData,
    [historicalData, lookback]
  )

  const loanMap       = useMemo(() => buildLoanMap(templates, peopleIds), [templates, peopleIds])
  const lastMonthData = sortedMonths[sortedMonths.length - 1]?.[1] ?? null

  const forecast = useMemo(
    () => buildForecast(model, trendData, loanMap, lastMonthData, peopleIds),
    [model, trendData, loanMap, lastMonthData, peopleIds]
  )

  const fiCalc = useMemo(() => {
    const currentNW = historicalData.at(-1)?.netWorth ?? 0

    const fiTarget = parseFloat(planSettings.fiTarget)
    const hasTarget = !isNaN(fiTarget) && fiTarget > 0

    const monthlyGrowth = forecast && !forecast.invalid ? forecast.monthlyDelta : 0
    const progressPct   = hasTarget ? Math.min((currentNW / fiTarget) * 100, 100) : 0
    const remaining     = hasTarget ? Math.max(fiTarget - currentNW, 0) : null

    let fiDateStr = null
    let monthsToFI = null

    if (hasTarget && forecast && !forecast.invalid) {
      const raw = forecast.monthsTo(fiTarget)
      if (raw != null) {
        monthsToFI = raw
        const d = new Date()
        d.setMonth(d.getMonth() + raw)
        fiDateStr = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      } else if (currentNW >= fiTarget) {
        fiDateStr = 'Already reached'
      }
    }

    const trendDeclining = forecast && !forecast.invalid && forecast.monthlyDelta <= 0

    const yearsToFI = monthsToFI != null
      ? `${Math.floor(monthsToFI / 12)}y ${monthsToFI % 12}mo`
      : null

    const withdrawalAtTarget        = hasTarget ? fiTarget * 0.04 : null
    const monthlyWithdrawalAtTarget = withdrawalAtTarget != null ? withdrawalAtTarget / 12 : null
    const withdrawalNow             = currentNW * 0.04
    const monthlyWithdrawalNow      = withdrawalNow / 12

    return {
      currentNW, fiTarget: hasTarget ? fiTarget : null, hasTarget,
      progressPct, remaining,
      monthlyGrowth, trendDeclining,
      fiDateStr, monthsToFI, yearsToFI,
      withdrawalAtTarget, monthlyWithdrawalAtTarget,
      withdrawalNow, monthlyWithdrawalNow,
    }
  }, [historicalData, forecast, planSettings.fiTarget])

  const handleSave = useCallback(() => {
    const val = parseFloat(fiInput)
    const target = (!isNaN(val) && val > 0) ? val : null
    const updated = { ...planSettings, fiTarget: target }
    setPlanSettings(updated)
    window.budget.savePlanSettings(updated)
    setEditing(false)
  }, [fiInput, planSettings])

  const btnClass = (active) => `px-3 py-1 text-sm rounded border transition-colors duration-150 ${
    active
      ? 'border-moss text-moss'
      : 'border-mist text-stone hover:text-bark hover:border-stone'
  }`

  if (loading || !usersLoaded) return <div className="p-6 text-stone text-sm">loading...</div>

  return (
    <div className="p-6 space-y-5">

      {/* Header + controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-stone text-xs uppercase tracking-widest">financial independence</div>
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="text-stone text-xs uppercase tracking-widest mr-1">model</span>
            {MODELS.map(({ id, label }) => (
              <button key={id} onClick={() => setModel(id)} className={btnClass(model === id)}>{label}</button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-stone text-xs uppercase tracking-widest mr-1">trend</span>
            {LOOKBACKS.map(({ label, months }) => (
              <button key={label} onClick={() => setLookback(months)} className={btnClass(lookback === months)}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      {forecast?.invalid && (
        <div className="text-amber text-sm px-1">{forecast.invalid}</div>
      )}

      {/* Progress card */}
      <div className="bg-warm-white border border-mist rounded-[14px] p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="text-stone text-xs uppercase tracking-widest">progress</div>
          <button
            onClick={() => setEditing(v => !v)}
            className="text-xs border border-mist text-stone hover:text-bark hover:border-stone rounded px-2.5 py-1 transition-colors duration-150"
          >{editing ? 'cancel' : 'edit target'}</button>
        </div>

        <div className="flex gap-4">
          <SummaryCard label="current net worth" numericValue={fiCalc.currentNW} />
          <SummaryCard
            label="fi target"
            value={fiCalc.hasTarget ? fmtCurrency(fiCalc.fiTarget) : '—'}
            sub={!fiCalc.hasTarget ? 'set a target below' : undefined}
          />
          <SummaryCard
            label="remaining"
            value={fiCalc.hasTarget ? fmtCurrency(fiCalc.remaining) : '—'}
            sub={fiCalc.hasTarget ? `${fiCalc.progressPct.toFixed(1)}% complete` : undefined}
            subColor="text-stone"
          />
          <SummaryCard
            label="est. fi date"
            value={
              !fiCalc.hasTarget ? '—'
              : fiCalc.trendDeclining ? '—'
              : (fiCalc.fiDateStr ?? '—')
            }
            sub={
              fiCalc.trendDeclining ? 'trend declining'
              : fiCalc.yearsToFI ? `~${fiCalc.yearsToFI} from now`
              : !fiCalc.hasTarget ? 'set a target'
              : undefined
            }
            subColor={fiCalc.trendDeclining ? 'text-amber' : 'text-stone'}
          />
        </div>

        {fiCalc.hasTarget && (
          <div className="mt-4 w-full bg-mist rounded-full h-1.5">
            <div
              className="bg-moss h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${fiCalc.progressPct}%` }}
            />
          </div>
        )}

        {editing && (
          <div className="mt-4 flex items-center gap-3">
            <span className="text-stone text-sm">fi target</span>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone text-sm pointer-events-none">$</span>
              <input
                type="number"
                value={fiInput}
                onChange={e => setFiInput(e.target.value)}
                placeholder="2000000"
                className="bg-cream border border-mist rounded px-3 py-1.5 pl-6 text-sm text-bark w-48 focus:outline-none focus:border-moss transition-colors duration-150"
              />
            </div>
            <button
              onClick={handleSave}
              className="px-3 py-1.5 text-sm bg-moss hover:opacity-85 text-bark rounded transition-all duration-150"
            >save</button>
          </div>
        )}
      </div>

      {/* Growth & timeline */}
      <div className="bg-warm-white border border-mist rounded-[14px] p-5">
        <div className="text-stone text-xs uppercase tracking-widest mb-3">growth</div>
        <StatRow
          label="avg monthly net worth growth"
          value={`${fiCalc.monthlyGrowth >= 0 ? '+' : ''}${fmtCurrency(fiCalc.monthlyGrowth)}/mo`}
          subColor={fiCalc.monthlyGrowth >= 0 ? 'text-sage' : 'text-amber'}
        />
        <StatRow
          label="avg yearly net worth growth"
          value={`${fiCalc.monthlyGrowth * 12 >= 0 ? '+' : ''}${fmtCurrency(fiCalc.monthlyGrowth * 12)}/yr`}
          subColor={fiCalc.monthlyGrowth >= 0 ? 'text-sage' : 'text-amber'}
        />
        {fiCalc.hasTarget && fiCalc.monthsToFI != null && (
          <StatRow
            label="months to fi"
            value={`${fiCalc.monthsToFI} months`}
            sub={fiCalc.yearsToFI}
            subColor="text-stone"
          />
        )}
        {fiCalc.hasTarget && fiCalc.remaining != null && fiCalc.monthlyGrowth > 0 && (
          <StatRow
            label="gap / monthly growth"
            value={`${(fiCalc.remaining / fiCalc.monthlyGrowth).toFixed(1)} months`}
            sub="simple division check"
            subColor="text-stone opacity-60"
          />
        )}
      </div>

      {/* Withdrawal estimates */}
      <div className="bg-warm-white border border-mist rounded-[14px] p-5">
        <div className="flex items-baseline justify-between mb-3">
          <div className="text-stone text-xs uppercase tracking-widest">withdrawal estimate</div>
          <div className="text-stone text-xs opacity-60">4% rule</div>
        </div>
        {fiCalc.hasTarget && (
          <StatRow
            label="annual income at fi target"
            value={fmtCurrency(fiCalc.withdrawalAtTarget)}
            sub={`${fmtCurrency(fiCalc.monthlyWithdrawalAtTarget)}/mo`}
            subColor="text-stone"
          />
        )}
        <StatRow
          label="annual income at current nw"
          value={fmtCurrency(fiCalc.withdrawalNow)}
          sub={`${fmtCurrency(fiCalc.monthlyWithdrawalNow)}/mo`}
          subColor="text-stone"
        />
        {fiCalc.hasTarget && (
          <StatRow
            label="income gap to close"
            value={fmtCurrency((fiCalc.withdrawalAtTarget ?? 0) - fiCalc.withdrawalNow)}
            sub="additional annual income needed"
            subColor="text-stone opacity-60"
          />
        )}
      </div>

    </div>
  )
}
