# DataMotion Unit Test & Functionality Inventory
## Primitive Intent & Value Mapping

**Date:** Saturday, May 16, 2026
**Subject:** Mapping the "Mind of the Developer" through Unit Test Coverage
**Status:** Comprehensive Extraction Complete

---

## 1. Core Authentication & Session Integrity
DataMotion developers prioritize "Session Sovereignty" above all else. Almost every functional test suite includes a "No Session Key" negative category.

### 1.1. Negative Authentication (The "Hacker" Path)
- **Tests**: `LogOnEmptyFieldsTest`, `LogOnOnlyUsernameFieldTest`, `LogOnInvalidFieldsNegativeTest`.
- **Primitive Intent**: Verify that partial or malformed credentials result in a strict `400 Bad Request` or `401 Unauthorized`.
- **Value**: Establishes a zero-trust boundary at the very first gate.

### 1.2. Session Lifecycle
- **Tests**: `LogOnPositiveTest`, `LogOutWithSessionKey`, `LogOutWithoutSessionKey`.
- **Primitive Intent**: Ensure a valid `SessionKey` is non-empty upon login and successfully invalidated upon logout.
- **Value**: Prevents session fixation and ensures clean state transitions.

---

## 2. Secure Message Lifecycle
The "Message" is the primary value-unit. The tests cover the entire E2E journey of a secure payload.

### 2.1. Ingestion & Dispatch
- **Tests**: `SendMessagePositiveTest`, `SendMimeMessagePositiveTest`, `SendDraftWithSessionKeyTrueMID`.
- **Primitive Intent**: Confirm that JSON-based and Raw-MIME-based messages are accepted by the system and return a valid integer `MessageId`.
- **Value**: Guarantees reliability for both high-level app integrations and low-level protocol injections.

### 2.2. Post-Dispatch Control (Zero-Trust Enforcement)
- **Tests**: `RetractMessagePositiveTest`, `DeleteMessageTrueMIDTrueBoolTest`.
- **Primitive Intent**: Verify the ability to physically "recall" a message from the recipient and delete messages permanently from the system.
- **Value**: This is the core "Security Valve" of DataMotion. Retraction is valued as highly as Sending.

### 2.3. Discovery & Retrieval
- **Tests**: `GetInboxMIDAllFieldsTest`, `SearchInboxPositiveTest`, `GetMessageSummariesPositiveTest`, `GetUnreadMessagesLastMIDTrueMIDTrueTest`.
- **Primitive Intent**: Ensure messages can be located via filters (FolderId, PageSize, Date) and their metadata (Checksums, Size, Status) can be retrieved.
- **Value**: Provides the "Auditability" required for enterprise compliance.

---

## 3. Advanced Enterprise Logic (Direct HISP & Delegation)
Extracted from `GroupBoxTests.cs` and `Group_Mailbox` models.

### 3.1. Authority Delegation
- **Tests**: `AddDelegateCorrectEmailTest`, `DeleteDelegateCorrectEmailTest`, `ShowDelegatesPositiveTest`.
- **Primitive Intent**: Verify that an owner can programmaticially assign or remove "Delegate" access to their secure mailbox.
- **Value**: Supports the organizational hierarchy and "Shared Responsibility" models of healthcare/finance.

### 3.2. Group Mailbox Operations
- **Tests**: `GetGroupMIDAttachmentsTrueTest`, `ShowGroupBoxesPositiveTest`, `GroupInboxWithAfterTest`.
- **Primitive Intent**: Manage secure communications for a "Group" rather than an individual. Includes tracking attachments specifically for group contexts.
- **Value**: Essential for high-volume service-desk or clinical-team workflows.

---

## 4. Optimization & Partial Data Patterns (v5.43 Methods)
Extracted from `543 Methods Test Class.cs`.

### 4.1. Text-Only "Lightweight" Retrieval
- **Tests**: `GetMessageWithoutAttachmentDataWithSessionKeyTrueMID`.
- **Primitive Intent**: Fetch body content without downloading heavy binary attachments.
- **Value**: Critical for LLM agents or mobile clients where bandwidth/memory is a constraint.

### 4.2. Targeted Binary Fetching
- **Tests**: `GetAttachmentWithSessionKeyTrueAttachmentId`.
- **Primitive Intent**: Fetch a specific file only after its ID has been identified via the lightweight summary.
- **Value**: Just-in-time (JIT) data retrieval.

---

## 5. Primitive Mapping Table (Functionality vs. Value)

| Functional Area | Primitive Intent | Developer Value |
| :--- | :--- | :--- |
| **LogOn** | Hard boundary enforcement. | "No session, no entry." |
| **Send** | Atomic transaction ID generation. | "Every message must be trackable." |
| **Retract** | Remote state override. | "Mistakes can be undone." |
| **Mime** | Raw protocol transparency. | "Support legacy and custom mail clients." |
| **Delegate** | Permission cascading. | "Enterprise hierarchy support." |
| **Search** | Complex query filtering. | "Compliance-grade auditability." |
| **Latency** | 5000ms sleep intervals. | "Acknowledge SaaS processing time." |

---
*Derived from AST Scrape of 25+ Unit Test Suites - Saturday, May 16, 2026*
