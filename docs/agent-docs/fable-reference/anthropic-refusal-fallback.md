# Refusal Fallback Configuration
`CLAUDE_CODE_DISABLE_REFUSAL_FALLBACK: "1"`
When set as an environment variable, this prevents silent model switching (to Opus 4.8) upon hitting safety classifier triggers. Instead, it pauses the conversation, allowing the operator to explicitly handle the block or edit the prompt.
