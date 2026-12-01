# 91FITZ design system

This is the locked visual system for the live 91FITZ storefront and creator-commerce app. Hallmark redesigns must preserve it unless the user explicitly requests a brand change. Read the existing components and real product media before proposing a new composition.

## Product and audience

- Product: a Nairobi-rooted Pan-African streetwear label and community commerce platform.
- Primary journeys: discover a drop, inspect a garment, select a size, buy or ask through WhatsApp; discover a look, open its creator, Big Up it, and shop the tagged pieces; apply to become a creator and manage approved listings.
- User roles visible in the product: shopper, community member, creator, administrator.
- Do not turn the storefront into a generic SaaS dashboard or a music-player template. FitCheck is the community layer; the product catalogue and drops remain central to conversion.

## Brand and visual voice

- Character: underground street culture, Nairobi streetwear editorial, premium but not sterile; direct, confident, tactile, documentary rather than glossy-tech.
- Use the real 91FITZ wordmark, actual product photography, actual FitCheck photographs, drop artwork, and approved creator assets. Do not fabricate people, garments, collabs, logos, reviews, stats, activity, scarcity, locations, or social proof.
- Preserve the black / charcoal / gold identity. Gold is the primary brand signal; neon green is a restrained secondary state signal already present in the product. Reserve red for destructive / warning contexts and verified creator identity only where explicitly designed.
- The visual language should feel like a printed streetwear editorial translated into a usable mobile commerce product: confident typography, hard image crops, strong contrast, varied composition, intentional negative space, restrained print texture, and clear purchase hierarchy.
- Avoid generic AI-art tells: floating crowns, random brush strokes, fake graffiti, meaningless scribbles, arbitrary stars, gratuitous glass cards, excessive gradients, neon outlines around every control, repeated card grids, fake badges, and stock AI portraits.
- No decorative graphic should compete with the garment or the real person wearing it. Brand marks are supporting details, not the main artwork on product pages.

## Source-of-truth tokens

The existing source of truth is `src/index.css` with Tailwind mappings in `tailwind.config.ts`. Reuse these variables; do not create a second palette or replace the type system without approval.

```css
:root {
  --background: 0 0% 0%;
  --foreground: 0 0% 100%;
  --card: 0 0% 7%;
  --secondary: 0 0% 12%;
  --muted: 0 0% 15%;
  --primary: 51 100% 50%;
  --primary-foreground: 0 0% 0%;
  --gold-dark: 43 96% 40%;
  --gold-light: 48 100% 65%;
  --neon: 142 76% 50%;
  --destructive: 0 84% 60%;
  --border: 0 0% 20%;
  --surface: 0 0% 10%;
  --surface-elevated: 0 0% 14%;
}
```

- Display headings: Bebas Neue, then Montserrat.
- Navigation and display labels: Montserrat.
- Body copy: Inter, with Poppins fallback.
- Use tabular numerals for price, inventory, countdown and commerce values.
- Prefer the existing radius scale and semantic surface tokens; do not add a radius or shadow system per component.

## Composition rules

- Start with the job of the page, not a prebuilt stack of cards. A product detail page sells one garment; a drop page sells a collection; a FitCheck detail tells the story of one look and links its tagged products; a creator storefront introduces one creator and their approved catalogue.
- Use varied editorial compositions: full-bleed product/fit imagery, strong type blocks, ruled product lists, category indexes, asymmetric image-text arrangements, campaign strips, and restrained full-width drop statements. Do not repeat the same 3-column card grid as the only layout.
- The primary action should be obvious and close to the content it acts on. Checkout remains plain, fast, legible and trustworthy; do not turn payment entry into a decorative experience.
- Prefer bottom sheets for focused mobile actions where an existing Radix Sheet is suitable. Keep the content usable with keyboard, screen readers and touch.
- Use real photo/video assets as the dominant visual material. If there is no asset, use a neutral branded placeholder—not an invented AI-generated product shot.
- Mobile-first: no horizontal overflow; respect safe areas; keep primary navigation, product size selection, cart and checkout reachable one-handed.

## Interaction and motion

- Existing interaction stack: React, Radix/shadcn primitives, Framer Motion, React Router, TanStack Query, Supabase.
- Reuse existing components and hooks. Do not invent a parallel modal, toast, navigation, cart, auth, or data-fetching framework.
- Motion has a job: confirm a Big Up, show an active tab, transition a sheet, or indicate real playback/loading. Avoid constant ambient motion, fake activity pulses and animation that competes with products.
- Animate transform and opacity where possible. Respect `prefers-reduced-motion`; all content and actions must remain available without motion or scripting.
- Every interactive control needs a visible `:focus-visible` state, sensible hit area, disabled/loading state, and an accessible name.

## Trust, data and commerce

- Live listeners, drop counts, O.G allocations, backer tiers, creator metrics and urgency claims must come from a defined, queryable data source with a stated time window and award rule.
- Creator verification comes only from the persisted `creators.verified` field. Display a creator tier only when it exists in the persisted record.
- Never invent an O.G 500 cap, remaining badge count, listeners online, sales count, countdown, reviews, testimonials or creator revenue.
- The 90/10 creator split must be explained using a defined calculation base, deductions, refunds, fulfilment and payout rules. Do not imply a guaranteed payout before the ledger settles.
- Customer-facing order/payment states must reflect the order and ledger state, never just a successful button animation. Do not change Pesapal verification, idempotency, ledger settlement or stock reservation while doing visual work.
- Preserve Supabase RLS and server-side checks. Client-side role gates improve the experience but never replace backend authorization.

## Hallmark redesign contract

- Use the upstream Hallmark skill only when the user names it or asks for a Hallmark audit/redesign. Install from `Nutlope/hallmark`; do not copy its fifty themes into the app.
- A redesign preserves every existing route, link, form, field, handler, analytics event, data call, test hook and payment flow. Record what is kept and what changes before editing.
- Read this file first. The 91FITZ brand and live app are the material; do not replace them with a generic Hallmark theme.
- Audit rendered screens at mobile and desktop widths, inspect actual assets, and report visual findings by severity. Do not claim a visual pass without screenshots and browser review.
- Keep facts and content supplied by the project. Any invented metric, placeholder claim, testimonial, scarcity count, badge or social proof is a defect.
- Run lint, tests and production build after implementation; state clearly when a check could not be run.

## Exported tokens

- CSS variables: `src/index.css`
- Tailwind aliases: `tailwind.config.ts`
- UI primitives: `src/components/ui/`
- Store shell and navigation: `src/layouts/StoreLayout.tsx`, `src/components/store/StoreNavbar.tsx`, `src/components/store/MobileBottomNav.tsx`
- Creator and FitCheck surfaces: `src/pages/store/CreatorStorefront.tsx`, `src/pages/store/FitCheckPage.tsx`, `src/pages/store/FitCheckDetailPage.tsx`
