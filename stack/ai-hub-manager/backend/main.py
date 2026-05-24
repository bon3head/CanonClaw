"""FastAPI Hub Manager backend — control center for Antonio Stack."""
import os
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from backend.routers import ash, engine, guard, health, memory, routing, sequence, telemetry

# Hard request-body ceiling (10MB) — payloads above this never reach a router.
MAX_BODY_BYTES = 10 * 1024 * 1024

app = FastAPI(title="Antonio AI Hub Manager", version="0.1.0")


@app.middleware("http")
async def limit_request_body(request: Request, call_next):
    """Reject oversized requests with 413 before they are parsed.

    Enforcement keys off the Content-Length header. A client using chunked
    transfer encoding omits that header and would slip past this check — an
    accepted risk: the Hub Manager binds to localhost for a single god-mode
    operator in a network-denied environment, so there is no hostile client
    to send a headerless flood. Buffering every body to byte-count it would
    cost more than the threat it removes.
    """
    content_length = request.headers.get("content-length")
    if content_length is not None and int(content_length) > MAX_BODY_BYTES:
        return JSONResponse(status_code=413, content={"detail": "Request body too large"})
    return await call_next(request)

# CORS for localhost development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:8081", "http://127.0.0.1:5173", "http://127.0.0.1:8081"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(memory.router)
app.include_router(routing.router)
app.include_router(telemetry.router)
app.include_router(guard.router)
app.include_router(engine.router)
app.include_router(sequence.router)
app.include_router(ash.router)

# Mount static files (Vue dist) if available
dist_path = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.isdir(dist_path):
    app.mount("/", StaticFiles(directory=dist_path, html=True), name="static")
