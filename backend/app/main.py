from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from datetime import datetime, time
from zoneinfo import ZoneInfo
from app.services import upstox_service, kotak_service

app = FastAPI(title="AlgoTrade Pro")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

IST = ZoneInfo("Asia/Kolkata")

def is_market_open():
    now = datetime.now(IST)
    if now.weekday() >= 5:
        return False
    open_t = time(9, 15)
    close_t = time(15, 30)
    return open_t <= now.time() <= close_t

@app.get("/")
def health_check():
    return {"status": "running"}

@app.get("/login/upstox")
def login_upstox():
    return RedirectResponse(upstox_service.get_login_url())

@app.get("/callback")
def upstox_callback(code: str):
    token_data = upstox_service.exchange_code_for_token(code)
    return token_data

@app.get("/upstox/funds")
def upstox_funds():
    return upstox_service.get_fund_balance()

@app.get("/upstox/instruments")
def upstox_instruments():
    return upstox_service.get_instruments()

@app.get("/upstox/quote")
def upstox_quote(instrument_key: str = "NSE_INDEX|Nifty 50"):
    return upstox_service.get_quote(instrument_key)

@app.get("/upstox/market-preview")
def upstox_market_preview():
    return upstox_service.get_market_preview()

@app.get("/kotak/login")
def kotak_login(totp: str):
    return kotak_service.login(totp=totp)

@app.get("/kotak/limits")
def kotak_limits():
    return kotak_service.get_limits()

@app.get("/kotak/quote")
def kotak_quote(instrument_token: str = "Nifty 50", exchange_segment: str = "nse_cm"):
    return kotak_service.get_quote(instrument_token, exchange_segment)

@app.get("/kotak/positions")
def kotak_positions_raw():
    return kotak_service.get_positions()

@app.get("/kotak/holdings")
def kotak_holdings_raw():
    return kotak_service.get_holdings()

# ── Consolidated endpoints for the HTML dashboard ──────────────

@app.get("/market/tickers")
def market_tickers():
    market_open = is_market_open()
    raw = upstox_service.get_market_preview()
    result = {}

    if not raw.get("data"):
        return {"error": "No market data available. Please login via /login/upstox"}

    for key, q in raw["data"].items():
        label = upstox_service.KEY_TO_TICKER_LABEL.get(key)
        if not label:
            continue
        change_pct = 0
        prev_close = q["last_price"] - q["net_change"]
        if prev_close:
            change_pct = (q["net_change"] / prev_close) * 100
        ohlc = q.get("ohlc", {})
        result[label] = {
            "price": q["last_price"],
            "change": q["net_change"],
            "change_pct": change_pct,
            "open": ohlc.get("open"),
            "high": ohlc.get("high"),
            "low": ohlc.get("low"),
            "updated": q.get("timestamp", ""),
            "market_open": market_open,
            "source": "upstox",
        }
    return result

@app.get("/broker/funds")
def broker_funds():
    limits = kotak_service.get_limits()
    valid = limits and not limits.get("error") and not limits.get("fault") and "Net" in limits
    if not valid:
        return {"status": "error", "message": "Kotak session expired — login via /kotak/login"}

    net = float(limits["Net"])
    margin_used = float(limits["MarginUsed"])
    return {
        "status": "ok",
        "total_capital": net,
        "available_cash": net - margin_used,
        "used_margin": margin_used,
    }

@app.get("/broker/pnl")
def broker_pnl():
    limits = kotak_service.get_limits()
    valid = limits and not limits.get("error") and not limits.get("fault") and "Net" in limits
    if not valid:
        return {"net_pnl": 0, "realized": 0, "unrealized": 0}

    unrealized = float(limits.get("UnrealizedMtomPrsnt", 0))
    realized = float(limits.get("RealizedMtomPrsnt", 0))
    return {
        "net_pnl": unrealized + realized,
        "realized": realized,
        "unrealized": unrealized,
    }

@app.get("/broker/positions")
def broker_positions():
    limits = kotak_service.get_limits()
    connected = limits and not limits.get("error") and not limits.get("fault") and "Net" in limits
    if not connected:
        return {"status": "disconnected", "data": []}

    raw = kotak_service.get_positions()

    # "Not_Ok" + "No Data" just means zero open positions — not an error
    if raw.get("stat") == "Not_Ok" or not raw.get("data"):
        return {"status": "ok", "data": []}

    # Best-effort field mapping — Kotak's real position field names haven't
    # been verified against live data yet, so this degrades gracefully.
    mapped = []
    for p in raw.get("data", []):
        pnl = 0
        try:
            buy_amt = float(p.get("buyAmt", p.get("flBuyAmt", 0)) or 0)
            sell_amt = float(p.get("sellAmt", p.get("flSellAmt", 0)) or 0)
            pnl = sell_amt - buy_amt
        except (TypeError, ValueError):
            pnl = 0
        mapped.append({
            "symbol": p.get("trdSym", p.get("sym", "UNKNOWN")),
            "raw": p,
            "pnl": pnl,
        })

    return {"status": "ok", "data": mapped}

@app.get("/dashboard/system-status")
def system_status():
    import time as time_module
    start = time_module.time()
    preview = upstox_service.get_market_preview()
    latency_ms = round((time_module.time() - start) * 1000)

    upstox_ok = bool(preview.get("data"))
    limits = kotak_service.get_limits()
    kotak_ok = limits and not limits.get("error") and not limits.get("fault") and "Net" in limits

    return {
        "api": {
            "connected": upstox_ok or bool(kotak_ok),
            "label": "Connected" if (upstox_ok or kotak_ok) else "Disconnected",
        },
        "data_feed": {
            "connected": upstox_ok,
            "label": "Live" if upstox_ok else "Down",
        },
        "latency": {
            "ms": latency_ms,
            "label": f"{latency_ms} ms",
        },
        "trading_bot": {
            "running": False,
            "label": "Not built",
        },
    }

@app.get("/positions/live")
def positions_live():
    limits = kotak_service.get_limits()
    connected = limits and not limits.get("error") and not limits.get("fault") and "Net" in limits
    if not connected:
        return {"status": "error", "message": "Broker not connected", "data": []}
    return {"status": "ok", "data": []}

@app.get("/positions/closed")
def positions_closed():
    return []