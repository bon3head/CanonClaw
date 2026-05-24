#!/bin/sh

# Install Git Hooks
# Copies hooks from the tracked /hooks directory to .git/hooks

HOOKS_SRC="hooks"
HOOKS_DEST=".git/hooks"

if [ ! -d "$HOOKS_DEST" ]; then
  echo "❌ .git/hooks directory not found. Are you in the project root?"
  exit 1
fi

echo "Installing Fact-Driven CI hooks..."

# Pre-commit hook
cp "$HOOKS_SRC/pre-commit.sample" "$HOOKS_DEST/pre-commit"
chmod +x "$HOOKS_DEST/pre-commit"

echo "✅ Hook installed: $HOOKS_DEST/pre-commit"
echo "Run 'git config core.hooksPath .git/hooks' if hooks don't fire."
