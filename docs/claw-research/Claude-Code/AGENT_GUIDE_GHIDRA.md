# Agent Reference: Ghidra MCP (Model Context Protocol)

This document serves as a high-signal reference for AI agents interacting with the Ghidra MCP server. It covers architecture, tool categories, and the authoritative "V5 Documentation Workflow."

## 🏗️ Architecture & Connectivity
The Ghidra MCP operates as a bridge between the MCP client (you) and the Ghidra process.

- **Bridge Script:** `bridge_mcp_ghidra.py` (Stdio transport)
- **Ghidra Plugin:** `GhidraMCP.jar` (HTTP listener on `127.0.0.1:8089`)
- **Debugger Server:** `python -m debugger` (Optional, `127.0.0.1:8099`)

**Connectivity Check:** If tools are not appearing, ensure the user has run **Tools > GhidraMCP > Start MCP Server** within the Ghidra GUI.

## 🛠️ Core Tool Categories (225 Tools Total)

### 1. Function Analysis & Decompilation
- `decompile_function`: Returns C pseudocode. **Note:** Use `force_decompile` to bypass cache if you've changed types.
- `list_functions`: Paginated listing.
- `analyze_function_completeness`: Returns a 0-100% score based on naming, types, and comments.

### 2. Data Types & Structures
- `list_data_types`: Search existing types.
- `create_struct` / `add_struct_field`: For building structures.
- `apply_data_type`: Apply a type to an address or variable.

### 3. Symbols & Strings
- `list_strings`: Finds strings with basic analysis.
- `list_imports` / `list_exports`: Essential for identifying library calls and entry points.

### 4. Dynamic Analysis (Debugger/Emulation)
- `debugger_*`: Tools for live debugging (attach, step, read registers). Requires the debugger server.
- `run_script_inline`: Execute Java directly in Ghidra (requires `GHIDRA_MCP_ALLOW_SCRIPTS=1`).

## 📜 The V5 Documentation Workflow
When tasked with documenting a function, follow this authoritative 7-step process to ensure high "Completeness Scores."

1. **Initial Analysis:** Decompile the function and check cross-references (`get_xrefs_to`).
2. **Signature Refinement:** Correct the function name (PascalCase with a verb) and parameters. Use `set_function_prototype`.
3. **Variable Renaming:** Identify stack/register variables and rename them using Hungarian Notation (see `docs/HUNGARIAN_NOTATION.md`).
4. **Type Auditing:** Ensure all variables have the most specific type possible (avoid `undefined4`, prefer `int`, `char*`, or custom structs).
5. **Structural Deduction:** Create and apply structures for grouped data.
6. **Commenting:** Add a high-quality "Plate Comment" explaining the function's purpose, inputs, and outputs. Use `set_plate_comment`.
7. **Verification:** Run `analyze_function_completeness` to confirm the final score.

## 🏷️ Hungarian Notation Cheat Sheet
| Prefix | Type | Example |
|---|---|---|
| `p` | Pointer | `pBuffer` |
| `dw` | DWORD (uint32) | `dwCount` |
| `sz` | String (null-term) | `szName` |
| `b` | Byte/Boolean | `bIsEnabled` |
| `h` | Handle | `hProcess` |

## ❓ Troubleshooting & Tips
- **No-Op Rejections:** Ghidra rejects name/type changes that result in no change. Check the current state before applying.
- **Batching:** Use `batch_set_comments` or `batch_rename_variables` for massive efficiency gains (93% fewer API calls).
- **Thunk Functions:** Check `list_functions_enhanced` to identify thunks/externals which shouldn't be documented manually.
- **Address Context:** Always verify you are working at the correct address. Use `get_function_by_address` if you only have a pointer.

---
*For deep technical details, refer to the `docs/` directory in the repository.*
