import os
from dotenv import load_dotenv
from neo_api_client import NeoAPI

load_dotenv()

CONSUMER_KEY = os.getenv("KOTAK_CONSUMER_KEY")
UCC = os.getenv("KOTAK_UCC")
MOBILE_NUMBER = os.getenv("KOTAK_MOBILE_NUMBER")

_client = None

def login(totp: str, mpin: str):
    global _client
    _client = NeoAPI(
        environment="prod",
        access_token=None,
        neo_fin_key=None,
        consumer_key=CONSUMER_KEY,
    )
    login_result = _client.totp_login(mobile_number=MOBILE_NUMBER, ucc=UCC, totp=totp)
    validate_result = _client.totp_validate(mpin=mpin)
    return {"login_step": login_result, "validate_step": validate_result}

def get_limits():
    if _client is None:
        return {"error": "Not logged in. Call /kotak/login first."}
    return _client.limits()