Short version: nothing is “broken.” Your sovereign local sandbox is mostly correct; the only real blocker is that OpenClaw hard‑requires Node 22+, and this environment is on Node 20.11 with no version manager. The agent can’t fix that; you have to.

What actually happened
First bun add openclaw went into the repo root because vendor/openclaw had no package.json, so Bun used the nearest package root. You then fixed this by adding a private package.json and reinstalling, so you now have a properly isolated vendor/openclaw/node_modules/.bin/openclaw.exe.

The .env in vendor/openclaw is now UTF‑8 and contains your telemetry killswitch env vars, so that part of the Sovereign Local Sandbox plan is correct.

When you ran .\\node_modules\\.bin\\openclaw.exe onboard --non-interactive, OpenClaw aborted because node -v is 20.11.0 but it enforces >= 22.19 at startup. There is no nvm/fnm in that shell, so the agent can’t upgrade Node for you.

So the only blocker is: Node is too old in the Windows environment where you’re running openclaw.exe.

Your options now
You have two clean options; pick one explicitly and tell Claude which one to follow.

Option A — Finish the Sovereign Local Sandbox (requires you to upgrade Node)
Upgrade Node on Windows to 22.x (once, manually):

Download the latest Node 22.x installer from the official site:
https://nodejs.org/en/download

Run the installer, accept defaults.

Open a fresh PowerShell where you’ll use OpenClaw and verify:

powershell
node -v   # should print >= v22.19.0
(If you prefer nvm-windows, you can install that instead and then run nvm install 22 && nvm use 22, but that’s optional.)

Resume the local vendor setup:

powershell
cd C:\PROJECTS\Loom-Dev\CanonClaw\vendor\openclaw

# Sanity check
dir node_modules\.bin\openclaw*

# Verify the binary now runs under Node 22
.\node_modules\.bin\openclaw.exe --version

# Complete onboarding
.\node_modules\.bin\openclaw.exe onboard --non-interactive
Tell Claude what changed and how to use it: Paste something like:

Node has been upgraded to 22.x.

Use ONLY this binary for OpenClaw:

C:\PROJECTS\Loom-Dev\CanonClaw\vendor\openclaw\node_modules\.bin\openclaw.exe

Do not run npm install -g openclaw or openclaw update.

The .env in vendor/openclaw is the telemetry killswitch; assume it’s in effect.

Once onboarding succeeds, you can start doing competitive experiments from that local sandbox without touching Docker.

Option B — Stop here and wait for Docker, then do the Air-Gap properly
If you don’t want to touch your Windows Node right now:

Leave the vendor install as-is (it’s inert without successful onboard).

Don’t let the agent keep poking at it — it will just repeat the Node 20 error.

Later, when Docker Desktop is running and you’re in WSL2 with a modern Node, follow the Docker Air-Gap plan instead (build sandbox image + network: "none"), which is still the best long‑term posture.

In that case, tell Claude something like:

Abort the Sovereign Local Sandbox path; do not call openclaw again in this Windows env.
We will only evaluate OpenClaw inside a Docker network: "none" sandbox on WSL2 once Docker is up.

Which should you choose?
Given your goals (serious architectural comparison and long‑term security posture), Docker Air‑Gap is still the “real” target, but upgrading Node to 22 on Windows is low risk and will unblock short‑term competitive poking without undermining your ASH work.

If you’re okay installing Node 22 now, I’d do Option A now, then still plan to do the Docker Air‑Gap later for any deeper or network-sensitive experiments.

Prepared by Deep Research