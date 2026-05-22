// Phase 9 — the router wires the hub views.
// Updated 2026-05-22 to include /lab (AST Laboratory) added in Phase 3.
import { routes } from '../src/router.js'

test('defines exactly the expected hub views', () => {
  const paths = routes.map((r) => r.path).sort()
  expect(paths).toEqual(['/', '/health', '/lab', '/memory', '/router', '/sequences'])
})

test('every route has a component', () => {
  for (const r of routes) {
    expect(r.component).toBeTruthy()
  }
})
