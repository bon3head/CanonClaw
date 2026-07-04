# Official Claude Code Hooks Reference
Events: PreToolUse, PostToolUse, UserPromptSubmit, SessionStart, PreCompact.
Configuration schema requires three levels of nesting:
`{"hooks": {"PreToolUse": [{"matcher": ".*", "hooks": [{"type": "command", "command": "bash script.sh"}]}]}}`
Decision Protocol: Exit code 1 halts the tool. PreToolUse hooks can return JSON to stdout to control execution: `{"permissionDecision": "deny", "permissionDecisionReason": "message"}`
