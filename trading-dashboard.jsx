import { useState, useMemo, useEffect, useCallback } from "react"

const CURRENCIES = {
  USD: { symbol: "$", name: "USD", rate: 1 },
  EUR: { symbol: "€", name: "EUR", rate: 0.92 },
  GBP: { symbol: "£", name: "GBP", rate: 0.79 },
  MAD: { symbol: "د.م", name: "MAD", rate: 10.05 },
  JPY: { symbol: "¥", name: "JPY", rate: 149.5 },
  CAD: { symbol: "C$", name: "CAD", rate: 1.36 },
}

const BROKERS = {
  none: { name: "No fees", perTrade: 0, perShare: 0 },
  interactive: { name: "IBKR", perTrade: 0, perShare: 0.005 },
  tdameritrade: { name: "TD Ameritrade", perTrade: 0, perShare: 0 },
  schwab: { name: "Schwab", perTrade: 0, perShare: 0 },
  etrade: { name: "E*Trade", perTrade: 6.95, perShare: 0 },
  custom: { name: "Custom", perTrade: 0, perShare: 0 },
}

const parseNum = (v) => parseFloat(String(v).replace(",", ".")) || 0

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]

function fmt(val, symbol = "$", decimals = 2) {
  const abs = Math.abs(val).toFixed(decimals)
  const formatted = Number(abs).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  return (val < 0 ? "-" : "") + symbol + formatted
}

export default function TradingApp() {
  const [tab, setTab] = useState("calc")
  const [dark, setDark] = useState(true)

  return (
    <div style={{
      minHeight: "100vh",
      background: dark ? "#0f0f11" : "#f4f4f6",
      color: dark ? "#e8e8ea" : "#1a1a1c",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: 14,
    }}>
      <header style={{
        position: "sticky", top: 0, zIndex: 50,
        background: dark ? "rgba(15,15,17,0.95)" : "rgba(244,244,246,0.95)",
        borderBottom: `1px solid ${dark ? "#2a2a30" : "#e0e0e6"}`,
        backdropFilter: "blur(12px)",
      }}>
        <div style={{ maxWidth: 900, margin: "0 auto", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 6, background: "linear-gradient(135deg,#6c63ff,#48c774)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>📊</div>
            <span style={{ fontWeight: 600, fontSize: 15 }}>Trading Dashboard</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{
              display: "flex", background: dark ? "#1a1a20" : "#e8e8ee",
              borderRadius: 8, padding: 3, gap: 2,
            }}>
              {[{id:"calc",icon:"🧮",label:"Calculator"},{id:"calendar",icon:"📅",label:"P&L Calendar"},{id:"journal",icon:"📓",label:"Journal"}].map(t => (
                <button key={t.id} onClick={() => setTab(t.id)} style={{
                  padding: "5px 12px", borderRadius: 6, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 500,
                  background: tab === t.id ? (dark ? "#2e2e38" : "#fff") : "transparent",
                  color: tab === t.id ? (dark ? "#e8e8ea" : "#1a1a1c") : (dark ? "#888" : "#666"),
                  boxShadow: tab === t.id ? "0 1px 4px rgba(0,0,0,0.3)" : "none",
                  transition: "all 0.15s",
                }}>
                  {t.icon} <span style={{ display: window.innerWidth < 500 ? "none" : "inline" }}>{t.label}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setDark(!dark)} style={{
              width: 32, height: 32, borderRadius: 8, border: `1px solid ${dark ? "#2a2a30" : "#ccc"}`,
              background: dark ? "#1a1a20" : "#fff", cursor: "pointer", fontSize: 15,
            }}>{dark ? "☀️" : "🌙"}</button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 900, margin: "0 auto", padding: "20px 16px" }}>
        {tab === "calc" && <PositionCalculator dark={dark} />}
        {tab === "calendar" && <PnLCalendar dark={dark} />}
        {tab === "journal" && <Journal dark={dark} />}
      </main>
    </div>
  )
}

function PositionCalculator({ dark }) {
  const [balance, setBalance] = useState("10000")
  const [risk, setRisk] = useState("1")
  const [entry, setEntry] = useState("45.50")
  const [sl, setSl] = useState("2")
  const [rr, setRr] = useState("2")
  const [currency, setCurrency] = useState("USD")
  const [broker, setBroker] = useState("none")
  const [customFeePerTrade, setCustomFeePerTrade] = useState("5")
  const [customFeePerShare, setCustomFeePerShare] = useState("0")
  const [direction, setDirection] = useState("long")

  const cur = CURRENCIES[currency]
  const sym = cur.symbol

  const calc = useMemo(() => {
    const bal = parseNum(balance)
    const riskPct = parseNum(risk)
    const ep = parseNum(entry)
    const slPct = parseNum(sl)
    const rrMult = parseNum(rr)

    if (!bal || !ep || !slPct) return null

    const maxRisk = bal * (riskPct / 100)
    const slDist = ep * (slPct / 100)
    const sharesFromRisk = slDist > 0 ? Math.floor(maxRisk / slDist) : 0
    const maxAffordable = ep > 0 ? Math.floor(bal / ep) : 0
    const shares = Math.min(sharesFromRisk, maxAffordable)
    const reduced = sharesFromRisk > maxAffordable

    const stopLoss = direction === "long" ? ep * (1 - slPct / 100) : ep * (1 + slPct / 100)
    const takeProfit = direction === "long" ? ep + (ep - stopLoss) * rrMult : ep - (stopLoss - ep) * rrMult
    const posValue = ep * shares

    const bk = BROKERS[broker]
    const feePerTrade = broker === "custom" ? parseNum(customFeePerTrade) : bk.perTrade
    const feePerSh = broker === "custom" ? parseNum(customFeePerShare) : bk.perShare
    const entryFees = feePerTrade + feePerSh * shares
    const exitFees = feePerTrade + feePerSh * shares
    const totalFees = entryFees + exitFees

    const rawProfit = direction === "long"
      ? (takeProfit - ep) * shares
      : (ep - takeProfit) * shares
    const rawLoss = direction === "long"
      ? (ep - stopLoss) * shares
      : (stopLoss - ep) * shares

    const profitAfterFees = rawProfit - totalFees
    const lossAfterFees = rawLoss + totalFees
    const actualRisk = bal > 0 ? (lossAfterFees / bal) * 100 : 0
    const bpUsed = bal > 0 ? (posValue / bal) * 100 : 0
    const breakEven = direction === "long"
      ? ep + totalFees / (shares || 1)
      : ep - totalFees / (shares || 1)

    return { maxRisk, slDist, shares, reduced, sharesFromRisk, maxAffordable, stopLoss, takeProfit, posValue, profitAfterFees, lossAfterFees, actualRisk, bpUsed, totalFees, entryFees, exitFees, rrMult, ep, breakEven }
  }, [balance, risk, entry, sl, rr, currency, broker, customFeePerTrade, customFeePerShare, direction])

  const card = (style = {}) => ({
    background: dark ? "#16161c" : "#fff",
    border: `1px solid ${dark ? "#2a2a30" : "#e0e0e6"}`,
    borderRadius: 12, padding: "16px 20px", marginBottom: 16,
    ...style,
  })

  const inputStyle = {
    width: "100%", padding: "8px 10px",
    background: dark ? "#1a1a22" : "#f8f8fa",
    border: `1px solid ${dark ? "#2a2a35" : "#ddd"}`,
    borderRadius: 8, color: dark ? "#e8e8ea" : "#1a1a1c",
    fontSize: 14, outline: "none", boxSizing: "border-box",
  }

  const labelStyle = { fontSize: 12, color: dark ? "#888" : "#666", marginBottom: 4, display: "block" }

  const sectionTitle = (t) => (
    <div style={{ fontSize: 13, fontWeight: 600, color: dark ? "#aaa" : "#555", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.05em" }}>{t}</div>
  )

  const isPenny = parseNum(entry) > 0 && parseNum(entry) < 2

  return (
    <div>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>Position Size Calculator</h2>
        <p style={{ margin: "4px 0 0", color: dark ? "#888" : "#666", fontSize: 13 }}>Calculate your optimal position size and manage risk effectively</p>
      </div>

      {/* Row 1: Account + Settings */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={card()}>
          {sectionTitle("Account")}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelStyle}>Balance</label>
              <div style={{ position: "relative" }}>
                <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: dark ? "#888" : "#666" }}>{cur.symbol}</span>
                <input style={{ ...inputStyle, paddingLeft: 22 }} value={balance} onChange={e => setBalance(e.target.value)} placeholder="10000" />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Risk per trade</label>
              <div style={{ position: "relative" }}>
                <input style={{ ...inputStyle, paddingRight: 22 }} value={risk} onChange={e => setRisk(e.target.value)} placeholder="1" />
                <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: dark ? "#888" : "#666" }}>%</span>
              </div>
            </div>
            <div>
              <label style={labelStyle}>Currency</label>
              <select style={{ ...inputStyle }} value={currency} onChange={e => setCurrency(e.target.value)}>
                {Object.entries(CURRENCIES).map(([k, v]) => (
                  <option key={k} value={k}>{v.symbol} {v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Direction</label>
              <div style={{ display: "flex", gap: 4 }}>
                {["long","short"].map(d => (
                  <button key={d} onClick={() => setDirection(d)} style={{
                    flex: 1, padding: "8px 0", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 500,
                    background: direction === d ? (d === "long" ? "#1a4a2a" : "#4a1a1a") : (dark ? "#1a1a22" : "#f0f0f4"),
                    color: direction === d ? (d === "long" ? "#48c774" : "#ff4757") : (dark ? "#888" : "#666"),
                  }}>{d === "long" ? "▲ Long" : "▼ Short"}</button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={card()}>
          {sectionTitle("Trade Setup")}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelStyle}>Entry price</label>
              <div style={{ position: "relative" }}>
                <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: dark ? "#888" : "#666" }}>{cur.symbol}</span>
                <input style={{ ...inputStyle, paddingLeft: 22 }} value={entry} onChange={e => setEntry(e.target.value)} placeholder="45.50" />
              </div>
            </div>
            <div>
              <label style={labelStyle}>Stop loss %</label>
              <div style={{ position: "relative" }}>
                <input style={{ ...inputStyle, paddingRight: 22 }} value={sl} onChange={e => setSl(e.target.value)} placeholder="2" />
                <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: dark ? "#888" : "#666" }}>%</span>
              </div>
            </div>
            <div>
              <label style={labelStyle}>Risk:Reward</label>
              <div style={{ display: "flex", gap: 4 }}>
                {["1.5","2","3"].map(v => (
                  <button key={v} onClick={() => setRr(v)} style={{
                    flex: 1, padding: "7px 0", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 500,
                    background: rr === v ? "#6c63ff22" : (dark ? "#1a1a22" : "#f0f0f4"),
                    color: rr === v ? "#6c63ff" : (dark ? "#888" : "#666"),
                    outline: rr === v ? "1px solid #6c63ff55" : "none",
                  }}>1:{v}</button>
                ))}
              </div>
            </div>
            <div>
              <label style={labelStyle}>Custom R:R (1:X)</label>
              <input style={inputStyle} value={rr} onChange={e => setRr(e.target.value)} placeholder="2" />
            </div>
          </div>
        </div>
      </div>

      {/* Broker Fees */}
      <div style={card()}>
        {sectionTitle("Broker Fees")}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: broker === "custom" ? 12 : 0 }}>
          {Object.entries(BROKERS).map(([k, v]) => (
            <button key={k} onClick={() => setBroker(k)} style={{
              padding: "6px 14px", borderRadius: 20, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 500,
              background: broker === k ? "#6c63ff" : (dark ? "#1a1a22" : "#f0f0f4"),
              color: broker === k ? "#fff" : (dark ? "#aaa" : "#555"),
            }}>
              {v.name}{k !== "none" && k !== "custom" ? ` (${v.perTrade > 0 ? `$${v.perTrade}/trade` : `$${v.perShare}/sh`})` : ""}
            </button>
          ))}
        </div>
        {broker === "custom" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
            <div>
              <label style={labelStyle}>Per trade ($)</label>
              <input style={inputStyle} value={customFeePerTrade} onChange={e => setCustomFeePerTrade(e.target.value)} placeholder="5" />
            </div>
            <div>
              <label style={labelStyle}>Per share ($)</label>
              <input style={inputStyle} value={customFeePerShare} onChange={e => setCustomFeePerShare(e.target.value)} placeholder="0.005" />
            </div>
          </div>
        )}
      </div>

      {/* Warnings */}
      {isPenny && (
        <div style={{ ...card(), background: "#3a2a10", border: "1px solid #8a5a10", marginBottom: 16 }}>
          ⚠️ <strong>Penny stock warning</strong> — Price under $2. Wide spreads, high volatility. Ideal range: $2–$20.
        </div>
      )}
      {calc?.reduced && (
        <div style={{ ...card(), background: dark ? "#1a1a30" : "#ededff", border: "1px solid #6c63ff55", marginBottom: 16 }}>
          ℹ️ Position reduced to fit balance. Risk suggests <strong>{calc.sharesFromRisk.toLocaleString()}</strong> shares, but balance only covers <strong>{calc.maxAffordable.toLocaleString()}</strong>.
        </div>
      )}

      {calc && (
        <>
          {/* Calculation steps */}
          <div style={card()}>
            {sectionTitle("Calculation Breakdown")}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
              {[
                { step: 1, title: "Max Risk", sub: `${sym}${parseNum(balance).toLocaleString()} × ${risk}%`, value: fmt(calc.maxRisk, sym) },
                { step: 2, title: "SL Distance", sub: `${sym}${parseNum(entry)} × ${sl}%`, value: fmt(calc.slDist, sym) },
                { step: 3, title: "Shares", sub: `${fmt(calc.maxRisk, sym)} ÷ ${fmt(calc.slDist, sym)}`, value: `${calc.shares.toLocaleString()} shares` },
              ].map(s => (
                <div key={s.step} style={{ background: dark ? "#1a1a22" : "#f8f8fc", borderRadius: 10, padding: "14px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#6c63ff22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#6c63ff", fontWeight: 700 }}>{s.step}</div>
                    <span style={{ fontSize: 12, fontWeight: 600, color: "#6c63ff" }}>{s.title}</span>
                  </div>
                  <div style={{ fontSize: 11, color: dark ? "#666" : "#999", marginBottom: 4 }}>{s.sub}</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Order Details */}
          <div style={card()}>
            {sectionTitle("Order Details")}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
              {[
                { icon: "💰", label: "Entry", val: `${fmt(calc.ep, sym)} × ${calc.shares.toLocaleString()} = ${fmt(calc.posValue, sym)}`, color: "#6c63ff" },
                { icon: "🛡️", label: direction === "long" ? "Stop Loss (below)" : "Stop Loss (above)", val: fmt(calc.stopLoss, sym), color: "#ff4757" },
                { icon: "🎯", label: direction === "long" ? "Take Profit (above)" : "Take Profit (below)", val: fmt(calc.takeProfit, sym), color: "#48c774" },
                { icon: "🔄", label: "Break-even (after fees)", val: fmt(calc.breakEven, sym), color: dark ? "#aaa" : "#666" },
                { icon: "📊", label: "Buying power used", val: `${calc.bpUsed.toFixed(1)}%`, color: calc.bpUsed > 80 ? "#ff4757" : (dark ? "#aaa" : "#666") },
                { icon: "💸", label: "Total broker fees", val: fmt(calc.totalFees, sym), color: "#ff9f43" },
                { icon: "⚠️", label: "Actual risk (with fees)", val: `${calc.actualRisk.toFixed(2)}% (${fmt(calc.lossAfterFees, sym)})`, color: "#ff4757" },
              ].map((d, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: dark ? "#1a1a22" : "#f8f8fc", borderRadius: 10 }}>
                  <span style={{ fontSize: 18 }}>{d.icon}</span>
                  <div>
                    <div style={{ fontSize: 11, color: dark ? "#666" : "#999" }}>{d.label}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: d.color }}>{d.val}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Outcome scenarios */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div style={{ ...card({ background: dark ? "#0d2a17" : "#edfaf3", border: "1px solid #48c77455" }), marginBottom: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#48c77422", display: "flex", alignItems: "center", justifyContent: "center" }}>📈</div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>If take profit hits</div>
                  <div style={{ fontSize: 11, color: dark ? "#888" : "#777" }}>Target reached</div>
                </div>
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#48c774" }}>+{fmt(calc.profitAfterFees, sym)}</div>
              <div style={{ fontSize: 11, color: dark ? "#666" : "#999", marginTop: 4 }}>after {fmt(calc.totalFees, sym)} fees</div>
            </div>
            <div style={{ ...card({ background: dark ? "#2a0d0d" : "#fff2f2", border: "1px solid #ff475755" }), marginBottom: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#ff475722", display: "flex", alignItems: "center", justifyContent: "center" }}>📉</div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>If stop loss hits</div>
                  <div style={{ fontSize: 11, color: dark ? "#888" : "#777" }}>Risk managed</div>
                </div>
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#ff4757" }}>-{fmt(calc.lossAfterFees, sym)}</div>
              <div style={{ fontSize: 11, color: dark ? "#666" : "#999", marginTop: 4 }}>after {fmt(calc.totalFees, sym)} fees</div>
            </div>
          </div>

          {/* R:R bar */}
          <div style={card()}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, fontSize: 13 }}>
              <span style={{ color: dark ? "#aaa" : "#666" }}>Risk/Reward Visualization</span>
              <span style={{ fontWeight: 600 }}>1:{calc.rrMult}</span>
            </div>
            <div style={{ height: 10, borderRadius: 5, overflow: "hidden", display: "flex", marginBottom: 8 }}>
              <div style={{ width: `${(1 / (1 + calc.rrMult)) * 100}%`, background: "#ff4757" }} />
              <div style={{ flex: 1, background: "#48c774" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
              <span style={{ color: "#ff4757" }}>Risk: {fmt(calc.lossAfterFees, sym)}</span>
              <span style={{ color: "#48c774" }}>Reward: {fmt(calc.profitAfterFees, sym)}</span>
            </div>
            <div style={{ textAlign: "center", marginTop: 12, padding: "10px 16px", background: dark ? "#1a1a22" : "#f8f8fc", borderRadius: 8, fontSize: 13 }}>
              For every <span style={{ color: "#ff4757", fontWeight: 600 }}>$1</span> risked, you target <span style={{ color: "#48c774", fontWeight: 600 }}>${calc.rrMult.toFixed(2)}</span> profit
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function PnLCalendar({ dark }) {
  const STORAGE_KEY = "trading-pnl-v2"
  const [data, setData] = useState({})
  const [curDate, setCurDate] = useState(new Date())
  const [selected, setSelected] = useState(null)
  const [pnlInput, setPnlInput] = useState("")
  const [tradesInput, setTradesInput] = useState("")
  const [noteInput, setNoteInput] = useState("")
  const [view, setView] = useState("month")

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        const migrated = {}
        Object.entries(parsed).forEach(([k, v]) => {
          migrated[k] = typeof v === "number" ? { pnl: v } : v
        })
        setData(migrated)
      }
    } catch {}
  }, [])

  const save = useCallback((d) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d))
    setData(d)
  }, [])

  const year = curDate.getFullYear()
  const month = curDate.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthName = curDate.toLocaleString("default", { month: "long" })

  const dayKey = (d) => `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`

  const handleDayClick = (d) => {
    const k = dayKey(d)
    setSelected(k)
    const e = data[k]
    setPnlInput(e?.pnl != null ? String(e.pnl) : "")
    setTradesInput(e?.trades != null ? String(e.trades) : "")
    setNoteInput(e?.note || "")
  }

  const handleSave = () => {
    if (!selected) return
    const pnl = parseFloat(pnlInput.replace(",", "."))
    const trades = tradesInput ? parseInt(tradesInput) : undefined
    const nd = { ...data }
    if (isNaN(pnl) || !pnlInput.trim()) {
      delete nd[selected]
    } else {
      nd[selected] = { pnl, trades: trades && !isNaN(trades) ? trades : undefined, note: noteInput.trim() || undefined }
    }
    save(nd)
    setSelected(null)
  }

  const handleClear = () => {
    if (!selected) return
    const nd = { ...data }
    delete nd[selected]
    save(nd)
    setSelected(null)
  }

  const monthStats = useMemo(() => {
    let total = 0, profit = 0, loss = 0, days = 0, totalTrades = 0
    let best = { day: null, val: -Infinity }, worst = { day: null, val: Infinity }
    for (let d = 1; d <= daysInMonth; d++) {
      const e = data[dayKey(d)]
      if (e != null) {
        total += e.pnl; days++
        if (e.pnl > 0) { profit++; if (e.pnl > best.val) best = { day: d, val: e.pnl } }
        if (e.pnl < 0) { loss++; if (e.pnl < worst.val) worst = { day: d, val: e.pnl } }
        if (e.trades) totalTrades += e.trades
      }
    }
    return { total, profit, loss, days, totalTrades, best, worst, winRate: days > 0 ? (profit / days) * 100 : 0 }
  }, [data, year, month, daysInMonth])

  const yearStats = useMemo(() => {
    let total = 0, profit = 0, loss = 0, days = 0, totalTrades = 0
    const monthly = {}
    let running = [], runMin = Infinity, peak = 0, drawdown = 0
    Object.entries(data).forEach(([k, e]) => {
      if (!e) return
      const [ey, em] = k.split("-").map(Number)
      if (ey !== year) return
      total += e.pnl; days++
      if (e.pnl > 0) profit++
      if (e.pnl < 0) loss++
      if (e.trades) totalTrades += e.trades
      if (!monthly[em]) monthly[em] = 0
      monthly[em] += e.pnl
    })
    Object.values(monthly).forEach(v => {
      running.push((running[running.length-1] || 0) + v)
    })
    running.forEach(r => {
      if (r > peak) peak = r
      const dd = peak - r
      if (dd > drawdown) drawdown = dd
    })
    const monthEntries = Object.entries(monthly).map(([m, v]) => ({ month: MONTHS[Number(m)-1], value: v }))
    monthEntries.sort((a,b) => MONTHS.indexOf(a.month) - MONTHS.indexOf(b.month))
    const best = monthEntries.reduce((a, b) => b.value > a.value ? b : a, { month: "", value: -Infinity })
    const worst = monthEntries.reduce((a, b) => b.value < a.value ? b : a, { month: "", value: Infinity })
    return { total, profit, loss, days, totalTrades, monthly: monthEntries, best, worst, drawdown, winRate: days > 0 ? (profit / days) * 100 : 0 }
  }, [data, year])

  const card = (style = {}) => ({
    background: dark ? "#16161c" : "#fff",
    border: `1px solid ${dark ? "#2a2a30" : "#e0e0e6"}`,
    borderRadius: 12, padding: "16px 20px",
    ...style,
  })

  const inputStyle = {
    width: "100%", padding: "8px 10px",
    background: dark ? "#1a1a22" : "#f8f8fa",
    border: `1px solid ${dark ? "#2a2a35" : "#ddd"}`,
    borderRadius: 8, color: dark ? "#e8e8ea" : "#1a1a1c",
    fontSize: 14, outline: "none", boxSizing: "border-box",
  }

  // Bar chart for monthly
  const maxBar = Math.max(...(yearStats.monthly.map(m => Math.abs(m.value))), 1)

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>P&L Calendar</h2>
          <p style={{ margin: "4px 0 0", color: dark ? "#888" : "#666", fontSize: 13 }}>Track your daily trading performance</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {["month","year"].map(v => (
            <button key={v} onClick={() => setView(v)} style={{
              padding: "7px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 500,
              background: view === v ? "#6c63ff" : (dark ? "#1a1a22" : "#f0f0f4"),
              color: view === v ? "#fff" : (dark ? "#aaa" : "#666"),
            }}>
              {v === "month" ? `${monthName} ${year}` : `${year} Year`}
            </button>
          ))}
        </div>
      </div>

      {view === "month" && (
        <>
          {/* Monthly stats */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 16 }}>
            {[
              { label: "Month Total", val: fmt(monthStats.total, "$"), col: monthStats.total >= 0 ? "#48c774" : "#ff4757" },
              { label: "Win Rate", val: `${monthStats.winRate.toFixed(0)}%`, col: dark ? "#e8e8ea" : "#1a1a1c", sub: `${monthStats.profit}W/${monthStats.loss}L` },
              { label: "Trading Days", val: monthStats.days, col: dark ? "#e8e8ea" : "#1a1a1c" },
              { label: "Total Trades", val: monthStats.totalTrades || "—", col: dark ? "#e8e8ea" : "#1a1a1c" },
            ].map((s, i) => (
              <div key={i} style={{ ...card(), textAlign: "center" }}>
                <div style={{ fontSize: 11, color: dark ? "#888" : "#999", marginBottom: 4 }}>{s.label}</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: s.col }}>{s.val}</div>
                {s.sub && <div style={{ fontSize: 11, color: dark ? "#666" : "#bbb", marginTop: 2 }}>{s.sub}</div>}
              </div>
            ))}
          </div>

          {/* Calendar nav */}
          <div style={card()}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <button onClick={() => setCurDate(new Date(year, month-1, 1))} style={{ background: "none", border: "none", cursor: "pointer", color: dark ? "#aaa" : "#666", fontSize: 18, padding: "4px 8px" }}>‹</button>
              <span style={{ fontWeight: 600, fontSize: 16 }}>{monthName} {year}</span>
              <button onClick={() => setCurDate(new Date(year, month+1, 1))} style={{ background: "none", border: "none", cursor: "pointer", color: dark ? "#aaa" : "#666", fontSize: 18, padding: "4px 8px" }}>›</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4, marginBottom: 6 }}>
              {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                <div key={d} style={{ textAlign: "center", fontSize: 11, color: dark ? "#666" : "#aaa", fontWeight: 600, padding: "4px 0" }}>{d}</div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4 }}>
              {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const d = i + 1
                const k = dayKey(d)
                const e = data[k]
                const hasVal = e != null
                const isProfit = hasVal && e.pnl > 0
                const isLoss = hasVal && e.pnl < 0
                const isToday = new Date().toDateString() === new Date(year, month, d).toDateString()
                return (
                  <button key={d} onClick={() => handleDayClick(d)} style={{
                    aspectRatio: "1", borderRadius: 8, border: "none", cursor: "pointer",
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                    background: hasVal ? (isProfit ? "#1a4a2a" : isLoss ? "#3a1a1a" : (dark ? "#2a2a35" : "#f0f0f0")) : (dark ? "#1a1a22" : "#f8f8fc"),
                    outline: isToday ? "2px solid #6c63ff" : "none",
                    outlineOffset: 1,
                    transition: "all 0.1s",
                    padding: 4,
                    position: "relative",
                  }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: hasVal ? (isProfit ? "#48c774" : isLoss ? "#ff4757" : (dark ? "#aaa" : "#666")) : (dark ? "#888" : "#bbb") }}>{d}</span>
                    {hasVal && (
                      <span style={{ fontSize: 10, fontWeight: 700, color: isProfit ? "#48c774" : "#ff4757", lineHeight: 1 }}>
                        {e.pnl >= 0 ? "+" : ""}{e.pnl.toFixed(0)}
                      </span>
                    )}
                    {e?.note && <span style={{ position: "absolute", top: 2, right: 3, fontSize: 8, color: dark ? "#666" : "#bbb" }}>●</span>}
                  </button>
                )
              })}
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 12, justifyContent: "center", fontSize: 11, color: dark ? "#666" : "#aaa" }}>
              <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#1a4a2a", marginRight: 4, verticalAlign: "middle" }} />Profit day</span>
              <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#3a1a1a", marginRight: 4, verticalAlign: "middle" }} />Loss day</span>
            </div>
          </div>
        </>
      )}

      {view === "year" && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 16 }}>
            {[
              { label: "Year Total", val: fmt(yearStats.total, "$"), col: yearStats.total >= 0 ? "#48c774" : "#ff4757" },
              { label: "Win Rate", val: `${yearStats.winRate.toFixed(1)}%`, col: dark ? "#e8e8ea" : "#1a1a1c", sub: `${yearStats.profit}W/${yearStats.loss}L` },
              { label: "Best Month", val: yearStats.best.month || "—", col: "#48c774", sub: yearStats.best.value !== -Infinity ? fmt(yearStats.best.value, "$") : "" },
              { label: "Max Drawdown", val: fmt(yearStats.drawdown, "$"), col: "#ff4757" },
            ].map((s, i) => (
              <div key={i} style={{ ...card(), textAlign: "center" }}>
                <div style={{ fontSize: 11, color: dark ? "#888" : "#999", marginBottom: 4 }}>{s.label}</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: s.col }}>{s.val}</div>
                {s.sub && <div style={{ fontSize: 11, color: dark ? "#666" : "#bbb", marginTop: 2 }}>{s.sub}</div>}
              </div>
            ))}
          </div>

          <div style={card()}>
            <div style={{ fontSize: 13, fontWeight: 600, color: dark ? "#aaa" : "#555", marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.05em" }}>Monthly P&L {year}</div>
            {yearStats.monthly.length === 0 ? (
              <div style={{ textAlign: "center", color: dark ? "#666" : "#bbb", padding: "40px 0", fontSize: 13 }}>No data recorded for {year} yet</div>
            ) : (
              <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 140 }}>
                {MONTHS.map(m => {
                  const found = yearStats.monthly.find(x => x.month === m)
                  const val = found?.value || 0
                  const pct = Math.abs(val) / maxBar
                  const isPos = val >= 0
                  return (
                    <div key={m} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                      <div style={{ fontSize: 9, color: isPos ? "#48c774" : "#ff4757", fontWeight: 600, textAlign: "center", lineHeight: 1 }}>
                        {val !== 0 ? (isPos ? "+" : "") + (Math.abs(val) >= 1000 ? (val/1000).toFixed(1)+"k" : val.toFixed(0)) : ""}
                      </div>
                      <div style={{ width: "100%", height: 100, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                        {val !== 0 && (
                          <div style={{
                            width: "100%", height: `${pct * 100}%`, minHeight: 4,
                            background: isPos ? "#48c774" : "#ff4757",
                            borderRadius: "3px 3px 0 0", opacity: 0.85,
                          }} />
                        )}
                        {val === 0 && <div style={{ width: "100%", height: 2, background: dark ? "#2a2a35" : "#e0e0e6", borderRadius: 2 }} />}
                      </div>
                      <div style={{ fontSize: 9, color: dark ? "#666" : "#aaa" }}>{m}</div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 16 }}>
            {yearStats.monthly.filter(m => m.value > 0).length > 0 && (
              <div style={card()}>
                <div style={{ fontSize: 12, color: "#48c774", fontWeight: 600, marginBottom: 8 }}>🏆 Top Months</div>
                {yearStats.monthly.filter(m => m.value > 0).sort((a,b) => b.value - a.value).slice(0,3).map((m, i) => (
                  <div key={m.month} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: i < 2 ? `1px solid ${dark ? "#2a2a30" : "#eee"}` : "none", fontSize: 13 }}>
                    <span style={{ color: dark ? "#aaa" : "#666" }}>{m.month}</span>
                    <span style={{ color: "#48c774", fontWeight: 600 }}>+{fmt(m.value, "$")}</span>
                  </div>
                ))}
              </div>
            )}
            {yearStats.monthly.filter(m => m.value < 0).length > 0 && (
              <div style={card()}>
                <div style={{ fontSize: 12, color: "#ff4757", fontWeight: 600, marginBottom: 8 }}>⚠️ Worst Months</div>
                {yearStats.monthly.filter(m => m.value < 0).sort((a,b) => a.value - b.value).slice(0,3).map((m, i) => (
                  <div key={m.month} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: i < 2 ? `1px solid ${dark ? "#2a2a30" : "#eee"}` : "none", fontSize: 13 }}>
                    <span style={{ color: dark ? "#aaa" : "#666" }}>{m.month}</span>
                    <span style={{ color: "#ff4757", fontWeight: 600 }}>{fmt(m.value, "$")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Day modal */}
      {selected && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ width: "100%", maxWidth: 380, background: dark ? "#16161c" : "#fff", borderRadius: 14, border: `1px solid ${dark ? "#2a2a30" : "#e0e0e6"}`, padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Log trade — {selected}</div>
              <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", cursor: "pointer", color: dark ? "#888" : "#999", fontSize: 20 }}>×</button>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 5 }}>P&L amount (use − for loss)</label>
              <div style={{ position: "relative" }}>
                <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: dark ? "#888" : "#aaa" }}>$</span>
                <input autoFocus style={{ ...inputStyle, paddingLeft: 22 }} value={pnlInput} onChange={e => setPnlInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setSelected(null) }} placeholder="150 or -50" />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 5 }}>Number of trades</label>
              <input type="number" min="0" style={inputStyle} value={tradesInput} onChange={e => setTradesInput(e.target.value)} placeholder="e.g. 5" />
            </div>
            <div style={{ marginBottom: 18 }}>
              <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 5 }}>Note (optional)</label>
              <textarea style={{ ...inputStyle, minHeight: 70, resize: "none" }} value={noteInput} onChange={e => setNoteInput(e.target.value)} placeholder="Market conditions, lessons learned..." />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={handleSave} style={{ flex: 1, padding: "9px 0", borderRadius: 8, border: "none", cursor: "pointer", background: "#6c63ff", color: "#fff", fontWeight: 600, fontSize: 14 }}>Save</button>
              <button onClick={handleClear} style={{ padding: "9px 16px", borderRadius: 8, border: "1px solid #ff475744", cursor: "pointer", background: "transparent", color: "#ff4757", fontSize: 14 }}>Clear</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Journal({ dark }) {
  const STORAGE_KEY = "trading-journal-v1"
  const [entries, setEntries] = useState([])
  const [form, setForm] = useState({ date: new Date().toISOString().slice(0,10), ticker: "", setup: "", outcome: "", lessons: "", emotion: "neutral", pnl: "" })
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState("all")

  useEffect(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY)
      if (s) setEntries(JSON.parse(s))
    } catch {}
  }, [])

  const saveEntry = () => {
    if (!form.ticker || !form.setup) return
    const newEntries = [{ ...form, id: Date.now() }, ...entries]
    setEntries(newEntries)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newEntries))
    setForm({ date: new Date().toISOString().slice(0,10), ticker: "", setup: "", outcome: "", lessons: "", emotion: "neutral", pnl: "" })
    setShowForm(false)
  }

  const deleteEntry = (id) => {
    const ne = entries.filter(e => e.id !== id)
    setEntries(ne)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ne))
  }

  const filtered = filter === "all" ? entries : entries.filter(e => e.emotion === filter)

  const card = (style = {}) => ({
    background: dark ? "#16161c" : "#fff",
    border: `1px solid ${dark ? "#2a2a30" : "#e0e0e6"}`,
    borderRadius: 12, padding: "16px 20px", marginBottom: 12,
    ...style,
  })

  const inputStyle = {
    width: "100%", padding: "8px 10px",
    background: dark ? "#1a1a22" : "#f8f8fa",
    border: `1px solid ${dark ? "#2a2a35" : "#ddd"}`,
    borderRadius: 8, color: dark ? "#e8e8ea" : "#1a1a1c",
    fontSize: 14, outline: "none", boxSizing: "border-box",
  }

  const emotions = { bullish: "🚀", bearish: "😰", neutral: "😐", fomo: "😱", disciplined: "🧘", revenge: "😤" }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>Trade Journal</h2>
          <p style={{ margin: "4px 0 0", color: dark ? "#888" : "#666", fontSize: 13 }}>Log your trades and track your psychology</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} style={{
          padding: "9px 18px", borderRadius: 9, border: "none", cursor: "pointer",
          background: "#6c63ff", color: "#fff", fontWeight: 600, fontSize: 13,
        }}>+ New Entry</button>
      </div>

      {showForm && (
        <div style={{ ...card(), marginBottom: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: dark ? "#aaa" : "#555", marginBottom: 14, textTransform: "uppercase", letterSpacing: "0.05em" }}>New Journal Entry</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 4 }}>Date</label>
              <input type="date" style={inputStyle} value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 4 }}>Ticker / Asset</label>
              <input style={inputStyle} value={form.ticker} onChange={e => setForm({...form, ticker: e.target.value.toUpperCase()})} placeholder="AAPL, BTC, EUR/USD" />
            </div>
            <div>
              <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 4 }}>P&L ($)</label>
              <input style={inputStyle} value={form.pnl} onChange={e => setForm({...form, pnl: e.target.value})} placeholder="+150 or -50" />
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 4 }}>Setup / Reason for entry</label>
            <textarea style={{ ...inputStyle, minHeight: 60, resize: "none" }} value={form.setup} onChange={e => setForm({...form, setup: e.target.value})} placeholder="Describe your setup, technical/fundamental reason..." />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 4 }}>Outcome & execution</label>
            <textarea style={{ ...inputStyle, minHeight: 60, resize: "none" }} value={form.outcome} onChange={e => setForm({...form, outcome: e.target.value})} placeholder="What happened? Did you follow your plan?" />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 4 }}>Lessons learned</label>
            <textarea style={{ ...inputStyle, minHeight: 50, resize: "none" }} value={form.lessons} onChange={e => setForm({...form, lessons: e.target.value})} placeholder="What would you do differently?" />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, color: dark ? "#888" : "#666", display: "block", marginBottom: 8 }}>Emotional state</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {Object.entries(emotions).map(([k, v]) => (
                <button key={k} onClick={() => setForm({...form, emotion: k})} style={{
                  padding: "6px 14px", borderRadius: 20, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 500,
                  background: form.emotion === k ? "#6c63ff" : (dark ? "#1a1a22" : "#f0f0f4"),
                  color: form.emotion === k ? "#fff" : (dark ? "#aaa" : "#666"),
                }}>{v} {k}</button>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={saveEntry} style={{ flex: 1, padding: "9px 0", borderRadius: 8, border: "none", cursor: "pointer", background: "#6c63ff", color: "#fff", fontWeight: 600 }}>Save Entry</button>
            <button onClick={() => setShowForm(false)} style={{ padding: "9px 18px", borderRadius: 8, border: `1px solid ${dark ? "#2a2a30" : "#ddd"}`, cursor: "pointer", background: "transparent", color: dark ? "#aaa" : "#666" }}>Cancel</button>
          </div>
        </div>
      )}

      {entries.length > 0 && (
        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <button onClick={() => setFilter("all")} style={{ padding: "5px 14px", borderRadius: 20, border: "none", cursor: "pointer", fontSize: 12, background: filter === "all" ? "#6c63ff" : (dark ? "#1a1a22" : "#f0f0f4"), color: filter === "all" ? "#fff" : (dark ? "#aaa" : "#666") }}>All</button>
          {Object.entries(emotions).map(([k, v]) => (
            <button key={k} onClick={() => setFilter(k)} style={{ padding: "5px 14px", borderRadius: 20, border: "none", cursor: "pointer", fontSize: 12, background: filter === k ? "#6c63ff" : (dark ? "#1a1a22" : "#f0f0f4"), color: filter === k ? "#fff" : (dark ? "#aaa" : "#666") }}>{v} {k}</button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 0", color: dark ? "#666" : "#bbb" }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📓</div>
          <div style={{ fontSize: 14 }}>No journal entries yet.</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Click "+ New Entry" to start tracking your trades.</div>
        </div>
      ) : (
        filtered.map(e => {
          const pnl = parseFloat(e.pnl)
          return (
            <div key={e.id} style={card()}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 22 }}>{emotions[e.emotion] || "📝"}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{e.ticker}</div>
                    <div style={{ fontSize: 11, color: dark ? "#666" : "#aaa" }}>{e.date}</div>
                  </div>
                  {e.pnl && (
                    <span style={{ padding: "3px 10px", borderRadius: 12, background: pnl >= 0 ? "#1a4a2a" : "#3a1a1a", color: pnl >= 0 ? "#48c774" : "#ff4757", fontSize: 12, fontWeight: 700 }}>
                      {pnl >= 0 ? "+" : ""}{fmt(pnl, "$")}
                    </span>
                  )}
                </div>
                <button onClick={() => deleteEntry(e.id)} style={{ background: "none", border: "none", cursor: "pointer", color: dark ? "#555" : "#ccc", fontSize: 16 }}>🗑</button>
              </div>
              {e.setup && (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 11, color: dark ? "#6c63ff" : "#7c63ef", fontWeight: 600, marginBottom: 3 }}>Setup</div>
                  <div style={{ fontSize: 13, color: dark ? "#ccc" : "#444", lineHeight: 1.5 }}>{e.setup}</div>
                </div>
              )}
              {e.outcome && (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 11, color: dark ? "#48c774" : "#2a9a54", fontWeight: 600, marginBottom: 3 }}>Outcome</div>
                  <div style={{ fontSize: 13, color: dark ? "#ccc" : "#444", lineHeight: 1.5 }}>{e.outcome}</div>
                </div>
              )}
              {e.lessons && (
                <div>
                  <div style={{ fontSize: 11, color: dark ? "#ff9f43" : "#d4821a", fontWeight: 600, marginBottom: 3 }}>Lessons</div>
                  <div style={{ fontSize: 13, color: dark ? "#ccc" : "#444", lineHeight: 1.5, fontStyle: "italic" }}>{e.lessons}</div>
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}
