# Phase 0 — Repository Verification & Inventory

Date: 2026-12-02  
Scope: `pg-manager-web-application`, `pg-owner-mobile-app`, `pg-ease-nest` (`tenant-web-app` and `pg-tenant-mobile-app` untouched).

---

## 1. Mobile Shell (`pg-owner-mobile-app`)

- **Config**: `capacitor.config.json` (no `.ts` config)
  - `appId`: `in.pgease.owner`
  - `appName`: `PG Ease Manager`
  - `webDir`: `dist`
  - `server.url`: `https://app.pgease.com?app=1` (loads live web URL in production; `sync:android` also copies `pg-manager-web-application/dist` into `dist` and `android/app/src/main/assets/public`).
- **Capacitor Plugins (9 installed)**:
  - `@capacitor/app@8.1.2`
  - `@capacitor/browser@8.0.5`
  - `@capacitor/geolocation@8.2.6`
  - `@capacitor/haptics@8.0.2`
  - `@capacitor/keyboard@8.0.6`
  - `@capacitor/network@8.0.1`
  - `@capacitor/push-notifications@8.1.3`
  - `@capacitor/splash-screen@8.0.2`
  - `@capacitor/status-bar@8.0.4`

---

## 2. Differences vs Prompt Snapshot (15 Nov 2026 → 2 Dec 2026)

1. **Mobile V2 pages already exist**: `src/mobile/pages/` has `MobileDashboardV2.tsx`, `MobileMenuV2.tsx`, `MobileMyPgV2.tsx`, `MobileRentV2.tsx`, `MobileTenantsV2.tsx`, `SendRemindersPage.tsx`, `GalleryPage.tsx`, and `src/mobile/components/ui/MobileBottomNavV2.tsx`.
2. **`owner-ui/` does not exist yet**: `src/components/owner-ui/` needs to be created in Phase 2.
3. **`index.css` line shift**: `.pgease-app-main table` rule is at `src/index.css:327` (not L151–L199).
4. **Tables inventory (`<table` / `<th` in `src/`)**:
   - `src/components/ui/table.tsx`
   - `src/components/common/DataTable.tsx`
   - `src/components/inventory/InventoryCatalogTable.tsx`
   - `src/components/tenants/AddTenantForm.tsx`
   - `src/pages/ActivityLogsPage.tsx`
   - `src/pages/ReferralsPage.tsx`
   - `src/pages/RentPayments.tsx`
   - `src/pages/SettingsPage.tsx`
   - `src/pages/chat/GroupChatPage.tsx`
   - Plus `Table*` consumers (`FeatureCataloguePage`, `PermissionsMatrixPage`, `Reports`, `TenantDetailPage`, `LeadsPage`, `NoticePeriodPage`, `GuestRequestsPage`, `Expenses`, `Kyc`).
5. **Test scripts**:
   - `pg-manager-web-application`: `npm run build` (`tsc -b && vite build`), `npm run lint` (`eslint .`), `npm test` (`vitest run`).
   - `pg-ease-nest`: `npm run build` (`nest build`), `npm run lint`, `npm test` (`jest`).

---

## 3. Route Inventory (`pg-manager-web-application/src/App.tsx`)

- **Public / Redirect**: `/`, `/login`, `/signup`, `/wa/*`, `/kyc`, `/pay`, `/checkout`, `/notice`, `/onboarding`
- **Core Tabs / Views**: `/dashboard`, `/kpis`, `/menu`, `/my-pgs` (+ `/structure`, `/amenities`, `/facilities`, `/restrictions`, `/wifi`, `/notices`, `/rooms`, `/bank`, `/public-listing`), `/tenants` (+ `/add`, `/vacant-rooms`, `/guests`, `/kyc`, `/notice-period`, `/notice`, `/onboarding`, `/:tenantId`), `/leads`, `/rent-payments` (+ `/reminders`, `/history`, `/dues`, `/pending`), `/staff` (+ `/roles`), `/team`, `/complaints`, `/operations/tools`, `/group-chat`, `/chat`, `/expenses`, `/reports`, `/plans`, `/referrals`, `/post-pg`, `/public-listing`, `/activity-logs`, `/settings` (+ `/payment-kyc`, `/gateway-kyc`, `/inventory`, `/notifications`), `/notifications`, `/support`, `/privacy-policy`, `/terms-and-conditions`, `/contact-us`.
- **Compatibility redirects**: `/property` → `/my-pgs` (to be updated to `/property` in Phase 3 while keeping `/my-pgs`), `/operations` → `/complaints`, `/account` → `/settings`, `/notices` → `/my-pgs/notices`, `/subscription*` → `/plans`, `/kyc-queue` & `/agreements` → `/tenants/kyc`.

---

## 4. Backend Status (`pg-ease-nest`) — B1–B12

- **Migration convention**: `pg-ease-nest/migrations/*.sql` + `pg-ease-nest/migrations_to_run.sql` (SQL files only; never executed automatically).
- **Already present**:
  - Payment verification desk: `GET /property-owners/payment-verifications`, `POST /property-owners/payment-verifications/:txnId/approve`, `POST /property-owners/payment-verifications/:txnId/reject`.
  - Public listing: `GET/PUT /property-owners/properties/:propertyId/public-listing`.
  - Single-tenant reminders & dues: `POST .../reminders/rent`, `GET .../reminder-text`, `GET/POST/DELETE .../dues`.
- **Not yet implemented (additive work for Phases 4–11)**:
  - **B1**: Property-wide dues list + summary (`GET /property-owners/properties/:propertyId/dues`)
  - **B2**: Bulk WhatsApp remind (`POST .../reminders/rent/bulk` with `dryRun`)
  - **B3**: Dues package catalog (`due_packages` SQL + CRUD)
  - **B4**: Bulk add dues (`POST .../dues/bulk` with `idempotencyKey`)
  - **B5**: Bank account metadata (`purpose`, `linkedPropertyIds[]`, `accountNumberMasked` in `bank_details` jsonb)
  - **B6**: Optional owner global search
  - **B7**: Staff photo (`staff.photo_url` SQL + upload/delete)
  - **B8**: Owner-created complaint (`POST .../complaints`)
  - **B9**: Property `slug` / canonical `publicUrl`
  - **B10**: Owner reviews list (`GET .../reviews`)
  - **B11**: `app_installed` signal
  - **B12**: Bookings / Autopay / Setup Passbook (none — keep hidden).
