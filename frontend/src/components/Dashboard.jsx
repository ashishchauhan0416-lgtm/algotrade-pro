import { useState, useEffect } from 'react'

const API_BASE = 'http://localhost:8000'

const themes = {
  dark: {
    bg: '#0A0E17',
    card: '#12172A',
    border: '#1E2538',
    textPrimary: '#E8EAED',
    textSecondary: '#8B92A8',
    accent: '#6366F1',
    success: '#10B981',
    danger: '#F43F5E',
    gold: '#D4AF37',
  },
  light: {
    bg: '#F7F8FA',
    card: '#FFFFFF',
    border: '#E5E7EB',
    textPrimary: '#111827',
    textSecondary: '#6B7280',
    accent: '#4F46E5',
    success: '#059669',
    danger: '#DC2626',
    gold: '#B8860B',
  },
}

function useTheme() {
  const [mode, setMode] = useState('dark')
  return { mode, toggle: () => setMode(m => (m === 'dark' ? 'light' : 'dark')), colors: themes[mode] }
}

function StatusDot({ connected, colors }) {
  return (
    <span
      className="inline-block w-2 h-2 rounded-full mr-2"
      style={{ backgroundColor: connected ? colors.success : colors.danger }}
    ></span>
  )
}

function Card({ children, colors, style }) {
  return (
    <div
      className="rounded-xl p-5 shadow-lg"
      style={{ backgroundColor: colors.card, border: `1px solid ${colors.border}`, ...style }}
    >
      {children}
    </div>
  )
}

function TickerCard({ label, broker, price, change, pctChange, colors }) {
  const isUp = parseFloat(change) >= 0
  const changeColor = isUp ? colors.success : colors.danger
  return (
    <Card colors={colors}>
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs font-semibold tracking-wide" style={{ color: colors.textSecondary }}>
          {label}
        </span>
        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
          style={{ backgroundColor: `${colors.accent}22`, color: colors.accent }}
        >
          {broker}
        </span>
      </div>
      <div className="text-2xl font-bold font-mono mb-1" style={{ color: colors.textPrimary }}>
        ₹{price}
      </div>
      <div className="text-sm font-mono font-semibold" style={{ color: changeColor }}>
        {isUp ? '▲' : '▼'} {change} ({pctChange}%)
      </div>
    </Card>
  )
}

function ConnectionStatus({ colors }) {
  const [upstoxOk, setUpstoxOk] = useState(false)
  const [kotakOk, setKotakOk] = useState(false)

  useEffect(() => {
    fetch(`${API_BASE}/upstox/funds`)
      .then(res => res.json())
      .then(data => setUpstoxOk(!data.error && data.status !== 'error'))
      .catch(() => setUpstoxOk(false))

    fetch(`${API_BASE}/kotak/limits`)
      .then(res => res.json())
      .then(data => setKotakOk(!data.error))
      .catch(() => setKotakOk(false))
  }, [])

  return (
    <Card colors={colors}>
      <h2 className="text-xs font-semibold tracking-wide mb-4" style={{ color: colors.textSecondary }}>
        SYSTEM STATUS
      </h2>
      <div className="flex gap-8 font-mono text-sm">
        <div>
          <div className="flex items-center mb-1">
            <StatusDot connected={upstoxOk} colors={colors} />
            <span style={{ color: colors.textSecondary }}>Upstox</span>
          </div>
          <span style={{ color: upstoxOk ? colors.success : colors.danger }}>
            {upstoxOk ? 'Connected' : 'Disconnected'}
          </span>
        </div>
        <div>
          <div className="flex items-center mb-1">
            <StatusDot connected={kotakOk} colors={colors} />
            <span style={{ color: colors.textSecondary }}>Kotak Neo</span>
          </div>
          <span style={{ color: kotakOk ? colors.success : colors.danger }}>
            {kotakOk ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </div>
    </Card>
  )
}

function KotakCapitalSummary({ colors }) {
  const [limits, setLimits] = useState(null)

  useEffect(() => {
    fetch(`${API_BASE}/kotak/limits`)
      .then(res => res.json())
      .then(setLimits)
      .catch(() => setLimits(null))
  }, [])

  const stats = limits && !limits.error
    ? [
        { label: 'Net', value: `₹${limits.Net}` },
        { label: 'Margin Used', value: `₹${limits.MarginUsed}` },
        { label: 'Collateral', value: `₹${limits.Collateral}` },
        { label: 'Board Lot Limit', value: limits.BoardLotLimit },
      ]
    : null

  return (
    <Card colors={colors}>
      <h2 className="text-xs font-semibold tracking-wide mb-4" style={{ color: colors.textSecondary }}>
        KOTAK CAPITAL SUMMARY
      </h2>
      {!stats ? (
        <p className="font-mono text-sm" style={{ color: colors.danger }}>
          Not available — please login via /kotak/login
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 font-mono">
          {stats.map(s => (
            <div key={s.label}>
              <p className="text-xs mb-1" style={{ color: colors.textSecondary }}>{s.label}</p>
              <p className="text-lg font-semibold" style={{ color: colors.textPrimary }}>{s.value}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export default function Dashboard() {
  const { mode, toggle, colors } = useTheme()
  const [upstoxQuote, setUpstoxQuote] = useState(null)
  const [kotakQuote, setKotakQuote] = useState(null)

  useEffect(() => {
    fetch(`${API_BASE}/upstox/quote`)
      .then(res => res.json())
      .then(data => {
        const key = Object.keys(data.data || {})[0]
        if (key) setUpstoxQuote(data.data[key])
      })
      .catch(() => setUpstoxQuote(null))

    fetch(`${API_BASE}/kotak/quote`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data[0]) setKotakQuote(data[0])
      })
      .catch(() => setKotakQuote(null))
  }, [])

  return (
    <div className="min-h-screen transition-colors duration-300" style={{ backgroundColor: colors.bg }}>
      <div className="max-w-6xl mx-auto p-6">
        <header className="flex justify-between items-center mb-8">
          <h1 className="text-xl font-bold tracking-tight" style={{ color: colors.textPrimary }}>
            AlgoTrade <span style={{ color: colors.gold }}>Pro</span>
          </h1>
          <button
            onClick={toggle}
            className="text-xs font-mono px-3 py-1.5 rounded-full"
            style={{ border: `1px solid ${colors.border}`, color: colors.textSecondary }}
          >
            {mode === 'dark' ? '☀ Light' : '🌙 Dark'}
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
          {upstoxQuote && (
            <TickerCard
              label="NIFTY 50"
              broker="UPSTOX"
              price={upstoxQuote.last_price}
              change={upstoxQuote.net_change}
              pctChange={((upstoxQuote.net_change / (upstoxQuote.last_price - upstoxQuote.net_change)) * 100).toFixed(2)}
              colors={colors}
            />
          )}
          {kotakQuote && (
            <TickerCard
              label="NIFTY 50"
              broker="KOTAK NEO"
              price={kotakQuote.ltp}
              change={kotakQuote.change}
              pctChange={kotakQuote.per_change}
              colors={colors}
            />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <KotakCapitalSummary colors={colors} />
          <ConnectionStatus colors={colors} />
        </div>
      </div>
    </div>
  )
}