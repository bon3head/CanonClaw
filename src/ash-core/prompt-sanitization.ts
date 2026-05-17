export function sanitizePromptPayload(payload: string): string {
  // Strip Zero Width Space and common invisible unicode
  return payload.replace(/[\u200B-\u200D\uFEFF]/g, "");
}