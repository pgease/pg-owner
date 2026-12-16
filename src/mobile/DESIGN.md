# PG Ease Mobile Design System (R7-00)

## Tokens (`src/styles/mobile-shell.css` & `src/mobile/tokens.ts`)
- **4-pt spacing scale**: `4, 8, 12, 16, 20, 24, 32` px. Screen horizontal padding `16px` (`px-4`), card gap `12px` (`space-y-3`), card inner padding `16px` (`14px` at `<=360px`).
- **Bottom nav & safe area**: `--ms-bottomnav-h: 76px`, `--ms-safe-bottom: env(safe-area-inset-bottom, 0px)`.
- **Glass chrome**: `.ms-glass` (`backdrop-filter: blur(18px)` + 85% surface + hairline border, solid fallback when unsupported). Use only on floating chrome (headers, bottom nav, sheets, `StickyActionBar`).
- **FAB positioning**: `.ms-fab-bottom` (`bottom: calc(var(--ms-bottomnav-h) + var(--ms-safe-bottom) + 16px); right: 16px`). Lists with a FAB use `.ms-scroll-fab-pad`. Only one FAB per screen; hides on `body.keyboard-open` / `body.sheet-open`.

## Shared Primitives (`src/mobile/components/ui/Primitives.tsx`)
- `MobileCard`: `rounded-[16px]`, 1px `--ms-border`, soft shadow, `active:scale-[0.98]`.
- `DataRowCard`: Standard mobile list/table row replacing horizontally scrolling tables. Left avatar/icon, middle title/subtitle/DatePill, right amount (`tabular-nums`) + `StatusChip` + chevron.
- `DatePill`: Calendar icon + IST formatted date (`16 Dec 2026` or `01 Dec – 31 Dec 2026`), overdue tone supported.
- `FilterChips`: 32px capsule chips with right end padding (`pr-6` + spacer) or a `FilterButton` trigger when `> 5` options.
- `StickyActionBar`: Glass action bar pinned above bottom nav.
- `SkeletonCardList` / `SkeletonBlock`: Shimmer placeholders for first-load states.
- `ExtendedFAB`: Supports `collapsed` (icon-only round button on scroll down) and auto-hides on keyboard/sheet.

## Formatters (`src/mobile/utils/formatters.ts`)
- `formatINR(amount)`: Always full Indian grouping (`₹5,00,16,920`), 2 decimals only when paise exist (`₹50,016.90`). Compact mode (`Cr`/`L`/`K`) is disabled across owner UI.
- `formatDate(d)`, `formatDateRange(a, b)`, `formatMonth(m, y)`, `relativeTime(d)`: IST (`Asia/Kolkata`) helpers.
