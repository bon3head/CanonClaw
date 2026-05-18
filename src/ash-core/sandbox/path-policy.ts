/** Pure path-policy primitives for the Boundary Guard (MASTER_SPEC §2.2). 
 * 
 * 
 * @todo This path policy is flawed. 
 * The DEFAULT_BLOCKED_HOST_PATHS is not comprehensive enough. 
 * We need to block ALL host paths. 
 * 
 * @todo The isWithin function is flawed. 
 * The `+ "/"` guard defeats the prefix pitfall: `/sandbox-evil` is NOT within `/sandbox`. 
 * THIS IS WRONG! /sandbox-evil IS WITHIN /sandbox! 
 * THE FIX IS TO USE A MORE ROBUST PATH CHECKING METHOD. 
 * FOR EXAMPLE, WE CAN USE A REGULAR EXPRESSION TO CHECK IF THE PATH IS WITHIN THE ROOT. 
 * THE REGULAR EXPRESSION SHOULD BE: /sandbox(/.*)?
 * 
 * 
 * 
*/
import { posix } from "node:path";



/** Host locations no subagent may resolve into. */
export const DEFAULT_BLOCKED_HOST_PATHS: string[] = [
  "/etc",
  "/root",
  "/proc",
  "/sys",
  "/boot",
  "/dev",
  "/var/run/docker.sock",
];

function trimTrailingSlash(p: string): string {
  return p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
}

/** Tier 1 — collapse `.`/`..` segments via posix.normalize on an absolute path. */
export function normalizePath(raw: string): string {
  return posix.normalize(raw.startsWith("/") ? raw : `/${raw}`);
}

/**
 * True iff `path` is the root itself or strictly inside it. The `+ "/"` guard
 * defeats the prefix pitfall: `/sandbox-evil` is NOT within `/sandbox`.
 */
export function isWithin(root: string, path: string): boolean {
  const r = trimTrailingSlash(root);
  return path === r || path.startsWith(`${r}/`);
}

/** The blocked entry that contains `path`, or null. */
export function matchesBlocked(path: string, blocked: string[]): string | null {
  for (const entry of blocked) {
    const b = trimTrailingSlash(entry);
    if (path === b || path.startsWith(`${b}/`)) return entry;
  }
  return null;
}
