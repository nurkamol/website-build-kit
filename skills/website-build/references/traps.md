# Traps

Every one of these failed **silently** during the build — clean build, clean types, clean
deploy, wrong result. Check this list before debugging anything strange.

**Documented elsewhere, and belonging on this list by symptom:**

- **Fields vanish from a data file after the client edits it in the CMS.** They change a price,
  save, and keys nobody touched are gone from the repo — a CMS rewrites the whole file from its
  schema, so anything the schema does not declare is absent from what it writes back. Not
  flagged, not merged; in the diff it reads as an ordinary content commit. Full rule in
  `stacks.md` §4. It lives there rather than here because **the kit ships no CMS** — you pick one
  per project, so there is nothing in the template to gate and no schema for a check to read.

---

### A reader that accepts two formats cannot tell you which one you stored

`<Img>` takes a manifest key (`photos/hero`). A CMS image picker returns a path
(`/img/photos/hero-1200.webp`). Making the component accept both is what lets an image field be a
picker instead of a free-text box — and it is the dangerous half.

`type: image` is built around the **path**: the picker returns one, the thumbnail loads one, the
repository link resolves one. Convert a field to `type: image` without migrating its stored
values and the site is unaffected, because the reader is tolerant.

*Symptom:* **eighteen grey squares in the editor**, and a repo link 404ing on
`/blob/main/photos-v2/hero-band`. Meanwhile the build is green, `astro check` is clean, pa11y is
clean, and the rendered HTML is **byte-identical** to before the change. Every automated check
says the site is fine, because the CMS is not a page and nothing renders it.

The client finds it. You do not.

*Fix:* convert the field **and** migrate the data in the same change — the manifest already knows
the answer, so it is one line: `if (v && !v.startsWith(mediaOutput)) v = manifest[v].src`. Then
`npm run check:cms`, which asserts every `type: image` value is a path under that media source's
`output`.

Same class, found in the same pass: an `options.path` scoped to a media folder the files no longer
live in opens the picker on an empty folder — silently.

### The way a CMS commit takes the site down

⚠ **PagesCMS writes an object for every declared object field, filled in or not.**

An untouched picture is committed as:

```json
"image": { "isRender": false }
```

The boolean has a default; the required strings do not. That is **not a missing optional** — it is
a present object failing validation, so `.optional()` on the schema does not save you. The build
goes red on the client's first save, in a log they cannot read, on a deploy they triggered.

*Measured:* **45 of them in one file**, written by a single save on one page, while the same page
in two other languages had no image slots at all. Nothing was lost — the CMS invented slots that
never existed.

*Fix, in the schema, not in a check:* strip a src-less object before validating.

```ts
const optionalImage = (image) =>
  z.preprocess(
    (v) => (v && typeof v === 'object' && !('src' in v) ? undefined : v),
    imageObject(image).optional(),
  );
```

⚠ **Use it on every image field a CMS can reach.** A field the editor cannot see is safe with a
plain `.optional()`; one they can is not, and the difference is invisible until somebody saves.

`check-cms.mjs` reports the state, so an existing site can be cleaned. Only the schema prevents it.

### And the one that leaves no field at all

⚠ **A photograph imported at the top of a page is not a field, however idiomatic it looks.**

```astro
import heroBg from '@/assets/hero/forum-hero-silk-road.jpg';
<Image src={heroBg} alt="" />
```

This is the documented Astro pattern, the build optimises it correctly, and the client cannot
change the picture. It reads as deliberate because it *is* deliberate — someone chose that file —
but nothing records whether the choice was "this belongs to the layout" or "we ran out of time".

*Symptom:* the client asks you to swap a photograph on a page that already has a working CMS. Every
other image on it is editable, so the request sounds like a bug report about one field, and the
answer is that the field was never built.

*Rule:* an image a page renders is **a field, or an exception somebody wrote down.** A logo or a
layout illustration is a fair exception. Eight section photographs are not.

`check-cms.mjs` and `check-drift.mjs` both report these — including the import form, since
2026-09-02. Before that they matched only quoted literals and a delivered site showed **zero**
while carrying eight.

---

### `wrangler r2 object put` writes to LOCAL storage by default

Twelve videos uploaded, every one reporting **"Upload complete"**. `wrangler r2 object get` read
them all back at the correct byte counts. The bucket was empty the entire time.

*Symptom:* everything agrees with itself and everything is wrong. The `r2.dev` URL 404s, and so
does a fresh six-byte probe — which reads as the subdomain failing to provision. The deployed
worker's `bucket.get()` returns null for a key the CLI fetches successfully — which reads as a
binding problem. Hours go into those two hypotheses.

**The tell is in the dashboard, not the CLI: Class A operations: 0.** Class A is writes. The
uploads went to `.wrangler/state` and the reads came back out of it — local state behaving
exactly like a working bucket.

*Fix:* `--remote` on every `r2 object` command meant to touch the real bucket.

```bash
npx wrangler r2 object put <bucket>/<key> --file <path> --content-type <type> --remote
npx wrangler r2 object get <bucket>/<key> --remote        # verify against the same flag
```

Then check Class A operations moved. `stacks.md` §3 makes R2 the default past ~15 MB, so this is
on the path the kit sends you down.

---

### Astro's `paginate()` does not emit WordPress's pagination URLs

`paginate()` on `blog/[...page].astro` produces `/blog/` and `/blog/2/`. WordPress produced
`/blog/` and `/blog/page/2/`. The rebuilt page also declared `canonical="/blog/page/2/"` — so page
two existed at one URL and claimed to live at another, while the URL that actually holds traffic
returned a 404.

*Symptom:* nothing. The build is clean, `/blog/` is fine, and the only evidence is a 404 on a URL
nobody thought to request. All three facts were individually invisible.

*Fix:* build the paths by hand, putting the literal `page/N` pair in the rest param and keeping the
`page` prop the shape `paginate()` returned, so the template does not change.

**The general rule: when a preserved URL has a shape, assert the shape.** Do not assume the
framework's default matches the CMS you are migrating off — `stacks.md` §1d lists the paths that
must not change, and a paginated archive is one of them.

---

### A shorthand out-specifies the utility it sits beside

`padding-block: <a> <b>` sets **both** ends. On an element that also carries a utility setting
one end — the kit's `.under-header`, which reserves the fixed header's height — the shorthand
wins, because a scoped component style is `.hero[data-astro-cid-…]` at (0,2,0) against a bare
class at (0,1,0).

*Symptom:* two of them, and neither errors. The hero sits **behind the fixed nav**, because the
reserve was silently discarded. And where the utility is a rhythm class like `.section--tight`,
its *other* end stacks with the next section's, leaving a hole: 160px measured on the kit's own
`/contact/`, 176px on four pages of a client build, up to 232px where the next section is
`.section`.

Build green, types green, axe green, `tells` green. A page sitting under its own nav is visible
only by looking at it.

*Fix:* on any element carrying a one-sided utility, set the **longhand** for the side you own —
`padding-block-end` — and never the shorthand. Moving the reserve to `main` would make it
un-overridable, and is wrong for a different reason: an opaque fixed header leaves a strip of body
colour behind it wherever a first section has its own background.

*Catch it early:*

```bash
grep -rn --include='*.astro' -B40 'padding-block:' src/components src/pages \
  | grep -E 'under-header|section--tight' -A1
```

---

### A trailing comment in `_redirects` rejects the whole file, at deploy

`_redirects` allows a comment only on **its own line**. A hit count parked at the end of a
rule — `/old/  /new/  301  # 20 hits, last 2026-07-26` — parses as eight whitespace-separated
tokens where Cloudflare wants two or three.

It does not drop that rule. It refuses **the entire file**, so every redirect on the site
stops existing.

*Symptom:* `astro build` is green, `_redirects` looks fine in `dist/`, and `wrangler deploy`
fails with `Invalid _redirects configuration: Line 41: Expected exactly 2 or 3
whitespace-separated tokens. Got 8.` — repeated once per annotated line. Nothing in the build
touches the file, so the first sign of it is a failed deploy. On Workers Builds, that is a red
tick some time after you stopped watching.

*Fix:* move the annotation to its own `#` line above the rule, or into a block above the
group. Keep it — on the ochome migration those counts were the evidence that fourteen
inherited redirects were carrying live traffic rather than clutter.

*Catch it early:*

```bash
awk '!/^[[:space:]]*#/ && NF { if (NF<2 || NF>3) printf "line %d: %d tokens: %s\n", NR, NF, $0 }' public/_redirects
```

---

### Astro's scoped styles do not reach a class you pass into a component

**Hit three times.** A class handed to `<Icon class="menu__arrow" />` is not written in the
parent's own template, so Astro never stamps its scoping attribute on it, and the parent's
`.menu__arrow { … }` rule matches nothing.

*Symptom:* a rule that is definitely in the CSS bundle and has no effect. The mobile menu
button rendered **both** the hamburger and the close icon at once, because
`.header__toggle-close { display: none }` never matched.

*Fix:* `:global()` — `.menu__list :global(.menu__arrow) { … }`. Or put it in `global.css`.

*Catch it early:*

```bash
node -e "
const fs=require('fs'),path=require('path');
function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)])}
for(const f of walk('src').filter(f=>f.endsWith('.astro'))){
  const s=fs.readFileSync(f,'utf8');
  for(const m of s.matchAll(/<([A-Z]\w*)\b[^>]*?\bclass=[\"{]([^\"}]+)[\"}]/gs))
    for(const c of m[2].split(/\s+/)){
      if(!c||/[{}\`\$]/.test(c)) continue;
      const styled=new RegExp('\\\\.'+c.replace(/-/g,'\\\\-')+'\\\\b');
      if(!s.includes('<style')||!styled.test(s.split('<style')[1]||'')) continue;
      if(!new RegExp(':global\\\\([^)]*\\\\.'+c.replace(/-/g,'\\\\-')+'\\\\b').test(s))
        console.log('SCOPED-LEAK',f,'<'+m[1]+'> class='+c);
    }
}"
```

---

### `_headers` never reaches a page the Worker renders

⚠ **`public/_headers` is applied to static assets only.** A page with `prerender = false` (the
contact page, so it can read `?sent=1`) and every `/api/*` response are built by the Worker, and
went out with **none** of the security headers — and on staging without the `X-Robots-Tag:
noindex` every prerendered page carried.

*Symptom:* nothing, until an SEO audit or `curl -sI` of the form page: the homepage shows the
CSP, Referrer-Policy and staging noindex; `/contact/` shows none of them. Found on a real launch.

*Rule:* the list lives in `src/lib/security-headers.ts`; `src/middleware.ts` adds it (and the
staging noindex) to every response that is not prerendered, and `public/_headers` carries the same
list for files. `test:gates` compares the two.

On **production** the same gap is narrower and still there: a page carries its own meta tag, but a
JSON response or a text file has no `<head>`, so `/api/*` and `/llms.txt` were indexable — a lead
export link pasted somewhere public turns up as a search result with no title. The middleware sends
`X-Robots-Tag: noindex` on `/api/*` in every environment, and `public/_headers` sends it on
`/llms.txt`. `noindex` only: `llms.txt` exists to list links, so they are still followed. RSS stays
indexable. ⚠ That `/llms.txt` rule put an `X-Robots-Tag` into `_headers` on production too, and
`staging-headers.mjs` had asked whether the *file* mentioned the header: it read the rule as the
staging noindex already in place and wrote nothing, so every staging page would have gone out
indexable. It now looks inside the `/*` block only, and `check:drift` D11 names a site that copied
the rule without the script.

### A cover photo on a portrait screen is drawn far wider than `100vw`

⚠ **`sizes="100vw"` is wrong for a full-screen hero on a phone.** The photo is cropped to the
screen's *height* (`object-fit: cover`), so a 1.32:1 photo on an 844px-tall phone is drawn about
1,170px wide — and the browser, told 100vw = 390px, picks the 480 file and stretches it. The hero
is visibly soft on exactly the device most visitors use, and every lab test on a desktop passes.

*Rule:* on portrait screens give the drawn width, not the viewport's:
`sizes="(max-aspect-ratio: <photo ratio>) calc(100svh * <photo ratio>), 100vw"`. A parallax layer
is the same failure in a smaller box — see "A parallax layer renders its photo wider than its slot"
below.

### A Turnstile site key kept in `.env` is gone on the next machine

⚠ **The widget renders only when the build knows the site key, and `.env` is gitignored.** A key
set there works on the machine that set it; a fresh clone, a teammate, or a Git-connected
dashboard build has none, so the form ships with no widget — and if `TURNSTILE_SECRET` is on the
worker, a template older than 2026-11 then refuses every enquiry, because the endpoint demands a
token no page renders.

*Rule:* the site key is public (it is in the HTML), so it is declared in `src/data/site.ts`
(`TURNSTILE_SITE_KEY`); only the secret is a secret. `check:secrets` requires `TURNSTILE_SECRET`
once a key is declared, and warns about a secret with no key.

### `Astro.locals.runtime.env` was removed in Astro v6

Reading it throws at request time while the build, the types and the deploy all stay green.
The only signal is an actual request. Every API route returned an empty 500.

*Fix:* `import { env } from 'cloudflare:workers'`. Wrapped in `src/lib/runtime.ts` so there
is one place to change if it moves again. `env` is a lazy proxy — importing it at module
scope is safe, reading a property outside a request is not.

---

### `trailingSlash: 'always'` breaks form POSTs

`POST /api/contact` 308-redirects to `/api/contact/`, and the redirected request loses its
body on the Workers runtime. The endpoint looks broken while being perfectly fine.

*Fix:* the form posts to `/api/contact/` with the slash. The trailing slash in
`LeadForm.astro`'s `action` is load-bearing — do not "tidy" it away.

---

### A redirect target that exists only inside a string

The form endpoint 303'd the no-JavaScript path to `/contact-us/` and `/thank-you/` — route
names carried over from the previous project, neither of which existed. Everything downstream
was clean: the build passed, types passed, the enhanced path worked perfectly because it never
follows the redirect, and the lead was still stored and emailed. Only a visitor with
JavaScript off saw it, and what they saw was a 404 after a successful submission.

A route written in a redirect string is invisible to every check that walks links or pages.

*Fix:* declare the targets once as constants at the top of the endpoint, point them at real
routes, and test the native POST with `curl -H 'accept: text/html' -H 'origin: …'` — following
the `Location` to a 200, not just reading the 303.

---

### A phone number inside a JavaScript error string

`"Something went wrong. Please call us at (000) 000-0000."` sat in the form's catch block and
in the API's 502 body. It survived two projects: the string only renders when the submission
has already failed, so nobody sees it during a normal build, a normal test or a normal demo.
The first person to see the previous client's number is a real visitor whose enquiry just
failed — the worst possible moment.

Business facts in a component's *markup* get caught, because you look at the page. Facts in a
string that only a failure path renders do not.

*Fix:* the error path reads `business.phone.display` too. Grep for a literal phone pattern
before handover — `grep -rnE '\(?[0-9]{3}\)? ?[0-9]{3}-[0-9]{4}' src/` — and treat a hit
inside `src/lib` or `src/pages/api` as a bug regardless of which client it belongs to.

**And the same strings must be pure ASCII.** The Cloudflare adapter puts a prerender failure
into the `x-astro-prerender-error` **HTTP header**, and a header carrying non-ASCII prints a
warning about a browser `TypeError` and arrives mangled — an em dash in an `<Img>` build error
came back as `â`, in the one message whose whole job is telling somebody what to do. The house
style's dashes are fine in comments and prose; inside a **thrown** string they are not.

---

### Astro's CSRF protection rejects `Origin`-less POSTs with 403

A `curl` test without an `Origin` header returns 403 and looks like a broken endpoint.
It applies to form content types (`multipart/form-data`,
`application/x-www-form-urlencoded`) but **not** to `application/json`, which is why the
JSON path tested fine and the no-JS path appeared broken.

*Fix:* send `-H "Origin: https://<host>"` when testing. Real browsers always do.

---

### The Cloudflare adapter silently adds a `SESSION` KV binding with no id

Left unconfigured, `@astrojs/cloudflare` enables KV-backed sessions and writes
`{"binding": "SESSION"}` — **with no id** — into the generated `dist/server/wrangler.json`.
Wrangler then *creates* that namespace on deploy. That works exactly once: the namespace
outlives the worker, so deleting the deployment and recreating it from git fails on a name
the previous incarnation left behind.

*Fix:* `session: { driver: sessionDrivers.null() }` in `astro.config.mjs`. This site has no
sessions.

*Verify after any adapter upgrade:*

```bash
node -e "console.log(JSON.parse(require('fs').readFileSync('dist/server/wrangler.json','utf8')).kv_namespaces)"
```

Every binding must have an `id`.

---

### `wrangler.jsonc` must not declare `main`

The Cloudflare Vite plugin resolves `main` at config time, before Astro has produced the
worker, and fails with *"main field doesn't point to an existing file"*. The adapter writes
its own `wrangler.json` into `dist/server/` with `main` set correctly.

*Fix:* omit `main` from the root config entirely.

---

### Cloudflare `_redirects` only accepts 200/301/302/303/307/308

A `404` status in a rule is rejected — the whole rule is dropped with a warning that scrolls
past in the deploy output. Paths that should 404 need no rule at all; the worker returns a
real 404 for them because `not_found_handling` is `"none"`.

---

### Astro strips the whitespace before an element on the next line

```astro
<p>
  call or text us at
  <a href="tel:…">(000) 000-0000</a>.
</p>
```

renders as `…call or text us at(000) 000-0000.` — no space.

*Fix:* explicit `{' '}` at the end of the text line.

---

### Rank Math only appends the sitename when a post has no custom SEO title

The template is `%title% %sep% %sitename%`, but a hand-written `seo_title` is used verbatim.
Appending it unconditionally pushed the five newest posts from ~56 to ~76 characters, past
where Google truncates.

*Fix:* `post.data.seoTitle ?? \`${title} - ${business.name}\`` in `[slug].astro`.

---

### The optimizer's mtime skip must not skip the manifest entry

`emitSocialCard()` returned early when the output was newer than the source — which also
skipped writing its manifest entry. On a warm rebuild every page shipped with **no
`og:image` at all**, and the build failed with `Cannot read properties of undefined`.

*Fix:* skip the encode, never the manifest write. Same pattern applies to any future
`newerThan` guard.

---

### `overflow-x: hidden` on `<body>` kills viewport IntersectionObservers

It makes `<body>` a scroll container, so a viewport-rooted observer never fires and every
scroll reveal silently stops working.

*Fix:* `overflow-x: clip` — already set in `global.css`. Do not change it back.

---

### Component scripts do not re-run after a client-side navigation

With `<ClientRouter />` a module script runs on first load only. Bind once and the mobile
menu is dead after the first navigation.

*Fix:* everything stateful initialises from `astro:page-load`. Because the header is
`transition:persist`, it also has to guard against re-binding on every navigation —
`header.dataset.bound === '1'`.

**And the sting in the tail:** that guard means the handlers bound on the *first* page keep
running forever — still holding references to elements that page-load replaced. The mobile
menu lives outside the persisted header, so it is a fresh element every navigation. Clicking
the hamburger on any page after the first updated the previous page's **detached** menu:
`aria-expanded` flipped, the header hid, and nothing opened.

*Symptom:* works on first load, silently dead after one client-side navigation. No error.

*Fix:* a handler bound once must not capture a non-persisted element. Look it up at call
time (`const menuEl = () => document.querySelector('[data-menu-panel]')`) and delegate
clicks from `document` rather than binding to the menu itself.

It is not only the header. Any component script that does `const dialog =
document.querySelector(…)` at module scope holds the **first** page's node: come back to a
gallery from another page and the viewer drives a detached dialog nobody can see.

---

### The ClientRouter takes a link click before your handler does

On an event-venue rebuild, gallery thumbnails were links to the large photo, with a
document-level click listener opening a full-screen viewer instead. With `<ClientRouter />` on, a
click navigated to **the bare `.webp` file** — a white page with one photo on it. No error.

*Why:* the router also listens for clicks on `document`, and its listener was registered first —
its script is in `<head>`. It checks `defaultPrevented`, finds nothing has claimed the click, calls
`preventDefault()` itself and navigates. Whatever the viewer's listener does after that, the page
is already leaving. Delegating from `document` is right (the photos are new nodes on every page);
it is the order that loses.

*Symptom:* the enhancement works wherever the router is off, and on the real site every click
leaves the page. `test:gates` reproduces it: the same link without the attribute below is taken to
the image file.

*Fix:* `data-astro-reload` on every link a script intercepts. The router skips it, the script gets
the click, and with JavaScript off it is still a working link. The template's `LightboxPhoto.astro`
sets it; set it yourself on anything else you enhance. (A capture-phase listener would also win the
race, but it is invisible at the link — the attribute documents itself.)

---

### `transitionend` from a child ends a close early

A full-screen menu opened with a `clip-path` wipe. Closing it removed the open state and waited
for `transitionend` on the panel before setting `hidden`, with `{ once: true }`. The links inside
had their own staggered transitions — and **`transitionend` bubbles**, so the first child to finish
ended the close and the panel vanished mid-wipe instead of wiping away.

*Fix:* check `event.target === panel`, and remove the listener by hand rather than with
`{ once: true }`, which removes it on the first event whoever sent it. Keep the timeout as the
backstop for a transition that never fires. The template's `Header.astro` had the same
`{ once: true }` shape and now filters.

*And the open side of a wipe:* the fixed bar is hidden while the menu is open, so it cannot sit
over the panel. With a wipe, hide it **once the wipe has covered it** — `transition: visibility 0s
linear <wipe duration>` — not on the first frame, or the page under the bar shows for the length of
the wipe. Under reduced motion there is no wipe and no delay.

---

### A parallax layer renders its photo wider than its slot, so `sizes` undersells it

Parallax photo layers are taller than their window so the photo can drift through the spare
height — 137% side by side and 151–157% stacked, on the event-venue rebuild. With `object-fit:
cover` in a box that tall the photo is scaled to the **layer's** height, so a landscape photo
renders up to ~1.5× wider than the slot. `sizes` describes the slot, the browser picks a rendition
for the slot, and stretches it.

*Symptom:* those photos, and only those, are soft on a 2× screen. Nothing reports it — the file is
"appropriately sized" for what `sizes` claimed. Capping density there (a high-DPR `<source>` held
to the 2× file, a sensible saving on a gallery) makes it worse: it is the one image whose real
need is above the cap.

*Fix:* write `sizes` for the rendered width, not the slot — `calc(45vw * 1.37)` for a 137% layer.
Then check it in the browser rather than by arithmetic: the width in `img.currentSrc` should be at
least `img.getBoundingClientRect().width * devicePixelRatio`. Never cap density on a parallax layer.

---

### A supplied `favicon.svg` was a different logo entirely

The first `/logo/favicon.svg` was a blue stopwatch, nothing to do with the brand. Browsers
prefer an SVG icon over the `.ico` when both are declared, so the tab showed the stopwatch
while the `.ico` and every PNG were perfectly correct — and it looked like a caching problem
rather than a wrong file.

*Fix:* render every icon and look at it. Cheap check:

```bash
# serve dist, then open a page with all of them side by side at real sizes
printf '<img src="/img/brand/favicon.svg" width=160><img src="/favicon.ico" width=16>' > dist/client/_fav.html
```

Favicons are now rendered from `media/source/brand/favicon.svg` when it exists, so the SVG,
the `.ico` and the PNGs cannot disagree — one source, four outputs.

---

### The supplied credential logos are white

CHEERS measures 252,252,252; CalCERTS and RESNET are close behind. They are transparent PNGs
drawn for a dark backdrop and are invisible on a light one.

*Fix:* the credential strip is a dark band. Do not "brighten" it to match the sections
around it without re-checking the logos.

---

### Two Pexels images referenced by an article 404 at source

`pexels-photo-1104994` and `pexels-photo-8486944` return 404 from Pexels — they are already
broken on the live WordPress site. Substituted at import time in `dump/tomd.mjs`.

---

### A hand-rolled performance measurement will disagree with Lighthouse

Measuring LCP with your own `PerformanceObserver` against a local dev server produces a
number. It is just not the number that matters, and nothing tells you so.

*What happened:* an overlay was measured at "+628ms LCP, +160ms once tuned" using a
`PerformanceObserver` on localhost. Lighthouse, mobile profile with simulated throttling,
put the real cost at ~0.3s of Speed Index and **no measurable LCP impact at all** — the
recommendation built on the first number was wrong.

*Why they diverge:* localhost has no network latency to model, cache state varies between
runs, and the LCP element itself can change from load to load. Lighthouse simulates
throttling and computes metrics the way Chrome's field data does.

*Fix:* measure with Lighthouse, mobile form factor, simulated throttling. **Take at least two
samples of each variant** — single runs swing by a full second on Speed Index. Do the
with/without comparison on the same server, back to back.

```bash
npx lighthouse@12 <url> --form-factor=mobile --screenEmulation.mobile \
  --throttling-method=simulate --only-categories=performance --quiet \
  --chrome-flags="--headless=new" --output=json --output-path=/tmp/a.json
```

*And:* report the result even when it undercuts the position you argued for. That is the
entire point of measuring.

---

### DNS negative caching

A newly pointed subdomain can look broken locally long after it works — and this one bit us
for real. `new.expressducttest.com` served HTTP 200 with a valid certificate while the same
machine's browser and `curl` both reported *"could not resolve host"*: macOS had cached the
NXDOMAIN from a lookup made **before** the custom domain existed, and kept serving it.

*Diagnosis:* `dig` queries a resolver directly and succeeds, while `getaddrinfo` (what curl
and browsers use) fails. If those two disagree, it is your cache, not the origin.

```bash
dig +short <host> @1.1.1.1                      # authoritative truth
python3 -c "import socket;print(socket.getaddrinfo('<host>',443)[0][4][0])"   # your resolver
curl --resolve <host>:443:<ip> https://<host>/  # bypass the cache entirely
```

*Fix:* `sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder`. Chrome keeps its own
cache too — `chrome://net-internals/#dns` → Clear host cache.

*Also worth checking:* query a hostname you know does not exist. If it resolves, you are
looking at a wildcard record rather than the one you just created.

### A frontmatter date renders one day early, west of Greenwich

**Symptom:** a post dated `2026-08-21` in frontmatter displays as **20 August
2026** on the built site. Clean build, clean types, correct in the markdown,
correct on the developer's machine in London, wrong on the one in Los Angeles.
Nothing anywhere reports it, and the same commit renders differently depending
on who ran the build.

Two steps, each reasonable:

1. Astro's frontmatter parser turns an unquoted `2026-08-21` into a **Date**,
   not a string — `2026-08-21T00:00:00.000Z`, midnight **UTC**.
2. `toLocaleDateString(locale, { … })` with no `timeZone` formats that instant
   in the **build machine's** zone. Anywhere with a negative UTC offset, midnight
   UTC is still the previous evening.

Measured: US Pacific and US Eastern both shift it, London and Tokyo do not. This
kit's provenance is US local-business rebuilds, so the wrong half is the common
half — and CI runners are frequently US-based regardless of where the client is.

**Fix:** pin the zone at the format, `timeZone: 'UTC'`. The locale still decides
the order and the wording; only the zone is pinned.

```js
date.toLocaleDateString(business.locale, {
  month: 'long', day: 'numeric', year: 'numeric',
  timeZone: 'UTC',              // ← without this, the build machine decides
});
```

Better still where the value is a **calendar date** rather than an instant —
an effective date, a published date — keep it a string end to end and never let
a `Date` into the middle. `src/content.config.ts` does this for the legal
collection: it normalises whatever the parser produced back to `YYYY-MM-DD` at
the schema boundary, which removes the class rather than handling it.

Found while building the legal collection, in this template's own
`formatDate` — so every site built from it that ran a build in a US timezone
published every blog date a day early.

### Extracted text runs together where the source HTML had no whitespace

**Symptom:** on a migrated page, a heading and the paragraph under it are glued
into one word — `AreasWe cover Irvine.` — or a sentence runs straight into its
link text or a URL: `Call ustoday`, `see the guidehttps://…`. Build clean, types
clean, page renders. It reads correctly until you actually read it, and it
happens on **some** paragraphs and not others, which is what makes it look like
a content problem rather than a converter one.

The cause is one line that appears in every hand-rolled extractor:

```js
html.replace(/<[^>]+>/g, '')          // strips tags, joins the text either side
```

Whether it breaks depends entirely on whether the ORIGINAL markup happened to
have a newline between the tags — and page builders emit minified HTML, so
often it does not:

```
<p>Book a survey</p>\n<p>Call us</p>     → "Book a survey\nCall us"     ✓ fine
<h2>Areas</h2><p>We cover Irvine.</p>    → "AreasWe cover Irvine."      ✗ glued
```

So the same extractor is correct on the pages whose source was pretty-printed
and wrong on the pages whose source was not. Collapsing whitespace afterwards
(`\s+ → ' '`) hides the good case and leaves the bad one untouched.

**Fix:** turn block-level *closing* tags into breaks **before** stripping
anything, and give inline elements a space:

```js
text = html
  .replace(/<\/(p|h[1-6]|li|tr|div|section|article|blockquote)>/gi, '\n\n')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<\/(a|strong|em|span|b|i)>/gi, '$& ')   // inline: keep a boundary
  .replace(/<[^>]+>/g, '')
  .replace(/[ \t]+/g, ' ')
  .replace(/\n{3,}/g, '\n\n')
  .trim();
```

Better still, do not hand-roll it: a real HTML-to-markdown converter gets the
whitespace rules right, and this is the only part of extraction where writing
your own reliably costs a day of proofreading.

**How to catch it after the fact**, since it is invisible to every build gate —
grep the extracted content for a lower-case letter followed immediately by a
capital or a scheme:

```bash
grep -rnE '[a-z](https?://|[A-Z][a-z])' src/content/ | grep -vE 'iPhone|YouTube|JavaScript|WordPress'
```

Expect a few false positives from camelCase and brand names; read them.

### The accessibility gate fails on a random URL, and it is not accessibility

**Symptom:** `npm run a11y` reports `Failed to run` against one URL, a different
one each time, with `Error: Protocol error (Target.closeTarget): No target with
given id found`. It reads as an accessibility failure on that page. The page is
fine, and a re-run usually blames a different page — or passes.

It is Chrome tearing down browser targets while another is still closing, and it
is driven entirely by pa11y's `concurrency`. Measured on this template, five runs
at each setting:

| `concurrency` | Runs that failed |
| --- | --- |
| 4 | **4 / 5** |
| 2 | **5 / 5** |
| 1 | **0 / 5** |

Note that 2 was no better than 4 — this is a race in target teardown, not a
resource limit, so lowering the number without going to 1 buys nothing.

**Fix:** `"concurrency": 1` in `.pa11yci.json`. Four URLs sequentially is a few
seconds; a gate that is wrong four times in five is a gate the team learns to
ignore, and then it is worse than no gate because its silence means nothing.

Worth knowing before you go hunting: this got *more* visible when the run started
covering both colour schemes, because that doubles the number of Chrome sessions
and so doubles the chances of hitting the race. The change that surfaced it was
not the change that caused it.

### A script throws `ReferenceError` for something nothing ever imported

**Symptom:** `npm run recon` runs the whole crawl, prints its sitemap and URL
sections, and then dies at the last one:

```
const PRESERVE = PRESERVED;
                 ^
ReferenceError: PRESERVED is not defined
```

The file imports two things and uses a third. It shipped in a published package
and a user hit it on a real migration, on Windows, on the first command the
documentation tells you to run.

**Why nothing caught it.** This is the important part, because the instinct is
that surely *something* would have:

| | |
| --- | --- |
| `node --check` | Parses. An undefined identifier is **valid syntax** |
| `astro check` | Types `.astro` and `.ts`. The scripts are standalone `.mjs` |
| CI | Runs the build. `recon` needs a live site, so CI never runs it |
| Smoke-running it | The throw is on line 302, reached only after the crawl — tested, and a `--help` load-check passes the broken file |

**Fix:** import it. The real fix is the gate — `npm run check:refs` cross-checks
every name `scripts/lib/*.mjs` exports against every script that uses one, and
fails when a use has no import.

**The first version of that gate was worse than none.** It flagged every
SCREAMING_CASE identifier that was never bound, and produced seven false
positives on a clean tree: `WCAG` and `CAA` in prose, `ERR_ABORTED` inside a
regex literal, `AND` in a comment. Stripping comments and strings with regexes
is a losing game without a parser. Narrowing it to names the libs actually
export removed the guesswork — prose never collides with a real export.

**A checker with false positives gets switched off, and then its silence means
"nobody looked" rather than "nothing wrong".**

### A checker that counts source AND build output counts everything twice

**Symptom:** `npm run tells` reports *"3 auto-fill/auto-fit minmax grids"* on a
project whose entire source contains **one**. The threshold is "more than
twice", so a single grid fails the check. Removing grids does not help — the
count only drops when you get to zero.

`tells.mjs` reads `allCss = [...styleFiles, ...distCss]`, and including the
built stylesheets is deliberate and right *for presence tests*: a rule that
never reaches the build is not a rule the site has. It is wrong for **counting**.
Astro inlines shared CSS into every entry bundle, so one rule in `project.css`
is read once from source and again from each built stylesheet:

```
1×  src/styles/project.css
1×  dist/client/_astro/Base.U1P5p-HP.css
1×  dist/client/_astro/contact.D3DAZGAV.css
```

One rule, three matches, against a threshold of two.

**Fix:** count from source only. `tells.mjs` now builds a separate `sourceCss`
for the three tells that count rather than test presence — the grid count, the
long-animation count and the stripped-focus-ring count. The presence tests keep
reading the built CSS, because for those the build output is the point.

**Why it hid for so long:** the other two counting tells threshold at `> 0`, so
duplication inflated their *reported number* without ever changing the verdict.
Only the grid tell compares against a number greater than one, and only that one
gave a wrong answer. The bug was in all three the whole time.

The general shape is worth keeping: **a checker that reads both a source and a
generated copy of that source is counting the same thing more than once.** If
its threshold is anything other than "any", it is wrong.
