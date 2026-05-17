// Phase 9 — components must reference CSS token variables, never raw hex.
import { readFileSync, readdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src')

function vueFiles(dir) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...vueFiles(full))
    else if (entry.name.endsWith('.vue')) out.push(full)
  }
  return out
}

test('no .vue component hardcodes a hex color in its <style> block', () => {
  const hex = /#[0-9a-fA-F]{3,8}\b/
  for (const file of vueFiles(SRC)) {
    const src = readFileSync(file, 'utf8')
    const styles = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    for (const [, css] of styles) {
      expect(hex.test(css), `${file} contains a hardcoded hex color`).toBe(false)
    }
  }
})
