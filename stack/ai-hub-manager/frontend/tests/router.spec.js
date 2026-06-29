// Phase 9 — the router wires the five hub views.
import { routes } from "../src/router.js";

test("defines exactly the five hub views", () => {
  const paths = routes.map((r) => r.path).sort();
  expect(paths).toEqual(["/", "/health", "/memory", "/router", "/sequences"]);
});

test("every route has a component", () => {
  for (const r of routes) {
    expect(r.component).toBeTruthy();
  }
});
