# Design: 91FITZ

The locked system for the 91FITZ storefront and creator-commerce app. Read this before every Hallmark run. Preserve the live brand unless the user explicitly asks to change it.

## System
- Genre: editorial.
- Shape: app screen; every route is composed around its own job.
- Theme: custom (Nairobi streetwear editorial, print-led, documentary, hard contrast).
- Product: Nairobi-rooted Pan-African streetwear, limited drops, FitCheck community and creator storefronts.
- Primary actions: discover a drop, shop a garment, Big Up a look, shop tagged pieces, or apply as a creator.
- Audience: shoppers, community members, creators and administrators; do not invent demographic or behaviour claims.

## Brand
- Voice: direct, confident, underground street culture; premium but not sterile.
- Material: actual garment/product photography, real FitCheck images, drop artwork and approved creator assets.
- Composition: strong type, hard image crops, asymmetry, print/editorial rhythm, varied layouts and intentional negative space.
- Gold signals the brand; neon green is a restrained success/state accent; red is for destructive or explicitly designed verification contexts.
- Never replace the wordmark or approximate a real logo. Do not invent people, collabs, garments, quotes, reviews, metrics, locations, scarcity or social proof.
- Avoid AI clichés: floating crowns, random brush strokes, meaningless graffiti, fake scribbles, gratuitous glass, neon outlines on every control, repetitive card grids and stock AI portraits.
- Garment artwork and real people lead; 91FITZ marks support rather than compete with the main subject.

## Tokens
`src/index.css` is the source of truth; `tailwind.config.ts` maps the semantic tokens. Reuse them rather than creating a parallel palette.
```css
:root {
  --background: 0 0% 0%;       --foreground: 0 0% 100%;
  --card: 0 0% 7%;             --secondary: 0 0% 12%;
  --muted: 0 0% 15%;           --surface: 0 0% 10%;
  --surface-elevated: 0 0% 14%; --border: 0 0% 20%;
  --primary: 51 100% 50%;      --primary-foreground: 0 0% 0%;
  --gold-dark: 43 96% 40%;     --gold-light: 48 100% 65%;
  --neon: 142 76% 50%;         --destructive: 0 84% 60%;
}
```
- Display: Bebas Neue / Montserrat. Body: Inter with Poppins fallback.
- Use tabular numerals for prices, stock, dates, countdowns and ledger values.
- Keep semantic colors, radii and shadows consistent; do not add per-component token systems.

## Logo system
- Primary direction: 91-dominant, underground-premium, custom geometric lettering.
- Master monogram: `public/brand/91fitz-mark.svg`; primary wordmark: `public/brand/91fitz-wordmark.svg`; stacked lockup: `public/brand/91fitz-stacked.svg`.
- Use `-white.svg` variants on dark surfaces and `-black.svg` variants on light surfaces; the app icon is `public/brand/91fitz-app-icon.svg`.
- Use the shared `BrandLogo` component for live UI placements. Do not recreate the mark using a font or text gradient.
- Gold-on-dark is the default; white variants are reserved for dark garment or media placements. Preserve negative space and clear space around the mark.
- Keep the master vector flat. Foil, metallic texture, embroidery and embossing are production treatments, not required effects in the source artwork.
- Never add a crown, shield, animal mascot or unrelated motif to the core identity.

## Controls
- Primary: gold fill, black text, existing semantic radius and height.
- Secondary: restrained outline or text treatment; same dimensions as primary.
- Focus: immediate, high-contrast `:focus-visible` ring; every control has clear disabled, loading and error states.
- Use existing Radix/shadcn primitives. Use a bottom sheet for focused mobile actions when appropriate; do not replace full workflows with decorative dialogs.

## Motion
- Character: brisk and deliberate, never constantly animated.
- Motion confirms a state, action or transition; prefer transform and opacity.
- Respect `prefers-reduced-motion`; content and actions remain available without animation.
- No fake live pulses, faux waveform activity or urgency effects without real event data.

## Commerce and trust
- Live listeners, drop counts, O.G allocations, backer tiers, creator metrics and urgency must be queryable data with explicit rules and time windows.
- Verified Creator is derived from `creators.verified`; tiers come only from persisted creator data.
- Explain the 90/10 split against a defined base, deductions, refunds, fulfilment and payout rules.
- Order and payment states reflect the order/ledger, not client-side animation. Preserve Pesapal verification, idempotency, stock reservation and ledger settlement.
- Client role gates never replace Supabase RLS or server-side authorization.

## Engineering and Hallmark
- Stack: React 18, Vite, TypeScript, Tailwind, Radix/shadcn, Framer Motion, React Router, TanStack Query and Supabase.
- Preserve routes, links, forms, fields, handlers, analytics calls, test hooks, data flows and payment logic during redesigns.
- For an existing screen, use the upstream Hallmark skill only when the user names Hallmark or requests its audit/redesign. It must read this file before selecting a theme.
- Audit rendered routes at mobile and desktop widths. Do not claim visual verification without browser screenshots and review.
- Run lint, tests and production build; report any check that could not be run.

## Exports
- CSS tokens: `src/index.css`
- Tailwind aliases: `tailwind.config.ts`
- Primitives: `src/components/ui/`
- Store shell: `src/layouts/StoreLayout.tsx`
- Navigation: `src/components/store/StoreNavbar.tsx`, `src/components/store/MobileBottomNav.tsx`
