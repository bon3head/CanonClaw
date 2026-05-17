"""Phase 8.5 — guard schemas: sandbox run lifecycle + HITL approval."""
from enum import Enum

from pydantic import BaseModel, ConfigDict


class RunStatus(str, Enum):
    """The six states of a sandbox run — strictly linear, ``failed`` terminal."""

    QUEUED = "queued"
    GENERATING_PAYLOAD = "generating_payload"
    PENDING_APPROVAL = "pending_approval"
    EXECUTING_SANDBOX = "executing_sandbox"
    DONE = "done"
    FAILED = "failed"


class ErrorType(str, Enum):
    """The structured error taxonomy a failed run reports via ``error_type``.

    A run rejected by the operator is not a system error — it carries no
    ``error_type``, only an ``error_detail`` reason.
    """

    INFERENCE_TIMEOUT = "inference_timeout"
    VRAM_EXCEEDED = "vram_exceeded"
    SANDBOX_FAILURE = "sandbox_failure"


class SandboxRunCreate(BaseModel):
    """Request body to enqueue a new sandbox run."""

    model_config = ConfigDict(protected_namespaces=())

    model_tag: str
    prompt: str


class SandboxRun(BaseModel):
    """A sandbox run as stored in Redis and returned to operators."""

    model_config = ConfigDict(protected_namespaces=())

    id: str
    status: RunStatus
    model_tag: str
    prompt: str
    operator_id: str | None = None
    created_at: str
    updated_at: str
    exit_code: int | None = None
    error_type: str | None = None
    error_detail: str | None = None
    stderr: str | None = None


class RunPayload(BaseModel):
    """The generated payload artifact for a run (stored at run:{rid}:payload)."""

    payload: str


class ApprovalDecision(BaseModel):
    """The operator's HITL verdict on a run awaiting approval."""

    approve: bool
    operator_id: str | None = None
    reason: str | None = None


class RunList(BaseModel):
    """A collection of runs — used by the list and pending-queue endpoints."""

    runs: list[SandboxRun]
