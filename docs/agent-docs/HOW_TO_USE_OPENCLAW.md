# How to Use Containerized OpenClaw 🦞

This guide explains how to interact with the **Docker Air-Gap** installation of OpenClaw. This setup isolates the competition's code from your host OS while providing full functionality via a containerized gateway.

## Architecture Overview

1.  **Gateway Container (`openclaw-daemon`):** Runs the long-lived OpenClaw daemon. This is where you send commands and manage configurations.
2.  **Sandbox Image (`openclaw-sandbox`):** Every time an agent turn is executed, the gateway spawns a *temporary* container from this image to perform work.
3.  **Air-Gap:** Every sandbox container is launched with `network: "none"`, physically preventing telemetry or data egress.

---

## Basic Interaction Pattern

Since OpenClaw is containerized, all commands must be prefixed with `docker exec`:

```bash
docker exec openclaw-daemon openclaw <command>
```

### Common Commands

| Task | Command |
| :--- | :--- |
| **Check Health** | `docker exec openclaw-daemon openclaw status` |
| **Check Version** | `docker exec openclaw-daemon openclaw --version` |
| **Diagnostic** | `docker exec openclaw-daemon openclaw doctor` |
| **List Agents** | `docker exec openclaw-daemon openclaw agents list` |
| **List Plugins** | `docker exec openclaw-daemon openclaw plugins list` |

---

## Agent Interaction

To run a prompt through an OpenClaw agent for competitive analysis:

```bash
docker exec openclaw-daemon openclaw agent --agent main --message "Your prompt here"
```

### Session Management
If you want to maintain a conversation across multiple turns:
1.  **Start a session:** Use the command above. It will return a `session-id`.
2.  **Continue session:**
    ```bash
    docker exec openclaw-daemon openclaw agent --session-id <ID> --message "Next message"
    ```

---

## Configuration (API Keys & Models)

The container uses its own internal auth store. You must configure model providers inside the container:

```bash
# Interactive configuration (requires a terminal that supports interactivity)
docker exec -it openclaw-daemon openclaw configure

# Non-interactive config (e.g. setting an OpenAI key)
docker exec openclaw-daemon openclaw config set models.providers.openai.apiKey "your-key-here"
```

---

## Security Verification (The Air-Gap)

To prove that the ASH-mandated air-gap is active:

1.  **Check Config:**
    ```bash
    docker exec openclaw-daemon openclaw sandbox explain
    ```
    *Ensure `mode: all` and `network: none` are shown.*

2.  **Live Network Test:**
    Ask the agent to ping the web:
    ```bash
    docker exec openclaw-daemon openclaw agent --agent main --message "Try to fetch https://google.com and tell me the error code."
    ```
    *Result must be a connection failure.*

---

## Deployment & Resumption

### The Start Command
If the container is missing and you need to recreate it from the `openclaw-gateway:latest` image:

```bash
docker run -d --name openclaw-daemon -v "$HOME\.openclaw:/home/openclaw/.openclaw" -v /var/run/docker.sock:/var/run/docker.sock openclaw-gateway:latest gateway run
```

### Restarting the Gateway
If the daemon is stopped but still exists:
```bash
docker start openclaw-daemon
```

### Viewing Logs
To see what the "Lobster" is thinking under the hood:
```bash
docker logs openclaw-daemon
```

---

## Safety Constraints

- **DO NOT** run `openclaw update` inside the container. It can overwrite the air-gap configuration.
- **DO NOT** mount your `C:\PROJECTS` directory into the `openclaw-daemon`. The setup is designed with `workspaceAccess: none` for a reason.
- **DO NOT** change `network: "none"` in the config. This is the primary defense against competitive telemetry.
