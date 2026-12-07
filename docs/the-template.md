# The template

An Astro + Cloudflare Workers skeleton. It builds green with no content, no images and no
secrets — then you fill it in.

Node **22.19+** — the strictest engine in the lockfile: undici 8, which Astro pulls in through `unifont` (Astro's own is 22.12). `.node-version` pins **24.19.0** — the active LTS, the version it is tested on
and the one CI reads.

## The command arc

The scripts follow the shape of a job. Each one exists because the step it covers was prose in
a reference file that somebody had to remember to do.

| | Command | When |
| --- | --- | --- |
| **Before** | `npm run recon` · `npm run dns` · `npm run seo` · `npm run shots -- --before` | Capture everything you could lose, before touching it |
| **Extract** | `npm run extract` | Once, after recon — captured HTML → reviewable markdown |
| **During** | `npm run media` · `npm run tells` · `npm run check` | Continuously |
| **Building** | `npm run build:staging` · `npm run build:production` | Every deploy — the gates are inside these |
| **After** | `npm run verify -- https://…` · `npm run console` · `npm run shots -- --after` | After every deploy, staging and production |
| **Delivery** | `npm run handover` | Once, at the end |

Everything else is occasional: `cards`, `lastmod`, `indexnow`, `reflow`, `a11y`.

**The two ends matter most.** `recon` produces the URL inventory that the redirect map, the
go-live route check and week-one 404 triage all read. `verify` checks the deployed site, which
is the only thing that proves anything — every regression this kit documents was green in a
build.

## What each part is for

```
scripts/recon.mjs              inventory the OLD site → recon/urls.txt, preserved, integrations
scripts/dns-snapshot.mjs       the zone before you move it, and the diff after. MX, CAA, SPF
scripts/redirects.mjs          proposes a redirect map. never writes public/_redirects
scripts/check-alt.mjs          alt text read as text — a filename, a slug, a word
                               that adds nothing, one description on two pictures
scripts/check-contact.mjs      what the site shows against what it dials. the one
                               phone pair that cannot be derived, and a UK trunk
                               zero is not a mismatch
scripts/verify.mjs             the deployed site, as a gate. exits non-zero.
                               includes the internal link crawl and its inverse — a
                               route nothing links to — coverage against
                               recon/urls.txt, page weight and blocking counts
scripts/extract.mjs            recon/html → recon/extracted/*.md. real converter,
                               portable image paths, flags what needs a person
scripts/check-a11y.mjs         pa11y-ci at WCAG2AA, in BOTH colour schemes
scripts/lib/schemes.mjs        the scheme list, and the forced-scheme config
scripts/lib/inventory.mjs      the one parser for recon/urls.txt. paths or
                               absolute URLs; tags already-dead ones
scripts/shots.mjs              before/after screenshots, both sides off recon/urls.txt,
                               paired into shots/index.html for the handover
scripts/match.mjs              old vs new measured: per-section pixel diff at three widths,
                               words + headings kept, plus scrolled header / open menu /
                               dropdowns. Old side cached in shots/match/.cache/; --watch
                               re-measures on save. shots/match/, exits 1 past threshold
scripts/lib/capture-rules.mjs  menu toggles, header selectors, analytics collectors —
                               shared by design and match
scripts/lib/page-text.mjs      a page's words and headings with site chrome removed
scripts/optimize-media.mjs     media/source → public/img as AVIF + WebP, plus a manifest
scripts/tells.mjs              what is still undecided, and design.md §3 checked mechanically
scripts/check-env.mjs          PUBLIC_SITE_ENV vs the routes in wrangler.jsonc
scripts/check-sitemap.mjs      no URL is both in the sitemap and noindex
scripts/staging-headers.mjs    X-Robots-Tag on non-production builds. refuses on production
scripts/check-reflow.mjs       WCAG §1.4.10 and §1.4.4, in a real browser
scripts/check-console.mjs      console errors + failed requests — a status check cannot see these
scripts/lib/preserved.mjs      paths other systems point at. shared by recon and verify
scripts/a11y-evidence.mjs      the dated evidence pack — machine half filled, human half blank
scripts/lastmod.mjs            per-route content dates from git → src/data/lastmod.json
scripts/og-cards.mjs           social card generator — machinery only
scripts/og-cards.config.mjs    …and the project's palette, faces and cards. Ships as a stub
scripts/indexnow.mjs           submit URLs to Bing/Yandex/Seznam/Naver. Not Google
scripts/md-to-pdf.mjs          any project markdown → PDF, in the site's own type
scripts/lib/routes.mjs         route discovery, shared. No script carries a route list
src/data/                      single sources of truth — nothing else holds these facts
  business.ts                  name, locale, phone, address, hours, areas, credentials, schema types
  nav.ts                       routes, and the one action that counts as a win
  fonts.ts                     which self-hosted faces get preloaded (empty on arrival)
  services.ts                  what you sell
  areas.ts                     service-area pages (empty unless you can write them distinctly)
  categories.ts                blog taxonomy
  site.ts                      environment derivation, analytics IDs, lead retention
  image-manifest.json          generated; do not edit
  lastmod.json                 generated by `npm run lastmod`; commit it
src/lib/                       validation, email, bindings, post helpers, lastmod reader
src/pages/api/                 form endpoint + CSV export — the only runtime routes
src/pages/index.astro          a scaffold. Replace it — there is no starter home page
src/pages/accessibility.astro  the statement — a required artefact under the EAA and PSBAR
src/styles/                    tokens → prose → global → project
src/components/                header, footer, form, page opening, CTA, SEO, structured data
  EnvBadge.astro               standing non-production marker. verifies the DOM, never asserts
  Lightbox.astro               full-screen photo viewer: <dialog>, counter, keys, swipe, zoom.
  LightboxPhoto.astro          …and the link that opens it. No grid — that is the project's
src/env.d.ts                   Cloudflare Workers types, so the runtime file is type-checked
tsconfig.json                  astro/tsconfigs/strict. Without it every Props interface is decorative
public/_headers                cache rules for unfingerprinted assets, plus security headers
public/_redirects              the legacy URL map. Path-only — host rules are CDN rules
docs/                          runbook, content, traps, analytics, handover
  a11y-evidence/               dated packs from `npm run a11y:evidence`. COMMIT these
.github/workflows/gates.yml    the gates that need no deployed site
.pa11yci.json                  one URL per template family, for `npm run a11y`
```

## The parts worth understanding before changing

**`src/data/site.ts`** — everything environment-dependent derives from `PUBLIC_SITE_ENV`:
indexability, analytics, canonical host, which KV namespace leads land in, who gets notified,
and how long a lead survives. There is deliberately no second switch. If you find yourself
adding one, put it here instead.

**`src/pages/api/contact.ts`** — three orderings carry the whole design. KV is written *before*
Brevo, so a provider outage costs a notification and not a lead. The cross-origin refusal runs
*before* validation, or it only ever fires on submissions that were being rejected anyway.
And the honeypot must **not** redirect to the success URL — that URL is the conversion, and
sending caught spam there lets any bot inflate the only number the site owns.

**Leads expire.** `site.leadRetentionDays` becomes a KV `expirationTtl`. KV keeps a value
forever otherwise, and "indefinitely" is not a retention period any regulator accepts. Keep it
in step with the privacy notice — the published one is the promise you are judged against.

**`scripts/optimize-media.mjs`** — components reference a manifest key (`photos/hero`), never
a URL. Note the two deliberate exceptions: favicons render from the vector, and social cards
stay JPEG because Facebook and LinkedIn still will not render a WebP `og:image`. It also
**preserves manifest keys it does not own** — a generator that rewrites a shared manifest and
resets it to `{}` deletes every entry another generator wrote, silently.

**`src/styles/`** — five files. `tokens.css` is the only place a raw value is written.
`prose.css` is long-form markdown. `global.css` carries the interactive **states** (`hover`,
`focus-visible`, `disabled`, `busy`, `invalid`), never a look. `project.css` is the seam for
this project's cards, heroes and bands — it ships empty, and it exists because without it those
land in `global.css` and the next site inherits them.

`index.css` is the only one the layout loads, and it is what makes that seam hold: it imports
the kit's three into `@layer kit` and `project.css` unlayered, so **a project rule beats a kit
rule regardless of specificity.** Load order alone settled a tie and nothing more — `.on-dark
.btn` is 0,2,0 and a project's own `.btn` is 0,1,0, so the kit won and the answer was
`!important`. Measured in a browser both ways before and after.

It ships **undecided**: a grey placeholder ramp, the system stack for both faces, a `--unset`
marker, no typefaces in `public/fonts/`, and an `index.astro` that says so. This is the single
most important thing about the template — the version that shipped a green palette and a
Fraunces/Inter pairing produced sites that looked like each other.

**`.btn.btn`** in `global.css` is not a mistake. It is the same element matched twice, purely
to raise specificity above a vendor stylesheet. A chat widget once took three pages from 0
accessibility errors to failing contrast on `.btn`. It looks exactly like something a
tidy-minded person deletes.

**`scripts/tells.mjs`** — two questions. *Undecided*: are the placeholders all present (fresh
clone, fine), all gone (real project, fine), or half-cleared (someone set a colour and left the
typeface — that is the failure). *Tells*: the checkable half of `design.md` §3. No browser and
no dependency, so it runs anywhere.

**`astro.config.mjs`** — the CI guard throws when `CI` is set and `PUBLIC_SITE_ENV` is not.
Without it a bare CI build publishes `localhost` canonical tags cleanly and with no error. The
sitemap `filter` and the pages' own `noindex` are two lists that must agree; `check-sitemap`
is what keeps them honest, because `@astrojs/sitemap` decides inclusion before any page
renders and cannot know.

**`src/components/Lightbox.astro` + `LightboxPhoto.astro`** — a photo gallery's full-screen
viewer, as plumbing with a placeholder look. Put `<LightboxPhoto name alt sizes>` wherever a
photo should open big, wrap each set in an element with `data-lightbox-group` (the counter reads
"2 / 8" within it), and put `<Lightbox />` once on the page. The grid, the crop and the hover are
yours. Three things in it are the reason it ships: each link points at the **largest** rendition,
so it works without JavaScript; each link carries **`data-astro-reload`**, or the ClientRouter
takes the click to the bare image file; and the script sets itself up on `astro:page-load`, so it
never drives the previous page's detached dialog. `test:gates` builds it and drives it in a
browser, including the router taking a link that lacks the attribute.

**`src/data/business.ts`, `schemaTypes`** — the organisation's schema.org types. Set the
subtype or leave the two generic ones. A wrong subtype is worse than none: it is a specific
claim and local classification acts on it. This shipped as `HVACBusiness` for two projects, so
every site built from the template quietly declared itself a heating company.

**`src/data/site.ts`, the `ANALYTICS` block** — emits nothing unless both IDs are set, so an
unset ID can never fall back to another project's container. `cfBeaconToken` is separate on
purpose: cookieless, and it gives real-user Core Web Vitals from the first visitor, months
before CrUX covers a new domain.

**`docs/`** — `runbook.md` (setup, verification, go-live, first week), `content.md` (editing),
`traps.md` (silent failures, seeded), `analytics.md` (the rules whose failure looks like
success) and `handover.md`. **The first four are for a developer; `handover.md` is the one the
client reads** — what they own, what it costs, what breaks if a payment fails, and what you
deliberately did not build.

## Which gates run when

| | staging | production | CI | after deploy |
| --- | :-: | :-: | :-: | :-: |
| `tells` | | ✅ placeholders only | ✅ fails at 3 tells | |
| `astro check` | | ✅ | ✅ | |
| build | ✅ | ✅ | ✅ | |
| `check-env` | ✅ | ✅ | ✅ via `build:staging` | |
| `check-sitemap` | | ✅ | ✅ no-op, staging has no sitemap | |
| `verify` | | | | ✅ |

`build:staging` deliberately runs fewer gates: a clean clone has to build green, and staging is
where you look at half-finished work.

## Deliberately not included

- **A palette.** The ramp is grey placeholder; sample the real one
- **A typeface.** `public/fonts/` is empty and neither `--font-display` nor `--font-body` names
  a face. The display/body pairing is the largest premium lever there is and it is not the
  kit's to spend
- **A home page.** `index.astro` is a scaffold. Section order comes from the archetype
- **A hero treatment.** `PageHero` is breadcrumbs, an `h1` and a slot
- **A social card design.** The generator ships; `og-cards.config.mjs` is a stub, so the kit
  carries the contrast lessons and renders nothing
- Card, band and grid styles — `global.css` carries states, not a look
- A brand overlay / preloader — a measured ~160ms of LCP, so a decision, not a default
- Page layouts beyond a contact page
- A CMS — add PagesCMS or Keystatic only if someone non-technical publishes
- Any legal *content* — `src/content/legal/` ships the route, the schema and the footer
  wiring, and not one word of a policy. Nobody should inherit a privacy notice
- Testimonials, pricing, gallery layouts — project-shaped, not skeleton-shaped. The gallery
  **viewer** does ship (`Lightbox.astro`), because it is behaviour you would get wrong: see below

## Checklist for a new site

**Before designing routes**

- [ ] `npm run recon -- https://old-site.com` — inventory, preserved paths, integrations
- [ ] `npm run shots -- --before https://old-site.com` — the visual record, while it still exists
- [ ] `npm run extract` — captured HTML into markdown, then read the flagged pages
- [ ] Redirect map in `public/_redirects` from `recon/urls.txt`. Never to the homepage
- [ ] Sitemap filename from `recon/preserved.md` — emit at the old path or 301 to it
- [ ] Documents from `recon/preserved.md` — every old PDF copied into `public/` at the same path, or 301'd to where it lives now

**Data and config**

- [ ] `src/data/business.ts` filled in, including `locale`, `timeZone` and `schemaTypes` —
      everything reads from it, and the defaults are neutral rather than correct
- [ ] `src/data/nav.ts` — the real routes, and the one action that counts as a win
- [ ] `src/data/site.ts` — `PRODUCTION_HOSTS`, the client's **own** analytics IDs (or empty),
      and `leadRetentionDays` matching the privacy notice. `check-env.mjs` reads
      `PRODUCTION_HOSTS` from here, so this is the only place the production hostname is written
- [ ] Category slugs match the source CMS exactly, if this is a migration
- [ ] `wrangler.jsonc` — worker name, real KV ids, your staging hostname
- [ ] `scripts/build.mjs` — `SITE_URLS`, the staging and production hostnames

**Design**

- [ ] Brand assets in `media/source/brand/`, then `npm run media`
- [ ] Tokens: real brand ramp, `--unset` deleted — contrast checked at token level, `.on-dark` too
- [ ] Two faces: woff2 in `public/fonts/`, `@font-face` in `global.css`, named in `fonts.ts`
- [ ] `src/pages/index.astro` replaced — section order from the archetype
- [ ] Privacy and terms written as `src/content/legal/*.md` — the footer links
      derive from the collection, so a page that is not written is not linked
- [ ] `npm run tells` clean: nothing undecided, fewer than three tells

**Before go-live**

- [ ] Secrets: `BREVO_API_KEY`, `LEADS_EXPORT_TOKEN`
- [ ] Verified sender at the email provider, SPF + DKIM + DMARC
- [ ] `src/pages/accessibility.astro` — dates, known gaps, a contact route that works
- [ ] `.pa11yci.json` — a URL for every template family
- [ ] `public/site.webmanifest` — name and description match `business.ts`
- [ ] `npm run lastmod`, committed alongside the content it dates
- [ ] `npm run build:staging && npx wrangler dev` — submit the form, check KV and the inbox
- [ ] `npm run verify -- https://new.example.com` green
- [ ] Faithful rebuild: `npm run match -- --old https://old-site.com --new https://new.example.com`
      green, or each difference it reports named as deliberate
- [ ] `npm run a11y` and `npm run reflow` clean, plus a keyboard pass by hand
- [ ] www → apex redirect as a Cloudflare Single Redirect — see `runbook.md` §3a

**Delivery**

- [ ] `npm run verify -- https://example.com` green against production
- [ ] `npm run shots -- --after https://example.com`, and the pairs looked at — a page that
      came out worse is the one thing no script can flag
- [ ] `docs/handover.md` filled in — every ⚠ — and `npm run handover`
- [ ] `BUILD-STATE.md` folded into the handover and deleted
