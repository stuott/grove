import { useState, useEffect, useMemo } from 'react'
import {
  ComposedChart, Line, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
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

const fmtMonthKey = (key) => {
  const [year, month] = key.split('-')
  return new Date(+year, +month - 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
}

function addMonths(yearMonth, n) {
  const [year, month] = yearMonth.split('-').map(Number)
  const d = new Date(year, month - 1 + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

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

const COLORS = {
  historical: '#3D5A3E',
  projected:  '#6B8F6C',
  grid:       '#D4E6D5',
  axis:       '#8C7B6B',
  tooltip:    '#2C2318',
}

const axisProps = {
  tick: { fill: COLORS.axis, fontSize: 12, fontFamily: 'DM Sans, system-ui, sans-serif', fontWeight: 300 },
  axisLine: { stroke: COLORS.grid },
  tickLine: false,
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const nw   = payload.find(p => p.dataKey === 'netWorth')
  const proj = payload.find(p => p.dataKey === 'projected')
  const bandBottom = payload.find(p => p.dataKey === 'bandBottom')
  const bandDelta  = payload.find(p => p.dataKey === 'bandDelta')
  const low  = bandBottom?.value != null ? bandBottom.value : null
  const high = low != null && bandDelta?.value != null ? low + bandDelta.value : null
  return (
    <div style={{ background: COLORS.tooltip, border: '1px solid #3d5a3e', borderRadius: 8, padding: '8px 12px', fontSize: 13, fontFamily: 'DM Sans, system-ui, sans-serif' }}>
      <p style={{ color: '#D4E6D5', marginBottom: 4, fontSize: 12 }}>{label}</p>
      {nw?.value  != null && <p style={{ color: COLORS.historical, margin: '2px 0' }}>Net Worth: {fmtCurrency(nw.value)}</p>}
      {proj?.value != null && <p style={{ color: COLORS.projected,  margin: '2px 0' }}>Projected: {fmtCurrency(proj.value)}</p>}
      {low != null && high != null && (
        <p style={{ color: '#9AB89B', margin: '2px 0', fontSize: 11 }}>Range: {fmtCurrency(low)} – {fmtCurrency(high)}</p>
      )}
    </div>
  )
}

function SummaryCard({ label, value, numericValue, sub, subColor }) {
  return (
    <div className="bg-warm-white border border-mist rounded-[14px] p-4 flex-1">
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

const LOOKBACKS = [
  { label: '6 months', months: 6 },
  { label: '1 year',   months: 12 },
  { label: '2 years',  months: 24 },
  { label: 'all time', months: null },
]

const HORIZONS = [
  { label: '1 year',  months: 12 },
  { label: '2 years', months: 24 },
  { label: '3 years', months: 36 },
  { label: '5 years', months: 60 },
]

const MODELS = [
  { id: 'linear', label: 'linear' },
  { id: 'exp',    label: 'exponential' },
  { id: 'avg',    label: 'moving avg' },
]

function buildForecast(model, trendData, loanMap, lastMonthData, peopleIds) {
  if (trendData.length < 2) return null
  const lastNW     = trendData[trendData.length - 1].netWorth
  const lastAssets = trendData[trendData.length - 1].assets
  const n = trendData.length
  const debtAt = (m) => calcProjectedDebt(lastMonthData, loanMap, m, peopleIds)

  if (model === 'linear') {
    const reg = linearRegression(trendData.map((d, i) => ({ x: i, y: d.assets })))
    if (!reg) return null
    const residuals = trendData.map((d, i) => d.assets - (reg.slope * i + reg.intercept))
    const variance  = residuals.reduce((a, r) => a + r * r, 0) / n
    const std       = Math.sqrt(variance)
    const project   = (m) => reg.slope * (n - 1 + m) + reg.intercept - debtAt(m)
    return {
      project,
      uncertainty:  (m) => std * Math.sqrt(m) * 1.5,
      monthlyDelta: project(1) - project(0),
      yearlyDelta:  project(12) - project(0),
      monthsTo:     (target) => {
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
    const residuals = logPoints.map((p, i) => p.y - (reg.slope * i + reg.intercept))
    const variance  = residuals.reduce((a, r) => a + r * r, 0) / n
    const std       = Math.sqrt(variance)
    const projectAssets = (m) => Math.exp(reg.slope * (n - 1 + m) + reg.intercept)
    const project       = (m) => projectAssets(m) - debtAt(m)
    return {
      project,
      uncertainty:  (m) => projectAssets(m) * std * Math.sqrt(m) * 1.5,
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
    const variance = deltas.reduce((a, d) => a + (d - avgDelta) ** 2, 0) / deltas.length
    const std      = Math.sqrt(variance)
    const project  = (m) => lastAssets + avgDelta * m - debtAt(m)
    return {
      project,
      uncertainty:  (m) => std * Math.sqrt(m) * 1.5,
      monthlyDelta: project(1) - project(0),
      yearlyDelta:  project(12) - project(0),
      monthsTo:     (target) => {
        for (let m = 1; m <= 600; m++) if (project(m) >= target) return m
        return null
      },
    }
  }

  return null
}

export default function Forecast() {
  const { allPeople, loaded: usersLoaded } = useUsers()
  const peopleIds = useMemo(() => allPeople.map(p => p.id), [allPeople])
  const [allMonths,  setAllMonths]  = useState({})
  const [templates,  setTemplates]  = useState({})
  const [loading,    setLoading]    = useState(true)
  const [lookback,   setLookback]   = useState(12)
  const [horizon,    setHorizon]    = useState(24)
  const [model,      setModel]      = useState('linear')
  const [milestone,  setMilestone]  = useState('')

  useEffect(() => {
    Promise.all([window.budget.getAllMonths(), window.budget.getTemplates()]).then(([months, tmpl]) => {
      setAllMonths(months ?? {})
      setTemplates(tmpl ?? {})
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

  const loanMap      = useMemo(() => buildLoanMap(templates, peopleIds), [templates, peopleIds])
  const lastMonthData = sortedMonths[sortedMonths.length - 1]?.[1] ?? null

  const forecast = useMemo(
    () => buildForecast(model, trendData, loanMap, lastMonthData, peopleIds),
    [model, trendData, loanMap, lastMonthData, peopleIds]
  )

  const chartData = useMemo(() => {
    const result = historicalData.map(d => ({
      month:      fmtMonthKey(d.key),
      netWorth:   d.netWorth,
      projected:  null,
      bandBottom: null,
      bandDelta:  null,
    }))

    if (!forecast || forecast.invalid || historicalData.length === 0) return result

    const lastKey = historicalData[historicalData.length - 1].key
    const lastNW  = historicalData[historicalData.length - 1].netWorth

    result[result.length - 1].projected = lastNW

    for (let m = 1; m <= horizon; m++) {
      const projected   = forecast.project(m)
      const uncertainty = forecast.uncertainty(m)
      result.push({
        month:      fmtMonthKey(addMonths(lastKey, m)),
        netWorth:   null,
        projected,
        bandBottom: projected - uncertainty,
        bandDelta:  uncertainty * 2,
      })
    }

    return result
  }, [historicalData, forecast, horizon])

  const currentNW   = historicalData[historicalData.length - 1]?.netWorth ?? 0
  const projectedNW = forecast && !forecast.invalid ? forecast.project(horizon) : currentNW
  const monthlyGain = forecast && !forecast.invalid ? forecast.monthlyDelta : 0
  const yearlyGain  = forecast && !forecast.invalid ? forecast.yearlyDelta : 0

  const milestoneValue = useMemo(() => {
    const raw = parseFloat(String(milestone).replace(/[^0-9.-]/g, ''))
    return isNaN(raw) ? null : raw
  }, [milestone])

  const milestoneInfo = useMemo(() => {
    if (!milestoneValue) return null
    if (milestoneValue <= currentNW) return { reached: true }
    if (!forecast || forecast.invalid) return { impossible: true }
    const monthsFromNow = forecast.monthsTo(milestoneValue)
    if (monthsFromNow === null) return { impossible: true }
    const years  = Math.floor(monthsFromNow / 12)
    const months = monthsFromNow % 12
    const parts  = []
    if (years  > 0) parts.push(`${years}y`)
    if (months > 0) parts.push(`${months}mo`)
    const eta = new Date()
    eta.setMonth(eta.getMonth() + monthsFromNow)
    return {
      label:  parts.join(' ') || '<1mo',
      etaStr: eta.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
    }
  }, [milestoneValue, currentNW, forecast])

  const tickInterval = Math.max(1, Math.floor(chartData.length / 8))

  const btnClass = (active) => `px-3 py-1 text-sm rounded border transition-colors duration-150 ${
    active
      ? 'border-moss text-moss'
      : 'border-mist text-stone hover:text-bark hover:border-stone'
  }`

  if (loading || !usersLoaded) return <div className="p-6 text-stone text-sm">loading...</div>

  if (sortedMonths.length < 2) {
    return (
      <div className="p-6">
        <div className="text-stone text-xs uppercase tracking-widest mb-4">forecast</div>
        <div className="bg-warm-white border border-mist rounded-[14px] p-8 text-center">
          <p className="text-stone text-sm mb-2">not enough data</p>
          <p className="text-stone text-sm opacity-60">need at least 2 months of data to generate a forecast</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-5">

      {/* Header + controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-stone text-xs uppercase tracking-widest">forecast</div>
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
          <div className="flex items-center gap-1.5">
            <span className="text-stone text-xs uppercase tracking-widest mr-1">horizon</span>
            {HORIZONS.map(({ label, months }) => (
              <button key={label} onClick={() => setHorizon(months)} className={btnClass(horizon === months)}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      {forecast?.invalid && (
        <div className="text-amber text-sm px-1">{forecast.invalid}</div>
      )}

      {/* Summary cards */}
      <div className="flex gap-4">
        <SummaryCard label="current net worth" numericValue={currentNW} />
        <SummaryCard
          label={`projected (${HORIZONS.find(h => h.months === horizon)?.label})`}
          value={forecast?.invalid ? '—' : fmtCurrency(projectedNW)}
          sub={forecast?.invalid ? undefined : `${projectedNW >= currentNW ? '+' : ''}${fmtCurrency(projectedNW - currentNW)} from today`}
          subColor={projectedNW >= currentNW ? 'text-sage' : 'text-amber'}
        />
        <SummaryCard
          label="avg monthly growth"
          value={forecast?.invalid ? '—' : `${monthlyGain >= 0 ? '+' : ''}${fmtCurrency(monthlyGain)}/mo`}
          sub={forecast?.invalid ? undefined : `based on ${trendData.length} months`}
          subColor={monthlyGain >= 0 ? 'text-sage' : 'text-amber'}
        />
        <SummaryCard
          label="yearly run rate"
          value={forecast?.invalid ? '—' : `${yearlyGain >= 0 ? '+' : ''}${fmtCurrency(yearlyGain)}/yr`}
        />
      </div>

      {/* Forecast chart */}
      <div className="bg-warm-white border border-mist rounded-[14px] p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="text-stone text-xs uppercase tracking-widest">net worth forecast</div>
          <div className="flex items-center gap-5 text-xs text-stone">
            <span className="flex items-center gap-1.5">
              <span style={{ display: 'inline-block', width: 18, height: 2, background: COLORS.historical, borderRadius: 1 }} />
              historical
            </span>
            <span className="flex items-center gap-1.5">
              <svg width="18" height="6" viewBox="0 0 18 6" style={{ display: 'inline-block' }}>
                <line x1="0" y1="3" x2="18" y2="3" stroke={COLORS.projected} strokeWidth="2" strokeDasharray="5 3" />
              </svg>
              projected
            </span>
            <span className="flex items-center gap-1.5">
              <span style={{ display: 'inline-block', width: 18, height: 10, background: COLORS.projected, opacity: 0.2, borderRadius: 2 }} />
              uncertainty
            </span>
          </div>
        </div>
        <div style={{ width: '100%', height: 300 }}>
          <ResponsiveContainer>
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={COLORS.historical} stopOpacity={0.08} />
                  <stop offset="95%" stopColor={COLORS.historical} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="month" {...axisProps} interval={tickInterval} />
              <YAxis {...axisProps} tickFormatter={(v) => Math.abs(v) >= 1_000_000 ? `$${(v / 1_000_000).toFixed(1)}M` : `$${(v / 1000).toFixed(0)}k`} width={56} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="bandBottom" stackId="band" stroke="none" fill="transparent" legendType="none" dot={false} activeDot={false} isAnimationActive={false} />
              <Area type="monotone" dataKey="bandDelta"  stackId="band" stroke="none" fill={COLORS.projected} fillOpacity={0.12} legendType="none" dot={false} activeDot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="netWorth"  stroke={COLORS.historical} strokeWidth={2} dot={{ fill: COLORS.historical, r: 2 }} activeDot={{ r: 4 }} connectNulls={false} legendType="none" />
              <Line type="monotone" dataKey="projected" stroke={COLORS.projected}  strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4 }} connectNulls={false} legendType="none" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Milestone calculator */}
      <div className="bg-warm-white border border-mist rounded-[14px] p-5">
        <div className="text-stone text-xs uppercase tracking-widest mb-4">milestone calculator</div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-stone text-sm">reach</span>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone text-sm pointer-events-none">$</span>
            <input
              type="text"
              value={milestone}
              onChange={(e) => setMilestone(e.target.value)}
              placeholder="1,000,000"
              className="bg-cream border border-mist rounded px-3 py-1.5 pl-6 text-sm text-bark w-40 focus:outline-none focus:border-moss transition-colors duration-150"
            />
          </div>
          {!milestone && (
            <span className="text-stone text-sm opacity-60">enter a target to see when you'll reach it</span>
          )}
          {milestoneInfo?.reached && (
            <span className="text-sage text-sm">already reached</span>
          )}
          {milestoneInfo?.impossible && (
            <span className="text-amber text-sm">current trend is flat or declining</span>
          )}
          {milestoneInfo?.label && (
            <div className="flex items-center gap-2">
              <span className="text-stone opacity-40">→</span>
              <span className="text-moss text-sm">~{milestoneInfo.label} from now</span>
              <span className="text-stone text-sm">({milestoneInfo.etaStr})</span>
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
