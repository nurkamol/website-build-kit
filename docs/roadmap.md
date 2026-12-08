# Roadmap

Candidate additions, ranked, with the reason each exists. Work down it one at a time.

**The bar is in [`adding-to-the-kit.md`](adding-to-the-kit.md)** and nothing here is exempt from
it: *would you write this from scratch on the next project, and would you get it wrong the
first time?* An item that cannot answer both is in **Rejected** below rather than deleted,
because the difference between a decision and an oversight is whether it was written down.

**Rank by what it prevents, not by what it adds.** Every entry names the failure it catches.
If it does not catch a failure, it is a preference.

---

## Open

| | Catches | State |
| --- | --- | --- |
| **Build console** — `console/`: an MCP server Claude Code calls, and a local page over the same data | **A gate tick that predates the code it vouches for, and a build resumed from a misremembered state.** Gate results exist only as scrollback, so "verify passed" survives six commits and an uncommitted edit, and nothing says so. A session resumed after a week re-derives where the build is from `git log` and chat history — `BUILD-STATE.md` is hand-written at gates and says what was true *then*. The server fingerprints the site as it is (the committed tree of the site's own directory, plus every changed or untracked file in it) and records each run against it, so a pass on any other tree reads **stale**, never passed. A gate that reads `dist/` rebuilds first unless a staging build passed on the same tree, because `dist/` is gitignored and no fingerprint can see it | Server and page shipped, with refusal tests in CI on both runners. `match` is a phase 7 gate with its parity summary on the page. Not yet tried on a real build; until it has been, it has not met the provider rule and stays here rather than in **Done** |

⚠ **What it deliberately cannot do:** deploy, `indexnow`, `dns`, or crawl a live site. Those are
excluded from the server's allowlist rather than gated behind a confirmation, because a button
that ships is the one that gets clicked to see what it does.

---

The bar is what keeps this section near-empty rather than full of preferences: *would you write
this from scratch on the next project, and would you get it wrong the first time?* When the next
build produces something that answers both, it goes here first and gets built second.


---

## Rejected, and why

Kept so they are not re-proposed as new ideas.

| | Why not |
| --- | --- |
| **Visual regression / screenshot diffing** | Notoriously noisy on marketing sites — a rotating testimonial or a lazy-loaded image fails the diff. High upkeep, low signal |
| **Uptime monitoring** | A third-party service, not a script. The runbook already says to point one at a real page *and* the form endpoint |
| **Lead-delivery alerting** | Ops, not a build kit. KV-before-provider already means an outage costs a notification and never a lead |
| **CrUX field-data fetch** | `cfBeaconToken` gives real-user Core Web Vitals from the first visitor, months before CrUX covers a new domain. Already solved |
| **Anything SEO-analytical** | Separate skills exist. This kit builds the site; it does not audit rankings |
| **A CMS in the template** | `stacks.md` §4 picks one per project. Shipping one decides it for every site |
| **A component library** | The reason the template has no design. See `CLAUDE.md` |
| **Style-preset skills** (`taste-skill` and similar) | They ship named looks — minimal, brutalist, soft. `design.md` explains why something reads as expensive and **never prescribes a look**; adopting presets would put two philosophies in one build. Not a criticism of those projects, which solve a different problem |
| **A component framework as a named option** (`lumos-for-astro` and similar) | Genuinely good work, MIT, copied in rather than depended on, and its accessibility posture is the same one `global.css` argues for. Two reasons it is not listed in `stacks.md`: nothing here has shipped a build with it, which is the provider rule; and **35 shared components are a shared look** whether they intend to be or not — the sameness the template's whole no-design argument exists to prevent. ⚠ `stacks.md` is loaded *to make a decision*, so a row marked "named, not recommended" reads as a recommendation the moment anything is choosing a stack in a hurry. Revisit with build evidence, and price the sameness honestly when doing it. What it was worth reading for is in **Done**: cascade layers |
| **Animation skills as a kit recommendation** | Genuinely good, and the author uses several. But nothing here has shipped a build with them, and "we already use it" is not the bar the provider rule sets. Revisit with build evidence |
| **Fleet tooling for 100+ client sites** | Asked on Reddit, not by a build. Seven shipped sites is not a fleet, and the audit that found 27 keys of silent data loss across five of them was a `for` loop in one command — at this scale that *is* the tool. ⚠ **It stops being true somewhere around fifty**, where you would also want to invert the kit's core trade and make the shared parts a versioned dependency rather than a copy. The version stamp is the primitive that would make a fleet query possible; build the query when there is a fleet to query |
| **A repair-procedure SKILL in this repo** | Built as `/media-audit` on 1 September 2026 and retired the same day — the *command* remains, as a thin runner that reports and stops. `site-runbooks` already held the same three phases and the same finding explanations, vendor-neutral and better written — and ⚠ **both skills triggered on nearly identical prompts**, so which one answered was arbitrary. The division that holds: an executable check lives here where `test:gates` proves it still refuses; a repair procedure is long-form judgement that cannot be tested and belongs in the runbooks |
| **Structured-data validation** | Ranked, then rejected on its own note. Offline JSON-LD validation is awkward and the useful check is Google's own Rich Results Test, which needs the live URL and a browser. It is a runbook link, not a script — and `verify` already catches the failure that is mechanical (a `logo` or `og:image` pointing at a 404) |

---

## Done

Kept short — `CHANGELOG.md` carries the detail.

| | Catches |
| --- | --- |
| `--format json` in `check:secrets` | A gate resting on somebody else's default. `wrangler secret list` prints JSON *by default* — a default that is now a documented `[choices: "json", "pretty"]`, so it can move — and ⚠ **both parse fallbacks returned `[]`, which is a real answer meaning "this worker holds no secrets".** Unreadable output was therefore reported as *every secret missing*: the right alarm for the wrong reason, sending somebody hunting for secrets that are all present. It refuses now, and says the output is the problem |
| `npm run check:alt` | An alt attribute that exists and says nothing — `DSC_0421.jpg`, `image`, `Photo of a kitchen`, or one description across nine photographs. axe proves the attribute is *there*, `Img.astro` makes it required, and **nothing read the value**. Most alt text on a finished site is typed by the client into a CMS field, which is why it is weak. ⚠ Two rules were tightened by their own must-not-fire cases: prose beginning "Photo 2024…", and correct alt on a well-named file |
| `npm run check:contact` | A tap-to-call button dialling last year's number. `business.phone` held **four fields for one fact**, so updating the visible one left `tel:` pointing at the old number — page correct in every screenshot, types clean, axe clean, and `verify` skips `tel:` by design. Three copies are now derived; the irreducible pair is gated. ⚠ It knows a **UK trunk zero** is not a mismatch |
| Orphan routes in `verify` | A page that returns 200, sits in the sitemap, gets indexed, and **cannot be reached by clicking** — what a rewritten nav leaves behind on a rebuild. The link check proved every href resolves; nothing asked the inverse, off the same graph already in memory. Warns rather than fails, because a deliberately unlinked campaign page is a real thing |
| One origin in `a11y:evidence` | A dated compliance pack whose two halves measured **two different sites** — pa11y read `.pa11yci.json` while reflow fell back to `localhost:8788`, and nothing in the document said so |
| `@layer kit` via `src/styles/index.css` | A project rule losing to a more specific kit rule, and `!important` becoming the answer. `.on-dark .btn` is 0,2,0 against a project's own `.btn` at 0,1,0, so load order — the only thing holding the seam — never came into it. Unlayered beats layered, so the kit is layered and the project is not. Measured in a browser both ways: `#fff` before, the project's value after |
| Browser gates covered by `test:gates` | An accessibility gate that stopped gating while still writing a dated conformance pack. Six scripts were excused as "needs a browser"; a browser points at localhost. The first run of the new cases found `check-a11y` forcing the colour scheme with **a flag Chrome does not have** — so every run measured one palette twice and reported two, and `a11y:evidence` put that in writing. `check:drift` D9 reports it on sites already delivered |
| `npm run check:form` | A real field colliding with the honeypot — the trap is named `company`, so a B2B site adding one loses every enquiry from a company that fills it in, with a 200 and a thank-you page |
| `PageHero` rhythm + shorthand | A 160px hole between the lede and the body on every page using it, and a hero sitting behind the fixed nav — a shorthand out-specifying the utility beside it |
| `npm run check:copy` | A note to yourself shipped as body copy — a real build put "⚠ CONFIRM: does the 9am class continue?" on a service page, past clean types, clean axe and clean tells |
| Overshoot easing · side accent bar | Two generated-UI tells `tells` lacked, found by running an external detector over a real build — and the template was failing the first one with a token nothing used |
| Regulated data in the message box | A site that holds PHI or GDPR special categories because a visitor typed them into free text — the form asked for none of it, every gate passed, and the exposure surfaces in an audit |
| Retention needs an enforcer | A privacy notice stating a period nothing enforces — KV expires itself, R2 keeps uploaded files forever unless a dashboard lifecycle rule exists, and no gate can see account config |
| Generated-site tells | A site that clears every templated-look row and is still recognisable in three seconds as LLM output — glass, giant radii, glow, badge decoration. Three are machine-checked |
| `npm run check:drift` | A delivered site silently behind the kit. One sat **19% larger on every image for weeks** and it surfaced by accident. Eleven rows, reported and never fixed. The repair procedure lives in `site-runbooks`, which calls this rather than restating it |
| `npm run check:contrast` | Text on a photograph that no runner can see — axe reports a flat ~1.01:1 because nothing composites a transparent element over an image. Two of three real regions could not fail at all; the exposure was a scrim someone had **lightened** |
| `scripts/fixture-site.mjs` | A network-facing script silently changing what it *reports* — 0.1.11 shipped a redirect cap that turned a live page into a 302 in the inventory, with every gate green. `verify` is 1,069 lines deciding go-live and had no case proving any of its three `exit(1)` paths still fired |
| `npm run test:gates` | A gate that stopped gating — `check-env` matched nothing for a whole project and passed every deploy; `tells` counted `dist` CSS so a threshold could never trip. 203 cases, 104 proving a refusal, and it asserts what a gate *wrote* where the exit code cannot see the bug |
| `npm run check:secrets` | A deploy that captures leads and silently cannot email them — `secret()` returns `undefined`, the form returns 200, nobody is notified |
| Inverse check in `audit:docs` | A feature that ships and is documented nowhere — the audit was green through two README drifts because it only checked that references *resolve* |
| Legal content collection | Three near-identical page files, and an editor who cannot change an effective date without a developer |
| Weight + blocking in `verify` | `build.md` §2 said measure and named no tool, so nobody did until a client asked |
| `npm run shots` | A page that came out *worse* in a rebuild, and nobody put the two side by side |
| Photography in discovery | Finding out at phase 5 that no usable photos exist |
| `BUILD-STATE.md` stub | A blank page at the moment a build starts |
| `X-Robots-Tag` on staging | Non-HTML — a PDF has no `<head>` for a meta tag |
| `X-Robots-Tag` on `/api/*` and `/llms.txt` in production | A lead export link or the AI summary file indexed as a search result with no title |
| Staging badge | A staging build quietly indexable, competing with production |
| `npm run dns` | A migration taking the client's email with it — silently |
| SEO baseline diff | Metadata parity lost in a rebuild, argued about instead of diffed |
| `npm run console` | Console errors and failed requests — the done-row nothing could check |
| Preserved paths in `verify` | recon found them on the old site; nothing confirmed they survived |
| Shared-card detection | Pages left on the fallback og:image, which "all cards unique" passes |
| `npm run audit:docs` | Doc rot — dead section refs, moved numbers, paths from an old structure |
| `npm run redirects` | A migration's highest-traffic-risk step, done by hand and late |
| Meta sweep in `verify` | Duplicate titles/descriptions, missing ones, a canonical pointing elsewhere |
| AVIF + WebP | 26% off every photograph, at better quality. Measured, not asserted |
| `npm run recon` | The URL inventory every later step reads, which nothing produced |
| `npm run verify` | The deployed site, as a gate. Includes the internal link crawl |
| `npm run a11y:evidence` | The dated evidence pack `build.md` phase 9 requires |
| `npm run handover` | The one document written for the client |
| `check-env` · `check-sitemap` | Environment/route mismatch; a URL both listed and `noindex` |
| Build guard on the command | `npm run build` emitting localhost canonicals in silence |
| Lead retention | KV holding personal data forever |
| Neutral locale defaults | A US-only phone rule and `en-US` hardcoded in five files |
