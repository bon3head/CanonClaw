# .claude/hooks/protect-facts.ps1
# PowerShell mirror of protect-facts.sh
# Tier 5 protection: blocks writes to .facts and .facts.staging via any tool.

$ErrorActionPreference = "Stop"
$Input = [Console]::In.ReadToEnd() | ConvertFrom-Json

function Emit-Deny([string]$reason) {
  $decision = @{
    hookSpecificOutput = @{
      hookEventName = "PreToolUse"
      permissionDecision = "deny"
      permissionDecisionReason = $reason
    }
  } | ConvertTo-Json -Depth 5 -Compress
  [Console]::Out.WriteLine($decision)
  exit 0
}

$protectedRe = '\.(facts|facts\.staging)$'

switch ($Input.tool_name) {
  { $_ -in @("Write", "Edit", "MultiEdit") } {
    $fp = $Input.tool_input.file_path
    if ($fp -match $protectedRe) {
      Emit-Deny "Tier 5: direct writes to .facts/.facts.staging are blocked. Use bun run facts:stage / facts:promote / facts:demote instead."
    }
  }
  "NotebookEdit" {
    $np = $Input.tool_input.notebook_path
    if ($np -match $protectedRe) {
      Emit-Deny "Tier 5: notebook writes to .facts/.facts.staging are blocked."
    }
  }
  "Bash" {
    $cmd = $Input.tool_input.command
    $norm = $cmd
    for ($i = 0; $i -lt 3; $i++) {
      $norm = $norm -replace '^\s*(sudo|env\s+[A-Za-z_]+=\S+|eval|builtin|command|exec)\s+', ''
      $norm = $norm -replace '^\s*(bash|sh)\s+-c\s+["'']?', ''
    }
    if ($norm -match '>+\s*["'']?[^\s"'']*\.(facts|facts\.staging)(\s|$|["''])') {
      Emit-Deny "Tier 5: redirect to .facts/.facts.staging detected in Bash command."
    }
    if (($norm -match 'sed\s+(-[a-zA-Z]*[iI]|--in-place)') -and ($norm -match '\.(facts|facts\.staging)\b')) {
      Emit-Deny "Tier 5: sed -i targeting .facts/.facts.staging detected."
    }
    if (($norm -match '(^|\s|[`$();&|]+\s*)(tee|echo|awk|cp|mv|dd|python|python3|node|perl)\s') -and ($norm -match '\.(facts|facts\.staging)\b')) {
      Emit-Deny "Tier 5: mutation verb against .facts/.facts.staging detected."
    }
    if ($norm -match 'git\s+(mv|checkout|restore|switch)\s.*\.(facts|facts\.staging)') {
      Emit-Deny "Tier 5: git mv/checkout/restore/switch against .facts/.facts.staging blocked."
    }
    if ($norm -match 'git\s+(commit|push)\s.*--no-verify') {
      Emit-Deny "Tier 5: git --no-verify blocked. Use [skip-tdd] commit marker instead."
    }
  }
}

exit 0
