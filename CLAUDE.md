# Budget App

Personal budget tracke built as a Windows desktop app using Electron + Vite + React.

## Tech Stack

- **Electron** — desktop shell, handles file I/O and IPC
- **Vite** (via `electron-vite`) — build tool for all three Electron layers
- **React 18** + **React Router v6** — renderer UI
- **Tailwind CSS v3** — styling (dark theme, zinc palette)
- **Recharts** — charts
- **xlsx** — spreadsheet export

## Project Structure

```
src/
  main/index.js          # Electron main process: IPC handlers, data persistence, window creation
  preload/index.js       # Context bridge: exposes `window.budget` and `window.windowControls` APIs
  renderer/
    index.html           # Entry HTML
    src/
      main.jsx           # React entry point
      App.jsx            # Root layout: TitleBar + Sidebar + routed <main>
      index.css          # Global styles
      components/
        TitleBar.jsx     # Custom frameless window title bar
        Sidebar.jsx      # Navigation sidebar
        MonthPicker.jsx  # Shared month selection component
      pages/
        Dashboard.jsx    # / — overview of current month
        BulkEntry.jsx    # /bulk — bulk data entry
        Accounts.jsx     # /accounts — account/asset/debt management
        History.jsx      # /history — historical month data
        Forecast.jsx     # /forecast — future projections
        FI.jsx           # /fi — financial independence calculator
out/                     # Compiled output (electron-vite build)
dist/                    # Packaged installer output (electron-builder)
```

## Data Model

All data is persisted to a single JSON file at `app.getPath('userData')/budget-data.json`.

Top-level structure:

```json
{
  "months": {
    "YYYY-MM": {
      "<name>":   { "income": [], "assets": [], "debt": [] },
      ...,
      "shared":   { "income": [], "assets": [], "debt": [] }
    }
  },
  "archived": { "YYYY-MM": true },
  "templates": { "<name>": {...}, ..., "shared": {...} },
  "scenarios": [],
  "planSettings": {}
}
```

Months older than 6 months are auto-archived on load. Debt items are objects `{ label, rate, period }`.

## IPC API (`window.budget`)

| Method                                      | Description                      |
| ------------------------------------------- | -------------------------------- |
| `getAllMonths()`                            | All months with `_archived` flag |
| `getMonth(key)`                             | Single month data                |
| `saveMonth(key, data)`                      | Persist a month                  |
| `deleteMonth(key)`                          | Remove a month                   |
| `setArchived(key, bool)`                    | Toggle archive state             |
| `getTemplates()`                            | Load templates                   |
| `saveTemplates(t)`                          | Persist templates                |
| `exportTemplates()` / `importTemplates()`   | File dialog export/import        |
| `getScenarios()` / `saveScenarios(s)`       | Forecast scenarios               |
| `getPlanSettings()` / `savePlanSettings(s)` | FI plan settings                 |

`window.windowControls` — `minimize`, `maximize`, `close`, `isMaximized`, `onMaximizedChange`.

## Dev Commands

```bash
npm run dev     # Start in dev mode (hot reload)
npm run build   # Build + package Windows installer → dist/
npm run start   # Run from out/ directly
```

## Notes

- Window is frameless (`frame: false`); TitleBar handles drag and window controls.
- No test suite currently.
- `migrate()` in main/index.js handles schema evolution — run it before accessing any month data.
