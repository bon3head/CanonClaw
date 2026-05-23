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