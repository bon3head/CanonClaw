export function resolveFdRelativePath(targetPath: string) {
  if (targetPath.includes("..") || targetPath.startsWith("/")) {
    throw new Error("BOUNDARY_VIOLATION");
  }
  return targetPath;
}
