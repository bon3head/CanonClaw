/**
 * DWM (Dynamic Wavelet Matrix) — Public API
 *
 * Bitwise semantic retrieval with O(1) exact-match and O(log n) fuzzy retrieval.
 *
 * @module ash-core/dwm
 */

export { DWMMatrix } from "./dwm-matrix";
export type { DWMSignature, DWMFact, DWMQueryResult, DWMQueryOptions, IDWMMatrix } from "./types";
