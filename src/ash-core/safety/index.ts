/** Public API of the ASH shell-safety layer.
 *
 * heredoc.ts and quote-validators.ts are 1-to-1 ports of Claude Code's
 * battle-tested bash safety code (src/utils/bash/heredoc.ts and shellQuote.ts).
 */
export * from "./types";
export * from "./heredoc";
export * from "./quote-validators";
export * from "./payload-binding";
export * from "./approval-gate";
