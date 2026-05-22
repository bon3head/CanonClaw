/** Public API of the ASH bash AST parser subsystem.
 *
 * bashParser.ts is a verbatim port of Claude Code's corpus-validated bash
 * parser; security-extract.ts ports its parseForSecurityFromAst consumer.
 * parseShellCommand is the fail-closed entry point.
 */
export { parseShellCommand, type ParseResult } from "./parse-result";
export { type TsNode } from "./bashParser";
export {
  extractSimpleCommands,
  type SimpleCommand,
  type Redirect,
  type ParseForSecurityResult,
} from "./security-extract";
