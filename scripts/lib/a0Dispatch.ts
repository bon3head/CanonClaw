// a0Dispatch.ts – minimal implementation for a0Dispatch.test.ts

/**
 * DispatchTask defines the payload sent to the A0 /api/api_message endpoint.
 *
 * @property {string} message        – the chat message to send.
 * @property {string?} contextId    – if present, this is a continuation and we include only ``context_id``.
 * @property {string?} projectName – included only on the first message (when ``contextId`` is absent).
 * @property {string?} agentProfile – included only on the first message.
 * @property {number?} lifetimeHours – defaults to 24 if omitted.
 */
export interface DispatchTask {
    message: string;
    contextId?: string;
    projectName?: string;
    agentProfile?: string;
    lifetimeHours?: number;
}

/**
 * Builds the JSON body expected by the A0 ``/api/api_message`` endpoint.
 *
 * - ``message`` and ``lifetime_hours`` are always present.
 * - When ``contextId`` is provided, we include ``context_id`` and omit
 *   ``project_name`` / ``agent_profile``.
 * - Otherwise we include ``project_name`` (if given) and ``agent_profile``
 *   (if given).
 *
 * @param {DispatchTask} task - The dispatch task specification.
 * @returns {Record<string, unknown>} The payload object.
 */
export function buildDispatchBody(task: DispatchTask): Record<string, unknown> {
    const body: Record<string, unknown> = {
        message: task.message,
        lifetime_hours: task.lifetimeHours ?? 24,
    };

    if (task.contextId) {
        body.context_id = task.contextId;
    } else {
        if (task.projectName !== undefined) {
            body.project_name = task.projectName;
        }
        if (task.agentProfile !== undefined) {
            body.agent_profile = task.agentProfile;
        }
    }

    return body;
}

// ---------------------------------------------------------------------------
// API response parsing utility
// ---------------------------------------------------------------------------
/**
 * Parse a raw JSON string from the A0 `/api/api_message` endpoint.
 * If the parsed object contains a non‑null, non‑empty `error` field, an
 * Error is thrown with a message that includes the error text.
 * Otherwise the function returns an object containing the `context_id`
 * and `response` fields.
 */
export function parseApiResponse(raw: string): { contextId: string; response: string } {
    const parsed = JSON.parse(raw);
    if (parsed.error) {
        throw new Error(`API error: ${parsed.error}`);
    }
    return { contextId: parsed.context_id, response: parsed.response };
}

/**
 * Parse the `/api/api_log_get` response and extract the log progress.
 * The raw string is JSON‑parsed and the function returns the value at
 * `parsed.log.progress`. If either `log` or `progress` is missing, the
 * function returns `undefined` (using optional chaining).
 *
 * @param raw - Raw JSON string returned from the log endpoint.
 * @returns The progress value or `undefined` if not present.
 */
export function parseLogProgress(raw: string): unknown {
    const parsed = JSON.parse(raw);
    return parsed?.log?.progress;
}

/**
 * Build the continuation message sent back to A0 when the host gate still fails.
 * Contains the failure output verbatim plus the minimal-change + don't-edit-test rules.
 */
export function nextRepairMessage(failureOutput: string): string {
    return `The host gate is still failing. Fix EXACTLY this with a minimal change. Do not edit the test or any .facts file:\n\n${failureOutput}`;
}
