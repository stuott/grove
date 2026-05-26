<img src="resources/grove-banner.svg" >

---

Grove is a personal finance tracker built as a Windows desktop app. Grove tracks monthly income, assets, and debt across multiple people, then projects net worth trends, calculates savings rates, and models time-to-financial-independence from your actual data.

---

## Features

### Dashboard

Snapshot of your most recent month — net worth, total income, and total assets — with a month-over-month delta. Three charts display historical trends: net worth over time (area), stacked income by person (bar), and assets vs. debt (area). Timeframe toggles: 6 months / 1 year / 2 years / all time.

### Forecast

Projects net worth forward using one of three models fitted to your historical data:

- **Linear** — ordinary least squares on asset growth
- **Exponential** — log-linear regression (requires all-positive asset history)
- **Moving average** — mean of month-over-month asset deltas

Controls: trend lookback (6 mo / 1 yr / 2 yr / all time) and forecast horizon (1 / 2 / 3 / 5 years). Uncertainty band widens with time. Debt projections use amortization math when a loan's interest rate and remaining term are provided in Accounts. Milestone calculator: enter a target net worth to see estimated time-to-reach and calendar date.

### Retirement (FI)

Financial independence calculator. Set a FI target (stored in `planSettings`); the page shows current progress as a percentage, remaining amount, estimated months/years remaining, and projected date — using the same forecast engine as Forecast. Supports the same model and lookback toggles.

### Accounts

Defines the template labels used across all data entry. Each person has three sections:

- **Income sources** — label-only list
- **Assets** — label-only list; individual assets can be flagged to exclude from savings rate calculation (the `%` toggle)
- **Debt** — label + optional interest rate (%) + months remaining; rate/period power the amortization in Forecast/FI

Shared has Assets and Debt only (no income). Templates are saved separately from month data. Import/export as JSON via native file dialog.

### People

Manage the user list. Each person has a display name, a color (chosen from an 8-color palette), and an auto-generated slug ID. At least one person must exist. "Shared" is always present and cannot be removed. Changes take effect across all pages after saving. People page is at `/people`.

### Data Entry (Bulk)

Spreadsheet-like grid: rows are account labels (from Accounts templates), columns are months. Navigate with arrow keys or Tab. Each cell shows a delta vs. the previous month in a muted sub-label. Months can be added/removed; the grid shows the 6 most recent by default. Saves automatically on navigation/unmount.

Supports importing `.xlsx` files in the expected format — download a template from the page. Import merges into existing data without clobbering months not in the import. Export from History handles full data backups.

### History

Table of all months sorted newest-first: income, assets, debt, net worth, month-over-month net worth change, and savings rate. Savings rate is `(ΔNetWorth − ΔExcludedAssets) / income × 100`. Months auto-archive after 6 months; can be manually toggled. Paginated (12 rows at a time). Full data export to `.xlsx`.

---

## Tech Stack

| Layer           | Technology                             |
| --------------- | -------------------------------------- |
| Desktop shell   | Electron 33                            |
| Build tool      | electron-vite 2                        |
| UI              | React 18 + React Router v6             |
| Styling         | Tailwind CSS v3 (custom design system) |
| Charts          | Recharts 2                             |
| Spreadsheet I/O | xlsx (SheetJS)                         |
| Icons           | Font Awesome 7 (free-solid)            |

---

## Project Structure

```
src/
  main/index.js          # Main process: IPC handlers, file I/O, window creation, migration
  preload/index.js       # contextBridge: exposes window.budget and window.windowControls
  renderer/
    index.html
    src/
      main.jsx           # React entry — wraps app in UsersProvider + HashRouter
      App.jsx            # Root layout: TitleBar + Sidebar + lazy-loaded routes
      index.css          # Global styles, CSS custom properties, font config
      context/
        UsersContext.jsx # Global user state; provides users, allPeople, addUser, removeUser, saveUsers
      components/
        TitleBar.jsx     # Custom frameless title bar with window controls
        Sidebar.jsx      # Nav sidebar with FontAwesome icons
        MonthPicker.jsx  # Shared month selector component
        AnimatedNumber.jsx
      pages/
        Dashboard.jsx
        Forecast.jsx
        FI.jsx
        Accounts.jsx
        People.jsx
        BulkEntry.jsx
        History.jsx
resources/
  grove-banner.svg       # README banner
out/                     # electron-vite build output (gitignored)
dist/                    # electron-builder installer output (gitignored)
```

---

## Data Model

All data is persisted to a single JSON file:

**Windows:** `%APPDATA%\Grove\budget-data.json`  
(Electron's `app.getPath('userData')`)

```json
{
  "users": [{ "id": "alice", "name": "Alice", "color": "#3D5A3E" }],
  "months": {
    "YYYY-MM": {
      "alice": {
        "income": [{ "label": "Salary", "amount": 5000 }],
        "assets": [{ "label": "Checking", "amount": 12000 }],
        "debt": [{ "label": "Car Loan", "amount": 8000 }]
      },
      "shared": { "income": [], "assets": [], "debt": [] }
    }
  },
  "archived": { "2024-06": true },
  "templates": {
    "alice": {
      "income": ["Salary"],
      "assets": ["Checking"],
      "debt": [{ "label": "Car Loan", "rate": 5.9, "period": 48 }]
    },
    "shared": { "income": [], "assets": [], "debt": [] },
    "excludeFromSavingsRate": { "alice": ["401k"] }
  },
  "scenarios": [],
  "planSettings": { "fiTarget": 1000000 }
}
```

**Key invariants:**

- `users` — array of `{ id, name, color }`. `id` is a lowercase slug used as the key in month/template data.
- `shared` is a built-in entity — never in `users`, always appended when iterating people.
- Debt items are objects `{ label, rate, period }` where `rate` is annual % and `period` is months remaining. Both are nullable.
- Months older than 6 months are auto-archived on load (non-destructive — data stays, `_archived: true` is added to the month object in the response).
- `excludeFromSavingsRate` is a map of `{ [personId]: string[] }` stored inside `templates`.

---

## IPC API (`window.budget`)

Exposed via Electron's `contextBridge` in `src/preload/index.js`.

| Method                   | Description                                                |
| ------------------------ | ---------------------------------------------------------- |
| `getAllMonths()`         | All months; archived ones have `_archived: true`           |
| `getMonth(key)`          | Single month by `YYYY-MM` key                              |
| `saveMonth(key, data)`   | Persist one month                                          |
| `deleteMonth(key)`       | Remove a month entirely                                    |
| `setArchived(key, bool)` | Toggle archive state                                       |
| `getTemplates()`         | Load account templates (includes `excludeFromSavingsRate`) |
| `saveTemplates(t)`       | Persist templates                                          |
| `exportTemplates()`      | Opens save dialog → writes JSON                            |
| `importTemplates()`      | Opens open dialog → returns parsed JSON                    |
| `getUsers()`             | Returns `users` array                                      |
| `saveUsers(users)`       | Persists updated `users` array                             |
| `getScenarios()`         | Returns `scenarios` array                                  |
| `saveScenarios(s)`       | Persists scenarios                                         |
| `getPlanSettings()`      | Returns `planSettings` object                              |
| `savePlanSettings(s)`    | Persists plan settings                                     |

`window.windowControls` — `minimize()`, `maximize()`, `close()`, `isMaximized()`, `onMaximizedChange(cb)`.

---

## Architecture Notes

### Dynamic users

`UsersContext` (`src/renderer/src/context/UsersContext.jsx`) is the single source of truth for the user list. It loads from the data file on mount and provides:

- `users` — the array without shared
- `allPeople` — users + `{ id: 'shared', name: 'Shared', color: '#8A8275' }`
- `loaded` — boolean; pages gate their own data fetches on this

All pages consume `useUsers()` and iterate `allPeople.map(p => p.id)` — no person names are hardcoded in source.

### Data migration

`migrate()` in `src/main/index.js` runs on every read. It's additive-only — guards with `if (!field)` before writing. On first run with data that predates the `users` field, it discovers existing person IDs by scanning month and template keys, then constructs `users` entries from those IDs. New installs get an empty `users` array.

### Performance

- Window uses `show: false` + `ready-to-show` event to eliminate the blank-frame flash on startup.
- All routes except Dashboard are `React.lazy()` + `Suspense` (code-split on navigation).

### Styling

Tailwind v3 with a fully custom design token set defined as CSS custom properties in `index.css` and mapped in `tailwind.config.js`:

| Token        | Role                           |
| ------------ | ------------------------------ |
| `bark`       | Primary text                   |
| `stone`      | Muted/secondary text           |
| `moss`       | Primary accent (active states) |
| `sage`       | Positive/success               |
| `amber`      | Warning/debt/negative          |
| `mist`       | Border color                   |
| `cream`      | Page background                |
| `warm-white` | Card background                |
| `chrome`     | Sidebar background             |

### Frameless window

`frame: false` in `BrowserWindow` options. `TitleBar.jsx` handles drag (`-webkit-app-region: drag`) and the minimize/maximize/close buttons via `window.windowControls`.

---

## Dev Setup

```bash
npm install
npm run dev        # Start with hot reload (Vite dev server + Electron)
```

No test suite. Changes to `src/main/index.js` require restarting the dev process (main process is not hot-reloaded). Renderer changes hot-reload automatically.

## Build

```bash
npm run build      # electron-vite build → electron-builder → dist/Grove-Setup.exe
npm run start      # Run from compiled out/ without packaging
```

Build output: `dist/Grove Setup 1.0.0.exe` (NSIS installer, user-selectable install directory).

---

## Adding a New Page

1. Create `src/renderer/src/pages/NewPage.jsx`
2. Add a lazy import and `<Route>` in `App.jsx`
3. Add an entry to the `links` array in `Sidebar.jsx` with a Font Awesome icon from `@fortawesome/free-solid-svg-icons`
4. Use `const { allPeople, users, loaded } = useUsers()` for person-aware data; gate fetches on `loaded`
