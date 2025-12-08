# THEME.md — VWO Design System Theme for Signal AI

This theme is optimized for a short hackathon demo — high contrast,
high clarity, visually aligned with modern analytics tools.

This file defines the visual language for Signal AI.
All UI work (humans + AI agents) MUST follow this theme.

---

## 1. Design Philosophy

- High-contrast, professional SaaS look.
- Deep **“Cosmic Purple”** for immersive hero sections.
- Clean **light blue-grey** surfaces for content (pricing, features, dashboard).
- Primary action color is a vibrant **Magenta Pink**.
- Feels related to the VWO marketing site without being an exact clone.

---

## 2. Color Palette (Design Tokens)

### 2.1 Brand Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-brand-primary` | `#bf0462` | Magenta Pink – primary CTAs, highlights |
| `--color-brand-secondary` | `#26134d` | Deep Purple – heroes, header, footer |
| `--color-brand-accent` | `#0b76d8` | Vivid Blue – links, secondary accents |
| `--color-brand-dark` | `#110d25` | Midnight – darker purple, gradients, deep backgrounds |

### 2.2 Functional Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-success` | `#089d52` | Success, positive metrics, “good news” badges |
| `--color-warning` | `#df8800` | Warnings, attention, secondary highlights |
| `--color-bg-light` | `#f4f8fd` | Main page background for content sections |
| `--color-bg-white` | `#ffffff` | Card backgrounds, neutral surfaces |

### 2.3 Text Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--text-main` | `#1c304b` | Primary headings on light backgrounds |
| `--text-body` | `#2b3945` | Standard body text |
| `--text-muted` | `#6e7680` | Subtitles, hints, helper text |
| `--text-inverse` | `#ffffff` | Text on dark/hero backgrounds |

---

## 3. Typography

**Font family (system stack):**

```text
-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif

Scale:
| Token         | Value  | Usage               |
| ------------- | ------ | ------------------- |
| `--font-base` | `14px` | Body text           |
| `--font-lg`   | `18px` | Subheadings / Intro |
| `--font-xl`   | `24px` | Card titles         |
| `--font-2xl`  | `36px` | Section headings    |
| `--font-3xl`  | `48px` | Hero titles         |
Headings: tighter line-height (~1.15), bold or semi-bold.

4. Implementation (CSS Variables)
These variables should live in your global CSS (e.g. globals.css or app.css):
:root {
  /* --- Brand Core --- */
  --color-primary: #bf0462;       /* VWO Pink */
  --color-primary-hover: #e20072; /* Hover state */
  --color-secondary: #26134d;     /* Deep Cosmic Purple */
  --color-secondary-dark: #110d25;

  /* --- Accents --- */
  --color-blue: #0b76d8;
  --color-blue-dark: #1c304b;
  --color-green: #089d52;
  --color-yellow: #df8800;

  /* --- Backgrounds --- */
  --bg-white: #ffffff;
  --bg-light: #f4f8fd;
  --bg-dark: #26134d;

  /* --- Typography Colors --- */
  --text-primary: #1c304b;
  --text-body: #2b3945;
  --text-muted: #6e7680;
  --text-white: #ffffff;

  /* --- Font Settings --- */
  --font-family-base: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --line-height-base: 1.5;
  --line-height-heading: 1.15;

  /* --- Spacing & UI --- */
  --border-radius-sm: 4px;
  --border-radius-md: 8px;
  --shadow-card: 0 4px 16px rgba(31, 37, 50, 0.08);
  --shadow-deep: 0 4px 8px rgba(31, 37, 50, 0.22);

  /* --- Transitions --- */
  --transition-fast: 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}

Tailwind / shadcn mapping (for AI):

primary color → #bf0462 (Magenta Pink).

background → use --bg-light for page, --bg-white for cards.

foreground → use --text-body.

shadcn Button default variant should map to --color-primary with white text.


5. Component Guidelines
5.1 Buttons

Primary (Pink, like “Request Demo”):

Background: var(--color-primary)

Text: var(--text-white)

Border: none

Radius: var(--border-radius-sm)

Hover: background-color: var(--color-primary-hover)

Used for: main CTAs (“Analyze Call”, “Run Daily Signal”, “Schedule Demo”).

Secondary (Outline / Ghost):

Background: transparent

Text:

On dark hero: var(--text-white)

On light surfaces: var(--color-secondary)

Border: 1px solid rgba(255,255,255,0.5) on dark; subtle purple/grey on light

Hover: light background with dark text

In shadcn terms: map to variant="default" for primary, variant="outline" / variant="ghost" for secondary/tertiary.

5.2 Cards (Pricing / Feature / Insights)

Background: var(--bg-white) on a var(--bg-light) page.

Border: 1px solid #e1e1e1 (very subtle).

Shadow: var(--shadow-card).

Radius: var(--border-radius-md).

Title: --text-primary, bold, --font-xl or --font-2xl.

Action area: primary Pink button pinned to bottom of card where relevant.

Used for: Insight Receipt, Daily Signal theme cards, pricing-like sections.

5.3 Hero Section

Background: var(--color-secondary) or gradient from --color-secondary-dark to --color-secondary.

Text: var(--text-white), center-aligned.

Primary CTA: Pink button + secondary outline button.

Can use light charts / cards overlaid for “analytics” feel.

6. Example Styles (for reference only)

These examples are for humans; AI tools should use shadcn + Tailwind, not raw CSS classes.

<div class="card pricing-card">
  <h3 class="card-title">Growth</h3>
  <div class="price">
    <span class="currency">₹</span>38,281
    <span class="period">per month</span>
  </div>
  <p class="description">
    Choose Growth if you are a small business...
  </p>
  <button class="btn btn-primary">Schedule a Demo</button>
</div>

.btn {
  padding: 12px 24px;
  font-weight: 600;
  border-radius: var(--border-radius-sm);
  transition: var(--transition-fast);
  cursor: pointer;
  border: none;
}

.btn-primary {
  background-color: var(--color-primary);
  color: var(--text-white);
}

.btn-primary:hover {
  background-color: var(--color-primary-hover);
}

.card {
  background: var(--bg-white);
  padding: 32px;
  border-radius: var(--border-radius-md);
  box-shadow: var(--shadow-card);
  border: 1px solid #e1e1e1;
}

7. Rules for AI (Claude / Cursor)

Always read THEME.md before creating or updating UI.

Use shadcn/ui components (Button, Card, Badge, etc.) styled according to these tokens.

Do not introduce new random colors; derive everything from the tokens above.

Prefer light content surfaces (--bg-light + white cards) with dark hero sections using brand purple.

If a design choice conflicts with this file, THEME.md wins over any other suggestion.


---

If you want, next step I can:

- Give you a **tiny Tailwind config snippet** mapping `primary` to `#bf0462` and `background` to `#f4f8fd`, so everything aligns with this theme out of the box.
::contentReference[oaicite:0]{index=0}


### Tailwind + shadcn Usage Rules
- shadcn/ui components MUST be used for:
  - Buttons
  - Cards
  - Badges / Chips
  - Inputs / Textareas
- Tailwind classes should reference the theme colors using:
  - CSS variables (e.g. `bg-[var(--color-primary)]`)
  - or config-mapped Tailwind tokens if added later
- No raw HTML buttons or cards unless using shadcn wrappers
