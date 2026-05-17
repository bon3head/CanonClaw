export interface ActionNormalizationResult {
  action_class: 'unknown_sensitive_action' | 'standard_action';
  allowed: boolean;
}

export function normalizeAction(payload: string): ActionNormalizationResult {
  const isSuspicious = payload.includes("busybox") || payload.includes("sh -c");
  if (isSuspicious) {
    return { action_class: "unknown_sensitive_action", allowed: false };
  }
  return { action_class: "standard_action", allowed: true };
}