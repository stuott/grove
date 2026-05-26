import { useState, useEffect, useMemo } from 'react'
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts'
import AnimatedNumber from '../components/AnimatedNumber'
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
  return new Date(year, month - 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
}

const COLORS = {
  netWorth: '#3D5A3E',
  assets:   '#6B8F6C',
  debt:     '#C4882A',
  grid:     '#D4E6D5',
  axis:     '#8C7B6B',
  tooltip:  '#2C2318',
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: COLORS.tooltip, border: '1px solid #3d5a3e', borderRadius: 8, padding: '8px 12px', fontSize: 13, fontFamily: 'DM Sans, system-ui, sans-serif' }}>
      <p style={{ color: '#D4E6D5', marginBottom: 4, fontSize: 12 }}>{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color, margin: '2px 0' }}>
          {entry.name}: {fmtCurrency(entry.value)}
        </p>
      ))}
    </div>
  )
}

const axisProps = {
  tick: { fill: COLORS.axis, fontSize: 12, fontFamily: 'DM Sans, system-ui, sans-serif', fontWeight: 300 },
  axisLine: { stroke: COLORS.grid },
  tickLine: false,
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
      {sub && <div className={`text-sm mt-1 ${subColor || 'text-stone'}`}>{sub}</div>}
    </div>
  )
}

const TIMEFRAMES = [
  { label: '6 months', months: 6 },
  { label: '1 year',   months: 12 },
  { label: '2 years',  months: 24 },
  { label: 'all time', months: null },
]

export default function Dashboard() {
  const { users, allPeople, loaded: usersLoaded } = useUsers()
  const [allMonths, setAllMonths] = useState({})
  const [loading, setLoading] = useState(true)
  const [timeframe, setTimeframe] = useState(12)

  const peopleIds = useMemo(() => allPeople.map(p => p.id), [allPeople])

  useEffect(() => {
    window.budget.getAllMonths().then((months) => {
      setAllMonths(months ?? {})
      setLoading(false)
    })
  }, [])

  const sortedMonths = useMemo(
    () => Object.entries(allMonths).sort(([a], [b]) => a.localeCompare(b)),
    [allMonths]
  )

  const chartData = useMemo(() => sortedMonths.map(([key, month]) => {
    const t = getTotals(month, peopleIds)
    const incomeByUser = Object.fromEntries(
      users.map(u => [`${u.id}Income`, sumType(month?.[u.id], 'income')])
    )
    return { month: fmtMonthKey(key), netWorth: t.netWorth, assets: t.assets, debt: t.debt, ...incomeByUser }
  }), [sortedMonths, peopleIds, users])

  const visibleChartData = useMemo(
    () => timeframe ? chartData.slice(-timeframe) : chartData,
    [chartData, timeframe]
  )

  const latestTotals = getTotals(sortedMonths[sortedMonths.length - 1]?.[1], peopleIds)
  const prevTotals   = getTotals(sortedMonths[sortedMonths.length - 2]?.[1], peopleIds)
  const nwChange = latestTotals.netWorth - prevTotals.netWorth

  if (loading || !usersLoaded) return <div className="p-6 text-stone text-sm">loading...</div>

  if (sortedMonths.length === 0) {
    return (
      <div className="p-6">
        <div className="text-stone text-xs uppercase tracking-widest mb-4">dashboard</div>
        <div className="bg-warm-white border border-mist rounded-[14px] p-8 text-center">
          <p className="text-stone text-sm mb-2">no data yet</p>
          <p className="text-stone text-sm opacity-60">go to data entry to add your first month</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div className="text-stone text-xs uppercase tracking-widest">dashboard</div>
        <div className="flex gap-1">
          {TIMEFRAMES.map(({ label, months }) => (
            <button
              key={label}
              onClick={() => setTimeframe(months)}
              className={`px-3 py-1 text-sm rounded border transition-colors duration-150 ${
                timeframe === months
                  ? 'border-moss text-moss'
                  : 'border-mist text-stone hover:text-bark hover:border-stone'
              }`}
            >{label}</button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="flex gap-4">
        <SummaryCard
          label="net worth"
          numericValue={latestTotals.netWorth}
          sub={sortedMonths.length > 1 ? `${nwChange >= 0 ? '+' : ''}${fmtCurrency(nwChange)} from last month` : 'first month'}
          subColor={nwChange >= 0 ? 'text-sage' : 'text-amber'}
        />
        <SummaryCard
          label="total income"
          numericValue={latestTotals.income}
        />
        <SummaryCard
          label="total assets"
          numericValue={latestTotals.assets}
          sub={latestTotals.debt > 0 ? `${fmtCurrency(latestTotals.debt)} debt` : undefined}
          subColor="text-amber"
        />
      </div>

      {/* Net Worth over time */}
      <div className="bg-warm-white border border-mist rounded-[14px] p-5">
        <div className="text-stone text-xs uppercase tracking-widest mb-4">net worth over time</div>
        <div style={{ width: '100%', height: 230 }}>
          <ResponsiveContainer>
            <AreaChart data={visibleChartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={COLORS.netWorth} stopOpacity={0.08} />
                  <stop offset="95%" stopColor={COLORS.netWorth} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="month" {...axisProps} />
              <YAxis {...axisProps} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} width={52} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="netWorth" name="Net Worth" stroke={COLORS.netWorth} strokeWidth={2} fill="url(#nwGrad)" dot={{ fill: COLORS.netWorth, r: 3 }} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex gap-4">
        {/* Income by person */}
        <div className="flex-1 bg-warm-white border border-mist rounded-[14px] p-5">
          <div className="text-stone text-xs uppercase tracking-widest mb-4">income by month</div>
          <div style={{ width: '100%', height: 210 }}>
            <ResponsiveContainer>
              <BarChart data={visibleChartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} width={52} />
                <Tooltip content={<ChartTooltip />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 12, color: COLORS.axis, fontFamily: 'DM Sans, system-ui, sans-serif', fontWeight: 300 }} />
                {users.map((u, i) => (
                  <Bar
                    key={u.id}
                    dataKey={`${u.id}Income`}
                    name={u.name}
                    stackId="a"
                    fill={u.color}
                    radius={i === users.length - 1 ? [6, 6, 0, 0] : undefined}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Assets vs Debt */}
        <div className="flex-1 bg-warm-white border border-mist rounded-[14px] p-5">
          <div className="text-stone text-xs uppercase tracking-widest mb-4">assets vs debt</div>
          <div style={{ width: '100%', height: 210 }}>
            <ResponsiveContainer>
              <AreaChart data={visibleChartData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="assetsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={COLORS.assets} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={COLORS.assets} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={COLORS.debt} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={COLORS.debt} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} width={52} />
                <Tooltip content={<ChartTooltip />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 12, color: COLORS.axis, fontFamily: 'DM Sans, system-ui, sans-serif', fontWeight: 300 }} />
                <Area type="monotone" dataKey="assets" name="Assets" stroke={COLORS.assets} strokeWidth={1.5} fill="url(#assetsGrad)" />
                <Area type="monotone" dataKey="debt"   name="Debt"   stroke={COLORS.debt}   strokeWidth={1.5} fill="url(#debtGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
