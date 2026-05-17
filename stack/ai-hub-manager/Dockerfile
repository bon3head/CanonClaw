# syntax=docker/dockerfile:1
# Multi-stage build for the Antonio Stack AI Hub Manager.
#   Stage 1 (frontend) — builds the Vue SPA with the Node toolchain.
#   Stage 2 (deps)     — resolves the Python dependency tree.
#   Stage 3 (runtime)  — a slim image carrying neither Node nor compilers,
#                        and — by construction — never torch.

# --- Stage 1: frontend build ---------------------------------------------
FROM node:22-slim AS frontend
WORKDIR /fe
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: python dependency resolution -------------------------------
FROM python:3.12-slim AS deps
WORKDIR /build
COPY pyproject.toml ./
COPY backend ./backend
# Builds the project to resolve and install its full dependency closure
# (fastapi, uvicorn, redis, qdrant-client, psutil, pydantic, pyyaml) into an
# isolated prefix. torch, transformers, and sentence-transformers are not
# declared anywhere in pyproject.toml, so they are never pulled in.
RUN pip install --no-cache-dir --prefix=/install .

# --- Stage 3: slim runtime -----------------------------------------------
FROM python:3.12-slim AS runtime
WORKDIR /app
# Resolved Python deps only — no build toolchain, no Node.
COPY --from=deps /install /usr/local
# Application code + static config files.
COPY backend ./backend
COPY router_profiles.yaml model_inventory.yaml ./
# The built SPA — main.py mounts ../frontend/dist relative to backend/.
COPY --from=frontend /fe/dist ./frontend/dist
# Drop root. /app stays owned by appuser because the routing-config endpoint
# persists router_profiles.yaml at runtime (atomic temp-file write in /app).
RUN adduser --system --no-create-home --uid 1001 appuser \
    && chown -R appuser /app
USER appuser
EXPOSE 8081
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8081"]
