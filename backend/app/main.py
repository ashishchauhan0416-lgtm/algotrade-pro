from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from app.services import upstox_service, kotak_service

app = FastAPI(title="AlgoTrade Pro")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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

@app.get("/kotak/login")
def kotak_login(totp: str, mpin: str):
    return kotak_service.login(totp=totp, mpin=mpin)

@app.get("/kotak/limits")
def kotak_limits():
    return kotak_service.get_limits()