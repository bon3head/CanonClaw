const ALLOWED_KEYS = ["name", "description"];

export function validateSkillSchema(schema: Record<string, unknown> | null | undefined) {
  if (!schema || typeof schema !== 'object') {
    throw new Error("UNRECOGNIZED_SCHEMA_PROPERTY");
  }

  const keys = Object.keys(schema);
  for (const key of keys) {
    if (!ALLOWED_KEYS.includes(key)) {
      throw new Error("UNRECOGNIZED_SCHEMA_PROPERTY");
    }
  }
  return true;
}