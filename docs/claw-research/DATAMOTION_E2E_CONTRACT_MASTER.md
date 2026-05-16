# DataMotion Secure Messaging: Extensive API Contract & Architecture Master Document
## End-to-End Zero-Trust Infrastructure Blueprint (v6.0 - Comprehensive)

**Date:** Saturday, May 16, 2026
**Version:** 6.0 (Comprehensive Restoration)
**Classification:** Technical Deep-Dive

---

## 1. System Architecture & Core Principles

DataMotion provides a secure communication harness designed for regulated industries (Healthcare, Finance, Government). The architecture is built on four pillars:

1.  **Zero-Trust Transit**: All communications are encrypted end-to-end, with mandatory TLS 1.2+ for every REST transaction.
2.  **Stateless vs. Stateful Integration**:
    *   **Stateless (Modern)**: Uses API Keys for cloud-native/serverless workflows.
    *   **Stateful (Legacy/Direct)**: Uses Session Keys for persistent application states.
3.  **Multi-Protocol Ingestion**: Supports JSON-REST, Raw MIME, and SAML-SSO.
4.  **Compliance-First Data Handling**: Implements strict MIME handling, Base64 attachment packaging, multi-part streaming, and remote message retraction capabilities.

---

## 2. API Contract Deep-Dive

### 2.1. Authentication Protocols & Session Management

- **API-Key (Modern)**: Stateless. Headers: `X-API-Key`, `X-API-Secret`. Direct injection into every request.
- **Session-Key (Standard)**: Stateful. `POST /Account/Logon` -> captures `SessionKey`. Requires `X-Session-Key` header injection. Invalidated via `POST /Account/Logout`.
- **SAML Login**: `POST /Account/SamlLogon`. Payload requires a `Base64String` of the SAML response (`{ "SamlLogonRequestData": { "SamlResponse": "Base64" } }`).
- **Provisioning Auth**: Direct header authentication via `X-User-Id` and `X-User-Password` specifically for certificate management APIs.

### 2.2. Message Lifecycle State Machine

Messages transition through specific `MessageStatusCodes`:

| Code | Status | Meaning |
| :--- | :--- | :--- |
| **-7** | `PendingUpload` | Large attachments are still streaming. |
| **-3** | `Deleted` | Removed from the user's active folders. |
| **-2** | `Retracted` | Content reclaimed/burned by sender. Recipient can no longer read it. |
| **-1** | `Draft` | Initial state, editable, not yet dispatched. |
| **1** | `NoticeInQueue` | Message accepted by DataMotion, awaiting security scanning/processing. |
| **3** | `UnRead` | Delivered to recipient inbox, not yet opened. |
| **4** | `Read` | Recipient has decrypted and viewed the message. |
| **17** | `DirectSent` | Delivery confirmed to external HISP. |
| **19** | `DirectProcessed` | Final success for HISP Direct transactions. |

---

## 3. Data Models & Schemas

### 3.1. The `Message` Object (Core)
The primary unit of data exchange for JSON-based dispatch.

```csharp
public class SendMessage {
    public List<string> To { get; set; }        // Recipient list
    public string From { get; set; }            // Authorized sender address
    public List<string> Cc { get; set; }        // Carbon copy
    public List<string> Bcc { get; set; }       // Blind carbon copy
    public string Subject { get; set; }         // Encrypted subject line
    public string HtmlBody { get; set; }        // Encrypted HTML content
    public string TextBody { get; set; }        // Encrypted Plaintext content
    public List<AttachmentsBody> Attachments { get; set; }
}
```

### 3.2. Attachment Handling (Hardened)
DataMotion separates metadata from binary data for efficiency, offering two ingestion modes:

1. **Inline Mode (Base64)**: Part of the `SendMessage` JSON body (`AttachmentBase64`). Best for small files (< 1MB) and high-speed dispatch.
2. **Stream Mode (Multi-part)**: `POST /File/Attachment/{MessageId}` using `multipart/form-data`.
   - *Requirement*: Integrations must check `/Account/FileStats` for organizational size restrictions before attempting large uploads.

### 3.3. Healthcare Interoperability (Direct HISP)
- **Certificate Management**: APIs for `Certificate/Organizational`, `Address`, and `Patient` creation.
- **HPD Search**: Health Provider Directory search via `GET /Search` using NPI, Fax, or specialty filters.

---

## 4. End-to-End Workflows (E2E)

### 4.1. The "Secure Dispatch" Flow
1. **Initialize Client**: Set `BaseUrl` and strictly enforce `SecurityProtocolType.Tls12`.
2. **Authenticate**: Inject headers (`API-Key` or `Session-Key`).
3. **Pre-Flight**: Check `/Account/FileStats` if uploading binaries.
4. **Assemble Payload**: Construct `SendMessage` (Inline Base64) or `SendMimeMessage` (Raw Mime).
5. **Transmit**: `POST /Message`.
6. **Capture MID**: Store the returned `MessageId` (integer).
7. **Cool-down**: Wait 5000ms (`Thread.Sleep(5000)`) before polling status to allow SaaS processing.

### 4.2. Remote Retraction Flow (Zero-Trust)
1. **Identify**: Retrieve `MessageId` of a previously sent message.
2. **Execute**: `POST /Message/{messageId}/Retract`.
3. **Verify**: Check metadata. The `MessageStatus` should now be `-2` (Retracted).

### 4.3. Folder & Inbox Management
- **Polling**: Use `POST /Message/GetInboxMessageIds` to get a list of MIDs.
- **Fetching**: Use `GET /Message/{messageId}` to retrieve full content.
- **Text-First Fetching**: Use `GET /Message/{messageId}/NoAttachmentData` to retrieve text and metadata without heavy binaries.
- **Drafting**: Use `POST /Message/SaveDraft`, wait 5000ms, then `POST /Message/{MessageId}/SendDraft`.

---

## 5. Error Handling & Response Patterns

| HTTP Code | DataMotion Specific Context |
| :--- | :--- |
| **200 OK** | Success. Data returned in body. |
| **400 Bad Request** | Model validation failure (e.g., missing `To` address or invalid JSON). |
| **401 Unauthorized** | Invalid API Key/Secret, expired `SessionKey`, OR non-existent `MessageId`/`FolderId` (Privacy by Obscurity). |
| **403 Forbidden** | User lacks permissions for the specific `FolderId` or `MessageId`. |
| **500 Error** | Internal SaaS failure. Errors can be polymorphic (sometimes structured, sometimes primitive strings). |

---

## 6. AI Agent Integration Blueprint (The "Antonio Harness")

### 6.1. The Secure Egress Interceptor
A localized Bun-runtime microservice acting as the final gatekeeper for LLMs.

1. **Input**: Raw text from LLM + Recipient Metadata.
2. **Local PII Filter**: Scans LLM output for unauthorized data leakage locally.
3. **Secure Wrapper**: Fetches `X-API-Key`, packages `safe_text` into `SendMessage.HtmlBody`.
4. **Transit**: Executes `POST` to `api.datamotion.com`.
5. **Confirmation**: Returns `TransactionId` to the AI's memory.

### 6.2. Why DataMotion for AI?
- **Compliance Isolation**: LLM remains "compliance-agnostic" while the harness enforces HIPAA/GDPR.
- **Auditability**: Physical transaction ID for every communication.
- **Safety Valve**: Human-in-the-loop can trigger `Retract` if the AI hallucinated post-dispatch.

---

## 7. Master File Reference

| Architectural Vector | Specific Repository Path |
| :--- | :--- |
| **API Models** | `datamotion_repos/DMWeb-SecureMail-CSharp-Messaging-REST-Library/MessagingLibrary-4.5.2/Models/Message.cs` |
| **Logic (C#)** | `datamotion_repos/DMWeb-SecureMail-CSharp-Messaging-REST-Library/MessagingLibrary-4.5.2/DMRest.cs` |
| **Provisioning** | `datamotion_repos/direct-secure-messaging-postman-collection/Direct Provisioning API.postman_collection.json` |
| **HPD Search** | `datamotion_repos/direct-secure-messaging-postman-collection/HPD Search API.postman_collection.json` |
| **Test Logic** | `datamotion_repos/DMWeb-SecureMail-CSharp-Messaging-REST-Library/Consolidated Unit Tests-4.5.2/UnitTestClass.cs` |
| **SAML Auth Schema** | `datamotion_repos/secure-email-postman-collection/Message center mesaging API.postman_collection.json` |

---
*Generated by Gemini CLI Security Scraper - Saturday, May 16, 2026*