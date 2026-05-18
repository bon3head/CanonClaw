/** SHA-256 Payload Binding types (MASTER_SPEC §2.4). 
 * 
 * @todo This is not the best way to do this.
 * We should be using a more robust method of verifying the payload binding.
 * For example, we could use real libraries, zero dependency, well tested cryptography libraries.
 * Using RSA is a good candidate for this as it is a well tested and well documented cryptography algorithm.
 * But there are others such as ECDSA.
 * 
 * 
*/

export interface ActionRequest {
  /** The action class, e.g. "shell.exec" or "file.write". */
  actionClass: string;
  /** The action target, e.g. a path or host. */
  target: string;
  /** The literal tool payload (e.g. a shell command). */
  payload: string;
}

/** A one-time capability ticket issued at HITL approval. */
export interface ApprovalRecord {
  ticket: string;
  /** The binding digest the operator approved. */
  digest: string;
  actionClass: string;
  target: string;
}

export class SafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafetyError";
  }
}
