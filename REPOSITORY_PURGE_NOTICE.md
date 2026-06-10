# Repository History Purge Notice

## Overview
As of June 10, 2026, this repository underwent a mandatory security purge to remove sensitive information (API keys, session tokens, and private configuration files) before being transitioned to a public state.

## What Changed?
- **History Rewrite:** We used `git-filter-repo` to systematically remove several files from the entire git history.
- **Deleted Files (Historical):**
  - `.env` files (multiple locations)
  - `.cookies_header.txt`
  - `.claude/settings.json`
  - `.gemini/settings.json`
- **Scrubbed Content:** Hardcoded API keys and internal-only placeholders in scripts were replaced with generic variables.

## Why does the history look different?
Because `git-filter-repo` rewrites commits to ensure that sensitive data cannot be recovered by checking out older versions of the code, commit hashes have changed. If you had a previous local clone of this repository, you will need to perform a fresh clone or a hard reset to the new origin head.

## Security Mandate
- **Never commit `.env` files.**
- **Never commit files containing `sk-` or `AIza` patterns.**
- Always verify that `.gitignore` is respected before pushing.

This action was taken to protect the integrity of the project and its contributors.
