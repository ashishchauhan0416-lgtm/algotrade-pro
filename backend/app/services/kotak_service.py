import os
from dotenv import load_dotenv
from neo_api_client import NeoAPI

load_dotenv()

CONSUMER_KEY = os.getenv("KOTAK_CONSUMER_KEY")
UCC = os.getenv("KOTAK_UCC")
MOBILE_NUMBER = os.getenv("KOTAK_MOBILE_NUMBER")
MPIN = os.getenv("KOTAK_MPIN")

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
    return {"login_step": login_result, "validate_step": validate_result}

def get_limits():
    if _client is None:
        return {"error": "Not logged in. Call /kotak/login first."}
    return _client.limits()

def get_quote(instrument_token: str, exchange_segment: str):
    if _client is None:
        return {"error": "Not logged in. Call /kotak/login first."}
    return _client.quotes(
        instrument_tokens=[{"instrument_token": instrument_token, "exchange_segment": exchange_segment}],
        quote_type="scrip_details",
    )