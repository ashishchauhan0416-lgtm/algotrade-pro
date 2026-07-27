import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard, ListOrdered, Wallet, FlaskConical, Activity,
  BarChart3, FileText, Settings, ScrollText, Bell, ChevronDown, Menu,
  TrendingUp, Coins, Gauge, Cloud, Bot, Search, SlidersHorizontal,
  LogOut, MoreVertical, Briefcase,
} from 'lucide-react'

const API_BASE = 'http://localhost:8000'
const REFRESH_INTERVAL_MS = 3000
const MAX_HISTORY = 30

const KEY_TO_LABEL = {
  'NSE_INDEX|Nifty 50': 'NIFTY',
  'NSE_INDEX|Nifty Bank': 'BANKNIFTY',
  'NSE_INDEX|Nifty Fin Service': 'FINNIFTY',
  'BSE_INDEX|SENSEX': 'SENSEX',
}
const INDEX_LABELS = ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'SENSEX']

const themes = {
  dark: {
    bgFrom: '#0A0E17',
    bgTo: '#0D1226',
    sidebar: '#0B0F1C',
    card: '#12172A',
    cardBorder: '#232B45',
    textPrimary: '#F1F3F8',
    textSecondary: '#8B92A8',
    accent: '#6366F1',
    blue: '#3B82F6',
    orange: '#F59E0B',
    teal: '#14B8A6',
    success: '#10B981',
    danger: '#F43F5E',
    gold: '#D4AF37',
    shadow: '0 8px 24px -8px rgba(0,0,0,0.6)',
  },
  light: {
    bgFrom: '#F1F4F9',
    bgTo: '#FFFFFF',
    sidebar: '#FFFFFF',
    card: '#FFFFFF',
    cardBorder: '#E5E9F0',
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    accent: '#4F46E5',
    blue: '#2563EB',
    orange: '#D97706',
    teal: '#0D9488',
    success: '#059669',
    danger: '#DC2626',
    gold: '#B8860B',
    shadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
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
      style={{ backgroundColor: connected ? colors.success : colors.danger, boxShadow: connected ? `0 0 8px ${colors.success}` : 'none' }}
    ></span>
  )
}

function Card({ children, colors, style, className = '' }) {
  return (
    <div
      className={`rounded-2xl p-5 ${className}`}
      style={{ backgroundColor: colors.card, boxShadow: colors.shadow, ...style }}
    >
      {children}
    </div>
  )
}

function Sparkline({ history, colors, isUp }) {
  if (history.length < 2) {
    return <div className="h-10 flex items-center text-xs" style={{ color: colors.textSecondary }}>Collecting data…</div>
  }
  const min = Math.min(...history)
  const max = Math.max(...history)
  const range = max - min || 1
  const w = 200
  const h = 40
  const color = isUp ? colors.success : colors.danger
  const gradId = `grad-${isUp ? 'up' : 'down'}-${Math.round(history[0] * 100)}`

  const linePoints = history.map((v, i) => {
    const x = (i / (history.length - 1)) * w
    const y = h - ((v - min) / range) * h
    return [x, y]
  })
  const lineStr = linePoints.map(p => p.join(',')).join(' ')
  const areaStr = `0,${h} ${lineStr} ${w},${h}`

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-10" preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaStr} fill={`url(#${gradId})`} />
      <polyline points={lineStr} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function TickerCard({ label, price, change, pctChange, ohlc, history, lastUpdated, colors }) {
  const isUp = parseFloat(change) >= 0
  const changeColor = isUp ? colors.success : colors.danger
  return (
    <Card colors={colors}>
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-bold tracking-wide" style={{ color: colors.textPrimary }}>
          {label}
        </span>
        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
          style={{ backgroundColor: `${changeColor}22`, color: changeColor }}
        >
          ● LIVE
        </span>
      </div>

      <div className="text-2xl font-bold font-mono mb-1 tracking-tight" style={{ color: colors.textPrimary }}>
        ₹{price}
      </div>
      <div className="text-sm font-mono font-semibold mb-3" style={{ color: changeColor }}>
        {isUp ? '▲' : '▼'} {change} ({pctChange}%)
      </div>

      <Sparkline history={history} colors={colors} isUp={isUp} />

      {ohlc && (
        <div className="grid grid-cols-3 gap-2 mt-3 pt-3 font-mono text-xs" style={{ borderTop: `1px solid ${colors.cardBorder}` }}>
          <div>
            <p style={{ color: colors.textSecondary }}>OPEN</p>
            <p className="font-semibold" style={{ color: colors.textPrimary }}>{ohlc.open}</p>
          </div>
          <div>
            <p style={{ color: colors.textSecondary }}>HIGH</p>
            <p className="font-semibold" style={{ color: colors.textPrimary }}>{ohlc.high}</p>
          </div>
          <div>
            <p style={{ color: colors.textSecondary }}>LOW</p>
            <p className="font-semibold" style={{ color: colors.textPrimary }}>{ohlc.low}</p>
          </div>
        </div>
      )}

      <div className="flex items-center mt-3 text-xs font-mono" style={{ color: colors.textSecondary }}>
        <StatusDot connected={true} colors={colors} />
        LTP: {lastUpdated}
      </div>
    </Card>
  )
}

function Sidebar({ colors, active, setActive }) {
  const items = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Orders', icon: ListOrdered },
    { label: 'Positions', icon: Wallet },
    { label: 'Paper Trading', icon: FlaskConical },
    { label: 'Backtest', icon: Activity },
    { label: 'Strategies', icon: BarChart3 },
    { label: 'Reports', icon: FileText },
    { label: 'Settings', icon: Settings },
    { label: 'Logs', icon: ScrollText },
  ]
  return (
    <div
      className="w-64 shrink-0 h-screen sticky top-0 flex flex-col p-4"
      style={{ backgroundColor: colors.sidebar, borderRight: `1px solid ${colors.cardBorder}` }}
    >
      <div className="flex items-center gap-2 mb-8 px-2">
        <span className="text-lg font-bold" style={{ color: colors.textPrimary }}>
          AlgoTrade <span style={{ color: colors.gold }}>Pro</span>
        </span>
      </div>
      <nav className="flex-1 flex flex-col gap-1">
        {items.map(({ label, icon: Icon }) => (
          <button
            key={label}
            onClick={() => setActive(label)}
            className="flex items-center gap-3 text-left text-sm font-medium px-3 py-2.5 rounded-xl transition-colors"
            style={{
              backgroundColor: active === label ? `${colors.accent}22` : 'transparent',
              color: active === label ? colors.accent : colors.textSecondary,
            }}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </nav>

      <div className="pt-4 mt-2" style={{ borderTop: `1px solid ${colors.cardBorder}` }}>
        <div className="flex items-center gap-3 px-2 py-2 mb-1">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold"
            style={{ backgroundColor: `${colors.accent}22`, color: colors.accent }}
          >
            AC
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: colors.textPrimary }}>Ashish</p>
            <p className="text-xs" style={{ color: colors.textSecondary }}>Trader Account</p>
          </div>
        </div>
        <div className="px-2 pb-2 text-xs" style={{ color: colors.textSecondary }}>
          v1.0.0 · algotrade-pro-v2
        </div>
        <button
          className="flex items-center gap-2 w-full px-3 py-2 rounded-xl text-sm font-medium mt-1"
          style={{ color: colors.danger }}
        >
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </div>
  )
}

function TopBar({ colors, mode, toggle, upstoxOk, kotakOk }) {
  const [time, setTime] = useState(new Date())
  const [showNotifs, setShowNotifs] = useState(false)

  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="flex justify-between items-center px-6 py-4" style={{ borderBottom: `1px solid ${colors.cardBorder}` }}>
      <div className="flex items-center gap-4">
        <Menu size={18} style={{ color: colors.textSecondary }} />
        <span className="font-mono text-sm" style={{ color: colors.textSecondary }}>
          {time.toLocaleTimeString('en-IN', { hour12: true })}
        </span>
        <span
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
          style={{ backgroundColor: `${colors.success}1A`, color: colors.success }}
        >
          <StatusDot connected={upstoxOk || kotakOk} colors={colors} /> Market Open
        </span>
      </div>
      <div className="flex items-center gap-4">
        <button
          onClick={toggle}
          className="text-xs font-mono px-3 py-1.5 rounded-full"
          style={{ border: `1px solid ${colors.cardBorder}`, color: colors.textSecondary }}
        >
          {mode === 'dark' ? '☀ Light' : '🌙 Dark'}
        </button>

        <div className="relative">
          <button onClick={() => setShowNotifs(s => !s)} className="relative p-1">
            <Bell size={18} style={{ color: colors.textSecondary }} />
            <span
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[9px] flex items-center justify-center font-bold text-white"
              style={{ backgroundColor: colors.danger }}
            >
              0
            </span>
          </button>
          {showNotifs && (
            <div
              className="absolute right-0 mt-2 w-64 rounded-lg p-4 z-10"
              style={{ backgroundColor: colors.card, boxShadow: colors.shadow }}
            >
              <p className="text-sm font-semibold mb-1" style={{ color: colors.textPrimary }}>Notifications</p>
              <p className="text-xs" style={{ color: colors.textSecondary }}>
                No notifications yet — alerting isn't wired up on the backend.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ backgroundColor: `${colors.accent}22`, color: colors.accent }}
          >
            AC
          </div>
          <span className="text-sm hidden sm:block" style={{ color: colors.textPrimary }}>Ashish</span>
          <ChevronDown size={14} style={{ color: colors.textSecondary }} />
        </div>
      </div>
    </div>
  )
}

function SystemStatus({ colors, upstoxOk, kotakOk, latencyMs }) {
  const items = [
    { label: 'API', ok: upstoxOk || kotakOk, icon: Cloud, value: (upstoxOk || kotakOk) ? 'Connected' : 'Disconnected' },
    { label: 'Data Feed', ok: upstoxOk, icon: Activity, value: upstoxOk ? 'Live' : 'Down' },
    { label: 'Latency', ok: latencyMs !== null, icon: Gauge, value: latencyMs !== null ? `${latencyMs} ms` : '—' },
    { label: 'Trading Bot', ok: null, icon: Bot, value: 'Not built' },
  ]
  return (
    <Card colors={colors}>
      <h2 className="text-xs font-semibold tracking-wide mb-4" style={{ color: colors.textSecondary }}>
        SYSTEM STATUS
      </h2>
      <div className="flex flex-wrap justify-between gap-4">
        {items.map(({ label, ok, icon: Icon, value }) => (
          <div key={label} className="flex flex-col items-center text-center flex-1 min-w-[100px]">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center mb-2"
              style={{
                backgroundColor: ok === null ? `${colors.textSecondary}22` : ok ? `${colors.success}22` : `${colors.danger}22`,
                color: ok === null ? colors.textSecondary : ok ? colors.success : colors.danger,
              }}
            >
              <Icon size={18} />
            </div>
            <p className="text-xs" style={{ color: colors.textSecondary }}>{label}</p>
            <p
              className="text-sm font-semibold"
              style={{ color: ok === null ? colors.textSecondary : ok ? colors.success : colors.danger }}
            >
              {value}
            </p>
          </div>
        ))}
      </div>
    </Card>
  )
}

function TradingSummary({ colors, onStatus }) {
  const [limits, setLimits] = useState(null)

  useEffect(() => {
    const fetchLimits = () => {
      fetch(`${API_BASE}/kotak/limits`)
        .then(res => res.json())
        .then(data => {
          const valid = data && !data.error && !data.fault && data.Net !== undefined
          setLimits(valid ? data : null)
          onStatus(valid)
        })
        .catch(() => { setLimits(null); onStatus(false) })
    }
    fetchLimits()
    const id = setInterval(fetchLimits, REFRESH_INTERVAL_MS)
    return () => clearInterval(id)
  }, [])

  let stats = null
  if (limits) {
    const net = parseFloat(limits.Net || 0)
    const marginUsed = parseFloat(limits.MarginUsed || 0)
    const unrealised = parseFloat(limits.UnrealizedMtomPrsnt || 0)
    const realised = parseFloat(limits.RealizedMtomPrsnt || 0)
    const todaysPl = unrealised + realised
    const plColor = (v) => (v >= 0 ? colors.success : colors.danger)

    stats = [
      { label: 'Capital', value: `₹${net}`, icon: Briefcase, color: colors.blue },
      { label: 'Available Margin', value: `₹${(net - marginUsed).toFixed(2)}`, icon: TrendingUp, color: colors.success },
      { label: 'Used Margin', value: `₹${marginUsed}`, icon: Coins, color: colors.orange },
      { label: "Today's P/L", value: `₹${todaysPl.toFixed(2)}`, icon: TrendingUp, color: plColor(todaysPl) },
      { label: 'Realised P/L', value: `₹${realised.toFixed(2)}`, icon: TrendingUp, color: plColor(realised) },
      { label: 'Unrealised P/L', value: `₹${unrealised.toFixed(2)}`, icon: TrendingUp, color: plColor(unrealised) },
    ]
  }

  return (
    <Card colors={colors}>
      <h2 className="text-xs font-semibold tracking-wide mb-4" style={{ color: colors.textSecondary }}>
        TODAY'S TRADING SUMMARY
      </h2>
      {!stats ? (
        <p className="font-mono text-sm" style={{ color: colors.danger }}>
          Session expired — please login again via /kotak/login?totp=...
        </p>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="flex flex-col items-center text-center">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center mb-2"
                style={{ backgroundColor: `${color}22`, color }}
              >
                <Icon size={18} />
              </div>
              <p className="text-[11px]" style={{ color: colors.textSecondary }}>{label}</p>
              <p className="text-sm font-semibold font-mono" style={{ color: colors.textPrimary }}>{value}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function OpenPositions({ colors }) {
  const columns = ['INSTRUMENT', 'DIRECTION', 'QTY', 'ENTRY PRICE', 'CURRENT PRICE', 'CURRENT P/L', 'P/L %', 'STRATEGY', 'ACTIONS']
  return (
    <Card colors={colors} className="col-span-1 lg:col-span-2">
      <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
        <h2 className="text-xs font-semibold tracking-wide flex items-center gap-2" style={{ color: colors.textSecondary }}>
          <Briefcase size={14} /> OPEN POSITIONS
        </h2>
        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs"
            style={{ border: `1px solid ${colors.cardBorder}`, color: colors.textSecondary }}
          >
            <Search size={14} />
            Search…
          </div>
          <button className="p-1.5 rounded-lg" style={{ border: `1px solid ${colors.cardBorder}`, color: colors.textSecondary }}>
            <SlidersHorizontal size={14} />
          </button>
          <button className="p-1.5 rounded-lg" style={{ border: `1px solid ${colors.cardBorder}`, color: colors.textSecondary }}>
            <MoreVertical size={14} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs font-mono">
          <thead>
            <tr style={{ borderBottom: `1px solid ${colors.cardBorder}` }}>
              {columns.map(col => (
                <th key={col} className="text-left py-2 px-2 font-semibold whitespace-nowrap" style={{ color: colors.textSecondary }}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={columns.length} className="text-center py-10" style={{ color: colors.textSecondary }}>
                No open positions yet — position tracking isn't wired up on the backend yet.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex justify-between items-center pt-3 mt-2" style={{ borderTop: `1px solid ${colors.cardBorder}` }}>
        <span className="text-xs font-semibold" style={{ color: colors.textSecondary }}>TOTAL UNREALISED P/L</span>
        <span className="text-sm font-bold font-mono" style={{ color: colors.textPrimary }}>₹0.00</span>
      </div>
    </Card>
  )
}

function ActiveStrategies({ colors }) {
  return (
    <Card colors={colors}>
      <h2 className="text-xs font-semibold tracking-wide mb-4 flex items-center gap-2" style={{ color: colors.textSecondary }}>
        <Activity size={14} /> ACTIVE STRATEGIES (0)
      </h2>
      <div className="py-10 text-center">
        <p className="font-mono text-sm" style={{ color: colors.textSecondary }}>
          No strategies running yet — the strategy engine hasn't been built yet.
        </p>
      </div>
    </Card>
  )
}

export default function Dashboard() {
  const { mode, toggle, colors } = useTheme()
  const [active, setActive] = useState('Dashboard')
  const [indexQuotes, setIndexQuotes] = useState({})
  const [upstoxOk, setUpstoxOk] = useState(false)
  const [kotakOk, setKotakOk] = useState(false)
  const [latencyMs, setLatencyMs] = useState(null)
  const historyRef = useRef({})
  const [, forceRender] = useState(0)

  useEffect(() => {
    const fetchPreview = () => {
      const now = new Date().toLocaleTimeString('en-IN', { hour12: true })
      const startTime = performance.now()

      fetch(`${API_BASE}/upstox/market-preview`)
        .then(res => res.json())
        .then(data => {
          setLatencyMs(Math.round(performance.now() - startTime))
          if (data.data) {
            const next = {}
            Object.entries(data.data).forEach(([key, q]) => {
              const label = KEY_TO_LABEL[key] || KEY_TO_LABEL[q.instrument_token] || null
              if (!label) return
              next[label] = { ...q, lastUpdated: now }
              historyRef.current[label] = [...(historyRef.current[label] || []), q.last_price].slice(-MAX_HISTORY)
            })
            setIndexQuotes(next)
            setUpstoxOk(Object.keys(next).length > 0)
          } else {
            setUpstoxOk(false)
          }
        })
        .catch(() => { setUpstoxOk(false); setLatencyMs(null) })

      forceRender(n => n + 1)
    }

    fetchPreview()
    const id = setInterval(fetchPreview, REFRESH_INTERVAL_MS)
    return () => clearInterval(id)
  }, [])

  return (
    <div
      className="flex min-h-screen transition-colors duration-300 relative"
      style={{
        background: `radial-gradient(ellipse 80% 50% at 50% -10%, ${colors.accent}22, transparent), linear-gradient(160deg, ${colors.bgFrom}, ${colors.bgTo})`,
      }}
    >
      <Sidebar colors={colors} active={active} setActive={setActive} />

      <div className="flex-1">
        <TopBar colors={colors} mode={mode} toggle={toggle} upstoxOk={upstoxOk} kotakOk={kotakOk} />

        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
            {INDEX_LABELS.map(label => {
              const q = indexQuotes[label]
              if (!q) return null
              const pct = ((q.net_change / (q.last_price - q.net_change)) * 100).toFixed(2)
              return (
                <TickerCard
                  key={label}
                  label={label}
                  price={q.last_price}
                  change={q.net_change}
                  pctChange={pct}
                  ohlc={q.ohlc}
                  history={historyRef.current[label] || []}
                  lastUpdated={q.lastUpdated}
                  colors={colors}
                />
              )
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
            <TradingSummary colors={colors} onStatus={setKotakOk} />
            <SystemStatus colors={colors} upstoxOk={upstoxOk} kotakOk={kotakOk} latencyMs={latencyMs} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <OpenPositions colors={colors} />
            <ActiveStrategies colors={colors} />
          </div>
        </div>
      </div>
    </div>
  )
}