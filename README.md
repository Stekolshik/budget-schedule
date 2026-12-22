# Budget Schedule (neon expense tracker)

Personal expense tracking app. Web build for debugging + Android APK via Capacitor/WebView.

## Screenshots

| Chart | Expense modal | Summary |
|---|---|---|
| <img src="screenshots/01-chart.jpg" width="250"> | <img src="screenshots/02-expense-modal.jpg" width="250"> | <img src="screenshots/03-summary.jpg" width="250"> |
| **Settings** | **Category details** | |
| <img src="screenshots/04-settings.jpg" width="250"> | <img src="screenshots/05-category-details.jpg" width="250"> | |

## Stack & principles

- **Web part - plain HTML/CSS/JS:** three files (`index.html`, `style.css`, `app.js`), runs from disk (file://), offline.
- **Capacitor → Android APK** (`android/`, npm packages `@capacitor/*`, plugin `@capacitor/filesystem`). After editing the web part: `npm run sync` (copies the files into `www/` and updates the Android project) → rebuild the APK.
- **Data in localStorage:** `neon-budget-v1` - state without the background; `neon-budget-bg` - background image (written only when the background changes); `neon-budget-snap` - auto-snapshot bookkeeping. Saved on every change (`renderAll` → `saveState`), loaded at startup; the legacy format (background inside the main key) migrates automatically. On write failure (quota overflow) a warning shows at the top of Settings; unreadable JSON is backed up to `neon-budget-v1-broken` before being overwritten. Reset - clearing the browser's localStorage.
- Dark **neon theme**: glowing arcs (drop-shadow glow), transition animations, pulsing. Do not change the overall style without an explicit request. Customizable UI colors (`state.ui`: pink/cyan/violet accents, text, muted) and background image (`state.bg`, dataURL, downscaled via canvas to 1600px and dimmed with an overlay).

## APK build (Windows)

- Toolchain: `C:\KENSHI\РАБОТА\Apk tools` (JDK 17/21, android-sdk with platform-36, build-tools 35). The path contains Cyrillic and a space, which aapt2/Gradle dislike - an ASCII junction is used: `C:\KENSHI\apktools` → the tool folder (`mklink /J`, already created).
- `android/local.properties`: `sdk.dir=C:/KENSHI/apktools/android-sdk`.
- JAVA_HOME: `C:\KENSHI\apktools\jdk-21\jdk-21.0.13.1+2`.
- Build: `cd android && gradlew.bat assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`.
- Memory limits are lowered in `android/gradle.properties` (machine with a small pagefile).

## Data model (see `state` in app.js)

- `income` - total money; the income-based remainder is shown on the Expenses screen.
- `budget` - desired spending limit; the main chart and its remainder/overspend are calculated against the budget.
- `cycleKey` - selected month key `'YYYY-M'`. No calendar / automatic date transition: the month changes only via the buttons in Summary (`setActiveMonth`). Leaving a month snapshots its budget/income; each month keeps its own values, a new month inherits them with clean expenses. All screens and expense adding work with the selected month.
- `months` - snapshots of non-selected months: `{key, budget, income}`; spent/saved are computed from expenses by `cycle`.
- Categories: name, color, `limit` (desired category budget, manual; 0 = no limit).
- Subitems inside a category: name, color. **Subitems have no limits - expenses only.**
- Expenses: `{catId, subId, amount, cycle}` - tied to a subitem and a month cycle; all screens except Summary show only the selected cycle.
- Starter profile: Food (coffee, meat, drinks), Monthly (rent, internet), Entertainment (cinema, games).

## Screens (bottom tab bar: Chart | Expenses | + | Summary | Settings)

1. **Chart** - main SVG donut (100% = Budget): category arcs in their own colors, green ring = remainder. Below it, mini donuts per category (100% = category limit, arcs - subitems in shades of the category color), the center shows "spent / limit"; tapping a mini card opens a details modal, tapping a subitem row inside it shows that subitem's expenses for the selected month (edit / delete / add). The "+" tab button adds an expense.
2. **Expenses** - Income and Budget fields (two remainders: from the budget and from the income), a tree: category (desired budget, spent, remainder/overspend) → subitems → expandable expenses (edit / delete). Category and subitem CRUD lives here too. Money fields: empty = 0, both dot and comma accepted; unparseable input reverts the field (shake) and never touches the data; the category limit field regains focus after recalculation.
3. **Summary** - the "Saved in year N" total (months of the selected month's year: snapshots + the selected one; overspend goes negative); tapping it opens the year modal: a large per-category chart of the year plus every expense of the year sorted by amount. Below - a month navigation card ("←" / "→" around the selected month name: back through existing months; forward through existing ones, and from the newest one it creates a new month with clean expenses while the old one moves down with its data) and the month list, top-down, **grouped by years**: a year divider with the year's total ("saved X"), months inside. Current year first, past years stay in history forever. The selected month is highlighted; tapping a month row selects it - expenses are then edited as usual. The expanded card of the selected month has "Delete month" (with confirmation): it erases that cycle's expenses and moves to the previous month. Each month expands into categories → subitems with that cycle's amounts. For FPS, only the active screen is re-rendered (`renderScreen`).
4. **Settings** - profile name, accent colors (remainder / overspend), UI colors (gradient accents, text, muted), background image (pick / reset), a custom neon color picker (modal: saturation/brightness gradient, hue slider, HEX) for categories and subitems, **snapshots** (see below).

## Chart logic (`ringLayout` in app.js)

- The ring = the limit (main chart - Budget, mini charts - category limit).
- While expenses ≤ limit: value segments + green remainder.
- On overspend: **a red arc exactly at the overshare ratio** (spent 120% → 20% red), segments compress proportionally into the remaining ring, the chart turns red and pulses. 200%+ - fully red.
- No limit - neutral mode, shares of the sum, no green/red.

## Snapshots (file-based backups)

The `NEON1`/`NEON2` cipher codes were removed - replaced by snapshot files.

- **Format** `слепок-YYYY-MM-DD.json`: a compact v2 payload (short keys, arrays, expenses reference month keys by index) plus a `d` date field. Data only: income, budget, months, categories/subitems (name, limit, id), expenses. **Not included**: colors, background, profile name, computed totals.
- **Phone (APK)**: auto-snapshots via `@capacitor/filesystem` into `Documents/График расходов/Слепки/` (visible in the file manager; the path is shown in Settings). Once a day, on the first data change (on the same day the same file is overwritten; the date-less hash check means no data change → no snapshot, debounced 5 s). Rotation: 30 newest kept, the 31st evicts the oldest. The bookkeeping (`hash`) lives in a separate localStorage key `neon-budget-snap`.
- Manual "Make snapshot": APK - the file is written into the folder, then a system share attempt; browser - a file download. The "↗" button next to each snapshot in the list does the same for an existing file. **Verified on the author's phone:** the Web Share API with files is unavailable in this WebView - the app says so honestly, and the file is sent from the file manager (which shares to anything: Telegram, Bluetooth, etc.). An in-app share menu would require the `@capacitor/share` plugin (on request).
- **Import**: pick a file (own, from the list, or foreign) → a preview with a **diff** "now → in snapshot" (income, budget, categories, subitems, months, expenses with totals; "Will appear" / "Will disappear" category lists) → "Replace data". The device's personal settings (name, colors, background) are untouched; categories without colors get palette colors; duplicate months and expenses with an invalid cycle index are dropped instead of silently moving into the active month. A broken file produces an error and nothing else.
- The settings card shows the **total size of the snapshots** (sum of the file sizes).

## Roadmap

- Working now: web version, debug APK, snapshots, localStorage.
- Possible future features (only on request): expense dates / calendar, statistics, a release (signed) build, `@capacitor/share` for the in-app share menu, incremental DOM updates instead of full screen re-renders.
