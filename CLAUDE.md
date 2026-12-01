# 91FITZ — Claude Code project instructions

Read `design.md` before changing any UI. It is the locked 91FITZ visual and interaction system.

## Design skill

This project uses [Hallmark](https://github.com/Nutlope/hallmark) as its anti-generic-UI audit and redesign skill. Install it into this project with:

```bash
npx skills add nutlope/hallmark --agent claude-code
```

Then name it explicitly for existing-screen work:

```text
/hallmark audit ./src
/hallmark redesign ./src
```

For rendered checks, run the Vite app locally and use Hallmark's `sloplint.mjs --render --url` flow against the actual routes. A static source scan is not a visual review.

## 91FITZ rules

- Preserve the existing black, charcoal, gold and restrained neon-green identity in `design.md`.
- Build around real product imagery, FitCheck media and verified creator assets. No generated people, fake garments, invented metrics or decorative filler.
- Do not turn the platform into a generic SaaS dashboard, crypto UI or music-player template.
- Make storefront flows commerce-first: product and drop pages sell; FitCheck pages build community and link directly to tagged products; creator pages build trust and show approved listings.
- Treat mobile as a first-class experience. Keep Shop, FitCheck, Studio and My Fitz reachable; respect safe areas and keyboard navigation.
- Use existing React, Tailwind, Radix/shadcn, Framer Motion, React Router, TanStack Query and Supabase patterns. Reuse components and hooks before adding dependencies.
- Preserve route destinations, forms, handlers, analytics, RLS, payment verification, idempotency, inventory reservation and ledger settlement during visual work.
- Live activity, countdowns, O.G status, backer tiers, creator performance and scarcity must be backed by persisted, queryable data and explicit rules. Never mock the values.
- Use real creator verification and tier fields only. A visual badge never grants access.
- Respect `prefers-reduced-motion`; avoid constant animation and animate only properties that do not cause layout shifts.

## Verification

Before handing off code changes, run:

```bash
npm run lint
npm test
npm run build
```

Also verify the changed routes at narrow mobile, wide mobile, tablet and desktop widths, including direct reloads. State any check that could not be run; do not describe unverified work as tested or production-ready.
