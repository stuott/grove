# Grove — Claude Code Restyling Handoff

This document is a complete brief for restyling an existing budget application to the Grove visual identity. Read it top to bottom before touching any code. Every decision here is intentional — follow it closely.

---

## What Grove is

Grove is a personal finance app focused on a holistic view of accounts, debts, and future projections. The brand is warm, grounded, and quietly powerful. It should feel like a well-tended space — not a bank dashboard, not a spreadsheet, not a startup SaaS product.

**The single most important rule:** Grove never uses alarm aesthetics. No red for negative numbers. No harsh contrasts. Even bad financial news is delivered calmly.

---

## 1. Fonts

Install both fonts from Google Fonts. Add this to the `<head>` of your HTML, or the top of your global CSS entry point:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500&family=DM+Sans:wght@300;400;500&display=swap"
  rel="stylesheet"
/>
```

| Role                                            | Font             | Weight |
| ----------------------------------------------- | ---------------- | ------ |
| Headlines, display text                         | Playfair Display | 400    |
| Financial figures (balances, totals, net worth) | Playfair Display | 400    |
| App name / wordmark                             | Playfair Display | 400    |
| Navigation, labels, buttons                     | DM Sans          | 500    |
| Body text, descriptions                         | DM Sans          | 400    |
| Captions, metadata, secondary text              | DM Sans          | 300    |

**Never use system fonts, Inter, or Roboto.** If a font fails to load, the fallback chain is `Georgia, serif` for Playfair and `system-ui, sans-serif` for DM Sans.

---

## 2. Color system

Define the full palette as CSS custom properties on `:root`. Every color in the application must reference one of these variables — no hardcoded hex values anywhere in the codebase.

```css
:root {
  --bark: #2c2318; /* primary text, dark backgrounds */
  --moss: #3d5a3e; /* primary actions, active states */
  --sage: #6b8f6c; /* secondary data, positive deltas */
  --fern: #9ab89b; /* tertiary data, chart fills */
  --mist: #d4e6d5; /* borders, dividers, chart gridlines */
  --cream: #f5f0e8; /* page background */
  --stone: #8c7b6b; /* secondary text, labels */
  --amber: #c4882a; /* negative deltas, warnings */
  --warm-white: #fdfaf5; /* card backgrounds */
}
```

### Color usage rules

- **Backgrounds:** Page background is `--cream`. Card backgrounds are `--warm-white`. Sidebar (if present) is `--bark`.
- **Text:** Primary text is `--bark`. Secondary/label text is `--stone`. Text on dark backgrounds (`--bark` surfaces) is `--cream`.
- **Actions:** Primary buttons use `--moss` fill with `--cream` text. Hover state is `--moss` at 85% opacity. No other button colors.
- **Financial deltas:** Positive change uses `--sage`. Negative change uses `--amber`. Never use red (`#ff0000` or similar) anywhere in the application.
- **Borders:** All card and input borders use `--mist` at 1px. No shadow-based separation — borders only.
- **Charts:** Primary series in `--moss`, secondary in `--sage`, tertiary in `--fern`. Gridlines in `--mist`.

### Dark mode

Define a `@media (prefers-color-scheme: dark)` block that overrides the palette:

```css
@media (prefers-color-scheme: dark) {
  :root {
    --bark: #f5f0e8;
    --cream: #1a1710;
    --warm-white: #211e19;
    --stone: #9ab89b;
    --mist: #2e3a2f;
  }
}
```

`--moss`, `--sage`, `--fern`, and `--amber` remain the same in dark mode.

---

## 3. Layout & shell

### Page structure

```
┌─────────────────────────────────────────────────┐
│  Sidebar (--bark bg)  │  Main content (--cream)  │
│                       │                          │
│  [logo]               │  [page header]           │
│  [nav items]          │  [content cards]         │
│                       │                          │
└─────────────────────────────────────────────────┘
```

- Sidebar background: `--bark`
- Sidebar text and icons: `--cream` at 70% opacity for inactive items, 100% for active
- Active nav item: `--moss` left border (3px) with `--cream` text at 100%
- Main content background: `--cream`
- Max content width: `860px`, centered

### Cards

All content cards use this base style:

```css
.card {
  background: var(--warm-white);
  border: 1px solid var(--mist);
  border-radius: 14px;
  padding: 1.5rem;
}
```

No box shadows. No elevation system. Separation is achieved through the border and the background contrast between `--cream` (page) and `--warm-white` (card).

---

## 4. Financial figures

This is the most important typographic rule in the system. Every monetary value — account balances, net worth totals, debt amounts, projected figures — must be set in Playfair Display.

```css
.financial-figure {
  font-family: "Playfair Display", Georgia, serif;
  font-weight: 400;
  letter-spacing: -0.01em;
  color: var(--bark);
}
```

Size scale for figures:

| Context                         | Font size           |
| ------------------------------- | ------------------- |
| Net worth hero (main dashboard) | 42px                |
| Account balance (account card)  | 28px                |
| Debt total                      | 24px                |
| Summary / forecast figure       | 20px                |
| Inline figure within text       | inherit (body size) |

### Delta indicators

Positive and negative changes are shown as small labels next to figures. No icons, no arrows — just a sign and a color:

```css
.delta-positive {
  color: var(--sage);
  font-size: 13px;
  font-weight: 400;
}
.delta-negative {
  color: var(--amber);
  font-size: 13px;
  font-weight: 400;
}
```

Example output: `$142,840` followed by `+$1,240 this month` in `--sage`.

---

## 5. Count-up animation

On initial page load, all monetary figures animate from `0` to their real value. This makes the dashboard feel alive and draws attention to the data. Implement it with `requestAnimationFrame`:

```javascript
function countUp(element, targetValue, duration = 800) {
  const start = performance.now();
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  function update(currentTime) {
    const elapsed = currentTime - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
    const current = Math.round(eased * targetValue);
    element.textContent = formatter.format(current);
    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}
```

Apply to all elements with a `data-value` attribute on DOMContentLoaded:

```javascript
document.querySelectorAll("[data-value]").forEach((el) => {
  countUp(el, parseFloat(el.dataset.value));
});
```

In your HTML, render figures like: `<span class="financial-figure" data-value="142840">$142,840</span>`

Respect `prefers-reduced-motion` — skip the animation if the user has requested it:

```javascript
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
```

---

## 6. Charts

Restyle all existing charts to use the Grove palette. The specific implementation depends on your chart library, but the color and style rules are library-agnostic.

### Colors

Replace any existing chart color arrays with:

```javascript
const GROVE_CHART_COLORS = [
  "#3D5A3E",
  "#6B8F6C",
  "#9AB89B",
  "#C4882A",
  "#D4E6D5",
];
```

### Style rules

- Grid lines: `--mist` (`#D4E6D5`), 1px, dashed
- Axis labels: `--stone` (`#8C7B6B`), DM Sans 300, 12px
- Tooltips: `--bark` background, `--cream` text, 8px border radius, no shadow
- Bar radius: 6px on top corners (not full pill)
- No chart borders or outer containers — the card border is sufficient
- No legend icons with colored squares — use text labels only, colored with the corresponding chart color

### Net worth trend line

The primary forecast/trend line uses `--moss` (`#3D5A3E`) at 2px stroke weight with no fill beneath it. If your library supports it, add a subtle gradient fill below the line using `--moss` at 8% opacity fading to transparent.

---

## 7. Navigation

Tab or sidebar navigation items follow this pattern:

```css
.nav-item {
  font-family: "DM Sans", sans-serif;
  font-weight: 500;
  font-size: 14px;
  color: var(--cream);
  opacity: 0.6;
  padding: 10px 16px;
  border-radius: 8px;
  transition:
    opacity 200ms ease,
    background 200ms ease;
}

.nav-item:hover {
  opacity: 0.85;
  background: rgba(255, 255, 255, 0.06);
}

.nav-item.active {
  opacity: 1;
  border-left: 3px solid var(--moss);
  padding-left: 13px; /* compensate for border */
}
```

Tab navigation (if used instead of sidebar) replaces `border-left` with `border-bottom: 2px solid var(--moss)`.

---

## 8. Transitions & motion

All interactive state changes use a consistent easing curve. Add this to your global CSS:

```css
* {
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}
```

Transition durations by context:

| Interaction                        | Duration |
| ---------------------------------- | -------- |
| Hover states (opacity, background) | 160ms    |
| Active/focus states                | 120ms    |
| Panel or section entrance          | 280ms    |
| Chart data updates                 | 400ms    |
| Count-up animations                | 800ms    |

No bounce, spring, or overshoot animations. Grove moves deliberately, not playfully.

---

## 9. What not to change

The restyling covers visual presentation only. Do not alter:

- Data models or state management
- API calls or data fetching logic
- Routing structure
- Core calculation logic (forecasting, net worth computation)
- Authentication flows

If you encounter a UI pattern not covered in this document, default to: `--warm-white` card, `--mist` border, `--bark` text, DM Sans body, Playfair Display for any number.

---

## 10. Acceptance checklist

Before marking the restyle complete, verify each of the following:

- [ ] Both fonts load correctly (Playfair Display and DM Sans visible on screen)
- [ ] All 9 CSS variables defined on `:root`; no hardcoded hex values remain
- [ ] Page background is `--cream`, card backgrounds are `--warm-white`
- [ ] All monetary figures render in Playfair Display
- [ ] Positive deltas are `--sage`, negative deltas are `--amber` — no red anywhere
- [ ] Count-up animation fires on page load; skipped when `prefers-reduced-motion` is set
- [ ] Charts use the Grove color array and have no outer borders
- [ ] Sidebar (if present) is `--bark` with `--cream` text
- [ ] Dark mode overrides defined and working
- [ ] All transitions use the specified durations and easing curve

---

_Grove brand identity — internal handoff document_
