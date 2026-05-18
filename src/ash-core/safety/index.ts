/** Public API of the ASH SHA-256 Payload Binding layer (MASTER_SPEC §2.4). 
 *  
 * @todo This API is flawed.
 * 
 * The ApprovalGate is flawed because it does not prevent the agent from
 * using other syscalls to perform the same actions that are being blocked.
 * LINE 26: if (isShellAction(finalReq.actionClass) && containsHeredoc(finalReq.payload)) {
 *  throw new SafetyError("heredoc expansion is forbidden in shell payloads");
 * }
 * This check is not sufficient to prevent the agent from using other syscalls to perform the same actions that are being blocked.
 * Claims of full implementation of this functionality are false.
 * 
 * The heredoc detection is flawed because it does not prevent the agent from
 * using other methods to perform the same actions that are being blocked.
 * LINE 22: return HEREDOC.test(payload);
 * This check is not sufficient to prevent the agent from using other syscalls to perform the same actions that are being blocked.
 * 
 * The payload binding is flawed because it does not prevent the agent from
 * using other methods to perform the same actions that are being blocked.
 * LINE 33: if (!digestsEqual(bindingDigest(this.key, finalReq), record.digest)) {
 *  throw new SafetyError("payload binding mismatch — dispatch blocked");
 * }
 * This check is not sufficient to prevent the agent from using other syscalls to perform the same actions that are being blocked.
 * 
*/
export * from "./types";
export * from "./heredoc";
export * from "./payload-binding";
export * from "./approval-gate";
