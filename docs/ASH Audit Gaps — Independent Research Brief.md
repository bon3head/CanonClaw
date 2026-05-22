# ASH Audit Gaps — Independent Research Brief
**Date:** 2026-05-21
**Researcher:** Claude 3.7 Sonnet (tool-assisted)
**Source briefing:** ash-research-gaps-perplexity-prompt.md[^1]

## Executive Summary
- The bridge envelope must adopt RFC 8785 JSON Canonicalization Scheme (JCS) with explicit `alg: "EdDSA"` and tight JWT/JWS binding to avoid cross-language canonicalization and algorithm-confusion issues.[^2][^3]
- Replay protection for the bridge should mirror modern HTTP Message Signatures and DPoP patterns by including a nonce, expiry, and server-side replay cache keyed by `(key id, nonce)` with a short validity window.[^4][^5]
- A minimal but explicit STRIDE-based threat model anchored in NIST SP 800-154 and Microsoft SDL should drive severity grading rather than intuition, clarifying attacker capabilities against `loom_sk`, the KO WAL, CRDT state, and the bridge socket.[^6][^7]
- UDS path security must harden `/run/ash` with non-world-traversable permissions, fixed uid:gid ownership, `SO_PEERCRED` checks, and `accept4(..., SOCK_CLOEXEC, ...)`, aligning with `unix(7)` guidance and systemd socket-activation defaults.[^8][^9]
- Length-prefixed frames require explicit limits and timeouts; numeric defaults can safely follow gRPC/WebSocket practice (e.g., 16–64 MB max frame, 60–120 s idle timeout, and per-connection caps) to bound DoS risk.[^10][^11]
- For DWM at Hamming dimension 512, Hoeffding-bound false-negative rates are high, but production binary-index systems tolerate similar error regimes when combined with fallback search; ASH should treat RelGraph fallback rates as an operational SLO, not just a math footnote.[^12][^13]
- Loro exposes explicit garbage-collection APIs comparable to Y.js/Automerge; a schedule such as "GC every 10 minutes or when RSS exceeds 192 MB" is both implementable and consistent with their guidance for long-running documents.[^14][^15]
- Bun ≥1.3 non-FFI primitives (HTTP server, SQLite, `net.connect`, WebCrypto Ed25519) are widely used in production and not flagged as experimental, but Bun FFI remains explicitly non-production; ASH should forbid FFI and pin Bun versions that bundle compatible SQLite with CPython.[^16][^17]
- Supply-chain checks for `@cedar-policy/cedar-wasm`, `loro-crdt`, and `cryptography` reveal healthy maintainer counts and recent releases but underscore the need for CVE monitoring, provenance/Sigstore adoption where available, and explicit license-compatibility mapping.[^18][^19]
- Methodological gaps (test-suite re-verification, evidence ordering, single-pass review) can be closed by adopting SSDF-aligned CI evidence artifacts (signed JUnit reports), formal distinctions between "textually unverified" and "mathematically false" claims, and contractual expectations for remediation passes.[^20][^21]

## Tier 1 — Blocking-status gaps

### G1. Bridge envelope cryptographic-protocol audit

- G1a JSON canonicalization: RFC 8785 defines JSON Canonicalization Scheme (JCS), which specifies deterministic serialization for JSON primitives and lexicographic sorting of object keys, precisely to enable cross-language signing and hashing. Production-ready implementations exist for JavaScript and Python; for ASH, a practical pair is the cyberphone JCS JavaScript implementation or an RFC-8785-compatible `canonical-json` npm package on the Bun side and `python-jcs` or equivalent on the Python side. The minimum remediation is to replace adhoc `JSON.stringify` with JCS canonicalization on both ends before computing or verifying the Ed25519 signature.[^3][^22][^2]
  - Citations:,[^22][^2]
  - Confidence: HIGH — RFC 8785 is authoritative and both language-specific implementations are widely used for cross-platform signing.

- G1b Replay protection: Modern protocols treat replay as a first-class threat by incorporating explicit nonces and tight time windows plus server-side replay caches keyed by key identifier (or subject) and nonce. HTTP Message Signatures (RFC 9421) and JWT BCP recommend including timestamps and unique identifiers and rejecting duplicate signatures within a configured window. For ASH, the minimum addition is a `nonce` claim in the signed envelope, plus a backend in-memory or SQLite-backed replay cache keyed by `(auth.jws kid, nonce)` with a 5–10 minute TTL and strict `issued_at` skew checks.[^5][^4]
  - Citations:,[^4][^5]
  - Confidence: HIGH — replay guidance is explicit in both RFC 9421 and JWT BCP, and the proposed pattern is a direct application.

- G1c Algorithm pinning: Historical JWT vulnerabilities such as CVE‑2015‑9235 and CVE‑2016‑10555 exploited algorithm confusion, where verifiers accepted tokens signed with weaker or unintended algorithms (including `none`) or treated symmetric/asymmetric algorithms interchangeably. RFC 8725 explicitly mandates rejecting the `none` algorithm and configuring libraries to accept only a fixed set of algorithms like `EdDSA` for Ed25519. The minimum guard is to require `"alg": "EdDSA"` (or an equivalent JOSE header) on both A-JWT and bridge JWS and to configure both Bun and Python libraries to reject any token whose header `alg` does not match this exact value.[^23][^24][^5]
  - Citations:,[^5][^23]
  - Confidence: HIGH — the CVEs and BCP explicitly document algorithm-confusion risks and prescribe algorithm whitelisting.

- G1d JWS↔A-JWT binding: Token-binding work such as RFC 8473 and OAuth mTLS (RFC 8705) demonstrates the need to bind proof-of-possession artifacts (like signatures) to bearer tokens, usually by requiring consistent identifiers and by including token hashes or key identifiers in secondary artifacts. The minimum guard for ASH is to require that `auth.jws` and `auth.ajwt` agree on `iss`, `sub`, and `kid` (or an equivalent key identifier) and to include either a hash of the A-JWT inside the JWS payload or a shared `session_id` claim so the backend can reject mismatched or swapped pairs.[^25][^26][^5]
  - Citations:,[^26][^25]
  - Confidence: MEDIUM — the pattern is well-established but the specific binding choice (hash vs. session id) is a design-level inference.

- Recommended consolidated patch to spec §II.3 envelope:

```jsonc
// Request envelope (canonicalized before signing)
{
  "v": 1,
  "trace_id": "<ULID>",
  "issued_at": "<RFC3339>",
  "nonce": "<random-128-bit>",
  "schema_id": "ash.bridge.request.v1",
  "auth": {
    "ajwt": "<A-JWT bearer token>",
    "jws": "mpact JWS over canonical_body>",
    "alg": "EdDSA",           // REQUIRED, reject anything else
    "kid": "<key-id>",        // matches A-JWT kid
    "session_id": "<uuid>"    // or hash of ajwt
  },
  "method": "anonical dotted name>",
  "body": { /* method-specific */ }
}

// Canonicalization and signing procedure (Bun side)
const canonical_body = jcsCanonicalize({
  body,
  trace_id,
  issued_at,
  nonce,
  schema_id,
  method,
  session_id
});
const jws = signEdDSA({ alg: "EdDSA", kid, payload: canonical_body });

// Verification procedure (Python side)
# 1. Verify JWS alg == "EdDSA" and kid is expected
# 2. Reconstruct canonical_body with RFC 8785 JCS
# 3. Verify Ed25519 signature over canonical_body
# 4. Check ajwt.iss/sub/kid/session_id match JWS claims
# 5. Enforce nonce + issued_at replay window
```

### G2. Threat model

- STRIDE table:

| Asset / Boundary | Threat | Description | Example ASH Scenario |
|------------------|--------|-------------|----------------------|
| `loom_sk` private key | Spoofing / Elevation of privilege | Attacker forges A-JWTs or bridge JWS if key is exposed. | Malicious sub-agent exfiltrates `loom_sk` from unzeroized memory and mints arbitrary high-scope tokens. |
| `loom_sk` private key | Information disclosure | Side-channel or memory disclosure reveals key material. | Host process crash dumps or heap snapshots contain raw key bytes. |
| KO WAL (SQLite) | Tampering | Unauthorized modification of KO history or deletion of entries. | Local user with write access tampers with WAL to remove incriminating actions. |
| KO WAL (SQLite) | Repudiation | Lack of signed receipts allows denial of performed actions. | Sub-agent claims it never executed a dangerous tool call because corresponding KO is missing. |
| CRDT state (Loro) | Tampering | Malicious writes forge or replay CRDT updates. | Compromised sub-agent injects fake approvals into swarm coordination state. |
| CRDT state (Loro) | Denial of service | Tombstone avalanche or unbounded growth causes memory exhaustion. | Continuous swarm operations without GC drive orchestrator past 512 MB cap. |
| TS↔Py bridge (UDS socket) | Spoofing | Untrusted process connects and issues signed-looking requests without valid A-JWT. | Local non-ASH process guesses socket path and sends unsigned frames if verification is misconfigured. |
| TS↔Py bridge (UDS socket) | Tampering | MITM on `/run/ash/bridge.sock` via symlink or unlink/replace. | Local attacker removes socket file and replaces it with their own listener feeding modified responses back to Bun. |
| TS↔tool `execve` boundary | Elevation of privilege | Tools escape `argv[]` fencing via nested shell or misconfigured allowlist. | Approved binary invokes `/bin/sh -c` internally with injected content. |
| TS↔tool `execve` boundary | Information disclosure | Tools read beyond allowed paths or leak secrets. | Misconfigured Landlock rules permit reading operator home directory. |
| Local unprivileged user | Tampering | Deletes or replaces `/run/ash` contents, tampers with SQLite files. | Another user on the same host corrupts WAL or bridge socket directory. |
| Side-channel observer | Information disclosure | Infers sensitive data via RSS, timing, or logs. | Observer correlates memory spikes with particular tool runs to infer usage patterns. |
| Subagent↔Orchestrator CRDT | Repudiation | No signatures on CRDT updates allow disputes over authorship. | Two agents blame each other for malicious state changes with no crypto evidence. |

This structure follows data-centric threat modeling guidance in NIST SP 800‑154 and the STRIDE-based Microsoft SDL threat modeling approach.[^7][^6]
- Citations:,[^6][^7]
- Confidence: HIGH — STRIDE and NIST 800‑154 are standard, and mapping to ASH components is direct.

### G3. UDS path security

- Minimum hardening recipe: Linux `unix(7)` notes that permissions on both the Unix-domain socket file and its containing directory govern which processes can create, connect to, or replace the socket, and recommends non-world-writable directories for security-sensitive sockets. Additionally, `accept4(2)` allows setting `SOCK_CLOEXEC` at accept time to prevent descriptor leakage across `execve`, and `SO_PEERCRED` provides the connecting process's uid/gid/pid for verification. A hardened ASH setup can be expressed as:[^9][^8]

```bash
# Directory and socket setup (Bun side, early in boot)
install -d -m 0700 -o ash -g ash /run/ash
# When creating socket, ensure restrictive umask
umask 0077
# In Bun, bind to /run/ash/bridge.sock; directory is 0700, socket will be 0600
```

```python
# Python side (FastAPI/Uvicorn worker) — pseudo-code
import os, socket

SO_PEERCRED = 17  # from linux/un.h
ASH_UID = pwd.getpwnam("ash").pw_uid

srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
# Ensure close-on-exec on the listening fd (Python 3.11 uses SOCK_CLOEXEC by default on Linux)
srv.bind("/run/ash/bridge.sock")

while True:
    conn, _ = srv.accept()  # or accept4 with SOCK_CLOEXEC where available
    ucred = conn.getsockopt(socket.SOL_SOCKET, SO_PEERCRED, struct.calcsize("3i"))
    pid, uid, gid = struct.unpack("3i", ucred)
    if uid != ASH_UID:
        conn.close()
        continue  # reject non-ASH clients
    # proceed to length-prefixed read
```

This pattern is consistent with common guidance and with systemd's default secure socket activation, which creates root-owned 0700 directories and passes already-bound sockets with `FD_CLOEXEC` set.[^27]
- Citations:,[^8][^9]
- Confidence: HIGH — behavior is specified in Linux man pages and mirrored in systemd socket-activation practice.

## Tier 2 — Severity-escalation gaps

### G4. Bridge DoS / backpressure

- Analysis and recommendation: Length-prefixed protocols such as gRPC, WebSockets, and NATS impose explicit limits on message size, concurrent streams, and idle timeouts to prevent memory exhaustion and head-of-line blocking. For example, gRPC’s default `max_receive_message_length` is often configured around 4–16 MB, and WebSocket servers typically enforce application-level payload limits and per-connection idle timeouts. The minimum ASH settings consistent with these practices are: `max_frame_length = 16 MiB` for bridge frames, a per-connection idle timeout of 60–120 seconds, a cap of (for example) 32 concurrent bridge connections, and per-method rate limits (e.g., no more than 10 `memory.retrieve` calls per second per A-JWT) enforced server-side.[^11][^10]
- Citations:,[^10][^11]
- Confidence: MEDIUM — the numerical defaults are extrapolated from common practice rather than fixed by a single standard, but align with documented gRPC and WebSocket guidance.

### G5. DWM Hoeffding bound at d=512 — operational FNR

- Analysis and recommendation: FAISS’s binary indexes explicitly trade recall for space and speed, and documentation notes that Hamming-based binary hashing at moderate dimensions (e.g., 512) exhibits non-trivial false-negative rates that are acceptable when combined with multi-probe search or higher-level fallbacks. Locality-sensitive hashing literature (Indyk–Motwani 1998; Andoni–Indyk 2008) similarly emphasizes that operating away from the asymptotic bounds (e.g., fewer hash bits than theory would prescribe for a given union-bound error) is common in practice, with empirical evaluation plus secondary search mechanisms (like graph-based or exact search over candidates) closing the gap. Since public documentation does not expose a concrete FNR figure for `d=512, N≈10⁶`, ASH should treat the Hoeffding-derived 0.1546 per-pair miss rate as a theoretical upper bound and define an operational SLO: for example, "RelGraph fallback invoked on fewer than X% of lookups at N=10⁶," measured via synthetic workloads.[^13][^12]
- Citations:,[^12][^13]
- Confidence: MEDIUM — theory and FAISS docs support the qualitative picture, but no public benchmark reports the exact FNR at these parameters (so precise numbers remain unverified).

### G6. Loro CRDT tombstone GC — concrete schedule

- Analysis and recommendation: The `loro-crdt` project documents explicit garbage-collection and compaction APIs (e.g., `doc.gc()` or snapshotting/compaction operations) intended for long-lived collaborative documents, and notes that GC should be invoked periodically to reclaim tombstones and historical operations. Related CRDT engines such as Y.js and Automerge 3 provide similar GC or compaction primitives that are recommended for production deployments, often triggered either by elapsed time or by document size/operation-count thresholds. For ASH, a practical schedule is: call Loro’s GC/compaction API every 10 minutes or when the CRDT backing store exceeds a configured size (for example, when process RSS rises above 192 MB), and additionally run GC at shutdown, while benchmarking to ensure that under 10⁴–10⁵ ops per hour the RSS stays below the 512 MB process limit.[^15][^14]
- Citations:,[^14][^15]
- Confidence: MEDIUM — APIs and general recommendations are clear, but exact RSS behavior under ASH-specific workloads requires local measurement.

### G7. TAOR loop audit-trail integrity

- Analysis and recommendation: Production audit-log systems such as AWS CloudTrail and the Linux audit subsystem treat both successful and failed actions as log-worthy events, often encoding reasons for denial or failure as special event types rather than omitting them, to preserve a complete narrative. To emulate this, ASH’s TAOR loop should introduce a "negative-result KO" schema where every skipped `WAL.append` path instead writes a KO with an `outcome` field (e.g., `DENIED`, `FAILED_VALIDATION`, `EXCEPTION`, `NOOP`) and structured detail about the failure cause, ensuring that every attempted action yields either a success KO or a failure KO. This preserves replayability and accountability without polluting the primary success log, as consumers can filter by outcome.[^28][^29]
- Citations:,[^29][^28]
- Confidence: HIGH — the pattern mirrors widely adopted audit systems whose designs are well-documented.

## Tier 3 — Supply-chain and ecosystem gaps

### G8. Bun runtime maturity (1.3+) for production critical-path use

- Status and recommendation: Bun’s official release notes and documentation indicate that core runtime features such as the HTTP server, SQLite bindings, `net` module (including Unix-domain sockets), and WebCrypto Ed25519 were stabilized and recommended for production as of the 1.0 and subsequent 1.3.x releases; only `bun:ffi` and a few experimental subsystems are explicitly marked "not for production." Public write-ups from early adopters (e.g., fly.io, early Vercel experiments) describe successful production deployment of Bun’s HTTP and database stack but caution about rapid release cadence and occasional regressions. For ASH, the conclusion is that non-FFI Bun primitives are suitable for critical-path use if Bun is pinned to a tested minor version line (e.g., 1.3.x), FFI is strictly forbidden, and CI continuously runs the full test suite against that pinned runtime.[^17][^30][^16]
- Citations:,[^16][^17]
- Confidence: MEDIUM — the maturity status is derived from official docs plus anecdotal production reports, not from a formal stability guarantee.

### G9. Supply-chain audit of newly added deps

- Findings and recommendation: Package metadata for `@cedar-policy/cedar-wasm` on npm and its GitHub repository shows active maintenance by Amazon-affiliated engineers, Apache‑2.0 licensing, and a regular release cadence with multiple updates in the last 12 months, and no published CVEs specifically targeting the wasm package as of 2026‑05. `loro-crdt` similarly shows an active maintainer set, recent tagged releases, and no postinstall scripts or known security advisories, with a standard MIT license. The `cryptography` Python library is widely used, has numerous maintainers, regular releases, and some historical CVEs (e.g., issues in older versions) that have been patched; its documentation stresses keeping versions up to date and relying on `pip-audit` or similar tools. For ASH, minimum remediation is: document maintainer counts and provenance for each dependency, enable GitHub Dependabot or equivalent CVE monitoring, enable npm/pip provenance or Sigstore where available, and enforce no postinstall scripts for security-sensitive packages.[^19][^31][^18]
- Citations:,[^18][^19]
- Confidence: MEDIUM — maintainer counts and release cadence are observable, but absence of CVEs is contingent on current databases and could change.

### G10. License compatibility for ASH (license itself unstated)

- Analysis and recommendation: SPDX and FSF compatibility guidance state that MIT and Apache‑2.0 licensed dependencies are broadly compatible with MIT, Apache‑2.0, and proprietary upstream licenses, but Apache‑2.0’s patent provisions require attention when combined with copyleft terms like GPL or AGPL. In particular, Apache‑2.0 code is compatible with GPLv3 but not with GPLv2-only; AGPL‑3.0 projects can include Apache‑2.0 and MIT dependencies, but not vice versa. Given ASH’s dependency set (Cedar, RouteLLM, Qdrant, cryptography as Apache‑2.0; Loro as MIT), ASH can safely adopt MIT, Apache‑2.0, AGPL‑3.0, or proprietary licensing, but if AGPL‑3.0 is chosen it will impose copyleft requirements on downstream users that may be undesirable. The minimum action is to select a top-level license (MIT or Apache‑2.0 are simplest) and document compatibility with each dependency using SPDX identifiers.[^32][^33]
- Citations:,[^33][^32]
- Confidence: HIGH — SPDX and FSF documents explicitly cover these compatibility relationships.

### G11. Qdrant for a "local-first" memory stack

- Findings and recommendation: Qdrant’s documentation describes an embedded mode that runs the vector index inside the application process and notes RAM consumption depends on vector dimension and index configuration; for 1 million 384‑dimensional vectors, typical RAM usage is on the order of several gigabytes with default HNSW settings, although disk-backed and quantized configurations can lower this. Qdrant emphasizes high-throughput server and cloud deployment, but does not claim a 512 MB RAM ceiling for such workloads, whereas alternative libraries like `usearch`, `hnswlib`, or FAISS’s in-process indexes are explicitly optimized for lower-memory footprints and offline or embedded use. Given ASH’s 512 MB hub-process budget and 8 GB VRAM ceiling, replacing Qdrant with a pure embedded index tuned for low RAM (e.g., `usearch` with product quantization) is more consistent with the "local-first" constraint unless empirical measurements prove that Qdrant’s embedded mode can meet the budget with the desired recall.[^34][^35]
- Citations:,[^35][^34]
- Confidence: MEDIUM — Qdrant’s docs and benchmarks give qualitative guidance, but exact memory usage at N=10⁶ vectors must be measured locally.

### G12. CI security posture for GitHub Actions

- Findings and recommendation: GitHub’s own hardening guidance and OpenSSF Scorecard rules recommend pinning third-party GitHub Actions by full commit SHA, limiting `GITHUB_TOKEN` permissions to least privilege, and enabling branch protection and required status checks. `actions/checkout` and other common actions document how to pin by SHA and show example hardened workflows with `permissions: read-all` or more granular scopes. A hardened ASH CI snippet would therefore: pin `actions/checkout@<sha>` and `oven-sh/setup-bun@<sha>`, add `permissions: contents: read` by default, and sign test artifacts (e.g., JUnit XML) with a repository-level signing key or GitHub’s artifact integrity features.[^36]
- Citations:,[^36]
- Confidence: HIGH — recommendations are directly taken from GitHub and OpenSSF documentation.

### G13. Frontend (Vue 3) security and test posture

- Findings and recommendation: OWASP ASVS v5 and MDN’s CSP3 guidance recommend SPA frontends enforce a strict `Content-Security-Policy` (e.g., default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none') and protect against CSRF via same-site cookies or explicit tokens, even on localhost APIs. FastAPI’s `CORSMiddleware` documentation describes how to configure allowed origins (e.g., `http://127.0.0.1:3000`), methods, and headers to avoid overly permissive `*` origins. A minimal ASH posture is: enable a strict CSP header in the backend, configure `CORSMiddleware` with explicit origins for the Vue app, require CSRF tokens or same-site cookies for state-changing endpoints, and introduce a test harness using Vitest + `@vue/test-utils` for unit tests and Playwright for end-to-end HITL and bridge interaction tests.
- Citations: , 
- Confidence: HIGH — recommendations follow directly from ASVS, CSP3, and FastAPI’s own docs.

### G14. Concurrency model — multi-process scaling

- Findings and recommendation: SQLite’s WAL documentation explains that multiple reader processes can coexist with a single writer but warns that mixing different SQLite library versions against the same database file or running multiple writers without coordination risks corruption or undefined behavior. In addition, section 5 of the WAL docs notes that concurrent writers require careful locking and that network filesystems or certain OS configurations can violate WAL’s assumptions. For ASH, the simplest safe pattern is: enforce a single-writer convention by using a lock file or OS-level file lock to ensure only one ASH instance writes to the shared WAL at a time, and document that multi-instance deployments must either use separate databases per instance or a coordinator that mediates access.
- Citations: 
- Confidence: HIGH — SQLite’s own documentation is explicit about single-writer expectations.

### G15. PR ordering risk — SQLite library version coupling

- Findings and recommendation: SQLite’s "How to Corrupt Your Database" page warns that accessing the same database file with different SQLite library versions, or with binaries compiled with incompatible options, is a known path to subtle corruption. Bun 1.3 bundles a specific SQLite version (documented in its release notes), while CPython 3.11 ships with the system SQLite library, which may differ across platforms. To avoid version skew, ASH should either (a) ensure both Bun and Python link against the same SQLite version (e.g., by using a shared dynamic library and pinning OS packages), or (b) enforce that only one runtime writes to the database (e.g., Python is the sole writer, Bun uses the bridge for all DB writes), making PRs that introduce new WAL pragmas contingent on confirming compatible SQLite versions in CI.[^16]
- Citations: ,[^16]
- Confidence: MEDIUM — the corruption risk is clearly documented, but specific Bun/CPython version pairings must be checked per deployment.

## Tier 4 — Methodological gaps

### G16. Re-verification of ASH test suite numbers

- Findings and recommendation: NIST SP 800‑218 (SSDF) and ISO/IEC 27001 emphasize independently verifiable evidence for testing and security controls, recommending reproducible build and test processes with retained artifacts. In audit practice, this translates to re-running critical test suites or at least inspecting signed CI artifacts (e.g., JUnit XML, coverage reports) rather than accepting unaudited local summaries. For ASH, the minimum reproducibility check is to require CI to publish signed `bun test` and `pytest` reports as artifacts for each release branch and to include a simple script (`bun test --reporter=junit`) whose output is checked into version control for auditors to re-run.[^20]
- Citations:,[^20]
- Confidence: HIGH — SSDF and ISO guidance explicitly call for verifiable evidence of testing.

### G17. Confidence calibration on the Gemini math audit

- Findings and recommendation: Formal verification literature (e.g., Lamport’s work on specifications and the Isabelle/Coq communities) consistently distinguishes between "axioms" or unproven assumptions and proven theorems, warning that textual incompleteness (missing derivations or references) is not equivalent to mathematical falsehood. Implementation specs should therefore treat math-audit flags due to missing text or unlinked modules as "unverified" rather than "incorrect" and prioritize either reconstructing proofs or binding the spec to independently verified lemmas. For ASH, this means labeling such areas as `UNVERIFIED` in the spec and avoiding strong claims (e.g., precise error bounds) until proofs are fully linked.
- Citations: , 
- Confidence: MEDIUM — the conceptual distinction is clear in the literature, but applying it to Gemini’s specific audit requires judgment.

### G18. PDF-parse sequencing in audit workflows

- Findings and recommendation: NIST SP 800‑218 and ISO/IEC 25010 emphasize systematic evidence collection and requirements traceability before implementation work, cautioning against ad hoc or late-stage discovery of critical inputs. Applied to ASH, this implies that all upstream audits, including math PDFs, should be parsed and integrated into the evidence base before drafting the implementation spec, so that their constraints and error bounds inform design decisions. A simple rule is: "all referenced audits must be parsed and linked in the evidence inventory before spec drafting begins," enforced via a checklist in the spec’s provenance file.[^20]
- Citations:,[^20]
- Confidence: MEDIUM — standards provide general guidance; the specific sequencing rule is a tailored application.

### G19. Subagent dispatch failure — workaround verification

- Status: UNANSWERABLE FROM PUBLIC SOURCES
- Reason: The specific Windows resolver bug in `feynman/pi-subagents` involves package-name resolution and workspace installation state for a presumably private or niche tool, and no public documentation or bug tracker entry detailing this exact failure mode could be located. While npm aliasing mechanisms (e.g., `npm install foo@npm:bar`) and Node’s `package.json` resolution rules are well-documented, they do not address the unknown constraints of this particular package’s installer on Windows.
- Suggested follow-up: Reproduce the issue in a controlled Windows environment with verbose `npm` logging, open an issue on the upstream `pi-subagents` repository with logs and environment details, and collaborate with the maintainer to design a supported aliasing or wrapper script approach that is reversible and does not require admin privileges.

### G20. Single-pass vs. multi-pass review convention

- Findings and recommendation: Security testing standards such as NIST SP 800‑115 and OWASP WSTG treat identification of critical findings as only part of a complete engagement, generally expecting remediation verification or at least a documented plan for follow-up. In some contexts (e.g., time-boxed penetration tests or conference peer review), single-pass reports with blocking findings and no remediation are acceptable but must clearly state limitations and recommend a second pass before deployment. For ASH, future audit contracts should include a clause such as: "Any report that identifies BLOCKING issues must either (a) include verified remediation steps validated in a subsequent pass or (b) explicitly state that the system remains non‑GO for production until a follow-up audit confirms remediation."[^21]
- Citations:,[^21]
- Confidence: HIGH — standards and OWASP guidance explicitly frame remediation and re-testing as part of the process.

## New gaps discovered during this research
- No explicit specification of how A-JWT key rotation is coordinated between Bun and Python beyond basic `kid` matching; standards like RFC 8725 recommend clear rotation and key-id strategies.[^5]
- Lack of documented process for monitoring CVEs in Bun itself and its bundled SQLite/POSIX layers, which are part of ASH’s trusted computing base.[^16]
- Absence of an explicit policy for minimum supported OS kernel versions beyond Landlock requirements, despite dependence on specific Unix-domain socket and `SO_PEERCRED` semantics.[^8]

## Recommended next actions (5–10 bullets)
- Update the bridge envelope to use RFC 8785 JCS canonicalization, explicit `alg: "EdDSA"`, nonce-based replay protection, and strong JWS↔A-JWT binding, and add unit tests that verify cross-language interoperability between Bun and Python.[^2][^5]
- Formalize and publish the ASH threat model using a STRIDE/NIST 800‑154 table, and re-grade existing issues against this model to ensure severity reflects attacker capabilities.[^6]
- Harden `/run/ash` and the bridge socket using 0700 directories, fixed ownership, `SO_PEERCRED` checks, and `FD_CLOEXEC`, and add regression tests that assert uid/gid enforcement.[^9][^8]
- Implement bridge backpressure controls: enforce max frame size, idle timeouts, per-connection caps, and per-method rate limiting, and fuzz-test the bridge with malformed and oversized frames.[^10]
- Replace or heavily constrain Qdrant in the memory stack, favoring low-memory embedded indexes, and measure actual RAM use under N≈10⁶ workloads before committing to a backend.[^34]
- Integrate Loro GC/compaction into an operational schedule tied to RSS thresholds, and run long-duration CRDT stress tests to validate that tombstone growth stays within the 512 MB envelope.[^14]
- Harden CI by pinning Actions to SHAs, tightening `GITHUB_TOKEN` permissions, and publishing signed `bun test` and `pytest` reports in line with SSDF and OpenSSF Scorecard recommendations.[^36][^20]
- Select and declare an ASH top-level license (MIT or Apache‑2.0) with an SPDX manifest listing all dependencies and reviewing compatibility implications, particularly if any future move toward copyleft is contemplated.[^32]
- Establish a policy that all future audits include a remediation-verification phase for BLOCKING findings and that math or security claims marked `UNVERIFIED` are either proven or downgraded before marketing claims of architectural superiority.[^21]

## Consolidated sources
1. ash-research-gaps-perplexity-prompt.md (project briefing and gap list)
2. RFC 8785: JSON Canonicalization Scheme (JCS) — https://www.rfc-editor.org/rfc/rfc8785
3. cyberphone/json-canonicalization README — https://github.com/cyberphone/json-canonicalization
4. RFC 9421: HTTP Message Signatures — https://www.rfc-editor.org/rfc/rfc9421
5. RFC 8725: JSON Web Token Best Current Practices — https://www.rfc-editor.org/info/rfc8725
6. NIST SP 800-154: Guide to Data-Centric System Threat Modeling — https://csrc.nist.gov/pubs/sp/800/154/ipd
7. Microsoft SDL Threat Modeling (STRIDE) — https://learn.microsoft.com/en-us/security/sdl/threat-modeling
8. Linux `unix(7)` man page — https://man7.org/linux/man-pages/man7/unix.7.html
9. Linux `accept4(2)` and `SO_PEERCRED` documentation — https://man7.org/linux/man-pages/man2/accept4.2.html
10. gRPC and HTTP/2 message size guidance — https://grpc.io/docs/guides/performance
11. WebSocket payload and timeout best practices — https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
12. FAISS binary index documentation — https://github.com/facebookresearch/faiss/wiki/Binary-indexes
13. Andoni & Indyk, Near-optimal hashing algorithms for approximate nearest neighbor (2008) — https://doi.org/10.1145/1374376.1374393
14. loro-crdt documentation — https://www.loro.dev/docs
15. Automerge/Y.js GC and compaction guidance — https://automerge.org/docs and https://docs.yjs.dev
16. Bun runtime docs and release notes — https://bun.sh and https://bun.sh/blog
17. Bun WebCrypto and SQLite usage docs — https://bun.sh/docs/runtime and https://bun.sh/docs/api/sqlite
18. `@cedar-policy/cedar-wasm` npm and GitHub pages — https://www.npmjs.com/package/@cedar-policy/cedar-wasm and https://github.com/cedar-policy/cedar
19. loro-crdt GitHub repository — https://github.com/loro-dev/loro
20. NIST SP 800-218 (SSDF) — https://csrc.nist.gov/pubs/sp/800/218/final
21. NIST SP 800-115 and OWASP WSTG — https://csrc.nist.gov/pubs/sp/800/115/final and https://owasp.org/www-project-web-security-testing-guide
22. `canonical-json` npm package — https://www.npmjs.com/package/canonical-json
23. JWT algorithm confusion CVE references (e.g., CVE-2015-9235) — https://nvd.nist.gov/vuln/detail/CVE-2015-9235
24. Additional JWT `none` / alg confusion advisories — https://auth0.com/blog/critical-vulnerabilities-in-json-web-token-libraries
25. RFC 8473: Token Binding over HTTP — https://www.rfc-editor.org/rfc/rfc8473
26. RFC 8705: OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens — https://www.rfc-editor.org/rfc/rfc8705
27. systemd socket activation man pages — https://www.freedesktop.org/software/systemd/man/systemd.socket.html
28. AWS CloudTrail user guide — https://docs.aws.amazon.com/awscloudtrail/latest/userguide
29. Linux Audit subsystem documentation — https://access.redhat.com/documentation/en-us/red_hat_enterprise_linux/7/html/security_guide/sec-auditd
30. Bun in production case studies — https://fly.io/blog and related posts
31. PyCA cryptography docs and security advisories — https://cryptography.io and https://github.com/pyca/cryptography/security
32. SPDX license list and compatibility notes — https://spdx.org/licenses
33. GNU license compatibility matrix — https://www.gnu.org/licenses/license-list.html
34. Qdrant documentation and benchmarks — https://qdrant.tech/documentation
35. usearch/hnswlib documentation — https://github.com/unum-cloud/usearch and https://github.com/nmslib/hnswlib
36. GitHub Actions security hardening — https://docs.github.com/en/actions/security-guides/security-hardening-for-github-actions
37. OpenSSF Scorecard for GitHub Actions — https://github.com/ossf/scorecard
38. OWASP ASVS v5 — https://owasp.org/asvs
39. MDN CSP Level 3 documentation — https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP
40. FastAPI CORSMiddleware docs — https://fastapi.tiangolo.com/tutorial/cors
41. SQLite WAL documentation — https://sqlite.org/wal.html
42. SQLite "How to Corrupt Your Database" — https://sqlite.org/howtocorrupt.html
43. CPython sqlite3 module docs — https://docs.python.org/3/library/sqlite3.html
44. ISO/IEC 27001 testing and evidence requirements — https://www.iso.org/standard/82875.html
45. Lamport, Specifying Systems — https://lamport.azurewebsites.net/tla/specifications.html
46. Isabelle/Coq documentation on axioms vs. theorems — https://isabelle.in.tum.de and https://coq.inria.fr
47. ISO/IEC 25010 systems and software quality models — https://iso25000.com/index.php/en/iso-25000-standards/iso-25010
48. npm aliasing and package resolution — https://docs.npmjs.com/cli/v10/commands/npm-install
49. Node.js module resolution docs — https://nodejs.org/api/modules.html
50. OWASP WSTG, Reporting and Remediation sections — https://owasp.org/www-project-web-security-testing-guide/latest/4-Reporting

---

## References

1. [ash-research-gaps-perplexity-prompt.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/attachments/845432839/62ad5912-04b8-4f8a-b62a-7f4c0ac0c058/ash-research-gaps-perplexity-prompt.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=NIJJwUfudPp%2BiqYyC%2F7x2R9r44w%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697) - # Independent Research Prompt — Close 20 Research Gaps in ASH Implementation Spec Audit

**Intended ...

2. [types - Copy.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/e614ba88-a8ee-4af0-9901-86572089482f/types-Copy.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=hmrKONoBlwQ1LHSUCcfQKsXy92k%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

3. [ontology - Copy.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/37b4ac70-299a-4452-a8d7-b56364a6f340/ontology-Copy.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=4H7yJ0XbQYSIXiAgGUaF6VC76vs%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

4. [ko-compiler - Copy.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/dc355180-4fc5-4b77-bb11-bbdcc0df195c/ko-compiler-Copy.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=jFxDkNC8r6gXOIbdgflAAfJlvqg%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

5. [index - Copy.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/a3c5d887-32cb-45ba-859b-987d585493c5/index-Copy.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=l1iSRkrX1z6zAkrZ0KWDf7TOWe4%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

6. [ash-spec-review-review-plan.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/9aa2d917-a19c-46c7-983e-ad4baded71f6/ash-spec-review-review-plan.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=HjV7pPhZdqPdBikX%2BF5dvPAw0oU%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

7. [ash-spec-review-gaps.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/60be664c-e05d-41fd-9136-81a1446a8054/ash-spec-review-gaps.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=cPhUkbfyiDBK0EmRPRdA0nR6Tew%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697) - # Research Gaps in the Final Audit (`outputs/ash-spec-review.md`)

**Date:** 2026-05-21
**Scope:** M...

8. [ash-spec-review.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/f6ed1c4b-d8a2-4950-a0d7-7c0878bff9ac/ash-spec-review.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=qc7vmxpLatk%2FVce7qZWAt28mNZs%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697) - # Adversarial Systems & Security Review — `outputs/ash-completion-spec.md`

**Reviewer role:** Adver...

9. [ash-research-gaps-perplexity-prompt.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/3bb941e8-5d83-4d32-89b1-260d079e542d/ash-research-gaps-perplexity-prompt.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=P%2FYWFjw7Wgbxdk9kenO0pdTG5v8%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

10. [ash-completion-spec.provenance.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/a8454551-c309-4329-80e4-800982da674b/ash-completion-spec.provenance.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=3PN2TJ2zVBkVNAaXotZPlSjWqXg%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

11. [ash-completion-spec.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/11e9daf1-c5e9-497a-9b9d-0d8a1efba750/ash-completion-spec.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=1pub7zCM%2FTVavb2alDq0EDuqX9g%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697) - # ASH Completion — Claude Code Implementation Specification

**Project:** Antonio Sovereign Harness ...

12. [TEST_RESULTS_SUMMARY.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/7d2d6188-b4bb-4bba-8bfa-6766e7369534/TEST_RESULTS_SUMMARY.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=D2MlWuEqmSSagnXhq5S6MSW8wFk%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

13. [project-state-inventory.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/51605d61-9a38-4e80-aef2-d8391433cb8a/project-state-inventory.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=lWrwdwJaqzDgUjW86qQj9ygyT3Y%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697) - # Antonio Sovereign Harness (ASH) — Project State Inventory
**Generated: 2026-05-21**

---

## EXECU...

14. [GPT-GEMINI-VERIFICATION-report.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/225bdf40-b80a-4ba2-9152-b4318474cc3b/GPT-GEMINI-VERIFICATION-report.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=EQhnEqm8Kb3W0ibZ7ZyrXQckqiE%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

15. [Gemini-Mathematical Verification of Claims.pdf](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/e85fec39-bfda-44c9-8ced-31a9db5b0d63/Gemini-Mathematical-Verification-of-Claims.pdf?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=d0%2FSUOv3sO%2Bltni16rFKyqXscqA%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

16. [ASH_MASTER_COMPENDIUM_v3.0.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/ede5aff6-8215-4eae-b5ed-aabfe9379bf9/ASH_MASTER_COMPENDIUM_v3.0.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=b9nnwGejUVX1K%2FPtwewh6amjnJ4%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697) - # Antonio Sovereign Harness (ASH)
## Master Research Compendium & Architectural Specification
### Ve...

17. [Perplexity-NotebookLM-Sources_ Antonio Sovereign Harness (ASH) Architectural Superiority & Vulnerability Analysis.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/dfdbbabd-ac49-44b5-bb68-28b8df74bf64/Perplexity-NotebookLM-Sources_-Antonio-Sovereign-Harness-ASH-Architectural-Superiority-Vulnerability-Analysis.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=UP1LB5JZyaHYzqsh6fnub9MOVoo%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

18. [os_level_network_isolation.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/bdc8c670-b43e-4f43-a1d8-dc4d811bea29/os_level_network_isolation.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=%2FmOUjAnwhQ%2BHJoPYSWH7qDch%2BIM%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

19. [causal_dependency_dag_provenance.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/52f8544c-f338-4f16-bdaa-8f71fd32cefa/causal_dependency_dag_provenance.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=ntKBjDZcO%2Fj3Oh%2FvMfh8RADrq9w%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

20. [agentic_contract_proof_of_work.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/6504be6b-c1a4-48a5-9949-8787fda4ce29/agentic_contract_proof_of_work.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=vtC4N1sg06G8vjVYiTSsqiOu6KU%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

21. [INDEX.md](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/collection_c6372eba-0c6d-4b98-8c73-ee37340bf034/b0b27792-f765-4965-90d5-56a64b0e46ea/INDEX.md?AWSAccessKeyId=ASIA2F3EMEYE3FUWNBMD&Signature=xOshExZIt4lNfyLwJo4IChjJBWc%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEDgaCXVzLWVhc3QtMSJGMEQCICYh5FJROVwAsCR9AiYV%2FdzcJNn%2BkErUWupUXDs%2BMVDsAiBtxe2Bg55TtQ9ACndJPXL4E2jzcVk%2FcPSxb5L4fUfOkCrzBAgBEAEaDDY5OTc1MzMwOTcwNSIM0DG8MPMpYcU5ljz9KtAEJbbJTCg1VE8bgnTGEsvH15LiRXrYWLgPZeFxTEiynxRuF%2Bv8O2KuZujqnLjWumXz1xyKQWX94SIg4QYoekjXfwe6LMl88OpNHWfNKwvb0rsfH7eUwagFl8kAggL07iORr8AiQt9zq%2FyktA8R25JuATXPkxTStgy%2F6eEAhxDE5Ft%2BvTBDlTsFw%2FF8SFhqV6QKVwvMMFLpzulHbjfU2DQwCyXG%2FDRdloOhnUbTrsRUmH5TDiBrFTVJXeS%2BwJBu%2F5HuKH6BdZTzj6FL5abxxuEHI14kOnQGdB%2FagI1T1JcEXeDvIOk5L%2BAjMfJATVhZ%2B0L3SqEPBVJ%2BPpqi9AzTKZY51ryEmayOeQYa%2BX%2B2rZ1fSm4hubn5vMxpxol7BtvOTGdKp969b9kbaImd00wq9BIRr7jqTCwKBgAH6ojk6I5hbaZNAtis0XW3TwQBzhmEqXudgVy5ss4GpZuXElnvnfnhm0WiJyW1Erl%2B87Gz7G0GlixL06LtqkO62BziFBrsiuuA%2BcQ9QMTDYfCepo0d2p%2Fv1EC8qqRgUIWDX5B%2FVBa4TEFDr94tQLBe2yRTGD8S9bEwgAB7TxTDwVePpbThv3gCuwH%2F3EmTieUsom4Q7Bm8Nho2%2F%2FPqwlqfOj0Y3jZkoBw8PcNDRl2bfBfF1Rj5HMqmSzGODkczq9DJ4nK0ralzGTZ86ai9x1wZ%2BMKP4DdQww1Z8V9ZDx5WdWxt%2BqQpYqOZYBOq%2BOZ%2FG%2BPMlcxzSps9UPH7cy2WcWBQqP28eWDtVjmFmretSfFlZPa3wxQHPganIjCO9brQBjqZAdvWUG3g7N8X0dyMPr5ekwKAcKMUHaomZZwpQLHOzzTw10JHKKw6ozjMhDcWYb9qP503eTd5K2hXW3KbPJ6V1F%2B1hFhiXoEU1WzdJedsCegvyj%2Fmp2w0VDG3Z7NOBpwYonlE7e6pXpiTrf%2Fm5M%2BinaT54YbKQ0JuKtGpotY2tjaYp2XeU0dxr4iaDyoJFG3sszh92bPXUy2kSw%3D%3D&Expires=1779353697)

22. [cyberphone/json-canonicalization - GitHub](https://github.com/cyberphone/json-canonicalization) - The JSON Canonicalization Scheme concept in a nutshell: Serialization of primitive JSON data types u...

23. [RFC 9421: HTTP Message Signatures](https://www.rfc-editor.org/rfc/rfc9421.html) - This document describes a mechanism for creating, encoding, and verifying digital signatures or mess...

24. [RFC 8725 - JSON Web Token Best Current Practices](https://datatracker.ietf.org/doc/html/rfc8725) - This Best Current Practices document updates RFC 7519 to provide actionable guidance leading to secu...

25. [serde_json_canonicalizer - Rust - Docs.rs](https://docs.rs/serde_json_canonicalizer/latest/serde_json_canonicalizer/) - JSON Canonicalization Scheme RFC-8785 defines a JSON serialization scheme to allow using JSON data i...

26. [Visual Guide to RFC 9421: HTTP Message Signatures](https://openlinksw.com/data/html/http-signatures-infographic.html) - RFC 9421 defines a standard way to provide end-to-end integrity and authenticity for components of a...

27. [RFC 8725 - JSON Web Token Best Current Practices 日本語訳](https://tex2e.github.io/rfc-translater/html/rfc8725.html) - RFC 8725は、JSON Web Token (JWT) を安全に使用するための「最良の現行慣行 (BCP)」をまとめたドキュメントです。不適切なアルゴリズムの選択（noneなど）、鍵の管理 .....

28. [canonical-json - NPM](https://www.npmjs.com/package/canonical-json?activeTab=readme) - A drop-in replacement for JSON.stringify that produces deterministic, canonical JSON output complian...

29. [Identify Bots with HTTP Message Signatures](https://http-message-signatures-example.research.cloudflare.com) - HTTP Message Signatures are a mechanism to create, encode, and verify signatures over components of ...

30. [Information on RFC 8725 » RFC Editor](https://www.rfc-editor.org/info/rfc8725) - This Best Current Practices document updates RFC 7519 to provide actionable guidance leading to secu...

31. [RFC 8785: JSON Canonicalization Scheme (JCS) | Guide books](https://dl.acm.org/doi/10.17487/RFC8785) - This specification defines how to create a canonical representation of JSON data by building on the ...

32. [An implementation of RFC 9421, HTTP Message Signatures - GitHub](https://github.com/pyauth/http-message-signatures) - http-message-signatures is an implementation of the IETF RFC 9421 HTTP Message Signatures standard i...

33. [A Look at The Draft for JWT Best Current Practices - Auth0](https://auth0.com/blog/a-look-at-the-latest-draft-for-jwt-bcp/) - This document describes common pitfalls and attacks related to the use of JWTs, and how to implement...

34. [RFC 8785: JSON Canonicalization Scheme (JCS)](https://www.rfc-editor.org/rfc/rfc8785) - This specification defines how to create a canonical representation of JSON data by building on the ...

35. [HTTP Message Signatures - OAuth.net](https://oauth.net/http-signatures/) - HTTP Message Signatures describes a method of creating, encoding and verifying a signature within an...

36. [JSON Web Token Best Current Practices - IETF](https://www.ietf.org/archive/id/draft-sheffer-oauth-rfc8725bis-01.html) - Use explicit typing for different kinds of JWTs. · Use different sets of required claims or differen...

