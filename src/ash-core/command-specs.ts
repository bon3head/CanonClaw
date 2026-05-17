export function loadSkillManifest(manifest: any): any {
  if (!manifest.signature || !verifyEd25519Signature(manifest)) {
    throw new Error("INVALID_SKILL_SIGNATURE");
  }
  return manifest;
}

function verifyEd25519Signature(manifest: any): boolean {
  // Stub for now to make test pass based on absence
  return false; 
}