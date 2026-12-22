# 91FITZ critical reliability, conversion, SEO and AEO sprint

## Goal

Fix the highest-impact blockers in the live storefront first, then complete the relevant open roadmap work. Keep `https://9twanfitz.vercel.app/` as the production domain; preserve the gold-and-black identity, persisted Supabase media, server-authoritative orders, whole-KES pricing, inventory reservation, verified payment states, and existing access controls. Do not seed invented product prices, stock, claims, or analytics.

## Verified baseline

- The owner confirmed production is deployed from this same codebase.
- Live production returns 200 for `/`, `/robots.txt`, and `/sitemap.xml`, but 404 for `/shop`, `/fitcheck`, and `/about`; the live sitemap currently lists 13 URLs.
- The current Vercel config has a catch-all SPA rewrite, so the first implementation step is to correct and verify deployed route behavior rather than assume the rewrite's cause.
- Checkout currently blocks order placement for signed-out visitors, and `create-order` independently requires a valid user token. This is a material purchase hurdle, not a cosmetic form change.
- Product image uploads use the `product-images` bucket and a `creators/<user-id>/...` path for catalog photos. The stored policy also restricts this namespace by uploader role and matching user ID; map live policies and all upload entry points before changing the contract.
- The sitemap generator can swallow fetch/build failures and still exit successfully. The SEO component sets per-page tags in the browser, while the root document supplies static crawler metadata.
- Project analytics recorded 0 visits and 0 pageviews from Nov 22–Dec 22, 2026. Treat this as missing/unavailable measurement, not proof the site had no visitors.

## Build order

### 1. Restore production navigation and crawlability

- Correct the Vercel rewrite/static-file rules so public routes render on direct entry and reload, while `robots.txt`, `sitemap.xml`, icons, manifest, and future `/.well-known/` files remain actual files.
- Keep all canonicals, sitemap URLs, Open Graph URLs, and business structured data on the confirmed production domain.
- Make sitemap generation include only public, approved product/drop URLs plus real public pages; stop silently publishing a reduced sitemap when its data fetch fails. Keep generated URLs deduplicated and omit retired Journal routes.
- Add accurate product/drop titles, descriptions, breadcrumbs, and structured data where the existing page data supports them. Add concise answer-ready buyer information for sizing, M-Pesa, delivery, and returns from verified site policies only; do not invent review counts, delivery promises, credentials, or popularity claims.

### 2. Make catalog image uploads reliable and finish the logo suite

- Trace the admin product, drop-cover, creator-product, and profile upload callers against the live bucket settings and RLS policies; use one persistent upload path that each intended role is explicitly allowed to write.
- Keep validation errors actionable, surface storage errors without losing the product form, prevent duplicate submissions while uploading, and confirm the saved public image URL actually renders after reload.
- Keep the 5 MB JPG/PNG/WebP guard unless the live storage contract requires a coordinated change; never use Lovable preview storage for production imagery.
- Use the existing approved 91FITZ gold/black master mark to make the navbar/footer mark, favicon, Apple icon, and PWA icons visually consistent. Replace only derivatives that do not match; do not change the brand palette or production domain.

### 3. Reduce purchase friction without weakening order security

- Add a guest purchase path only after checking the current orders schema, RLS, and create-order flow. The server must continue to calculate prices, validate products/sizes, reserve stock atomically, create orders, and control payment state.
- If guest orders need schema support, add only the minimum fields/ownership mechanism required; guests must not gain broad order reads, and recovery must use a private high-entropy capability rather than a guessable order code.
- Keep PesaPal and M-Pesa states truthful: entering an M-Pesa code is not payment verification. Preserve the existing payment-recorder and callback authority.
- Preserve cart contents and attribution through payment redirects and guest-to-account sign-in or account creation. Make the WhatsApp cart/order action visible and trackable without blocking its handoff.

### 4. Repair the measurable funnel and creator lead path

- Reconcile production analytics with the existing `events` table before treating zeros as customer behavior; use one consistent definition for visits, product views, cart adds, checkout starts, payment outcomes, WhatsApp starts, and creator applications.
- Track WhatsApp order starts and creator application submissions with source/landing attribution, without sending visitor data to a new external service.
- Improve the existing creator application and onboarding steps: explain required fields and review states, preserve user-entered work on errors, show a clear next step, and remove any turnaround-time or earnings promise that is not backed by a confirmed operating rule.
- Use existing newsletter and creator-application records for lead capture; do not create a duplicate CRM or mock conversion dashboard.

### 5. Finish the mobile storefront and admin workflow cleanup

- Keep Shop, FitCheck, Studio, Saved, and My Fitz reachable on mobile; remove only duplicated or dead destinations and keep drop/product paths integrated with the unified marketplace.
- Make high-frequency admin tasks—add/edit merch, upload images, assign creator/drop, review creator submissions, and manage orders—clear and recoverable. Keep secondary tools grouped rather than deleting working admin capabilities.
- Preserve the existing gold/black design system, keyboard support, reduced-motion behavior, and accurate inventory/status displays. Do not add social chat/DM systems or decorative metrics in this sprint.

### 6. Close the roadmap only where inputs are available

- Recheck the existing carousel, shop filter, and creator-access follow-ups as part of the affected route work; close those roadmap items only when exercised successfully.
- Do not publish the uploaded merch designs until the owner supplies a KES price and opening stock for each listing. Product artwork that is not a real garment photo stays unpublished until a valid product image exists.
- Keep the earlier APK release work separate from this critical storefront sprint; a distributable release still depends on Android signing and Digital Asset Links setup.

## Technical details

- Stack remains the existing Vite/React application; no framework migration or broad rewrite in this sprint.
- Use the existing Supabase storage and edge functions. Any required schema/policy change goes through the connected Supabase migration workflow and is limited to the approved guest-order or upload requirement.
- Keep event data first-party and minimal; no new analytics vendor, fabricated metrics, or tracking that bypasses consent requirements.
- Add small tests for changed order/access rules and uploader path/validation logic, beside the existing tests.

## Verification and completion

- Directly open and reload `/`, `/shop`, `/fitcheck`, `/about`, a real product, and a real drop on the live-domain preview build; verify static assets and sitemap still return correctly.
- Exercise one admin catalog upload through save and reload, plus the relevant drop/creator upload paths; confirm the resulting image persists.
- Exercise signed-out cart/checkout, an authenticated order path, WhatsApp handoff, creator application success/error states, and the matching first-party events without marking any unverified payment as paid.
- Run the project's required lint, tests, and production build; review the changed flows at mobile and desktop widths. Commit only after the resulting checks pass, and state any external production setting that still needs owner action.
