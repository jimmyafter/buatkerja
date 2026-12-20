> **Current for the web phases (1-8), with the updates below.** After the master specification this layout was briefly set aside for a native-first plan; the plan is now **web first** (`00-spec-review-and-delta.md` section 10), so `/portal`, `/admin` and `/work` below are the real structure of `apps/web`. Updates since this draft:
> - Admin roles are `super_admin`, `ops_admin`, `finance_admin`; admin screens and menu items are shown by capability (see `03-auth-roles.md`). Supervisors use **`/admin/my-jobs`** (verification queue, evidence, quality score) instead of `/work/verify`.
> - New screens for the spec modules: admin `inspections`, `availability` (time off, who is free), `checklist-templates`, `job-costs`, `reports` (finance and ops), `settings` (support contacts, super admin only), `users` (roles, invites, super admin only); worker `jobs/[id]` gains checklist, **On my way / Arrived**, materials; customer pages gain feedback after a verified job and a notifications inbox.
> - The Expo app (phase 9) follows the same screen flow; its navigation is in section 6 of the spec review.
> - Server Actions must call RPC functions for every status change; web-only logic is not allowed (it would have to be rebuilt in the app).

# 5. Route and component structure

## Folder layout
```
src/
  app/
    (public)/            page.tsx  services/  login/  register/  forgot-password/  reset-password/
    auth/callback/route.ts          # email confirm + magic link exchange
    (customer)/portal/   layout.tsx (role guard: customer, nav, onboarding gate)
      page.tsx                              dashboard: open requests, awaiting my approval, upcoming jobs, invoices due
      onboarding/page.tsx                   create account (individual | business) + first property
      properties/  page.tsx  new/  [id]/
      requests/    page.tsx                 list + status filter
                   new/page.tsx             stepper: service → property → details → photos → review/submit (autosaves draft)
                   [id]/page.tsx            status timeline, details, attachments, cancel
                   [id]/quotation/page.tsx  current version, version history, approve / reject (+note)
      jobs/[id]/page.tsx                    schedule, status, verified before/after photos, extra-work approvals
      change-orders/[id]/page.tsx           approve / reject extra work
      invoices/    page.tsx  [id]/page.tsx  invoice, payments, download PDF
      account/page.tsx                      profile, billing, team (owner)
    (admin)/admin/       layout.tsx (role guard: admin, MFA check)
      page.tsx                              operations board: needs review, quotes awaiting customer, unassigned jobs, awaiting verification, overdue invoices
      requests/ page.tsx  [id]/page.tsx     review actions, internal notes, timeline, create quotation
      quotations/[id]/page.tsx              version editor (items grid, totals), history/diff, send
      bookings/ page.tsx (calendar+list)  [id]/page.tsx   confirm booking, reschedule, cancel
      jobs/     page.tsx  [id]/page.tsx     assign workers, supervisor, progress & photo evidence, change orders
      change-orders/ page.tsx  [id]/page.tsx
      invoices/ page.tsx  [id]/page.tsx     draft → issue → void, record payment
      customers/ page.tsx  [id]/page.tsx    accounts, members, properties, history
      workforce/ workers/  partners/        approve/suspend, skills, contract expiry; invite staff (service-role action)
      services/page.tsx                     categories
      audit/page.tsx                        filter by entity/actor/date
    (work)/work/         layout.tsx (role guard: worker | supervisor; bottom tab bar; PWA shell)
      page.tsx                              Today / upcoming assigned jobs
      jobs/[id]/page.tsx                    scope (no prices), site, contact, start, progress log
      jobs/[id]/capture/page.tsx            camera → before / progress / after / issue, offline queue
      jobs/[id]/extra-work/page.tsx         flag extra work (no price)
      verify/page.tsx  verify/[id]/page.tsx supervisor: evidence review, pass / fail + notes
    api/cron/expire-quotations/route.ts     secured by CRON_SECRET → rpc expire_stale_quotations
    manifest.ts  sw.ts  layout.tsx  globals.css  not-found.tsx  error.tsx
  middleware.ts          # refresh session, redirect unauthenticated, route-prefix → role check
  components/
    ui/                  # shadcn/ui primitives (button, input, form, dialog, sheet, tabs, table, badge, toast, skeleton …)
    layout/              # AppShell, SidebarNav, BottomTabBar, PageHeader, RoleGuard (server), UserMenu
    common/              # StatusBadge, MoneyText (MYR), DateTime (Asia/Kuala_Lumpur), EmptyState, ConfirmDialog,
                         # FileDropzone, PhotoGrid, Timeline, PostcodeField, PhoneField, ErrorSummary
    requests/            # RequestForm (stepper), RequestCard, RequestTimeline, CancelRequestDialog, AttachmentUploader
    quotations/          # QuotationView, VersionHistory, ItemsEditor, TotalsPanel, ApproveRejectBar
    jobs/                # JobCard, ScopeList, ProgressLog, ProgressForm, CameraCapture, OfflineQueueBanner, VerifyPanel
    billing/             # InvoiceView, PaymentForm, PaymentList, BalanceBadge
    admin/               # DataTable, FilterBar, AssignWorkerDialog, WorkerApprovalCard, AuditTable
  lib/
    supabase/            # server.ts  client.ts  middleware.ts  admin.ts (server-only)
    auth/                # getSessionProfile(), requireRole(), roleHome()
    db/                  # requests.ts quotations.ts jobs.ts invoices.ts … (typed queries + rpc wrappers)
    validation/          # zod: request, property, account, quotation-item, payment, …
    format/              # money.ts  date.ts  phone.ts  status.ts (labels + colours per enum)
    errors.ts            # map Postgres/RPC errors → user messages
    offline/             # IndexedDB queue, image compression, retry
  types/database.ts      # generated by `supabase gen types`
supabase/ migrations/  tests/  seed.sql
```

## Routing and guards
| Prefix | Allowed role | Unauthorised behaviour |
|---|---|---|
| `/`, `/services`, `/login`, `/register` | public | signed-in users redirected to `roleHome()` |
| `/portal/*` | customer (must have an account, else → `/portal/onboarding`) | redirect to own home |
| `/admin/*` | admin (+ MFA satisfied) | 404 |
| `/work/*` | worker, supervisor (`verify/*` supervisor only) | 404 |
`roleHome`: customer → `/portal`, admin → `/admin`, worker/supervisor → `/work`. Guards run in middleware (fast redirect) **and** in each area layout via `getUser()`; RLS remains the real enforcement.

## Data and mutation conventions
- **Reads**: Server Components with the user-JWT client; pagination via `range()`; no client-side secrets.
- **Writes**: Server Actions → zod parse → table insert (content) or RPC (status change) → `revalidatePath`; errors mapped by `lib/errors.ts`.
- **Uploads**: client → Storage with the user session (policy-checked) → then insert the metadata row; failures leave no DB row. Signed URLs for display.
- **Forms**: react-hook-form + zod + shadcn `Form`; every mutating button has pending/disabled state; destructive actions use `ConfirmDialog` and require a reason where the DB requires one.
- **Status display**: one `StatusBadge` + label map per enum so wording stays consistent across areas.

## UX principles
- Mobile-first: single-column, thumb-reachable primary action, 44px targets; worker area uses large buttons, bottom tab bar, camera-first flows.
- Customer sees one clear "what happens next" card per request (e.g. "Quotation ready – review and approve").
- Admin board is a work queue, not a report: each card is something someone must act on today.
- English first; copy structured for later Bahasa Malaysia (`next-intl`).

## Module delivery plan
| # | Module | Contents | Tests |
|---|---|---|---|
| 1 | Foundation + Auth | project scaffold, Supabase clients, middleware, register/login/reset, role routing, onboarding (account + property), PWA shell | Playwright login/redirect/role-guard; DB suite |
| 2 | Customer service request | stepper form, attachments, submit, list, detail timeline, cancel | e2e: create → submit → other customer cannot open it |
| 3 | Admin review + quotations | inbox, review actions, quotation builder + versions, customer approval page | e2e: version history, approve |
| 4 | Booking + workforce | workers/partners, approval, booking, assignment | |
| 5 | Worker + supervisor app | jobs, progress, offline photos, extra-work flag, verification | |
| 6 | Change orders + billing | change orders, invoices, payments, PDFs | |
| 7 | Audit, notifications, reporting, hardening | | |
