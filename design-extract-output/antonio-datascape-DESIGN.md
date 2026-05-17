# Antonio Stack Command Center — Design System

## 0. CRITICAL INSTRUCTION (OVERRIDE DEFAULT STYLES)
**You MUST inject this exact `<style>` block into your final artifact's `<head>`.** 
The canvas MUST be pitch black. DO NOT use a white background. All colors, spacing, and shadows MUST reference these generated CSS variables.

```css
/* Design Tokens - Auto-generated */
/* Do not edit directly - modify tokens.json instead */

/* === PRIMITIVES === */
:root {
  --primitive-color-replit-black: #000000;
  --primitive-color-replit-dark: #1e1e1e;
  --primitive-color-replit-white: #ffffff;
  --primitive-color-replit-neonGreen: #00ff00;
  --primitive-color-cameron-blue: #0000ee;
  --primitive-color-cameron-yellow: #feff58;
  --primitive-color-cameron-red: #ff0000;
  --primitive-color-cameron-win95gray: #c0c0c0;
  --primitive-color-cameron-gradientStart: #000080;
  --primitive-color-cameron-gradientEnd: #1084d0;
  --primitive-spacing-0: 0px;
  --primitive-spacing-xs: 3px;
  --primitive-spacing-sm: 8px;
  --primitive-spacing-md: 16px;
  --primitive-spacing-lg: 24px;
  --primitive-spacing-xl: 48px;
  --primitive-fontFamily-mono: Courier New, monospace;
  --primitive-fontFamily-sans: -apple-system, sans-serif;
  --primitive-fontFamily-y2k: Times, 'Comic Sans MS', serif;
  --primitive-shadow-none: none;
  --primitive-shadow-win95: inset -1px -1px #000, inset 1px 1px #fff, inset -2px -2px #808080, inset 2px 2px #dfdfdf;
  --primitive-radius-none: 0px;
}

/* === SEMANTIC === */
:root {
  --color-background: #000000;
  --color-foreground: #ffffff;
  --color-surface: #1e1e1e;
  --color-accent: #00ff00;
  --color-border: #00ff00;
  --color-link: #0000ee;
  --color-warning: #feff58;
  --color-error: #ff0000;
}

/* === COMPONENTS === */
:root {
  --ide-bg: #000000;
  --ide-sidebar-bg: #1e1e1e;
  --ide-text: #ffffff;
  --ide-border: #00ff00;
  --ide-font: Courier New, monospace;
  --win95-bg: #c0c0c0;
  --win95-text: #000000;
  --win95-title-bg-start: #000080;
  --win95-title-bg-end: #1084d0;
  --win95-shadow: inset -1px -1px #000, inset 1px 1px #fff, inset -2px -2px #808080, inset 2px 2px #dfdfdf;
  --win95-font: Times, 'Comic Sans MS', serif;
}

/* CRITICAL BASE STYLES */
body, html {
  background-color: var(--color-background) !important;
  color: var(--color-foreground) !important;
  margin: 0;
  padding: 0;
  height: 100vh;
  width: 100vw;
  font-family: var(--ide-font);
}
```

## 1. Brand Identity & Vibe
**"Living Y2K Datascape"**
The aesthetic is a deliberate collision of two eras. The application skeleton (navigation, terminal, sidebars) acts as a highly functional, brutalist IDE (inspired by Replit's CLI dark mode). Within this skeleton, the central canvas and data visualizations explode into a chaotic, nostalgic Y2K aesthetic (inspired by Cameron's World). The contrast between pitch-black utility and neon 90s maximalism defines the brand.

## 2. Core Colors
**The Skeleton (IDE/CLI):**
- `--color-bg-ide`: `#000000` (Pitch black for main terminal/panels)
- `--color-bg-sidebar`: `#1e1e1e` (Dark grey for navigation)
- `--color-text-primary`: `#ffffff` (High contrast white for main text)
- `--color-text-hacker`: `#00FF00` (Bright green for terminal output, raw inputs, and borders)
- `--color-border-hacker`: `#00FF00` (Harsh 1px bright green)

**The Anomaly (Y2K Elements):**
- `--color-y2k-blue`: `#0000ee` (Hyperlink blue)
- `--color-y2k-yellow`: `#feff58` (Warning/Highlight yellow)
- `--color-y2k-red`: `#ff0000` (Error/Critical red)
- `--color-y2k-window-bg`: `#c0c0c0` (Windows 95 light grey)
- `--color-y2k-titlebar-start`: `#000080` (Deep blue gradient start)
- `--color-y2k-titlebar-end`: `#1084d0` (Deep blue gradient end)

## 3. Typography
- **Monospace (Global Skeleton & Hacker Panels):** `Courier New, 'Calculator', monospace`. Used strictly for all terminals, property panels, and inputs.
- **Sans-Serif (Standard UI):** `-apple-system, sans-serif`. Used sparingly for modern breadcrumbs or structural menus.
- **Y2K Display (Nodes & Canvas):** `Times, Comic Sans MS, serif`. Allowed strictly inside the Y2K anomaly nodes and warning modals.

## 4. Spatial System & Spacing
A rigid, dense spacing scale for the IDE, combined with chaotic absolute positioning for the canvas.
- `--spacing-xs`: `3px`
- `--spacing-sm`: `8px`
- `--spacing-md`: `16px`
- `--spacing-lg`: `24px`
- `--spacing-xl`: `48px`

## 5. Elevation & Depth
**Modern SaaS drop shadows are STRICTLY FORBIDDEN.**
Depth is achieved exclusively through harsh inset/outset borders and high-contrast lines.
- **Windows 95 Node Elevation:** 
  `--shadow-win95-outset`: `inset -1px -1px #000, inset 1px 1px #fff, inset -2px -2px #808080, inset 2px 2px #dfdfdf`
- **Hacker Panel Depth:** Flat. Zero shadow. Delineated only by `#00FF00` borders.

## 6. Borders & Radii
- **Radii:** `0px`. Absolutely no rounded corners anywhere in the application. Everything is 90-degree orthogonal.
- **Borders (Skeleton):** `1px solid #1e1e1e` or `1px solid #00FF00`
- **Borders (Connections):** `2px dashed #00FF00` (Primary route), `3px dashed #ff0000` (Fallback route).

## 7. Component Anatomy
- **Windows 95 Node:** 
  - *Title bar:* Deep blue gradient, white bold text, 3D `[X]` button right-aligned.
  - *Body:* `#c0c0c0` background, inset borders, embedding 16-bit pixel avatars.
- **Hacker Input:**
  - *Style:* No standard input boxes. Uses `[ ____________ ]` wrappers.
  - *Font:* `#00FF00` monospace.
- **HITL Modal (Action Guard):**
  - *Overlay:* 80% opacity black `#000000cc`.
  - *Container:* Massive red `#ff0000` box with heavy black borders.
  - *Typography:* Oversized, aliased, pixelated text.

## 8. Motion & States
- **Routing Lines:** Linear, infinite CSS animations marching along orthogonal SVG paths (e.g., green blocks moving).
- **Fallback Warnings:** Rapid pulsing (strobe effect) between red and yellow.
- **Background Parallax:** Layered scrolling of starry backgrounds and rainbow dividers.

## 9. Accessibility & Constraints
- **Constraint 1:** The layout must be built with CSS Grid/Flexbox for resizable panels.
- **Constraint 2:** No smooth bezier curves for routing lines; only rigid orthogonal paths.
- **Constraint 3:** Maintain absolute extreme contrast in the Hacker Panel (pure black vs `#00FF00`).