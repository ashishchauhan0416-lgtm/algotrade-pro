import os
import json
from dotenv import load_dotenv
from neo_api_client import NeoAPI

load_dotenv()

CONSUMER_KEY = os.getenv("KOTAK_CONSUMER_KEY")
UCC = os.getenv("KOTAK_UCC")
MOBILE_NUMBER = os.getenv("KOTAK_MOBILE_NUMBER")
MPIN = os.getenv("KOTAK_MPIN")
SESSION_FILE = "kotak_session.json"

_client = None

def login(totp: str):
    global _client
    _client = NeoAPI(
        environment="prod",
        access_token=None,
        neo_fin_key=None,
        consumer_key=CONSUMER_KEY,
    )
    login_result = _client.totp_login(mobile_number=MOBILE_NUMBER, ucc=UCC, totp=totp)
    validate_result = _client.totp_validate(mpin=MPIN)

    if validate_result.get("data", {}).get("status") == "success":
        with open(SESSION_FILE, "w") as f:
            json.dump({
                "token": validate_result["data"]["token"],
                "sid": validate_result["data"]["sid"],
            }, f)

    return {"login_step": login_result, "validate_step": validate_result}

def _ensure_client():
    global _client
    if _client is not None:
        return _client

    if not os.path.exists(SESSION_FILE):
        return None

    with open(SESSION_FILE, "r") as f:
        session = json.load(f)

    _client = NeoAPI(
        environment="prod",
        access_token=session["token"],
        neo_fin_key=None,
        consumer_key=CONSUMER_KEY,
    )
    return _client

def get_limits():
    client = _ensure_client()
    if client is None:
        return {"error": "Not logged in. Call /kotak/login first."}
    return client.limits()

def get_quote(instrument_token: str, exchange_segment: str):
    client = _ensure_client()
    if client is None:
        return {"error": "Not logged in. Call /kotak/login first."}
    return client.quotes(
        instrument_tokens=[{"instrument_token": instrument_token, "exchange_segment": exchange_segment}],
        quote_type="scrip_details",
    )

def get_positions():
    client = _ensure_client()
    if client is None:
        return {"error": "Not logged in. Call /kotak/login first."}
    return client.positions()

def get_holdings():
    client = _ensure_client()
    if client is None:
        return {"error": "Not logged in. Call /kotak/login first."}
    return client.holdings()