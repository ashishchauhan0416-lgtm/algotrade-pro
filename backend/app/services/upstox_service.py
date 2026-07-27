import os
import json
from dotenv import load_dotenv
import requests

load_dotenv()

API_KEY = os.getenv("UPSTOX_API_KEY")
API_SECRET = os.getenv("UPSTOX_API_SECRET")
REDIRECT_URI = os.getenv("UPSTOX_REDIRECT_URI")
TOKEN_FILE = "upstox_token.json"

def get_login_url():
    return (
        f"https://api.upstox.com/v2/login/authorization/dialog"
        f"?response_type=code&client_id={API_KEY}&redirect_uri={REDIRECT_URI}"
    )

def exchange_code_for_token(auth_code: str):
    url = "https://api.upstox.com/v2/login/authorization/token"
    headers = {"accept": "application/json", "Content-Type": "application/x-www-form-urlencoded"}
    data = {
        "code": auth_code,
        "client_id": API_KEY,
        "client_secret": API_SECRET,
        "redirect_uri": REDIRECT_URI,
        "grant_type": "authorization_code",
    }
    response = requests.post(url, headers=headers, data=data)
    token_data = response.json()

    if "access_token" in token_data:
        with open(TOKEN_FILE, "w") as f:
            json.dump(token_data, f)

    return token_data

def get_stored_token():
    if not os.path.exists(TOKEN_FILE):
        return None
    with open(TOKEN_FILE, "r") as f:
        data = json.load(f)
    return data.get("access_token")

def get_fund_balance():
    token = get_stored_token()
    if not token:
        return {"error": "No token found. Please login first via /login/upstox"}

    url = "https://api.upstox.com/v2/user/get-funds-and-margin"
    headers = {
        "Accept": "application/json",
        "Authorization": f"Bearer {token}",
    }
    response = requests.get(url, headers=headers)
    return response.json()

def get_instruments():
    url = "https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz"
    response = requests.get(url)
    return {"status_code": response.status_code, "size_bytes": len(response.content)}

def get_quote(instrument_key: str):
    token = get_stored_token()
    if not token:
        return {"error": "No token found. Please login first via /login/upstox"}

    url = "https://api.upstox.com/v2/market-quote/quotes"
    headers = {
        "Accept": "application/json",
        "Authorization": f"Bearer {token}",
    }
    params = {"instrument_key": instrument_key}
    response = requests.get(url, headers=headers, params=params)
    return response.json()

INDEX_INSTRUMENT_KEYS = {
    "NIFTY 50": "NSE_INDEX|Nifty 50",
    "BANK NIFTY": "NSE_INDEX|Nifty Bank",
    "FIN NIFTY": "NSE_INDEX|Nifty Fin Service",
    "SENSEX": "BSE_INDEX|SENSEX",
    "MIDCAP NIFTY": "NSE_INDEX|NIFTY MID SELECT",
}

# Maps Upstox's instrument key -> the short label the dashboard HTML expects
KEY_TO_TICKER_LABEL = {
    "NSE_INDEX|Nifty 50": "NIFTY",
    "NSE_INDEX|Nifty Bank": "BANKNIFTY",
    "NSE_INDEX|Nifty Fin Service": "FINNIFTY",
    "BSE_INDEX|SENSEX": "SENSEX",
}

def get_market_preview():
    token = get_stored_token()
    if not token:
        return {"error": "No token found. Please login first via /login/upstox"}

    keys_param = ",".join(INDEX_INSTRUMENT_KEYS.values())
    url = "https://api.upstox.com/v2/market-quote/quotes"
    headers = {
        "Accept": "application/json",
        "Authorization": f"Bearer {token}",
    }
    params = {"instrument_key": keys_param}
    response = requests.get(url, headers=headers, params=params)
    return response.json()