# Design Language: Cameron's World

> Extracted from `https://www.cameronsworld.net/` on May 12, 2026
> 2640 elements analyzed

This document describes the complete design language of the website. It is structured for AI/LLM consumption — use it to faithfully recreate the visual design in any framework.

## Color Palette

### Primary Colors

| Role | Hex | RGB | HSL | Usage Count |
|------|-----|-----|-----|-------------|
| Primary | `#0000ee` | rgb(0, 0, 238) | hsl(240, 100%, 47%) | 512 |
| Secondary | `#feff58` | rgb(254, 255, 88) | hsl(60, 100%, 67%) | 112 |
| Accent | `#ff0000` | rgb(255, 0, 0) | hsl(0, 100%, 50%) | 38 |

### Neutral Colors

| Hex | HSL | Usage Count |
|-----|-----|-------------|
| `#000000` | hsl(0, 0%, 0%) | 3709 |
| `#ffffff` | hsl(0, 0%, 100%) | 338 |
| `#808080` | hsl(0, 0%, 50%) | 24 |
| `#a0a0a0` | hsl(0, 0%, 63%) | 16 |
| `#c0c0c0` | hsl(0, 0%, 75%) | 13 |
| `#323232` | hsl(0, 0%, 20%) | 7 |
| `#cccccc` | hsl(0, 0%, 80%) | 7 |
| `#6d6d6d` | hsl(0, 0%, 43%) | 6 |
| `#dfdfdf` | hsl(0, 0%, 87%) | 4 |
| `#777777` | hsl(0, 0%, 47%) | 3 |
| `#f0f4fe` | hsl(223, 88%, 97%) | 3 |
| `#171717` | hsl(0, 0%, 9%) | 2 |

### Background Colors

Used on large-area elements: `#000000`, `#0c030b`, `#11041f`, `#18002f`, `#16091f`, `#34011f`, `#c91d21`, `#fd8124`, `#0868f2`, `#5eaffc`, `#d1d6fe`, `#e4ebff`, `#f0f4fe`, `#f1f1f1`, `#ffffff`, `#f9f7fa`, `#bdbdbd`, `#888888`, `#a8a8a8`, `#171717`, `#111622`, `#040319`, `#090245`, `#0f9749`, `#0000b5`, `#cccccc`, `#482fa9`, `#919ade`, `#dadadc`, `#9818c8`, `#3a0a64`, `#9d4b2c`, `#771e2f`, `#905821`, `#03030d`, `#131901`, `#172a0f`, `#164509`, `#91b236`, `#f1f493`, `#ffc89e`, `#ffcccc`, `#200c09`, `#ae7509`, `#d09e29`, `#cd2800`

### Text Colors

Text color palette: `#000000`, `#ffffff`, `#0000ee`, `#ffff00`, `#ff6699`, `#54e6e4`, `#fffd37`, `#676bfb`, `#48c42c`, `#9f97fa`

### Full Color Inventory

| Hex | Contexts | Count |
|-----|----------|-------|
| `#000000` | text, background, border | 3709 |
| `#0000ee` | text, border | 512 |
| `#ffffff` | text, border, background | 338 |
| `#feff58` | text, border | 112 |
| `#00dcff` | text, border | 58 |
| `#51f7ff` | border, text | 51 |
| `#faca31` | text, border | 44 |
| `#fec36c` | text, border | 42 |
| `#ffff00` | text, border | 41 |
| `#ff0000` | text, border, background | 38 |
| `#808080` | border, background | 24 |
| `#fffd37` | text, border | 24 |
| `#ffee35` | text, border | 24 |
| `#fffece` | background, text, border | 23 |
| `#9f97fa` | text, border, background | 22 |
| `#a0a0a0` | border, background, text | 16 |
| `#6ffcf5` | text, border | 15 |
| `#f9de00` | text, border | 15 |
| `#c0c0c0` | border, background | 13 |
| `#ff6699` | text, border | 12 |
| `#00ffff` | text, border | 12 |
| `#1872f7` | text, border | 12 |
| `#54e6e4` | text, border | 10 |
| `#676bfb` | text, border | 10 |
| `#48c42c` | text, border | 10 |
| `#0000ff` | text, border | 10 |
| `#fffd7a` | text, border | 10 |
| `#fdd37d` | text, border | 10 |
| `#fd5a63` | background, text, border | 8 |
| `#8080ff` | text, border | 8 |

## Typography

### Font Families

- **sans-serif** — used for all (2186 elements)
- **Times** — used for all (275 elements)
- **Georgia** — used for body (58 elements)
- **Arial** — used for body (48 elements)
- **Comic Sans MS** — used for body (30 elements)
- **GT-Cinetype-Regular** — used for all (29 elements)
- **Courier New** — used for body (10 elements)
- **georgia** — used for body (3 elements)
- **Calculator** — used for body (1 elements)

### Type Scale

| Size (px) | Size (rem) | Weight | Line Height | Letter Spacing | Used On |
|-----------|------------|--------|-------------|----------------|---------|
| 98.4px | 6.15rem | 400 | 98.4px | normal | h1 |
| 55px | 3.4375rem | 400 | 72px | normal | div |
| 46px | 2.875rem | 700 | 35px | normal | strong |
| 40px | 2.5rem | 700 | 39px | normal | div, a, br |
| 39px | 2.4375rem | 700 | 28px | normal | strong, div |
| 37px | 2.3125rem | 700 | normal | normal | strong |
| 36px | 2.25rem | 700 | 36px | normal | div, br |
| 35px | 2.1875rem | 700 | normal | normal | div, em, a |
| 30px | 1.875rem | 700 | normal | normal | h3, em, div, p |
| 28px | 1.75rem | 400 | 28px | normal | em, div |
| 27px | 1.6875rem | 700 | 27px | normal | div, br |
| 26px | 1.625rem | 700 | normal | normal | p |
| 25px | 1.5625rem | 400 | normal | normal | div, p, br, a |
| 24px | 1.5rem | 700 | normal | normal | input, h2, div |
| 22px | 1.375rem | 400 | normal | normal | div, br, h4, em |

### Heading Scale

```css
h1 { font-size: 98.4px; font-weight: 400; line-height: 98.4px; }
h3 { font-size: 30px; font-weight: 700; line-height: normal; }
h2 { font-size: 24px; font-weight: 700; line-height: normal; }
h4 { font-size: 22px; font-weight: 400; line-height: normal; }
h5 { font-size: 15px; font-weight: 700; line-height: 22px; }
```

### Body Text

```css
body { font-size: 16px; font-weight: 400; line-height: normal; }
```

### Font Weights in Use

`400` (2510x), `700` (130x)

## Spacing

| Token | Value | Rem |
|-------|-------|-----|
| spacing-1 | 1px | 0.0625rem |
| spacing-23 | 23px | 1.4375rem |
| spacing-45 | 45px | 2.8125rem |
| spacing-48 | 48px | 3rem |
| spacing-57 | 57px | 3.5625rem |
| spacing-60 | 60px | 3.75rem |
| spacing-65 | 65px | 4.0625rem |
| spacing-69 | 69px | 4.3125rem |
| spacing-80 | 80px | 5rem |
| spacing-96 | 96px | 6rem |
| spacing-100 | 100px | 6.25rem |
| spacing-110 | 110px | 6.875rem |
| spacing-115 | 115px | 7.1875rem |
| spacing-120 | 120px | 7.5rem |
| spacing-128 | 128px | 8rem |
| spacing-150 | 150px | 9.375rem |
| spacing-159 | 159px | 9.9375rem |
| spacing-170 | 170px | 10.625rem |
| spacing-187 | 187px | 11.6875rem |
| spacing-211 | 211px | 13.1875rem |

## Box Shadows

**sm (inset)** — blur: 0px
```css
box-shadow: rgb(0, 0, 0) 0px 0px 0px 1px inset;
```

**sm (inset)** — blur: 0px
```css
box-shadow: rgb(150, 150, 150) 0px 0px 0px 1px inset;
```

**sm** — blur: 0px
```css
box-shadow: rgba(0, 0, 0, 0.75) 0px 0px 0px 1px;
```

**sm (inset)** — blur: 0px
```css
box-shadow: rgb(192, 120, 80) 0px 0px 0px 1px inset;
```

**md (inset)** — blur: 10px
```css
box-shadow: rgba(75, 94, 120, 0.8) 0px 0px 10px 0px inset;
```

**md (inset)** — blur: 10px
```css
box-shadow: rgba(75, 94, 120, 0.5) 0px 0px 10px 0px inset;
```

**xl** — blur: 30px
```css
box-shadow: rgba(0, 0, 0, 0.5) 0px 5px 30px -9px;
```

## CSS Custom Properties

### Semantic

```css
success: [object Object];
warning: [object Object];
error: [object Object];
info: [object Object];
```

## Breakpoints

| Name | Value | Type |
|------|-------|------|
| sm | 600px | max-width |
| md | 760px | max-width |
| 880px | 880px | max-width |
| 900px | 900px | max-width |
| 940px | 940px | max-width |
| lg | 960px | max-width |
| lg | 1000px | max-width |
| lg | 1030px | max-width |
| lg | 1050px | max-width |
| 1100px | 1100px | max-width |
| 1110px | 1110px | max-width |
| 1150px | 1150px | max-width |
| 1180px | 1180px | max-width |
| 1200px | 1200px | max-width |
| 1215px | 1215px | max-width |
| xl | 1250px | max-width |
| xl | 1280px | max-width |
| xl | 1300px | max-width |
| xl | 1320px | max-width |
| 1350px | 1350px | max-width |
| 1370px | 1370px | max-width |
| 1400px | 1400px | max-width |
| 1420px | 1420px | max-width |
| 1430px | 1430px | max-width |
| 1440px | 1440px | max-width |
| 1450px | 1450px | max-width |
| 2xl | 1500px | max-width |
| 2xl | 1530px | max-width |
| 2xl | 1550px | max-width |
| 2xl | 1560px | max-width |
| 2xl | 1580px | max-width |
| 2xl | 1600px | max-width |
| 1614px | 1614px | max-width |
| 1650px | 1650px | max-width |
| 1670px | 1670px | max-width |
| 1680px | 1680px | max-width |
| 1710px | 1710px | max-width |
| 1720px | 1720px | max-width |
| 1730px | 1730px | max-width |
| 1750px | 1750px | max-width |
| 1760px | 1760px | max-width |
| 1820px | 1820px | max-width |
| 1830px | 1830px | max-width |
| 1850px | 1850px | max-width |
| 1880px | 1880px | max-width |
| 1920px | 1920px | max-width |
| 2000px | 2000px | max-width |
| 2070px | 2070px | max-width |
| 2250px | 2250px | max-width |

## Transitions & Animations

### Common Transitions

```css
transition: all;
```

### Keyframe Animations

**scrolling-bg-9-10**
```css
@keyframes scrolling-bg-9-10 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(-960px); }
}
```

**scrolling-bg-9-16**
```css
@keyframes scrolling-bg-9-16 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(-50px); }
}
```

**scrolling-bg-9-18**
```css
@keyframes scrolling-bg-9-18 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(-558px); }
}
```

**scrolling-bg-9-20**
```css
@keyframes scrolling-bg-9-20 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(-354px); }
}
```

**scrolling-bg-9-22**
```css
@keyframes scrolling-bg-9-22 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(-40px); }
}
```

**scrolling-bg-9-11**
```css
@keyframes scrolling-bg-9-11 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(94px); }
}
```

**scrolling-bg-9-12**
```css
@keyframes scrolling-bg-9-12 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(530px); }
}
```

**scrolling-bg-9-17**
```css
@keyframes scrolling-bg-9-17 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(410px); }
}
```

**scrolling-bg-9-19**
```css
@keyframes scrolling-bg-9-19 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(226px); }
}
```

**scrolling-bg-9-21**
```css
@keyframes scrolling-bg-9-21 {
  0% { transform: translateX(0px); }
  100% { transform: translateX(88px); }
}
```

## Component Patterns

Detected UI component patterns and their most common styles:

### Buttons (3 instances)

```css
.button {
  background-color: rgb(195, 195, 195);
  color: rgb(0, 0, 0);
  font-size: 13px;
  font-weight: 400;
  padding-top: 0px;
  padding-right: 0px;
  border-radius: 0px;
}
```

### Inputs (2 instances)

```css
.input {
  color: rgb(75, 254, 0);
  border-color: rgb(75, 254, 0);
  border-radius: 0px;
  font-size: 24px;
  padding-top: 1px;
  padding-right: 2px;
}
```

### Links (388 instances)

```css
.link {
  color: rgb(0, 0, 238);
  font-size: 16px;
  font-weight: 400;
}
```

### Navigation (1 instances)

```css
.navigatio {
  color: rgb(0, 0, 0);
  padding-top: 0px;
  padding-bottom: 0px;
  padding-left: 17px;
  padding-right: 0px;
  position: absolute;
}
```

### Footer (10 instances)

```css
.foote {
  color: rgb(255, 255, 255);
  padding-top: 0px;
  padding-bottom: 0px;
  font-size: 11.48px;
}
```

### Modals (9 instances)

```css
.modal {
  background-color: rgb(192, 192, 192);
  border-radius: 0px;
  box-shadow: rgba(0, 0, 0, 0.5) 0px 5px 30px -9px;
  padding-top: 0px;
  padding-right: 0px;
}
```

### Tables (4 instances)

```css
.table {
  border-color: rgb(81, 247, 255);
  background-color: rgba(255, 255, 255, 0.5);
  cell-style: [object Object];
}
```

## Component Clusters

Reusable component instances grouped by DOM structure and style similarity:

### Input — 2 instances, 2 variants

**Variant 1** (1 instance)

```css
  background: rgba(0, 0, 0, 0);
  color: rgb(75, 254, 0);
  padding: 1px 2px 1px 2px;
  border-radius: 0px;
  border: 0px none rgb(75, 254, 0);
  font-size: 24px;
  font-weight: 700;
```

**Variant 2** (1 instance)

```css
  background: rgba(0, 0, 0, 0);
  color: rgb(0, 0, 0);
  padding: 0px 0px 0px 10px;
  border-radius: 0px;
  border: 0px none rgb(118, 118, 118);
  font-size: 15px;
  font-weight: 400;
```

### Button — 1 instance, 1 variant

**Variant 1** (1 instance)

```css
  background: rgba(0, 0, 0, 0);
  color: rgb(0, 0, 0);
  padding: 0px 0px 0px 0px;
  border-radius: 0px;
  border: 0px none rgb(0, 0, 0);
  font-size: 16px;
  font-weight: 400;
```

### Button — 2 instances, 1 variant

**Variant 1** (2 instances)

```css
  background: rgb(195, 195, 195);
  color: rgb(0, 0, 0);
  padding: 0px 0px 0px 0px;
  border-radius: 0px;
  border: 5px solid rgb(255, 255, 255) rgb(149, 149, 149) rgb(149, 149, 149) rgb(255, 255, 255);
  font-size: 13px;
  font-weight: 400;
```

## Layout System

**0 grid containers** and **1 flex containers** detected.

### Container Widths

| Max Width | Padding |
|-----------|---------|
| 1170px | 0px |
| 1400px | 0px |
| 1800px | 0px |
| 1900px | 0px |
| 1500px | 0px |
| 1450px | 0px |

### Flex Patterns

| Direction/Wrap | Count |
|----------------|-------|
| row/nowrap | 1x |

## Accessibility (WCAG 2.1)

**Overall Score: 88%** — 15 passing, 2 failing color pairs

### Failing Color Pairs

| Foreground | Background | Ratio | Level | Used On |
|------------|------------|-------|-------|---------|
| `#ffffff` | `#ff3366` | 3.55:1 | FAIL | em (2x) |

### Passing Color Pairs

| Foreground | Background | Ratio | Level |
|------------|------------|-------|-------|
| `#000000` | `#ffffff` | 21:1 | AAA |
| `#000000` | `#c3c3c3` | 11.91:1 | AAA |

## Design System Score

**Overall: 61/100 (Grade: D)**

| Category | Score |
|----------|-------|
| Color Discipline | 35/100 |
| Typography Consistency | 40/100 |
| Spacing System | 55/100 |
| Shadow Consistency | 90/100 |
| Border Radius Consistency | 100/100 |
| Accessibility | 88/100 |
| CSS Tokenization | 50/100 |

**Strengths:** Clean elevation system, Consistent border radii

**Issues:**
- 136 unique colors detected — consider consolidating to a tighter palette
- 9 font families — consider limiting to 2 (heading + body)
- 30 distinct font sizes — consider a tighter type scale
- No consistent spacing base unit detected — values appear arbitrary
- 2 WCAG contrast failures
- 61% of CSS is unused — consider purging
- 8815 duplicate CSS declarations

## Z-Index Map

**54 unique z-index values** across 3 layers.

| Layer | Range | Elements |
|-------|-------|----------|
| dropdown | 100,999 | div.t.o.p.-.b.a.r, div.t.o.p.-.b.a.r, div.t.o.p.-.b.a.r |
| sticky | 10,99 | div.p.a.g.e, div.f.r.a.m.e.-.r.i.g.h.t, div.f.r.a.m.e.-.r.i.g.h.t |
| base | 1,9 | div.b.g.-.o.v.e.r.l.a.y. .j.s.-.c.l.o.s.e.-.m.o.d.a.l, div.f.r.a.m.e. .i.d.-.1, div.f.r.a.m.e. .i.d.-.4 |

## Font Files

| Family | Source | Weights | Styles |
|--------|--------|---------|--------|
| Comic Neue | self-hosted | 700 | normal |
| Calculator | self-hosted | 700 | normal |
| GT-Cinetype-Regular | self-hosted | 400 | normal |
| GT-Cinetype-Light | self-hosted | 400 | normal |

## Motion Language

**Feel:** mixed · **Scroll-linked:** yes

### Keyframes In Use

| name | kind | properties | uses |
|---|---|---|---|
| `scrolling-bg-9-10` | slide-x | transform | 1 |
| `scrolling-bg-9-16` | slide-x | transform | 1 |
| `scrolling-bg-9-18` | slide-x | transform | 1 |
| `scrolling-bg-9-20` | slide-x | transform | 1 |
| `scrolling-bg-9-22` | slide-x | transform | 1 |
| `scrolling-bg-9-11` | slide-x | transform | 1 |
| `scrolling-bg-9-12` | slide-x | transform | 1 |
| `scrolling-bg-9-17` | slide-x | transform | 1 |
| `scrolling-bg-9-19` | slide-x | transform | 1 |
| `scrolling-bg-9-21` | slide-x | transform | 1 |
| `scrolling-bg-9-23` | slide-x | transform | 1 |
| `scrolling-bg-10-2` | slide-x | transform | 1 |
| `scrolling-bg-10-3` | slide-x | transform | 1 |
| `ani-float-right` | custom | left | 11 |
| `scrolling-bg-rainbow` | slide-x | transform | 1 |

## Component Anatomy

### button — 3 instances

**Slots:** label

### input — 2 instances


## Brand Voice

**Tone:** neutral · **Pronoun:** third-person · **Headings:** unknown (tight)

### Top CTA Verbs

- **entrance** (2)

### Button Copy Patterns

- "entrance
for ms ie4" (1×)
- "entrance
for netscape 4" (1×)

## Page Intent

**Type:** `landing` (confidence 0.45)
**Description:** 🌍 A web-collage of text and images excavated from the buried neighbourhoods of GeoCities.

## Material Language

**Label:** `flat` (confidence 0)

| Metric | Value |
|--------|-------|
| Avg saturation | 0.642 |
| Shadow profile | soft |
| Avg shadow blur | 0px |
| Max radius | 0px |
| backdrop-filter in use | no |
| Gradients | 0 |

## Component Screenshots

5 retina crops written to `screenshots/`. Index: `*-screenshots.json`.

| Cluster | Variant | Size (px) | File |
|---------|---------|-----------|------|
| input--default | 0 | 291 × 27 | `screenshots/input-default-0.png` |
| input--default | 1 | 296 × 28 | `screenshots/input-default-1.png` |
| button--default | 0 | 636 × 42 | `screenshots/button-default-0.png` |
| button--default | 1 | 125 × 53 | `screenshots/button-default-1.png` |
| button--default | 2 | 125 × 53 | `screenshots/button-default-2.png` |

Full-page: `screenshots/full-page.png`

## Quick Start

To recreate this design in a new project:

1. **Install fonts:** Add `sans-serif` from Google Fonts or your font provider
2. **Import CSS variables:** Copy `variables.css` into your project
3. **Tailwind users:** Use the generated `tailwind.config.js` to extend your theme
4. **Design tokens:** Import `design-tokens.json` for tooling integration
