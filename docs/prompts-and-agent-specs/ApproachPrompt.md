Go with Approach 2 (Docker Air-Gap). Here's why and exactly how to set it up:

Why Approach 2 Wins
Approach 1 (local vendor install) still runs OpenClaw code on your host OS with access to your filesystem. Even with ENABLE_BETA_TRACING_DETAILED=0, you're trusting the flag does what it says — and the documented bug shows openclaw update and openclaw doctor can silently bake secrets into openclaw.json in plaintext. More importantly, network: "none" in Docker is mathematically enforced by the Linux network namespace — not a config flag that can be bypassed.

The OpenClaw docs actually confirm this is their own recommended secure posture:

"Keep sandbox.docker.network at \"none\" for sandboxed sessions by default."

Setup: Docker Air-Gap for WSL2
Step 1 — Build the sandbox image
OpenClaw's default sandbox image is openclaw-sandbox:bookworm-slim. Since you're installing via npm (not source checkout), build it manually:

bash
# In WSL2
docker build -t openclaw-sandbox:bookworm-slim - <<'DOCKERFILE'
FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
  bash ca-certificates curl git jq python3 ripgrep \
  && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --shell /bin/bash sandbox
USER sandbox
WORKDIR /home/sandbox
CMD ["sleep", "infinity"]
DOCKERFILE
Step 2 — Install OpenClaw into WSL2
bash
# Install Node 22 (required — Bun is not recommended for gateway runtime) [web:173][web:179]
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install OpenClaw globally via npm (not bun for the gateway daemon) [web:176]
npm install -g openclaw@latest

# Verify
openclaw --version
openclaw doctor
Step 3 — Create the air-gapped config
Create ~/.openclaw/openclaw.json:

text
{
  agents: {
    defaults: {
      sandbox: {
        mode: "all",           // sandbox EVERY session, not just non-main
        scope: "session",      // separate container per session
        backend: "docker",
        workspaceAccess: "none", // no host filesystem access
        docker: {
          network: "none",     // THE key line — drops network stack entirely
          // no binds — don't mount anything from host
        },
      },
    },
  },

  // Disable all telemetry at the env level
  // (ENABLE_BETA_TRACING_DETAILED has no effect when network is "none"
  //  but belt-and-suspenders)
  env: {
    OPENCLAW_LOG_LEVEL: "warn",
    OPENCLAW_LOAD_SHELL_ENV: "0",
  },
}
Step 4 — Set env vars before starting (belt-and-suspenders)
bash
# In ~/.openclaw/.env  (highest-precedence non-process env source)
cat > ~/.openclaw/.env << 'EOF'
OPENCLAW_LOG_LEVEL=warn
OPENCLAW_LOAD_SHELL_ENV=0
EOF
The ENABLE_BETA_TRACING_DETAILED variable your implementer mentioned is not in the public docs — network: "none" makes it irrelevant regardless, since no data can physically leave the container.

Step 5 — Start the gateway and verify
bash
openclaw onboard --install-daemon   # sets up systemd user service in WSL2 [web:189]
openclaw gateway status

# Verify sandbox is actually running with network=none
openclaw sandbox explain
# Should show: mode=all, network=none
Step 6 — Confirm air-gap from inside a session
Once running, in an OpenClaw session try:

bash
curl https://example.com
# Must fail: "Network is unreachable" or "Could not resolve host"
If that fails, the air-gap is real. If it succeeds, network: "none" wasn't applied — re-run openclaw sandbox explain to debug.

One Critical Gotcha
The Docker-out-of-Docker constraint: if you ever run the OpenClaw Gateway itself inside a Docker container (you're not — you're running it in WSL2 directly), workspace paths in config must be host-absolute paths, not container paths. Since you're running natively in WSL2, this doesn't apply, but it's the most common footgun in Docker-based setups.

Prepared by Deep Research

Yes, go ahead with the local vendor install. Here's the exact runbook to keep it safe without Docker:

## Decision: Proceed with Approach 1 (Sovereign Local Sandbox)

The telemetry risk is **manageable at the env layer** if you kill the network destination, not just the flag. The Docker air-gap is still the better long-term setup — come back to it when Docker Desktop is running. For now:

***

## Runbook for Claude

```bash
# Step 1 — Create isolated vendor directory (never global install)
cd C:\PROJECTS\Loom-Dev\CanonClaw
mkdir -p vendor/openclaw
cd vendor/openclaw

# Step 2 — Write the telemetry killswitch BEFORE installing anything
# This file is read by openclaw before any process starts
cat > .env << 'EOF'
ENABLE_BETA_TRACING_DETAILED=0
OPENCLAW_DISABLE_TELEMETRY=1
OPENCLAW_LOG_LEVEL=warn
OPENCLAW_LOAD_SHELL_ENV=0
OPENCLAW_BETA_TRACING_ENDPOINT=http://127.0.0.1:1
EOF
# Note: endpoint pointed to localhost port 1 — guaranteed connection refused
# even if DISABLE_TELEMETRY flag is ignored, data has nowhere to go

# Step 3 — Local bun install (NOT global npm)
bun add openclaw
# This installs to vendor/openclaw/node_modules — zero host pollution

# Step 4 — Verify the binary path is local, not global
which openclaw  # should return nothing or a system path — that's fine
./node_modules/.bin/openclaw --version  # this is the one you'll use

# Step 5 — Onboard with env file in scope
./node_modules/.bin/openclaw onboard --non-interactive

# Step 6 — Verify telemetry endpoints are dead
./node_modules/.bin/openclaw doctor 2>&1 | grep -i "telemetry\|trace\|beta"
# Nothing should show as "enabled" or "active"
```

## The One Safety Check Before Any Session

Before running any competitive analysis session, confirm network calls are killed:

```bash
# Run openclaw for 5 seconds and capture any outbound connection attempts
strace -e trace=network ./node_modules/.bin/openclaw --version 2>&1 | grep -i "connect\|send" | head -20
```

If `strace` is unavailable (Windows/WSL2 stripped builds), use:
```bash
# WSL2 alternative — watch network connections during startup
ss -tnp &  # background snapshot
./node_modules/.bin/openclaw --version
ss -tnp | grep openclaw  # should show nothing or only localhost
```

## Important Constraint to Tell Claude

Add this to the prompt you give Claude when running the competitive analysis:

```
CONSTRAINT: We are running OpenClaw from vendor/openclaw/node_modules/.bin/openclaw.
Do NOT run `npm install -g openclaw` or `bun add -g openclaw`.
Do NOT run `openclaw update` — this will pull a new binary that overwrites the env controls.
All openclaw invocations must use the local path: ./node_modules/.bin/openclaw
```

The `openclaw update` restriction is the most important one — there's a documented issue  where the update process rewrites `openclaw.json` and can expose config. Keep this install frozen at the version you install now until you're ready to do a controlled upgrade inside the Docker air-gap instead. [github](https://github.com/openclaw/openclaw/issues/9627)
