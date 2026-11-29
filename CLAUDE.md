# CLAUDE.md — Sacrifice One Pizza

Persistent engineering and design context for this project. Read this before making
architectural, UX, or motion decisions. Keep it current — if a decision documented
here changes, update the relevant section in the same commit.

---

## 1. Project Overview

**Sacrifice One Pizza** is a single-page charity website. The premise: what you'd
spend on one pizza (about ₹500) can instead fund someone's education, food, or
essential needs. It's a donation-first site — the whole page exists to get a visitor
from "interesting idea" to a completed UPI donation in under a minute, without
guilt-based messaging or poverty imagery.

Built as a portfolio piece: it needs to demonstrate strong React/TypeScript
architecture, thoughtful UX, real accessibility, and restrained, purposeful motion —
not just "the components are implemented."

Source-of-truth docs: [`Docs/PRD.md`](Docs/PRD.md) (product intent, now outdated on
donation-amount mechanics and tech stack) and [`Docs/02UI_UX.md`](Docs/02UI_UX.md)
(design/UX spec, current). Where either conflicts with a decision below, this file
and direct user instruction win — see the Decision Log.

## 2. Tech Stack

- **Vite** — build tool / dev server.
- **React 19 + TypeScript** — strict mode on. No `any` without a documented reason.
- **Tailwind CSS v4** — utility-first styling via `@tailwindcss/vite`.
- **ESLint + Prettier** — enforced formatting and lint rules.
- **`qrcode.react`** — the only UI dependency beyond icons/fonts; generates a
  real, correctly-encoded UPI QR code client-side.
- **S1P design system** (`design-system/`, Phase 5) — tokens, Sora + Manrope
  (self-hosted variable woff2), the inline-SVG icon set (`src/components/ui/Icon.tsx`)
  and WebP illustrations. No icon or font package dependency.
- No animation library, no state management library, no UI component library.
  The hero animation and all micro-interactions are CSS/SVG-driven. Added only if a
  genuine need appears (see Decision Log before adding anything new).
- **Backend: Vercel Serverless Functions** (`/api`), same repo/deploy/origin as the
  frontend — see §5's Backend section and §13. As of Phase 5, only the donation
  submission path is live; admin auth/dashboard land in later phases (§10).
- **Database: Neon Postgres**, direct (not the Vercel-managed integration).
- **`drizzle-orm` + `drizzle-kit`** — schema and SQL-file migrations for the four
  tables in `db/schema.ts`. See the Decision Log for why Drizzle over Prisma/raw `pg`.
- **`pg` (node-postgres)** — the actual driver, via `drizzle-orm/node-postgres`, not
  Neon's HTTP/edge driver. See the Decision Log.
- **`zod`** — server-side request validation in `api/_lib/validation.ts`. The
  client's own validation (`validateConfirmationForm`) is UX only; the server never
  trusts it.
- **`bcryptjs`** — pure-JS bcrypt (not the native-binding `bcrypt` package),
  chosen specifically to avoid cross-compiling a native module between this
  Windows dev machine and Vercel's Linux runtime.
- **Vercel Blob** — screenshot storage, uploaded directly from the browser via
  `@vercel/blob/client`'s `uploadPresigned()`/`handleUploadPresigned()` client-upload
  pattern (bypasses the serverless function body-size limit). As of the OIDC
  migration (Decision Log), this uses Vercel's Signed URLs flow — OIDC
  (`VERCEL_OIDC_TOKEN` + `BLOB_STORE_ID`) authenticates the server, no
  `BLOB_READ_WRITE_TOKEN` involved — against the project's Private Blob store.
- **Deployment: Vercel**, auto-detected as a Vite static build for the frontend, plus
  the `/api` serverless functions. See §13.

## 3. Design System (Phase 5)

The visual layer is the S1P design system in `design-system/` (brand book, component
rules, tokens, fonts, illustrations, a React reference bundle that is _ported_, never
loaded). Real behaviour, data, copy and API contracts in this repo always win over
anything the design docs assumed. Phase history: `Docs/PHASE5_REDESIGN_PLAN.md`.
The Phase 4A–4D audits stay in `Docs/` as history only.

### Visual direction

A playful illustrated world on a geometric editorial structure: warm cream pages, flat
colour-blocked people on a dark crust ground line, a pizza that is always missing one
slice. Pizza is the palette's starting point; the subject is always people and
generosity. The donation path is the calmest place on the site: expression drops,
controls lead, every state is explicit. No gradients, no glassmorphism, no emoji in
system UI, no fabricated figures, testimonials or beneficiaries.

### Tokens

- `design-system/tokens/tokens.json` is the single source. `npm run tokens`
  regenerates `src/styles/tokens.css` (committed, never hand-edited);
  `npm run tokens:check` runs in CI and fails when it is stale.
- CSS variables keep the token names (`--color-action-primary`, `--space-6`,
  `--radius-card`, `--motion-duration-entrance`, `--font-display`). Light theme on
  `:root`; `[data-theme="dark"]` is fully defined but **not shipped** (light only at
  launch); components use semantic tokens only, so dark would work without edits.
- `src/styles/index.css` exposes them to Tailwind with `@theme inline`:
  `bg-canvas / surface / elevated / story / inverse`, `text-ink / ink-2 / ink-brand /
ink-inverse / ink-on-primary`, `bg-action(-hover/-pressed)`, `border-line /
line-strong / line-ink`, `success / warning / error / info (+ -soft)`,
  `rounded-ticket / input / chip / card / slab`, `shadow-offset(-sm) / float / focus`,
  `ease-standard / exit / emphasized / spring`, `font-display / text / mono`. Type
  styles are classes named after their tokens (`display-hero`, `heading-1`, `body`,
  `label` ...); display sizes are fluid (`clamp()` in `index.css`).

### Colour

Mozzarella cream (page), crust brown (text and line), tomato (identity and action),
golden cheese (warmth, never text on light grounds), basil (growth, success), soft
rose (storytelling ground). Roughly 70% cream/neutral, 15% crust, 10% tomato, 5% gold
and basil. Pages alternate bands: canvas, rose story, canvas, ...; never two tinted
bands in a row; the footer and closing call to action are the inverse crust band
(`s1-inverse` makes focus rings gold there). `color-action-primary` (tomato-600) is the
only fill for the contribution action, one per view. Tomato-500 is for shapes and
display type 24px+ only (4.3:1 with white). Contrast was re-computed for every pair in
use in Phase 5E; the closest is tomato-600 text on the rose band at 4.35:1, so tomato
text is not used there.

### Type, shape, surfaces

Sora (display) for headings and figures, Manrope 500 (650-800 for labels) for text,
mono only for admin ids. Each radius means something (ticket, input, chip, card, slab,
pill). Depth is flat colour and the hard `shadow-offset` (a graphic device on stickers,
at most two per viewport); `shadow-float` only for things that float. Icons: 24px grid,
2px stroke, `currentColor`; brand motifs are expression and never replace icons.
Logo: a type-only wordmark stand-in until a real logo is supplied.

### Motion

"Motion has a beginning and an end": scenes rise in once, figures settle, then
everything is still. Tokens (`--motion-*` in `tokens.css`): durations 80/140/220/360/
560/900/1400ms, four easings, staggers 40/80/160ms, distances 8/24/64px. Animate
`transform` and `opacity` only (documented exception: `grid-template-rows` 0fr to 1fr
for the FAQ and the mobile menu). The hero scene, section scenes and reveals run once
and never replay. Nothing loops except a pending-state indicator (spinner, loading
skeleton: class `motion-pending`).

**Reduced motion** (single, global, in `index.css`): transitions and animations collapse
to an instant change and smooth scrolling is off, with the pending-spinner exception
turning slowly. `usePrefersReducedMotion()` is the one JS-side check; `Illustration` is
never armed under it. The Tailwind v4 gotcha still holds: `translate-*`, `scale-*` and
`rotate-*` set standalone properties, so list `translate`/`scale` explicitly in a
`transition-[...]` (or use `transition-transform`).

### Illustrations

`<Illustration name>` (`src/components/ui/Illustration.tsx`) shows the approved WebP
scenes (`src/assets/illustrations/s1p/`): `srcSet` 1x/2x, intrinsic size, lazy except
`priority` (the home hero only, with the square scene below 900px), a cream plate
(always on in dark theme), a one-time 35%-visible entrance. Placement: 001/002 hero,
003 Mission, 004 beside the donation flow (lg+ only), 006 About origin, 008 success
step (only after the API confirms), 009/010 gallery and admin empty/error states.
005 (people strip), 007 (volunteering), 011 (search) and 012 (404) are not used. Photos
and illustrations never share a frame.

### Accessibility expectations

WCAG 2.2 AA. `focus-ring` on every interactive element (global `:focus-visible`), 44px
touch targets, visible labels with Required/Optional as words, errors linked by
`aria-describedby` with an icon, live regions for status, native `<dialog>` for trap and
return of focus, semantic headings. See §8.

## 4. UX Rules — Donation Flow

Amounts are **user-entered**, never preset buttons. Valid UPI range: **₹1–₹3000**. ₹500 is the _encouraged_ "one pizza" amount, not a minimum (Phase 4D; amount raised from ₹300 later).
Above ₹3000: the amount field shows a message directing the donor to call a
placeholder phone number (rendered as a real `tel:` link, so tap-to-call already
works on mobile — only the number itself is a placeholder).

Built in Phase 2 as two small, separate state machines rather than one large one —
see `src/components/donation/donationReducer.ts` and
`confirmationFormReducer.ts`, and the Architecture section below for why they're
split.

**Outer flow** (`DonationStep`, one per screen the donor sees):

```
amount → payment → confirmation → success
```

1. **amount** — donor enters an amount, validated live (₹1–₹3000); above ₹3000
   shows the call-us message instead of letting them proceed.
2. **payment** — QR code (real, generated client-side, encoding a UPI deep link
   with the donor's amount pre-filled), UPI ID, copy-UPI button, min/max guidance,
   "I've Paid" CTA. Never claims the app verifies payment automatically.
3. **confirmation** — form: full name, address, amount paid (pre-filled from step
   1 but independently re-validated), payment screenshot upload. Has its own
   internal submission lifecycle (below).
4. **success** — quiet confirmation (no confetti), "Back to Home" (resets the
   whole flow) + "Share the Mission" actions.

**Confirmation form's own lifecycle** (`SubmissionStatus`, nested inside step 3):

```
idle → submitting → (success bubbles up to the outer flow)
                  ↳ error (back to idle, all field values and the uploaded
                    file preserved, user can retry)
```

Validation runs synchronously on submit attempt (see `validateConfirmationForm`),
so there's no separate visible "validating" state — see the Decision Log for why
that was cut from the originally-sketched idle/validating/submitting/success/error
list.

**Screenshot upload** has its own independent state machine (`UploadState`):
empty → uploading → uploaded, with invalid and error as side branches. Drag-over
and hover are separate, transient, presentation-only states that never touch this
machine. See the Decision Log for why "uploading" here means client-side
processing, not a network call.

## 5. Architecture

### Repo-level structure (as of Phase 1's backend)

```
api/                  Vercel Serverless Functions — see the Backend section below
db/                   Drizzle schema, DB client, generated SQL migrations
shared/               Plain constants imported by BOTH src/ and api/ (see below)
src/                  The frontend — see Folder structure below
```

`db/` and `shared/` are outside `src/` deliberately: `src/`'s own tsconfig
(`tsconfig.app.json`) targets the browser (DOM lib, `import.meta.env`), while `api/`
and `db/` run in Vercel's Node.js runtime and are checked under a separate
`tsconfig.api.json` (Node lib, no DOM). `shared/` has neither runtime's
environment-specific globals, which is exactly why the two donation limits
(`shared/donationLimits.ts`, `shared/screenshotLimits.ts`) live there instead of
inside `src/components/donation/config.ts` — that file reads `import.meta.env`,
a Vite-only global that would throw if imported from a Node function.

### Backend

```
api/
  donations/
    index.ts          POST — creates a donation (public, rate-limited)
  gallery/
    index.ts           GET (public, list) / POST (admin, create record)
    [id].ts             DELETE (admin) — deletes the row, then best-effort
                        deletes the underlying blob
    [id]/
      image.ts           GET (public, no auth) — streams the image bytes;
                        see Decision Log for why this is public despite the
                        project's one Blob store being fixed Private
  uploads/
    screenshot.ts      POST — issues a constrained Vercel Blob presigned upload URL
                       (OIDC-authenticated `issueSignedToken`, no read-write token)
  admin/
    login.ts           POST — bcrypt-verify + create a DB-backed session
    logout.ts          POST — delete the session row + clear the cookie
    me.ts              GET — current admin identity via requireAdmin, or 401
    donations/
      [id]/
        screenshot.ts   GET — requireAdmin, then streams that donation's
                        private screenshot Blob server-side (see Decision Log)
    uploads/
      gallery.ts         POST — admin-gated counterpart to uploads/screenshot.ts;
                        requireAdmin runs before any signed token is issued
  _lib/                Business logic, imported by route handlers AND by
                        integration tests directly — never inlined into a handler.
                        Vercel's convention: an underscore-prefixed folder under
                        `api/` is never treated as a route.
    validation.ts       Zod schemas — the server-side re-validation of every rule
                        the frontend already enforces client-side for UX.
    donations.ts        createDonation() — idempotency check, rate limit, screenshot
                        magic-byte verification, insert. See its own doc comment
                        for the exact, deliberate order of these steps.
    gallery.ts           createGalleryImage/listGalleryImages/
                        getGalleryImageById/deleteGalleryImage/
                        toPublicGalleryImage — mirrors donations.ts's shape.
    password.ts          hashPassword/verifyPassword — pure bcrypt, deliberately
                        with no db/client.ts import (see Decision Log).
    auth.ts               Session lifecycle: createSession, getAdminIdentity,
                        requireAdmin, invalidateSession, cookie helpers.
    rateLimit.ts         Postgres-backed fixed-window counter, shared by the
                        donation and login endpoints via a purpose-prefixed
                        key (`donation:<ip>` / `login:<ip>`) — see Decision Log.
    magicBytes.ts         Real image-signature sniffing, not just declared MIME
                        type — also exports verifyBlobIsRealImage(), shared by
                        donations.ts and gallery.ts (extracted in Phase 11).
    blobCleanup.ts         safeDeleteBlob() — best-effort blob deletion, also
                        shared by donations.ts and gallery.ts (extracted in
                        Phase 11; previously duplicated inside donations.ts).
    http.ts               sendError/sendJson/getClientIp/methodNotAllowed — shared
                        request/response helpers used by more than one route.
```

`api/donations/[id].ts` (`GET` detail / `PATCH` status, both admin-only via
`requireAdmin`) and `api/donations/index.ts`'s `GET` branch (paginated,
status-filterable list + summary) back the admin dashboard — see the
Frontend section below.

### Admin frontend

A second Vite entry, separate from the public donor-facing SPA:

```
admin.html                    New HTML entry, mounts into #admin-root
src/admin/
  main.tsx                    Entry point
  AdminApp.tsx                 Owns auth-check state + which of 2 views is showing
  api.ts                       fetch wrappers for /api/admin/* and /api/donations
  LoginPage.tsx
  DashboardPage.tsx             Summary tiles + status filter + paginated table
  SubmissionDetail.tsx           Full record + screenshot + status-change buttons
```

Reuses `src/components/ui/Button.tsx` and `src/components/donation/FormField.tsx`
rather than duplicating them — both were already generic enough to not be
donation-flow-specific. `vite.config.ts`'s `build.rollupOptions.input` builds
`admin.html` as its own bundle, verified (by comparing actual output byte
counts, not assumed) to add nothing to the public page's own download.

### Frontend folder structure

```
src/
  components/
    layout/           Footer (page shell itself lives in App.tsx — see below)
    navigation/       Header/nav
    hero/             Hero section + signature animation
    mission/          "Why One Pizza Matters" + its static EchoMark visual
    impact/           Impact stats + useCountUp hook
    donation/         The donation flow (see below)
      steps/          One component per DonationStep screen
    testimonials/     Homepage testimonials card, shared quote parts + data
    faq/              Accordion + FAQ content
    ui/               Small reusable primitives (Button, Container, TextLink,
                       useScrollReveal, usePrefersReducedMotion, TwoTrack,
                       IllustrationSlot, SectionDivider, ClosingBand) — added on
                       real reuse, not speculatively
    illustrations/    Phase 4C art: TrustSeal, ViewfinderMark, WedgeOnNotebook
                       (thin components over supplied PNGs, via DecorativeImage)
                       and illustrationTokens.ts (Tier A line weight/opacity,
                       used by the code-drawn EchoMark in mission/)
  assets/illustrations/  The processed PNGs those components import (Vite hashes
                       them). Originals: art/phase4c/preview/ (not shipped)
  testimonials/       The Voices page (testimonials.html entry)
  styles/             Global CSS, Tailwind entry, design tokens, shared .reveal
                       and .step-enter entrance utilities
  App.tsx             Composes all sections in page order; no page-shell
                       component was introduced since App.tsx doing this
                       directly is already small and clear
  main.tsx
```

Grown incrementally per phase — this file is updated whenever a new top-level folder
is added. No `layout/` "PageShell" component exists because `App.tsx` rendering
`<Header /><main>...sections...</main><Footer />` directly is already the simplest
possible expression of that — wrapping it in another component would be an
abstraction with no second caller.

### Donation folder in detail

```
donation/
  config.ts                      Placeholder UPI ID / phone / min-max — one file
  types.ts                       DonationStep, UploadState, FormErrors, etc.
  donationReducer.ts             Outer step machine
  confirmationFormReducer.ts     Form fields + validation + submission lifecycle
  donationService.ts             MOCK submission boundary (see below)
  useScreenshotUpload.ts         Upload state machine, independent of the form
  ScreenshotUploader.tsx         Presentational, fully controlled
  CopyUpiButton.tsx              Copy → Copied ✓ → Copy, reused nowhere else yet
  FormField.tsx                  Label + inline-error wrapper shared by 3 fields
  DonationSection.tsx            Orchestrator: owns donationReducer, renders the
                                  current step
  steps/
    AmountStep.tsx
    PaymentStep.tsx
    ConfirmationStep.tsx         Owns confirmationFormReducer + useScreenshotUpload
    SuccessStep.tsx
```

### Component conventions

Components sized by actual UI responsibility, not by arbitrary granularity. A
section (e.g. Hero) is one component tree with sub-components only when a piece is
independently reusable or independently testable (e.g. the hero's animated SVG
mark). No single giant page component; no premature splitting of markup that's used
once.

### State management

Local `useState`/`useReducer` only. No global state library — nothing on this
single-page site needs it. The donation flow uses small explicit state machines
(discriminated unions + reducers), not piles of booleans — detailed below.

### Donation state architecture (why two reducers, not one)

`donationReducer` (which screen is showing) and `confirmationFormReducer` (the
form's own fields/errors/submission status) are deliberately separate, owned by
different components (`DonationSection` and `ConfirmationStep` respectively)
instead of one large reducer threaded through props:

- They change for different reasons, on different timescales. The outer step
  changes a handful of times per donation (4 possible values, advanced by
  discrete user actions). The form's fields change on every keystroke. Merging
  them would mean every keystroke re-evaluates step-transition logic that has
  nothing to do with typing.
- The confirmation form is the only place that needs field-level state at all —
  `AmountStep`, `PaymentStep`, and `SuccessStep` have no form fields. Giving the
  outer reducer that responsibility would make it own state most of its own
  action handlers never touch.
- Each is small enough to hold in your head on its own: 4 actions for the outer
  flow, 4 for the form. A merged reducer would be a single large switch mixing
  two unrelated concerns, harder to explain and harder to test in isolation.

The screenshot upload state (`useScreenshotUpload`) is a _third_, separate piece,
for the same reason again: it has its own lifecycle (empty → uploading → uploaded,
plus invalid/error branches) that doesn't map onto either the step flow or the
text-field values. `ConfirmationStep` composes all three (the form reducer, the
upload hook, and a callback to advance the outer reducer) rather than any one of
them knowing about the others' internals.

**Why no "validating" state:** the original sketch (idle → validating →
submitting → success → error) included a visible validating step, but validation
here (`validateConfirmationForm`) is a synchronous, instant field-checking
function — there's no async work to show a state for. Adding one would mean a
state that's true for 0ms in practice, rendered for no user-visible reason. If
validation ever needs to become async (e.g. a real-time address lookup), this is
the seam where that state would get added back.

### Form architecture

`confirmationFormReducer.ts` separates validation (`validateConfirmationForm`, a
pure function taking values + upload state, returning an errors object) from state
transitions (the reducer itself). This means validation can be reasoned about and
changed without touching how the form's state machine works, and the exact
messages ("Please enter your name.", etc.) live in one place matching the spec
text exactly.

Editing a field clears only _that_ field's error (`FIELD_CHANGED` clears
`errors[field]`, not all of `errors`), so correcting your name doesn't hide a
still-real address error. Errors don't reappear until the next submit attempt —
this project deliberately does not re-validate on every keystroke, since that
tends to read as the form scolding you mid-sentence rather than confirming a
finished field. Submission failure (`SUBMIT_FAILED`) never clears `values` — the
donor's typed data always survives an error.

### Upload handling

"Uploading" in `useScreenshotUpload` is honest about what it represents: there is
no backend yet, so nothing is transferred over a network when a file is selected.
The state models _local processing_ (generating a preview via
`URL.createObjectURL`), with a short synthetic minimum delay (500ms) purely so the
state is visible instead of an imperceptible flash — this is disclosed in a code
comment, not left to look like a fake "upload succeeded" claim. The real transfer
of the file happens once, bundled into the whole form's submission, when
`donationService.submitDonation` is called with the `File` object attached.

Object URLs are revoked (`URL.revokeObjectURL`) whenever a file is replaced,
removed, or the component unmounts while one is still held, tracked via a ref
(not state) specifically so the revocation can happen inside effect cleanup
without triggering a render.

### Backend boundary

`donationService.ts` exports one function, `submitDonation`, whose signature
(accepts a `DonationSubmission`, resolves on success, throws on failure) is the
entire contract every component depends on. As of Phase 1, its implementation is
real — it uploads the screenshot to Vercel Blob, then POSTs the donation metadata to
`POST /api/donations` — but nothing above it changed at all: not `ConfirmationStep`,
not either reducer. That's the payoff of having designed the boundary before a real
backend existed. `DonationSubmission` gained one field, `idempotencyKey`, generated
once per submission attempt in `ConfirmationStep` (not per HTTP request) so a retry
of the same attempt is safely absorbed server-side rather than creating a duplicate
row — see `api/_lib/donations.ts`'s doc comment. Still intentionally not over-built
with retry logic, request cancellation, or a generic API client, since none of that
has a real requirement yet.

### Testimonials: homepage card and Voices page

The homepage shows testimonials in one bordered card of constant height
(`Testimonials.tsx` + `QuoteSlide.tsx`): two from `md`, one below, each slide a fixed
height with its text clipped to whole lines (lead 5 on phones / 6 from `md`, second 7).
At every width a quote under 80 characters (`SHORT_QUOTE_CHARS`) is set larger.
A quote that is actually cut off (measured by `useIsClipped`: `scrollHeight` against
`clientHeight`, re-checked by `ResizeObserver` and when fonts load) fades out with a
`mask-image` and gets a "See more" link to `/testimonials.html#<id>`.

`testimonials.html` (`src/testimonials/`, a Vite entry like Gallery) shows every
testimonial in full: the longest featured on a rose slab, the rest in a CSS-column
wall. It is reachable **only** from that card ("See more" and "Read all voices"); do
not add it to the Header, mobile menu or Footer (tests enforce this). `useHashTarget`
scrolls to, focuses and briefly highlights the article named in the hash. Each entry
in `testimonialsData.ts` has a stable `id`; anonymous ones are `supporter-n`.

### Testimonial transition approach

The crossfade is hand-rolled with a small `phase` state machine
(`idle → exiting → entering → idle`) rather than an animation library, matching
the project's existing "no new dependency until there's a genuine need" stance
(see the hero's own decision not to add `motion/react`). Advancing calls
`goTo`, which fades the current pair out, swaps the index after the exit
transition's duration, then fades the new pair in.

The entering → idle handoff was originally done via a double
`requestAnimationFrame`, which is the standard technique for "wait one paint tick
so the browser commits a style before transitioning it." That turned out to be
fragile: rAF only fires on an actual paint tick, and real browsers throttle rAF
heavily (sometimes almost to a stop) in backgrounded tabs — a transition that
started right as a user switched tabs could get stuck invisible waiting for a
frame that never comes in time. It was replaced with a synchronous forced
reflow (reading `element.offsetHeight`) instead, which commits the intermediate
style immediately regardless of whether the page is currently painting, so the
follow-up class change reliably animates. This was caught by directly testing the
built page's behavior, not by inspecting the code — see the note in the hero
philosophy above about the same lesson from the "Absorbed Facet" bug.

Autoplay pauses on hover/focus (`isPaused`) and is skipped entirely under
`prefers-reduced-motion: reduce`, in which case `goTo` also skips the phase
choreography and jumps the index directly — no invisible mid-transition frame for
reduced-motion users to sit in.

### Styling

Tailwind utility classes for layout/spacing/color. Design tokens (colors, font
families) defined once as CSS custom properties / Tailwind theme extensions, not
repeated as raw hex values in components. The hero's keyframe animations live in a
small dedicated CSS file (`hero.css` or CSS module) because expressing a multi-stage
transform/opacity sequence in Tailwind utility classes alone would hurt readability
more than it helps — this is an intentional, documented exception, not utility-class
avoidance in general.

### Utility functions

Added only when a piece of logic is used in more than one place (e.g. currency
formatting for ₹ amounts once the donation flow exists).

### API / service boundaries

`src/components/donation/donationService.ts` is the only one so far — see its
own section above. No generic `services/` folder was introduced for a single
function; if a second real API call appears in Phase 3+, that's the point to
introduce one.

## 6. Decision Log

- **Tailwind v4 over v3** — simpler setup via `@tailwindcss/vite`, no separate
  PostCSS config needed, and it's the current version going forward.
- **No animation library for the hero** — the "Gathering Point" concept only needs
  a handful of elements animating transform/opacity on staggered CSS keyframes.
  Reaching for `motion/react` here would be paying a bundle-size cost for something
  native CSS already does well. (Re-evaluate for Phase 2/3 micro-interactions if a
  genuine orchestration need shows up — e.g. coordinated enter/exit state changes in
  the donation flow.)
- **No gradient hero, solid cream background** — explicit user requirement, also
  avoids the single most common "AI-generated landing page" tell.
- **Donation amounts are user-entered, not preset buttons** — overrides the PRD
  (which specified ₹300/₹500/₹700/₹1000 preset buttons) per direct, later user
  instruction. UPI range was ₹300–₹3000 (PRD said ₹300–₹1000; superseded); Phase 4D later made the "one pizza" figure an encouraged amount rather than a minimum, with a floor of ₹1; that figure is now ₹500 (see the entry below).
  Above-₹3000 donors are directed to call a phone number instead.
  See `Docs/02UI_UX.md` §5.1, which already reflects this.
- **Static HTML/CSS/JS (per PRD) rejected in favor of React + TypeScript +
  Tailwind** — direct user instruction; this is a portfolio piece meant to
  demonstrate frontend engineering, not a minimal static MVP.
- **Testimonials will use an editorial crossfade, not a card carousel** — direct
  user instruction, matches `Docs/02UI_UX.md` §6.2. Built in Phase 2.
- **Hero concept "The Gathering Point" approved as a direction, not a locked
  spec** — user explicitly asked for it to be built, visually evaluated in the
  real composition, and refined if it reads as too literal, generic, decorative,
  or weak. Any deviation from the original concept description will be logged here
  once Phase 1 implementation is evaluated.
- **"Absorbed Facet" chosen over "Bloom Ring" and "Inner Spark"** for the hero's
  arrival effect — user's stated reason: it's the only one of the three that
  completes the existing metaphor (individual → collective) instead of adding a
  decorative effect alongside it, and it does so with one mechanism that also
  answers the separate "should the core evolve over time" question, rather than
  needing two unrelated systems. Full rationale in §3's hero animation philosophy.
- **Facets use 5 hardcoded per-index keyframes instead of the dots' shared
  keyframe + negative-delay stagger** — the delay trick shipped a real bug (4 of 5
  facets visible on first paint, before their dot ever moved), found by the user
  watching the rendered page, not by timing math. Root cause and fix are detailed
  in §3. General lesson worth keeping: a delay-based phase shift is only safe for
  an element whose resting/idle appearance is uniform across the whole cycle; it's
  unsafe for anything with a short, distinct "hidden" window like the facets have.
- **`transform-box: fill-box` on every animated SVG shape** — without it, `scale()`
  and the translate-to-center transform operate around the SVG viewport's origin
  (0,0), not each circle's own center, so dots would arc through the wrong path and
  the core would appear to grow from its top-left corner instead of pulsing in
  place. Easy to miss; documented so it isn't "fixed" back out later.
- **Scroll-aware header uses a 1px sentinel, not a 0-height one** — a zero-height
  element gives `IntersectionObserver` a degenerate bounding box and the ratio
  calculation becomes unreliable. The sentinel sits immediately below the header in
  document flow so "sentinel not intersecting" reliably means "user has scrolled
  past the top."
- **`vite.config.ts` reads `server.port` from `process.env.PORT`** — needed so the
  dev server binds to whatever port the local preview tooling assigns rather than
  always trying 5173 and silently falling back, which broke the preview proxy
  during Phase 1 development.
- **Mission's supporting visual is a small static SVG echo of the hero's own
  motif (`EchoMark`), not photography** — the design skill's asset strategy
  requires real images or generated ones, explicitly bans fake "charity"
  photography built from CSS/div shapes, and the user's Phase 2 brief repeated
  that instruction directly. No real photography asset exists yet, and inventing
  a generic stock-looking image would be worse than not having one. Reusing the
  hero's visual language also literally satisfies "should feel like a
  continuation of the hero" without a new asset dependency.
- **`qrcode.react` added as a dependency** — the payment QR needs to be a real,
  correctly-encoded UPI deep link (`upi://pay?pa=...&am=...`), not an image
  placeholder; this is a small, purpose-built library doing something genuinely
  needed, not decoration. Encodes the donor's already-entered amount, so the UPI
  app can pre-fill it.
- **Testimonials include 2 authored placeholder quotes beyond the one confirmed
  one in `Docs/02UI_UX.md`** — that document's own "Open Content Decisions"
  section lists real testimonial content as still unconfirmed, unlike the FAQ and
  impact figures (treated as fixed spec content and not extended). Without a
  second and third quote there would be nothing for the crossfade transition to
  demonstrate. Named with realistic first names and specific roles, not "Jane
  Doe"-style placeholders — flagged clearly in `testimonialsData.ts` as
  placeholder content pending real donor quotes.
- **Testimonial attribution uses `<p>`, not `<footer>`** — `<footer>` nested
  inside `<blockquote>` still maps to the page's `contentinfo` landmark role per
  the HTML/ARIA spec (blockquote isn't one of the sectioning elements that
  suppress it), which would have put two "footer" landmarks on the page. Found
  by inspecting the actual accessibility tree, not by code review.
- **`useScrollReveal` (opacity/translateY-on-first-view) extracted as a shared
  hook instead of copying the hero's entrance CSS per section** — Mission,
  Impact's heading, Testimonials' heading, FAQ's heading, and the donation
  success state all needed the same "fade and lift in once, respect reduced
  motion" treatment. Building it once as a hook + one shared `.reveal` CSS class
  avoided five near-identical small CSS files. The donation section's _outer_
  container deliberately does NOT use it, since its `step-enter` transition
  already serves as its own entrance — stacking both would be two mechanisms
  doing the same job.
- **`useCountUp` restructured around a lazy `useState` initializer instead of
  calling `setValue` synchronously inside the effect body** — the stricter
  `react-hooks/set-state-in-effect` lint rule (from the React Compiler-aligned
  version of eslint-plugin-react-hooks) flags that pattern. Reading
  `prefers-reduced-motion` once via a lazy initializer and branching on the
  resulting state, rather than checking it fresh inside the effect, satisfies
  the rule without changing behavior.
- **`@typescript-eslint/no-unused-vars` configured with `argsIgnorePattern:
'^_'`** — added so `donationService.submitDonation`'s parameter (which exists
  to define the mock's type contract, not to be read yet) doesn't need a
  disable comment. Applies project-wide as a convention, not a one-off.
- **Donation flow steps move keyboard/screen-reader focus to the new step's
  heading on mount (`useAutoFocus`)** — found during the Phase 3 accessibility
  audit: advancing a step (e.g. clicking "Donate One Pizza") removes the
  clicked button from the DOM, and browsers silently reset focus to `<body>`
  when the focused element disappears. A keyboard or screen reader user got no
  indication anything had happened. Each step's `<h2>` now has `tabIndex={-1}`
  (focusable programmatically, not in the normal tab order) and is focused via
  a one-line effect on mount. Verified end-to-end: focus lands on the correct
  heading after every transition, including into the success state.
- **Confirmation-form validation failure focuses the first invalid field**
  (`FIELD_FOCUS_ORDER` in `ConfirmationStep.tsx`) — same audit, same root
  cause class: `aria-describedby` associates an error with its field, but
  doesn't announce anything until that field is _focused_. Without moving
  focus there, a screen reader user who submits an incomplete form hears
  nothing change. Priority order (name → address → amount → screenshot)
  matches the form's visual order.
- **Mobile menu returns focus to its toggle button when closed via Escape**
  — same class of bug again: the mobile nav's links are conditionally
  rendered, so closing the menu while focus rests on one of them stranded
  focus at `<body>`. Fixed by focusing the toggle button (`menuToggleRef`) in
  the Escape handler specifically. Deliberately _not_ applied to the nav
  links' own `onClick` (which still just closes the menu) — those clicks are
  real navigation to a page section, and forcing focus back to the toggle
  button would fight the browser's own fragment-navigation focus behavior for
  no benefit.
- **Testimonial dot indicators no longer animate `width`** — found via the
  Phase 3 performance pass: `transition-[width,background-color]` was the one
  place in the codebase still animating a layout-triggering property, against
  the project's own transform/opacity-only motion rule (§3). Fixed by giving
  every dot a fixed-width visual `<span>` and animating `transform: scaleX()`
  from a `origin-left` instead — same growing-pill look, compositor-only.
  This also surfaced a second, unrelated bug in the same element: the dots
  were only 6-24px, far under the 44px touch-target minimum. Fixed together
  by separating the (small) visual pill from the (44px) clickable button.
- **Testimonial navigation uses `role="group"` + `aria-current`, not
  `role="tab"`/`role="tablist"`** — the original Phase 2 implementation used
  the ARIA tabs pattern, which implies arrow-key roving focus between tabs
  per the WAI-ARIA Authoring Practices. That keyboard behavior was never
  built. Claiming the widget role without its required interaction is worse
  than not claiming it — a screen reader user would be told they're in a
  tablist and then find arrow keys do nothing. Switched to a lighter, honest
  pattern: plain buttons, grouped for context, marked current via
  `aria-current`.
- **Error text recolored from `--color-red` to `--color-red-deep`** — the
  Phase 3 contrast audit computed `#E63946` on the page's cream background at
  ≈3.96:1, under the 4.5:1 WCAG AA minimum for normal-size text (it clears
  the 3:1 minimum for large text and for non-text UI elements like icons and
  borders, which is why those usages were left alone). `#C92C3A`
  (`--color-red-deep`, already in the palette as the button hover/active
  shade) computes to ≈5.1:1 and was reused for this rather than introducing a
  new color. Applies to `FormField`'s error text, the amount-step validation
  messages, the screenshot uploader's invalid/error text, and the
  confirmation form's submission-failure alert.
- **Outfit 500 added as a third self-hosted weight** — the Phase 3 asset
  audit found four places (`Header` nav links, the PaymentStep UPI-ID
  display, testimonial quotes) requesting `font-display` at `font-medium`
  (500), but only Outfit 600/700 were ever imported, so browsers were
  silently substituting the nearest loaded weight. Rather than flattening
  those four spots to 600 (losing a real, intentional mid-weight tier between
  body text and UI-semibold labels), the missing weight was added — a small,
  justified cost for correctness instead of an accidental one-size type
  scale.
- **The favicon and README were still the unedited Vite scaffold defaults**
  — found during the Phase 4 production-readiness audit, not before. The
  favicon was a generic purple gradient mark completely unrelated to the
  brand (exactly the kind of leftover-template tell this project spent three
  phases avoiding elsewhere); the README still read "React + TypeScript +
  Vite" with generic template instructions. Both were replaced (favicon: a
  small cream-and-red mark reusing the hero's own core-circle motif; README:
  a full engineering case study). Neither had been touched since the Phase 1
  scaffold step, and nothing in Phases 1–3 had reason to open either file —
  a reminder that a fresh, dedicated production-readiness pass finds things a
  feature-by-feature review structurally cannot.
- **UPI ID and phone number moved to env-overridable config**
  (`VITE_UPI_ID`, `VITE_PHONE_NUMBER` in `.env.example`, read in
  `donation/config.ts` with the existing placeholder values as fallback) —
  these are public configuration, not secrets (a UPI ID and a contact number
  are meant to be publicly visible to donors), so this isn't a security
  measure. It means the real values can be set once in Vercel's project
  settings and take effect on the next deploy, with no code change and no PR.
  The QR code is generated client-side from `upiId`, so updating it updates
  the QR automatically — there's no separate static image to remember to
  swap.
- **The Open Graph share image was generated by rendering hand-written SVG
  onto an in-browser `<canvas>` and exporting `toDataURL('image/png')`**,
  rather than a design tool — no image-generation tool was available in this
  environment. The SVG source is kept at `scripts/og-image-source.svg` for
  future edits. Deliberately restrained to match the rest of the site: solid
  cream background, the hero's own core-circle-plus-faint-outline-dots motif,
  bold typography, no gradient.
- **Deployed via `vercel deploy --temporary`, then a named project was
  created explicitly (`vercel project add sacrifice-one-pizza`) after the
  auto-derived project name was rejected** (Vercel's project-name validation
  rejected whatever name it tried to derive from the working-directory path;
  explicitly naming the project sidestepped the issue rather than debugging
  the auto-derivation logic further — not worth the time for a one-time
  setup step).
- **Git history reconstructed as logical feature-area commits, not a literal
  replay of development** — this project wasn't committed incrementally
  during Phases 1–3, so the commit history was built after the fact, grouped
  by concern (scaffold → design system/hero → core sections/donation →
  testimonials/FAQ → production config → docs) rather than by literal
  chronological diffs. This is an honest labeling distinction worth keeping:
  the commits are real and the grouping is meaningful, but they don't
  represent a turn-by-turn history of every bug fixed along the way (those
  are documented in this file's Decision Log entries instead).
- **Drizzle ORM + Drizzle Kit, not Prisma** — the schema is four small tables;
  Prisma's binary query engine adds real cold-start/bundle-size cost inside a
  Vercel serverless function for no corresponding benefit at this scale, and
  Drizzle's SQL-file migrations stay readable in review. Raw `pg` with hand-written
  SQL was also considered and rejected only because it throws away type-safe
  queries and migration tooling for no real savings at 4 tables.
- **`pg` (node-postgres) as the driver, not `@neondatabase/serverless`** — the HTTP
  driver is Neon-specific and holds no persistent connection to wrap in a
  transaction, which would have ruled out transaction-based test isolation later.
  Plain `pg` against Neon's pooled connection string is the same code path locally,
  in CI (a plain Postgres service container), and in production — one driver, not
  two divergent ones to keep in sync.
- **Neon connection pool cached at module + `global` scope**
  (`db/client.ts`) — avoids opening a fresh Postgres connection on every request; a
  warm Vercel serverless instance reuses the pool across invocations.
- **`amountPaid` stored as a whole-rupee integer, never a float or paise** — the
  donation UI has never collected sub-rupee amounts (₹1–₹3000, no decimal input
  anywhere), so paise would be a unit-conversion concern invented for a precision
  requirement that doesn't exist here.
- **Idempotency key checked before the rate limiter and before re-verifying the
  screenshot, not after** (`api/_lib/donations.ts`) — a retry of an
  already-accepted submission (network blip, double-click) is free: it costs no
  rate-limit quota and re-fetches nothing. Only a genuinely new submission pays for
  the rate-limit check and the image verification.
- **Rate limiting is a Postgres fixed-window counter, not Redis/Upstash** — this is
  a low-traffic donation form, and Postgres is already a hard dependency; the
  fixed-window's known imprecision (a burst spanning two windows could allow
  briefly under 2x the limit) is an accepted, documented tradeoff against the
  complexity of a sliding window or token bucket this traffic level doesn't need.
  Implemented as a single atomic `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`
  upsert specifically so there's no separate check-then-write race to reason about.
- **Screenshot uploads go directly from the browser to Vercel Blob**
  (`@vercel/blob/client`'s `uploadPresigned()`/`handleUploadPresigned()` pattern),
  not through this app's own API route body — Vercel serverless functions cap
  request bodies well under the 8MB this app allows for a screenshot;
  client-direct upload sidesteps that limit entirely rather than raising it or
  hand-rolling multipart streaming.
- **Migrated the client-upload flow from `handleUpload()`/`upload()` to
  `handleUploadPresigned()`/`uploadPresigned()` (Vercel Signed URLs), and
  screenshot blobs now use `access: 'private'`, not `'public'`** — superseding
  the two entries below. Root cause: Vercel's dashboard "Connect to Project"
  flow now provisions Blob access via OIDC (`VERCEL_OIDC_TOKEN` +
  `BLOB_STORE_ID`) by default and no longer mints a `BLOB_READ_WRITE_TOKEN` for
  that path, confirmed by reading current Vercel documentation directly (not
  assumed) and by observing that `vercel env pull` added `VERCEL_OIDC_TOKEN`
  but no read-write token after connecting this project's existing Private
  store. `handleUpload()` requires that static token to sign client tokens —
  it cannot use OIDC — so it stopped being viable without deliberately
  re-provisioning a token type Vercel's own flow no longer sets up by default.
  `handleUploadPresigned()` is the documented, currently-supported
  presigned-URL counterpart: it accepts OIDC credentials directly via
  `issueSignedToken()`, so no long-lived token exists anywhere in this flow.
  This also resolves the access-level limitation below for real: unlike the
  old `handleUpload` client token, `uploadPresigned()`'s `access` option is a
  real, enforced part of the presigned-URL flow against this project's
  actual Blob store, which is genuinely configured Private — not an
  unverified claim layered on top of a public store. See §12 for the
  resulting caveat this introduces (an existing admin-dashboard `<img>` tag
  that predates this migration).
- ~~Screenshot blobs use `access: 'public'` with a random path, not
  `'private'`~~ — **superseded, see above.** Originally investigated and
  rejected specifically because it didn't hold up, not by default: reading
  the installed `@vercel/blob@2.8.0` SDK's own
  `generateClientTokenFromReadWriteToken` source showed the legacy
  `handleUpload` client-upload token's payload never included `access` at
  all, so the server couldn't bind or verify which access level the
  browser's `upload()` call actually requested. That constraint no longer
  applies under `handleUploadPresigned()`/`uploadPresigned()`.
- **Private screenshot retrieval added as its own admin-only route,
  `GET /api/admin/donations/[id]/screenshot`, rather than making the blob
  reachable any other way** — direct follow-up to the OIDC migration above:
  once uploads switched to `access: 'private'`, `donation.screenshotUrl`
  stopped being a URL a browser could fetch at all, which broke
  `SubmissionDetail.tsx`'s direct `<img src>`/`<a href>` usage of it. The new
  route takes only a donation `id`; it looks up that donation's own
  `screenshotUrl` from the database itself (never from anything the request
  supplies) and passes it to the SDK's `get(urlOrPathname, { access: 'private'
})`, which is the documented way to read a private blob server-side —
  confirmed against the installed `@vercel/blob@2.8.0` type definitions, not
  assumed. The response is the streamed image bytes
  (`Readable.fromWeb(result.stream).pipe(res)`), never the underlying Blob URL
  or any Blob/OIDC credential. Gated by the same `requireAdmin()` every other
  admin route already uses — no new auth mechanism. `Cache-Control: private,
no-store` on the response, since this is a donor's proof-of-payment image,
  not something a shared cache should ever hold. The frontend change is a
  one-line swap in `SubmissionDetail.tsx` (`donation.screenshotUrl` →
  `/api/admin/donations/${id}/screenshot`) since an `<img>`/top-level `<a>`
  request to a same-origin URL already carries the admin's session cookie —
  no client-side auth wiring needed. `donation.screenshotUrl` itself is
  unchanged in the schema and in `createDonation`/`listDonations`/etc.; it
  remains the backend's own reference to the object, just no longer served to
  the browser directly.
- **Screenshot pathnames are client-generated random UUIDs, never the donor's
  original filename** — `donationService.ts` derives only a file extension from
  the upload's MIME type; the filename itself never reaches Blob storage, so a
  donor can't influence the storage path (which would otherwise be a path-planning
  and information-leak surface, e.g. a filename revealing the donor's device/app).
- **Real image-signature ("magic bytes") verification on the server**
  (`api/_lib/magicBytes.ts`), not just trusting the declared `Content-Type` — a
  request crafted outside the browser can set that header to anything; the actual
  leading bytes of the uploaded file are checked against known PNG/JPEG/WEBP
  signatures before a donation row is ever created.
- **`donationLimits.ts` and `screenshotLimits.ts` split into `shared/`, outside both
  `src/` and `api/`** — both the ₹1–3000 donation range and the 8MB/PNG-JPEG-WEBP
  screenshot constraints are now enforced independently on the client (UX) and the
  server (the check that actually matters), and needed one source of truth. They
  couldn't live inside `src/components/donation/config.ts` because that file reads
  `import.meta.env`, which doesn't exist in the Node runtime `api/` code runs in.
- **A third TS project, `tsconfig.api.json`, added alongside the existing
  `tsconfig.app.json`/`tsconfig.node.json` pair** — `api/`, `db/`, and `shared/`
  need Node lib/types with no DOM, which is a different compilation target than
  either existing project; referenced from the root `tsconfig.json` the same way
  the other two already are, so `tsc -b` (already `npm run build`'s first step)
  type-checks the backend for free.
- **`tsconfig.api.json` uses `module`/`moduleResolution: "nodenext"`, not
  `"bundler"` (its original Phase 5 setting) — every relative import under
  `api/`, `db/`, and `shared/` needs an explicit `.js` extension as a result.**
  Originally set to `bundler` on the reasoning that Vercel "bundles" these
  functions, so extension-less imports would resolve fine — wrong: the first
  real Vercel deployment failed with `TS2835` on every one of these imports.
  Root cause: this project's `package.json` has `"type": "module"`, so Vercel
  compiles/runs `/api/*.ts` as genuine Node ESM, which — unlike a bundler —
  does not infer extensions on relative specifiers at all; `bundler` resolution
  was checking these imports against the wrong runtime model the whole time.
  `tsc -b` and CI never caught this because `tsc -b` was itself using the same
  too-lenient `bundler` setting — it was internally consistent with its own
  wrong assumption, not with what Vercel would actually do. Fixed by switching
  to `nodenext` (matching Vercel's real behavior) and adding `.js` to every
  relative import (`shared/screenshotLimits` → `shared/screenshotLimits.js`,
  etc.) — the extension refers to the eventual compiled output, the standard
  Node ESM/TS convention, and resolves correctly to the `.ts` source during
  type-checking. This makes local `tsc -b` and CI agree with Vercel's actual
  runtime for the first time; before this fix, "passes CI" and "deploys
  cleanly" were checking two different things without either side knowing it.
- **Vitest's default test environment is `node`, not `jsdom`** — most of this
  project's tests are pure logic (reducers, validators) or backend code with no
  DOM at all; only two files actually render a component or touch `URL`/`File`
  browser APIs, and opt into `jsdom` per-file via a `// @vitest-environment
jsdom` comment instead of paying jsdom's setup cost on every test file,
  including backend ones that will never need it.
- **React Testing Library's cleanup is wired explicitly in `vitest.setup.ts`
  (`afterEach(() => cleanup())`), not left to RTL's automatic detection** — RTL
  only auto-registers cleanup when it detects a _global_ `afterEach`, which
  requires Vitest's `test.globals: true`. This project deliberately keeps
  `globals` off (explicit imports everywhere else), so without this, a
  component rendered in one test stayed mounted into the next test's DOM,
  causing a real "found multiple elements" failure the moment a second test in
  the same file queried the same role — caught immediately by actually running
  the suite, not by inspecting the setup file.
- **Backend integration tests live in a separate `vitest.integration.config.ts`,
  not a second `include` pattern merged into the main config** — the first
  attempt used Vitest's `mergeConfig`, which concatenates array options like
  `exclude` rather than replacing them; overriding `exclude: []` on top of the
  base config's `exclude` (which excludes `*.integration.test.ts`) left the
  files still excluded, so the "integration" run found zero tests. Fixed by
  writing a fully standalone config instead of merging — worth remembering:
  `mergeConfig` is not a safe way to _clear_ an array-valued option.
- **Test isolation between integration tests is a `TRUNCATE` in `beforeEach`
  (`db/testUtils.ts`), not per-test transaction rollback** — the chosen `pg`
  driver could technically support wrapping each test in a transaction, but
  doing so would mean every business-logic function accepting an injectable db
  client instead of importing the shared singleton from `db/client.ts` — a real
  signature change to every function for a benefit (marginally faster test
  cleanup) that doesn't matter at this table count. `TRUNCATE` between tests is
  simpler and needed no changes to the code being tested.
- **Password hashing (`api/_lib/password.ts`) split into its own module,
  separate from session management (`api/_lib/auth.ts`)** — `auth.ts` imports
  `db/client.ts`, which throws at module load if `DATABASE_URL` isn't set;
  bundling the pure `hashPassword`/`verifyPassword` functions into that same
  file would have meant even a test that only exercises bcrypt hashing
  couldn't import the module without a live database configured. Found while
  writing `password.test.ts` as what was supposed to be a zero-dependency
  unit test.
- **Login is timing-safe against email enumeration** — comparing against a
  precomputed dummy bcrypt hash when the submitted email doesn't match any
  admin account, so an unknown-email response and a wrong-password response
  take about the same time. Without it, bcrypt only running when a user is
  actually found makes the two cases distinguishable by response time alone.
- **`rate_limits.ip_address` renamed to `rate_limits.key`** — Phase 7 needed a
  second, independent rate limit (login attempts) sharing the same table and
  mechanism as the donation endpoint's; keying both by bare IP would have let
  a donor's submissions and an admin's login attempts from the same network
  incorrectly share one counter. Renamed rather than adding a second table,
  since the table's whole design (fixed window, atomic upsert) is identical
  for both use cases — only the key and threshold differ. Safe to rename in
  place rather than write a migration for it, since no real deployment had
  used the original column yet.
- **CSP's `style-src` includes `'unsafe-inline'` because inline styles are
  genuinely used** (`App.tsx`'s scroll sentinel, `FAQ.tsx`'s height
  transition) — checked by grepping the codebase before writing the policy,
  not assumed.
- **CSP's `connect-src`/`img-src` narrowed once the Blob access-level
  question was actually settled** — the original Phase 7 policy allowed both
  `*.public.blob.vercel-storage.com` and `*.private.blob.vercel-storage.com`
  on both directives because which access level the app would end up using
  wasn't decided yet. Now that uploads use `access: 'private'` against a
  store that's genuinely Private (OIDC migration, above) and the admin
  dashboard reads screenshots through the same-origin
  `/api/admin/donations/[id]/screenshot` route rather than an `<img>`
  pointed at a Blob URL, neither directive has any real use for either
  domain anymore: `img-src` no longer loads Blob URLs at all (confirmed by
  grepping `src/` — nothing does), and `connect-src` only still needs
  `*.private.blob.vercel-storage.com`, for `uploadPresigned()`'s direct
  browser PUT to the private store's presigned URL. `public.blob...` never
  applied to this store to begin with (access mode is fixed at store
  creation and this store was created Private) and was removed from both
  directives; `img-src`'s Blob entries were removed entirely.
- **Admin dashboard is a second Vite entry (`admin.html` + `src/admin/`), not
  a route inside the existing SPA or a new router dependency** — with exactly
  two internal views (dashboard, submission detail) and zero deep-linking
  requirement, `AdminApp`'s own `useState` is the entire "routing" mechanism
  needed. The separate entry point is what actually keeps admin code out of
  the public bundle; a router wouldn't have helped with that on its own.
- **`GET`/`PATCH` on donations reuse the existing `api/donations/index.ts` and
  a new `api/donations/[id].ts`, both gated by the same `requireAdmin` guard
  built in Phase 7** — no new auth mechanism, no new middleware pattern,
  just calling the one guard that already existed.
- **The dashboard's summary tiles (`getDonationSummary`) always query across
  every donation regardless of the current status filter** — they're meant to
  answer "how many donations exist in total," not "how many match the
  current view," so `listDonations`' `where` clause deliberately isn't
  reused there even though the two functions query the same table.
- **The "reset to loading" setState call was moved out of the data-fetching
  effects in `DashboardPage`/`SubmissionDetail` and into the click handlers
  that actually trigger a refetch** — the same `react-hooks/set-state-in-effect`
  rule already worked around for `useCountUp` (see that Decision Log entry)
  flagged calling `setState` synchronously inside the effect body. Unlike
  `useCountUp`'s one-time initial-read fix, this effect re-runs on every
  `page`/`statusFilter` change, so a lazy initializer alone doesn't cover it;
  the actual fix is that only a user-triggered event (a button click) should
  synchronously reset to "loading," while the effect itself only ever calls
  `setState` inside its async `.then()`/`.catch()` — which was never what the
  rule objected to. Also improved perceived responsiveness: loading state now
  appears the instant the button is clicked, not after the effect gets around
  to running.
- **Verified the admin bundle doesn't inflate the public bundle by comparing
  actual byte counts, not by trusting the multi-page config's intent** —
  `main.js` + the shared chunk together total 374.01 kB, matching Phase 5's
  pre-split single-bundle size of 374.23 kB almost exactly. The small
  admin-specific chunk (~11 kB) is only ever downloaded by someone who
  actually visits `/admin.html`.
- **Solid buttons' resting fill changed from `--color-red` to `--color-red-deep`,
  with a new `--color-red-darkest` (#9f232e) added for hover/active** — a
  Lighthouse audit found white button text on `--color-red` measures 4.17:1,
  under the 4.5:1 WCAG AA minimum for normal-size text (confirmed by
  computing relative luminance, matching this project's established practice
  from the earlier error-text contrast fix, not eyeballed). `--color-red`
  itself is unchanged and still used for icons, borders, and other non-text
  elements, which only need 3:1. This was surfaced to the user as a real
  design-system decision (it changes the primary CTA's default color
  site-wide) rather than changed unilaterally; `--color-red-deep` was chosen
  over an arbitrary new shade specifically because it was already a
  cataloged brand color one step darker. The same bug, freshly introduced in
  Phase 8's own dashboard filter buttons, was caught by grepping for every
  `bg-red` usage rather than assuming Phase 8's code was already clean.
- **`vitest.integration.config.ts` sets `fileParallelism: false`** — the
  first real CI run (Phase 10) found 3 of 20 integration tests failing with
  row counts that were multiples of what each test itself inserted (3→6,
  1→3) and a rate-limit test that never reached its threshold. Root cause:
  Vitest runs test _files_ concurrently by default (each in its own worker),
  but all three integration files share one physical Postgres with no
  per-file isolation — `db/testUtils.ts`'s `TRUNCATE`-per-test strategy is
  only actually safe if files run one at a time. `fileParallelism: false`
  (Vitest's documented mechanism for this — the same flag its own `inspect`/
  `inspectBrk` debug options require) forces that. Fixed by config, not by
  loosening any assertion; tests within a single file were never the
  problem, since Vitest already serializes those by default.
- **`useScreenshotUpload`'s replace-file bug (see Phase 6 in §10) fixed by
  revoking the previous preview URL synchronously, before transitioning to
  'uploading'** — not by fixing the check inside the delayed `setTimeout`'s
  `setState` updater, since that updater's `prev` can never be the 'uploaded'
  state being replaced (the synchronous `setState` right before the timeout
  already moved state to 'uploading' by the time the timeout fires). Revoking
  the old preview immediately also makes more sense conceptually: it's stale
  the instant a new file is chosen, not 500ms later when the new one finishes.

- **Phase 5: the S1P design system replaces the Phase 4A-4D visual layer.** Applied
  in five phases (foundations, components, illustrations, pages, QA), one branch each,
  merged through a long-lived `redesign` branch. No API, schema, reducer, limit or
  upload logic changed. Rationale and conflicts: `Docs/PHASE5_REDESIGN_PLAN.md`.
- **Tokens are generated, not hand-copied** (`scripts/build-tokens.ts`, checked in CI):
  `tokens.json` stays the single source and the committed `tokens.css` cannot drift.
- **Fonts: Outfit + Plus Jakarta Sans replaced by Sora + Manrope** (self-hosted variable
  woff2 with their OFL licences); the two `@fontsource` packages and
  `@phosphor-icons/react` were removed. The supplied fonts are Latin-only, so the rupee
  sign falls back to the system font (open item in the README checklist).
- **The "Gathering Point" hero animation was retired** (approved by the owner) in favour
  of the shared-table scene with a one-time entrance. This supersedes the Phase 1
  "locked hero" decision and the Absorbed Facet entries above, which remain as history.
- **No amount chips.** The design docs assumed preset amounts; this site's donation
  amount is user-entered by deliberate decision (see §4), so `AmountStep` is a styled
  field, not a radio group. ₹300 stays an encouraged amount, never a minimum.
- **No ContributionSummary / card-payment UI**: the flow is a UPI QR plus screenshot
  reviewed by a human; nothing is charged by the site.
- **The FAQ stays a button accordion** (`aria-expanded`, `inert` closed panels) rather
  than native `details`/`summary`: same semantics and keyboard behaviour, keeps the
  animated height and the existing tests. Restyled with the gold x.
- **Impact figures are not part of the count-up claim**: `₹29L+` and `55+` are rounded
  values; see the Phase 5 plan (C6) for the open question of whether they should stop
  counting.
- **Skeleton blocks are in the DOM at once but fade in after 300ms** (CSS delay), so a
  fast load never flashes them and the loading status is still announced immediately.
- **The first donation step no longer takes focus on mount.** `useAutoFocus` on
  `AmountStep` scrolled every visitor from the top of the page to the donate section on
  load; later steps still move focus to their heading when they replace a step.
- **Testimonial swap timer is tied to the exit transition**: the Phase 5 token set made
  `--motion-duration-emphasized` 360ms, so the timer constant moved from 300 to 360.
- **Footer social links were removed** (dead `href="#"` placeholders); the admin
  review status uses a Badge (pending, reviewed, rejected) rather than publish states,
  because those are the states the system actually has.

- **Encouraged amount changed from ₹300 to ₹500 at the client's request; still not a
  minimum.** `SUGGESTED_DONATION_AMOUNT` in `shared/donationLimits.ts` drives the amount
  step's copy and placeholder and the FAQ question; the field starts empty and the
  ₹1–₹3000 range is unchanged. `index.html`'s three descriptions are static copies.
- **Testimonials were replaced with the nine consent-form submissions.** The form is
  now the source of truth for wording (verbatim, outer whitespace trimmed) and for how
  each person is named. The two people who chose Anonymous are attributed "Anonymous
  supporter". One person previously shown by name is now anonymous at their request, and
  one previously anonymous is now named at theirs. Real names of anonymous contributors
  must not be added anywhere in the repo.
- **Testimonial pager and height with nine quotes.** Nine 44px dot buttons plus the
  pause control cannot fit one row at 360px, so below `sm` the dots give way to
  Previous / "n of 9" / Next (same behaviour as picking a dot). Each column stacks an
  invisible copy of every quote, so it always has the tallest quote's height and the
  page does not jump between slides; columns are top-aligned so a quote starts in the same
  place on every slide. Quotes containing a blank line render as
  paragraphs.

- **Testimonials moved into a compact card, with full text on its own page.** This
  supersedes the "Testimonial pager and height" entry above: reserving the tallest
  quote's height left most of a phone screen empty under short quotes, so the card now
  has a fixed, conventional height and long quotes are clipped with "See more". The
  invisible sizer copies are gone. The pager (dots from `sm`, previous/next below),
  autoplay, pause and reduced-motion behaviour are unchanged. "See more" has the
  accessible name "See more: full testimonial from <name>" (with "n of count" for
  anonymous entries) so the links are distinguishable.
- **Arriving on the home page with a section hash scrolls to it** (`useScrollToHash`).
  The page is script-rendered, so `/#donate` or `/#testimonials` from another page
  stayed at the top; removing the first step's autofocus had uncovered this for
  `/#donate`. Focus is not moved.
- **Utilities that set `box-shadow` override the global focus ring.** An element with
  a resting `shadow-offset` must also carry `focus-visible:shadow-focus` (the hero
  button and "Read all voices" do).

- **"See more" names start with the visible words** ("See more: full testimonial from
  ..."), replacing "Read the full testimonial from ...", so the accessible name contains
  the label (WCAG 2.5.3).
- **The Voices page's highlight is a gold ring with a crust edge outside it.** Gold
  alone is under 3:1 on cream, so by itself it would not read as the focus indicator
  on an article that has just received focus; the crust edge is kept for that reason.
- **Phone card: five lead lines, short quotes larger.** The lead clip dropped from 7 to
  5 lines on phones (6 from `md` is unchanged) and quotes under 80 characters use the
  larger Sora size below `md`, to reduce empty space under short quotes while the card
  height stays constant.

- **Short quotes are larger at every width**, in both card columns, superseding the
  phone-only rule above. Clip heights are unchanged, so the card height is too.

- **Home mobile performance: 92 back to 96 (Lighthouse 12, median of three, local
  preview).** Cause: the redesign made a 94 kB hero image the largest contentful
  element, discovered only after the script had run, on top of a home bundle that also
  carried the upload library. Fixes, none of which change the look: `index.html`
  preloads the hero scene (per breakpoint) and both fonts (`src/heroPreload.test.ts`
  keeps them in step with `Illustration`); the priority image's entrance is a CSS
  animation from first paint, no longer hidden until an observer fires; and
  `@vercel/blob/client` (with `jose`, about 27 kB gzipped) is a dynamic import,
  fetched two seconds after `load` (`warmUpUploader`) so a submit does not depend on a
  download at that moment. If it cannot load, that counts as an upload failure (below).

- **Donors never see a technical upload error.** `submitDonation` wraps any failure of
  the screenshot upload (library load, upload URL, transfer) in
  `ScreenshotUploadError`, logging the cause with `console.error`. `ConfirmationStep`
  shows "We couldn't upload your screenshot." with a "Try again" button, moves focus to
  that alert and keeps the typed details and file. The file type and size messages and
  the donations API's own messages are shown as before. The upload steps, API and
  validation are unchanged.

- **Submission failures have one recovery each** (`SubmitFailureAlert`). Upload failed:
  "Try again" re-runs it. Upload library not downloaded (`UploaderLoadError`): "Reload
  page", only ever on a press; the typed details (never the file) are kept in one
  `sessionStorage` key (`confirmationDraft.ts`), and `DonationSection` returns straight
  to the form so nobody is walked through payment again; the key is cleared once
  restored or submitted. Record request unanswered (`RecordNotSentError`: network
  error, 30s timeout, or 408/502/503/504 without the API's message): "Try again" sends
  only that request.
- **No duplicate donations on retry.** One idempotency key per confirmation form, reused
  by every attempt; `donations.idempotency_key` is unique and a repeat returns the
  original as success. The client allows one request in flight (a ref, so two presses in
  one frame cannot both send). The stored screenshot is reused only while the outcome is
  unknown: any API error answer may have deleted it, so the next attempt uploads again.
- **API fix: the loser of an insert race no longer deletes the winner's screenshot.**
  A retry can carry the same screenshot while the first request is still being
  processed; cleanup now happens only if the loser's URL differs. Request and response
  shapes are unchanged. Known residual: if such an overlapping retry is the request that
  hits the hourly rate limit, that path still deletes the shared screenshot.

## 7. Performance Rules

- Illustration and reveal entrances: `transform` + `opacity` only, once, via
  `IntersectionObserver` (no scroll listeners, no JS animation loop). The only image
  loaded eagerly is the home hero (`priority`, preloaded in `index.html`, entering by
  CSS); every other scene is lazy.
- The home page's first load must not carry code only needed later in a flow: the
  upload library is loaded on demand. Check the home chunks before adding a static
  import of anything large.
- No `backdrop-filter`/heavy blur, no continuous box-shadow animation.
- Images (once added in later phases) must be sized/optimized and not block LCP.
- Target: smooth on mid-range mobile. If the hero ever visibly affects scroll or
  input responsiveness, simplify the animation before adding optimization
  complexity (e.g. `will-change`) on top of it.
- `requestAnimationFrame` **is** used in Phase 2, deliberately, in exactly one
  place: `useCountUp`'s single ~1.1s finite count animation, cleaned up on
  completion and on unmount. This doesn't conflict with the hero's "no rAF" rule
  — that rule targets continuous/ambient loops, not a short one-shot animation
  with a clear end and proper cleanup. The testimonial transition originally
  used rAF too (a double-rAF style-flush trick) and that one was a mistake — see
  the Decision Log — replaced with a synchronous forced reflow specifically
  because it needed to work reliably without depending on the browser's paint
  scheduler.
- All scroll-position-driven behavior (header surface, section entrances, count-
  up triggers) uses `IntersectionObserver`, never a `scroll` event listener.
- The Impact section's four counters and the donation success state's entrance
  are the only other JS-driven, non-continuous animations; everything else in
  Phase 2 is a CSS transition (crossfade, accordion height, form field focus,
  button/link hover) triggered by discrete user actions.

## 8. Accessibility Rules

- Semantic landmarks (`header`, `main`, `nav`, `footer`), one `h1` per page, no
  skipped heading levels. Verified via the actual accessibility tree, not just
  by eye — this is how the duplicate-`contentinfo`-landmark bug (testimonial
  `<footer>`) was caught.
- All interactive elements reachable by keyboard with a visible focus ring
  (`:focus-visible`, never suppressed).
- Minimum 44×44px touch targets for buttons/links used as controls, including
  every donation-flow button, the screenshot uploader's replace/remove controls,
  the FAQ accordion triggers, and the testimonial dots (a 44px button wraps
  each dot's small visual pill, rather than the pill itself being the target).
- `prefers-reduced-motion: reduce` shows every scene and figure in its final state
  immediately, with no travel or scaling (Phase 5). Same treatment extended to the
  testimonial crossfade (jumps directly, no phase choreography, no autoplay) and
  the FAQ accordion. Since Phase 4B a single global policy covers everything
  else: all transitions/animations become instant and smooth scrolling is off,
  except pending-state indicators (spinners, the loading skeleton), which may
  keep animating and carry the `motion-pending` class. See "Motion system (Phase
  4B)" in §3.
- Color is never the only signal (errors, success, active states all pair color
  with an icon, text, or border change).
- Form fields have visible `<label>`s (via the shared `FormField` wrapper),
  inline errors tied via `aria-describedby`, `aria-invalid` reflecting real
  validation state, and no placeholder-as-label. Validation messages match the
  spec text exactly.
- The screenshot uploader's file input stays in the DOM and in the tab order
  (`sr-only`, not `display: none`) so it's keyboard-operable — Tab reaches it,
  Enter/Space opens the native file picker — with the visible dropzone showing a
  focus ring via `has-[:focus-visible]:` when that hidden input is focused.
- The QR code has real, specific alt text (`role="img"` + `aria-label`) matching
  the spec's required wording; the UPI ID is also shown as plain, selectable
  text alongside it, so the QR is never the only way to get the payment details.
- Testimonial navigation uses plain `<button>`s with `aria-current`, not
  `role="tab"`/`"tablist"` — that ARIA pattern implies arrow-key roving focus
  between tabs, which isn't implemented, so claiming it would tell assistive
  tech users a keyboard interaction exists that doesn't. See the Decision Log.
- **State-transition focus management** (added in Phase 3's accessibility
  audit): every donation-flow step moves focus to its own heading on mount
  (`useAutoFocus`), a failed confirmation-form submit moves focus to the first
  invalid field, and closing the mobile menu via Escape returns focus to its
  toggle button. All three fix the same underlying failure mode — a focused
  element disappearing from the DOM and silently dropping focus to `<body>`,
  which leaves keyboard and screen reader users with no signal that anything
  changed. Verified end-to-end via `document.activeElement` after each
  transition, not just by inspecting the JSX.
- Contrast checked by computing WCAG relative luminance directly, not
  eyeballed: `--color-red` (#E63946) on the cream background is ≈3.96:1,
  under the 4.5:1 minimum for normal text, so it was never used for readable
  error copy (`--color-red-deep`, ≈5.1:1, is used there instead) — but it's
  kept for icons and borders, which only need 3:1 and where it still reads as
  the correct brand color.

## 9. Development Commands

```bash
npm install       # install dependencies
npm run dev       # start Vite dev server
npm run build     # type-check + production build
npm run lint      # ESLint
npm run format    # Prettier write
npm run tokens    # regenerate src/styles/tokens.css from design-system/tokens/tokens.json
npm run tokens:check  # fail if it is stale (also run in CI)
npm run preview   # preview the production build locally
```

Redeploy: `npx vercel deploy --prod --project sacrifice-one-pizza` (see §13).

## 10. Phase Status

- **Phase 1 — Foundation + design system + hero:** complete and approved by the
  user, including the "Absorbed Facet" hero refinement. Locked per explicit user
  instruction — no further visual effects added to the hero unless a later phase
  creates a genuine design conflict.
- **Phase 2 — Core website + donation experience:** complete and approved by
  the user. Mission, Impact, the full donation flow (amount → payment →
  confirmation → success), Testimonials, FAQ, and Footer.
- **Phase 3 — Interaction + accessibility + performance polish:** complete.
  Audited every existing interaction against "what does this communicate?"
  rather than adding new ones — no new decorative motion was introduced. Found
  and fixed real issues rather than just producing a report: three focus-
  management gaps (donation step transitions, failed-validation focus,
  mobile-menu-close focus), one WCAG contrast failure (error text color), one
  layout-triggering animation (testimonial dots' `width` transition), one
  mismatched ARIA widget pattern (testimonial `role="tab"` without its
  required keyboard behavior), and one missing font weight causing silent
  browser substitution. Full verification: `tsc -b`, `eslint`,
  `prettier --check`, and `vite build` all clean; responsive re-checked at
  375/768/1024/1440 with no overflow; reduced-motion coverage confirmed
  complete by walking the actual compiled stylesheet (including nested
  `@layer`/`@media` rules) rather than assuming; the full donation flow
  re-verified end-to-end after every fix, including that focus lands on the
  correct heading at each step. Pending the user's own visual pass, same
  caveat as Phases 1 and 2.
- **Phase 4 — Production + deployment + portfolio readiness: complete.**
  Fresh production-readiness pass against the current codebase (not a reuse
  of Phase 3's results) found and fixed two real leftover-scaffold bugs (the
  Vite-default favicon and README, neither ever touched since Phase 1),
  moved UPI ID/phone number to env-overridable public config, added full
  SEO/Open Graph/Twitter Card metadata and a hand-built on-brand share image,
  wrote the README and `Docs/CASE_STUDY.md`, reconstructed a logical git
  history, and deployed to Vercel. **The live deployment was tested directly
  after going live** — not assumed from the local build: fresh page load,
  full donation flow end-to-end (including Phase 3's focus-management
  fixes), metadata/favicon/OG-image verification, and mobile viewport, all
  against `https://sacrifice-one-pizza.vercel.app` itself. See §13 for full
  deployment details and §12 for known limitations.
- **Phase 5 — Backend foundation: complete.** Continues the phase numbering above
  rather than restarting at "Phase 1" for the productionization work, to avoid two
  unrelated things in this file both being called "Phase 1." Replaced
  `donationService`'s mock with a real Vercel Serverless Functions + Neon Postgres +
  Vercel Blob backend, with the exact same exported signature — no caller changed.
  Built: the four-table schema (`donations`, `admin_users`, `admin_sessions`,
  `rate_limits` — the latter two exist now so Phase 7's auth has schema ready, but
  aren't wired to any route yet, deliberately, since unused route code would be
  exactly the kind of speculative addition this file argues against elsewhere),
  `POST /api/donations` (server-side Zod re-validation, idempotency-key check before
  rate limiting so retries are free, a Postgres fixed-window rate limiter, real
  image magic-byte verification, orphaned-blob cleanup on every rejection path), and
  `POST /api/uploads/screenshot` (Vercel Blob client-upload token, keeping the 8MB
  screenshot off this function's own request body). `tsc -b`, `eslint`, and
  `prettier --check` all clean across a new `tsconfig.api.json` project reference
  covering `api/`, `db/`, and `shared/`. No test framework exists yet (Phase 6) and
  end-to-end verification against a live Neon database/Blob store is still pending
  real credentials — see §12.
- **Phase 6 — Testing: frontend verified, backend integration tests written but
  not yet run against a real database.** Added Vitest + React Testing Library.
  27 frontend tests, all passing: every branch of `validateConfirmationForm`,
  every transition of both `donationReducer` and `confirmationFormReducer`,
  `useScreenshotUpload`'s full lifecycle including preview-URL cleanup, and a
  regression test for the Phase 3 failed-validation-focus fix (submits an
  incomplete form, asserts focus lands on the first invalid field — would fail
  again if that fix were ever reverted). **Found and fixed one real,
  pre-existing bug in the process**: replacing an already-selected screenshot
  never revoked the old preview's object URL, because the synchronous
  `setState({status:'uploading'})` call cleared the 'uploaded' state before the
  delayed callback's own `prev.status === 'uploaded'` check could ever see it —
  caught by a test asserting the revoke call, exactly the kind of bug this
  project's own Decision Log says testing finds and code review doesn't. Wrote
  5 backend integration tests (`api/_lib/donations.integration.test.ts`) against
  `createDonation` — creation, real-image-signature rejection, idempotency
  no-op, the DB-level unique constraint, and rate-limit enforcement — kept in a
  separate `vitest.integration.config.ts` so `npm test` never tries to reach a
  database that isn't configured. **Status: implemented, not yet verified
  against real Postgres** — no local Docker, no Neon credentials as of this
  phase; confirmed only to load correctly and fail for exactly the expected
  reason (missing `DATABASE_URL`). Per direct user instruction, this project
  does not describe these as "passing" anywhere (including the eventual final
  production report) until a GitHub Actions Postgres service container has
  actually run migrations and all five tests successfully — see Phase 10.
  **Update: verified.** CI ran these for real (see Phase 10's own entry) —
  they pass against a real Postgres, not just "fails for the expected
  reason" as before.
- **Phase 7 — Authentication + Security: implemented; integration tests now
  verified by CI (see Phase 10) — session creation, expiry, and invalidation
  all pass against a real Postgres.** Added `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`,
  and the session/password machinery behind them (`api/_lib/auth.ts`,
  `api/_lib/password.ts`). Single admin account, bcrypt password hashing,
  DB-backed opaque sessions (only a SHA-256 hash of the token is ever stored),
  `httpOnly`/`SameSite=Strict`/(`Secure` in production) cookie, real
  server-side logout via row deletion. Login is timing-safe against email
  enumeration (a dummy bcrypt comparison runs even when the email doesn't
  exist, so response time doesn't leak whether an account exists) and
  separately rate-limited from the donation endpoint (`login:<ip>` vs.
  `donation:<ip>` keys in the same `rate_limits` table — see the Decision Log
  for why the table's column had to be generalized from `ip_address` to `key`
  to support this). Added `db/seedAdmin.ts` (`npm run db:seed-admin`) since
  there's deliberately no admin sign-up flow. Added `vercel.json` with a CSP
  tailored to this app's actual resources (verified inline styles are really
  used — `App.tsx`'s scroll sentinel, `FAQ.tsx`'s height transition — before
  allowing `style-src 'unsafe-inline'`, rather than copying a generic
  permissive policy), plus `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, and `Cache-Control: no-store` on `/api/*`. CSP behavior
  itself is only meaningfully verifiable against a live deployment (headers
  aren't applied by `vite dev`/`vite preview`) — pending Phase 11.
- **Phase 8 — Admin Dashboard: built, verified in-browser, and its
  integration tests now confirmed passing by CI (see Phase 10).** Added the
  admin-only
  `GET`/`PATCH` branches on `api/donations/index.ts` and the new
  `api/donations/[id].ts`, both behind `requireAdmin`, plus the business logic
  behind them (`listDonations`, `getDonationById`, `updateDonationStatus`,
  `getDonationSummary` in `api/_lib/donations.ts`) with 8 new integration
  tests (pagination, status filtering, not-found handling, summary
  aggregation) — same "implemented, not yet run against real Postgres"
  status as Phases 6–7. Built the actual dashboard UI: `admin.html` as a
  second Vite entry point (`src/admin/`), reusing the existing design tokens
  and the donation flow's own `FormField`/`Button` components rather than
  inventing new ones. `AdminApp` owns login-check + a two-view
  dashboard/detail state with no router (see its own doc comment). Verified
  directly in the browser, not just by reading the code: the admin login page
  renders correctly with working focus/error states, and — the one thing this
  phase could actually break — **the public donor page's own bundle was
  confirmed unaffected**, by comparing `main` + the shared chunk's combined
  size (374.01 kB) against the pre-split single-bundle size (374.23 kB) from
  Phase 5, not assumed from the multi-page config alone. CI's integration
  tests confirm the query/auth logic works against a real Postgres; the
  separate question of the _deployed_ app working against the real Neon
  project and Vercel Blob store (not CI's ephemeral service-container
  Postgres) is still pending those credentials — see §12.
- **Phase 9 — Performance: baseline measured against the production build,
  two real (non-performance) issues found and fixed, no invented perf work.**
  Ran Lighthouse against `vite preview`'s actual production build (not `vite
dev`), desktop and mobile. **Before:** desktop Performance 100 /
  Accessibility 96 / Best Practices 100 / SEO 92; mobile Performance 95 (2.4s
  FCP/LCP under simulated throttling, 0ms TBT, 0.016 CLS). The two point
  losses were real, specific findings, not noise: (1) no `robots.txt` existed
  at all, so Lighthouse tried to parse `index.html`'s markup as robots
  directives (53 "syntax not understood" errors) — fixed with a real
  `public/robots.txt`; (2) the primary CTA button's white text on
  `--color-red` measured 4.17:1, under the 4.5:1 WCAG AA minimum for
  normal-size text, in three places (header, hero, donation form) — the same
  pattern was also freshly introduced in Phase 8's dashboard filter buttons,
  caught by grepping for `bg-red` usage rather than assuming Phase 8's own
  code was clean. Fixed by making `--color-red-deep` (already a cataloged
  brand color) the buttons' resting fill and adding one new, computed shade
  (`--color-red-darkest`, `#9f232e`) for hover/active — not by inventing an
  arbitrary color, and confirmed by user decision rather than a unilateral
  brand-color change. **After, re-measured, not assumed:** Accessibility 100,
  SEO 100. Explicitly did NOT chase the mobile performance score's remaining
  points (95, driven by simulated network/CPU throttling on an already
  self-hosted, subset-font, no-scroll-listener page) — no evidence pointed to
  a real fixable cause, and the instruction for this phase was to act on
  evidence, not invent optimization work.
- **Phase 10 — CI: pipeline added, first real run found a genuine test-isolation
  bug, root-caused and fixed (not papered over).** GitHub Actions workflow with
  a Postgres service container (typecheck → lint → format check → migrations →
  unit tests → integration tests → build). Opening the PR triggered the first
  real execution of every integration test written since Phase 6: **17/20
  passed, 3 failed** — investigated by root cause, not by adjusting
  assertions. All three traced to one bug: `vitest.integration.config.ts` had
  no `fileParallelism` setting, so Vitest ran the three integration test
  files concurrently in separate workers, all against the _same_ physical
  Postgres with no isolation between files. `listDonations`' pagination test
  expected 3 rows and got 6; its status-filter test expected 1 and got 3 —
  both consistent with another file's concurrently-running test inserting
  rows into the same table mid-test. The rate-limit test expected
  `rate_limited` after 10 submissions and got `created` — consistent with a
  concurrent file's `beforeEach` `TRUNCATE` (on `rate_limits` and/or
  `donations`) landing mid-loop and resetting the counter before it reached
  the threshold. Fixed with one config line, `fileParallelism: false` —
  forces all integration test files to run sequentially in one process, which
  is what makes `db/testUtils.ts`'s TRUNCATE-per-test isolation strategy
  actually safe; tests _within_ one file were never the problem, since
  Vitest already runs those in order by default.

  **Confirmed, not assumed:** pushed the fix, CI re-ran on
  [PR #1](https://github.com/vijaykrishna68/S1P/pull/1), and every step
  passed — typecheck, lint, format check, migrations, unit tests,
  **integration tests**, and build, checked individually via the run's own
  per-step results, not just the overall green check
  (`gh run` id `35870213210`). This is the first genuinely verified pass of
  every integration test written since Phase 6 — see those phases' own
  entries, now updated to match.

  **Merged to `main` and deployed — first real Vercel build failed with a
  genuine bug CI couldn't have caught.** PR #1 merged (fast-forward, clean).
  Vercel's build then failed with `TS2835` across every relative import in
  `api/`, `db/`, and `shared/` — CI's own `tsc -b` had been passing the whole
  time using a `moduleResolution` setting (`bundler`) that didn't actually
  match how Vercel compiles these functions as real Node ESM (see the
  Decision Log entry for the full mechanism). Reproduced the exact failure
  locally first, fixed the root cause (switched `tsconfig.api.json` to
  `nodenext`, added `.js` to every relative import — 19 files, 55/56
  lines), and re-verified typecheck/lint/format/unit tests/build all clean
  before pushing. This is now the actual, current state of `main`.

- **Phase 11 — Gallery: implemented, backend verified against a real
  Postgres.** Full technical reference: `Docs/PHASE3_GALLERY.md`. Added a
  new `gallery_images` table (id, `blobUrl`, optional `caption`,
  `createdAt`), five new routes (`GET`/`POST /api/gallery`,
  `DELETE /api/gallery/[id]`, `GET /api/gallery/[id]/image`,
  `POST /api/admin/uploads/gallery`), and a full public gallery page +
  admin gallery management view (upload with preview/caption, delete with
  confirmation, both reusing the existing design system and the
  `Dialog` primitive — a new, shared, native-`<dialog>`-based component
  used by both the image viewer and the delete confirmation, since no
  modal/dialog pattern existed yet). **No second Blob store or new env var**:
  gallery images live in the same Private store as donation screenshots;
  `GET /api/gallery/[id]/image` (public, unauthenticated) is what makes an
  otherwise-private object effectively public, resolving the blob URL from
  its own DB row and streaming the bytes through — the exact private-blob-
  through-a-route pattern already used for admin donation screenshots, just
  without the admin gate. `verifyBlobIsRealImage`/`safeDeleteBlob` were
  extracted out of `donations.ts` into shared `_lib` modules (`magicBytes.ts`,
  new `blobCleanup.ts`) so gallery uploads reuse the same real-image
  verification and best-effort cleanup instead of duplicating it — a pure
  refactor, not a behavior change. 25 new integration tests pass against a
  real Postgres (`gallery.integration.test.ts`,
  `galleryRoutes.integration.test.ts`, `galleryImageRoute.integration.test.ts`),
  using a new `resetGalleryImages()` helper rather than the existing
  `resetDatabase()`, specifically so running them never truncates a
  developer's real seeded admin account or donation data. The pre-existing
  donation/auth/admin-screenshot integration tests were not re-run this
  phase for the same reason — see `Docs/PHASE3_GALLERY.md`'s "Known
  limitations." Client bundle explicitly grepped for
  `BLOB_READ_WRITE_TOKEN`/`VERCEL_OIDC_TOKEN`/`BLOB_STORE_ID`/
  `DATABASE_URL`/`ADMIN_PASSWORD`/session-and-password-hash column names —
  none present as real values, only inert SDK string literals. Also
  corrected `.env.example`'s stale claim that `BLOB_READ_WRITE_TOKEN` is
  required (it hasn't been since the OIDC migration below).

- **Phase 4A — Visual system & layout refinement: implemented.** Spec and
  decisions: `Docs/PHASE4A_VISUAL_SYSTEM_AUDIT.md`. Per-side spacing tiers
  (`pad-tight`/`pad-standard`/`pad-breathing` utilities in `index.css`) replace
  the single `py-20 md:py-28 lg:py-32` recipe; green-deep/yellow tokens (hex
  chosen by computed contrast: the audit's `≈#2F7D4F` measured 4.42:1 on
  `cream-soft`, so `#2D7A4D` was used); `--color-orange` removed; `Button`
  hover keeps its red fill (lift + red-hued shadow) with the dark maroon moved to
  `:active` only; Mission, FAQ, About, Trust, Journey, Impact, Testimonials
  (yellow band), Donation (panel at lg+) and Gallery recomposed. Illustration
  slots are reserved (`data-illustration-slot`) and hold only existing marks or
  plain rules; **no new artwork, copy, or motion** (Phases 4C/4D/4B). Copy was
  verified unchanged by hashing each page's normalised text against the baseline.

- **Phase 4B — Interaction & motion: implemented.** Spec and decisions:
  `Docs/PHASE4B_INTERACTION_AUDIT.md`; the system is summarised under "Motion
  system (Phase 4B)" in §3. Added motion tokens and one global reduced-motion policy
  (with the pending-state exception); lead-block-only reveals; Button `busy` state
  and `:active`-only dark shade; `pressable` compact-control feedback; current-page
  nav indicator (`aria-current` + persistent underline); a mounted, animated mobile
  menu (`inert` while closed, outside-click close); FAQ closed panels are `inert`
  and fade in with the height; stat counters reserve their final width, announce
  the finished figure once, and start staggered; Testimonials autoplay only while
  in view, stops on interaction, has a visible pause/play control, is `aria-live="off"`
  while autoplay is enabled, and its swap timeout is now stored and cleaned up;
  gallery tiles (new `GalleryTile`) fade images in and zoom 1.03 on hover-capable
  devices; the image viewer fades and scales open/closed with scroll locking; the
  skeleton is a gentler pulse with a proper `role="status"`; copy buttons no longer
  resize. Explicitly deferred: viewer previous/next and swipe, the success-heart
  settle, field/uploader fades. No copy, layout, colour, or illustration changes.

- **Phase 4C — Illustrations: implemented, pending approval.** Audit:
  `Docs/PHASE4C_ILLUSTRATION_AUDIT.md`; production briefs:
  `Docs/PHASE4C_ILLUSTRATION_SPECS.md`. `EchoMark` stays code-drawn (non-scaling
  1.75px strokes, outline dots .45, core opaque). The Trust seal, Gallery
  viewfinder and shared closing illustration are **externally generated PNGs**
  (the generator could not output SVG), used directly as decorative `<img>`s
  (`aria-hidden`, empty alt) rather than traced. Processing, done once from the
  originals in `art/phase4c/preview/` into `src/assets/illustrations/`: seal and
  viewfinder were made transparent (colour-to-alpha against the page cream) and
  trimmed to their ink; the closing image stays opaque (its figure fills must
  stay solid over the red/green blocks) with its background snapped to the
  ClosingBand's `#FDEDE3`. Known trade-offs of raster art: line weight is baked
  in (seal about 3px, closing about 1.1px rendered, versus the 1.75/2px
  spec), and palette drifts slightly from the tokens (reds `#D53F3D` to
  `#E04545`, charcoal about `#2C2C2C`). The supplied closing art crops its arm and
  ghost circle at the image edge, not the band edge. Slots stay hidden below
  `md`; no motion; Origin objects, stat markers and quote anchor unchanged.

- **Phase 5 — S1P design-system redesign: implemented on the `redesign` branch (5A
  to 5E).** 5A foundations (generated tokens, Sora + Manrope, Tailwind `@theme inline`,
  focus ring, motion aliases); 5B components (Icon, Button, fields, Alert, Badge,
  Dialog, ImpactStat, FAQ, Testimonials, Header, Footer, Gallery, AdminTable and
  status badge, Skeleton, EmptyState); 5C the `Illustration` component and scene
  assets; 5D page composition and retirement of the old hero, Phase 4C art, TwoTrack,
  IllustrationSlot and SectionDivider; 5E QA and cleanup (legacy theme, Phase 4B
  aliases and font/icon packages removed, docs). Verified: `tsc -b`, `eslint`,
  `prettier`, `tokens:check`, 164 unit tests, production build, contrast computed for
  every colour pair in use, mobile menu and focus ring checked in a browser. **Not
  verified:** integration tests (no database here), Lighthouse, a full responsive
  sweep of every page and a full screen-reader pass. See `Docs/PHASE5_REDESIGN_PLAN.md`
  and the Decision Log.

## 11. Portfolio Case-Study Highlights

The strongest engineering/design decisions in this project, for when it's
written up as a case study. Each links back to the fuller reasoning elsewhere
in this file rather than repeating it.

1. **The signature hero animation ("The Gathering Point" + "Absorbed Facet")**
   is the project's centerpiece: five outline dots orbiting a solid core,
   merging one at a time and leaving a permanent trace on the core's rim. The
   whole thing is ~6-11 SVG shapes animated with CSS keyframes and custom
   properties — no animation library, no `requestAnimationFrame` loop. The
   real story here is the debugging: two real, subtle bugs were found by
   watching the _rendered page_, not by reading the code or trusting a
   `currentTime`-scrubbing check of the animation model (which caught the
   timing math but missed both bugs). See §3's hero animation philosophy for
   the full account — it's a genuinely good story about why "the mechanism is
   correct" and "the page looks right" are different claims.
2. **Donation state architecture** — two small reducers instead of one big
   one, split along the axis of "how often does this change and who needs to
   know," not along arbitrary file boundaries. `donationReducer` owns which
   screen is showing (a handful of transitions per donation); the separate
   `confirmationFormReducer` owns form fields that change on every keystroke.
   A third independent piece (`useScreenshotUpload`) handles the upload
   lifecycle. See §5's donation-state-architecture note for why this is 3
   small, explainable machines rather than 1 large one or 6 booleans.
3. **Lightweight interaction architecture** — no `motion/react`, no animation
   library anywhere in the project, and exactly one deliberate, documented
   exception to "no continuous JS animation" (`useCountUp`'s single finite
   rAF-driven count, cleaned up on completion). Every other interaction is a
   CSS transition triggered by a discrete user action or a state change. The
   testimonial crossfade's entrance bug (rAF-based, replaced with a forced
   reflow — §5's testimonial-transition note) is a good concrete example of
   _why_ that discipline matters: it's not just "fewer dependencies," it's
   that hand-rolled CSS transitions have their own real failure modes worth
   understanding rather than delegating to a library and hoping.
4. **Accessibility work that found real bugs, not just checkboxes** — the
   Phase 3 audit didn't just confirm labels and landmarks exist; it found and
   fixed three separate focus-management gaps (donation step transitions,
   failed-form-submission, mobile-menu-close) that share one root cause —
   focus silently dropping to `<body>` when its element leaves the DOM — plus
   a computed (not eyeballed) WCAG contrast failure, and a mismatched ARIA
   widget pattern (testimonial `role="tab"` without the keyboard behavior it
   implies). See §8 and the Decision Log.
5. **Performance decisions made by rule, then broken by exception,
   deliberately** — the project's one hard rule (animate `transform`/`opacity`
   only, never layout properties) was violated exactly once by accident
   (testimonial dots animating `width`) and caught by auditing against that
   rule specifically, not by profiling. Two rAF exceptions to the "no
   continuous JS loop" rule are each justified in writing (`useCountUp`: a
   finite, cleaned-up, one-shot animation; the FAQ's `grid-template-rows`
   height transition: a deliberate, scoped use of a layout-triggering
   property because it's the only known-good CSS technique for animating to
   an unknown "auto" height). See §7.

## 12. Known Limitations

Honest, current, non-exhaustive:

- **The admin dashboard's query/auth logic is CI-verified against a real
  Postgres, but the deployed app has never been exercised end-to-end against
  the real Neon project and Vercel Blob store.** CI's Postgres is an
  ephemeral per-run service container, not the actual production database —
  it proves the SQL and auth logic are correct, not that the live deployment
  works with real credentials. The dashboard UI itself has also only been
  browser-tested against a backend that wasn't running (`vite dev` doesn't
  execute `/api/*`). No CAPTCHA or bot-challenge exists on either the
  donation or login endpoint; the Postgres rate limiter is the only abuse
  mitigation so far (10/hour for donations, 20/hour for login attempts).
- ~~Screenshot blobs are now genuinely private, but the admin dashboard
  doesn't fetch them through an authenticated route yet~~ — **resolved, see
  the Decision Log's screenshot-read-path entry.** `SubmissionDetail.tsx` now
  points at `GET /api/admin/donations/[id]/screenshot` instead of the raw
  `donation.screenshotUrl`.
- **No payment verification of any kind.** The UI is careful never to imply
  otherwise, but it's worth stating plainly here too: nothing about this
  site verifies a UPI transaction happened. The uploaded screenshot is the
  donor's claim, not a verified fact. This is a donation submission and
  verification system — "verification" meaning human admin review, once that
  exists — never a payment-processing or payment-gateway system, and neither this
  file nor the README should describe it as one.
- **Placeholder content still in place** (updated in Phase 4D): the phone number
  (`donation/config.ts`, overridable via `VITE_PHONE_NUMBER`); the footer's social links
  were removed in Phase 5 until real profiles exist. The UPI ID, testimonials and Home/About impact
  figures are now real, client-supplied content; a `VITE_UPI_ID` set in Vercel
  overrides the built-in UPI ID, so check it is unset or correct. See the README's
  Content Checklist.
- **No portfolio screenshots captured.** Automated screenshot capture wasn't
  reliably available in the development environment this project was built
  in (see the note on non-compositing browser sessions throughout this
  file's Decision Log) — screenshots of the live deployment should be taken
  manually before this goes into a portfolio.
- **Social links go nowhere** (`href="#"` in `Footer.tsx`) — clearly a
  placeholder, not a broken-link bug, but worth listing here so it isn't
  mistaken for one.
- **Single supported locale/currency.** No internationalization; ₹ and
  Indian UPI conventions are hardcoded assumptions throughout the donation
  flow, not configurable.

## 13. Deployment

- **Live URL:** https://sacrifice-one-pizza.vercel.app
- **Platform:** Vercel, auto-detected as a Vite static build
  (`vite build` → `dist/`, no server-side code).
- **Vercel project:** `sacrifice-one-pizza`, under the account linked to
  this deployment (created via `vercel project add`; see the Decision Log
  for why the auto-derived project name failed).
- **Repository:** https://github.com/vijaykrishna68/S1P (`main` branch).
- **Redeploy:**
  ```bash
  npm run build   # optional — vercel deploy builds it too
  npx vercel deploy --prod --project sacrifice-one-pizza
  ```
- **Environment variables** (optional, public config — see §6's decision
  log entry): set `VITE_UPI_ID` and `VITE_PHONE_NUMBER` in the Vercel
  project's settings to override the placeholder values without a code
  change. Unset, the app falls back to the obvious placeholders in
  `donation/config.ts`.
- **Vercel Blob (required for the confirmation screenshot upload)**: the
  project must have its Private Blob store connected with `BLOB_STORE_ID`
  and `VERCEL_OIDC_TOKEN` (both automatic once connected, scoped to
  Production/Preview and, for local `vercel env pull`, Development too) and
  `BLOB_WEBHOOK_PUBLIC_KEY` (an explicit opt-in from the store's connection
  menu, needed for `handleUploadPresigned` to verify its upload-completed
  callback). `BLOB_READ_WRITE_TOKEN` is not used by this flow — see the
  Decision Log's OIDC migration entry.
- **Verified directly against the live URL** (not inferred from the local
  build): fresh page load with a clean console and all-200 network
  requests, canonical/OG/favicon metadata, the full donation flow end-to-end
  including Phase 3's focus-management fixes, and a mobile viewport
  (375px) reload with no horizontal overflow.
