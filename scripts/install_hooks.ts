import { copyFileSync, chmodSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Cross-platform Git Hook Installer
 */

const HOOKS_SRC = join("hooks", "pre-commit.sample");
const HOOKS_DEST = join(".git", "hooks", "pre-commit");

function install() {
  console.log("Installing Fact-Driven CI hooks...");

  if (!existsSync(".git")) {
    console.error("❌ .git directory not found. Are you in the project root?");
    process.exit(1);
  }

  if (!existsSync(join(".git", "hooks"))) {
    mkdirSync(join(".git", "hooks"), { recursive: true });
  }

  if (!existsSync(HOOKS_SRC)) {
    console.error(`❌ Hook source not found: ${HOOKS_SRC}`);
    process.exit(1);
  }

  try {
    copyFileSync(HOOKS_SRC, HOOKS_DEST);
    
    // chmod doesn't work the same on Windows, but we try for Linux/macOS
    try {
      chmodSync(HOOKS_DEST, 0o755);
    } catch (e) {
      // Ignore chmod errors on Windows
    }

    console.log(`✅ Hook installed: ${HOOKS_DEST}`);
    console.log("\nTo verify, run: git config core.hooksPath");
    console.log("If it doesn't show '.git/hooks', run: git config core.hooksPath .git/hooks");
  } catch (err) {
    console.error(`❌ Failed to install hook: ${err.message}`);
    process.exit(1);
  }
}

install();
