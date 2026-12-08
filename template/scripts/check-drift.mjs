/**
 * What a delivered site is missing, because the kit moved on without it.
 *
 *   npm run check:drift
 *   node scripts/check-drift.mjs --json     # for CI, or for many sites at once
 *
 * ── WHY THIS IS DIFFERENT FROM EVERY OTHER CHECK HERE ──────────────────────
 * ⚠ THE TEMPLATE IS COPIED, NOT LINKED. Nothing the kit fixes afterwards
 *   reaches a site already built. Every other gate in this directory protects
 *   the next project; this one is the only thing that speaks to the ones
 *   already shipped.
 *
 * The cost is not hypothetical. A delivered site served every image about 19%
 * larger than intended for weeks after the pipeline gained AVIF, and it
 * surfaced only because somebody happened to read two trees side by side for an
 * unrelated reason. The same site still carried a source file with a literal
 * NUL — invisible to `git diff`, to `grep`, and to the provenance sweep.
 *
 * ── IT REPORTS. IT NEVER CHANGES ANYTHING. ─────────────────────────────────
 * Exit 0 whatever it finds, unless it cannot run at all. A remediation tool
 * that edits before you have read its findings is not a tool, it is a surprise.
 *
 * ── WHY IT DOES NOT RE-IMPLEMENT THE OTHER CHECKS ──────────────────────────
 * Where the current kit ships a check, drift means *not having that check*, so
 * this looks for the file rather than repeating what it does. Copying the
 * logic in would leave two implementations free to disagree — which is exactly
 * the failure this whole round of work was about.
 *
 * Where no check exists, it analyses: AVIF, binary source files, hardcoded
 * images, a pipeline that discards silently.
 *
 * ── RUNNING IT IN A SITE THAT PREDATES IT ──────────────────────────────────
 * Copy `scripts/check-drift.mjs` and `scripts/lib/` in, then run it. It reads
 * only; nothing it needs has to be installed first, except `yaml` for the two
 * CMS rows — and it says so rather than skipping them in silence.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { binarySourceFiles } from './lib/binary-files.mjs';
import { literalContent } from './lib/literal-content.mjs';
import { literalImages } from './lib/literal-images.mjs';

const RESET = '\x1b[0m';
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const DIM = '\x1b[2m';
const BOLD = '\x1b[1m';

const json = process.argv.includes('--json');

/* `yaml` arrives with Astro, but a site old enough to drift may not resolve it.
   Two rows depend on it, and they say so rather than reporting a clean result
   they never computed. */
let parseYaml = null;
try {
  ({ parse: parseYaml } = await import('yaml'));
} catch {
  /* handled per row */
}

const read = (file) => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
};

/*
 * ⚠ FEATURE-DETECT BY WHAT THE FILE IS, NOT BY WHAT IT IS CALLED.
 *
 *   A delivered site has `scripts/check-contrast.mjs` that measures CSS tokens
 *   against each other — a completely different job from measuring text over a
 *   photograph. This file saw the name, reported the site as covered, and the
 *   hero headline had in fact never been measured by anything. When it finally
 *   was, it came back at 5.76:1 with about seven points of margin.
 *
 *   A row that says "present" because of a filename is worse than a row that
 *   says "missing", because nobody re-checks a tick.
 *
 * The marker is a phrase from the script's own OUTPUT, which is what defines
 * what it does. A same-named file that does something else says so, and that
 * is a more useful finding than either "present" or "missing".
 *
 * ⚠ A MARKER IS VERSION-SENSITIVE, AND THE ROW SAYS SO RATHER THAN PRETENDING
 *   OTHERWISE. A second delivered site has a bespoke `check-cms.mjs` written
 *   for the same failure in its own words. It carries no marker, so it reads
 *   as 'other' — which is honest: it is not this check, it may cover part of
 *   the same ground, and the only way to know is to read it. A row that
 *   guessed either way would be worse than one that says go and look.
 */
const KIT_SCRIPT = {
  'check-cms.mjs': 'keys in the file the schema does not declare',
  'check-contrast.mjs': 'text-over-photograph',
};

/**
 * 'ok' — the check is here under some name
 * 'other' — the canonical NAME is taken by a script that is not this check
 * false — absent
 *
 * ⚠ SEARCH THE DIRECTORY, NOT THE FILENAME. A project that already had a
 *   `check-contrast.mjs` doing something else installed this one as
 *   `check-photo-contrast.mjs`, which is the right call and which a
 *   name-based lookup would then report as missing. What the row is asking is
 *   whether the CHECK is here, and only its output can answer that.
 */
const kitScript = (name) => {
  const marker = KIT_SCRIPT[name];
  let files = [];
  try {
    files = readdirSync('scripts').filter((f) => f.endsWith('.mjs'));
  } catch {
    return false;
  }
  if (files.some((f) => (read(join('scripts', f)) ?? '').includes(marker))) return 'ok';
  return existsSync(join('scripts', name)) ? 'other' : false;
};

const findings = [];
const add = (id, title, status, detail) => findings.push({ id, title, status, detail });

/* ── which kit, if it says ────────────────────────────────────────────────── */

const pkg_ = read('package.json');
const manifest = pkg_ ? JSON.parse(pkg_) : {};
const stamp = manifest.websiteBuildKit ?? null;

/*
 * ⚠ THE TEMPLATE ITSELF IS NOT A DRIFTED SITE. It is the source, and it never
 *   carries a stamp — the scaffolder writes one into the COPY. Reporting the
 *   kit's own template as behind the kit is the kind of false positive that
 *   teaches people to ignore the whole report, and this one appeared the first
 *   time this script was run.
 */
const isTemplate = manifest.name === 'site-name';

add(
  'K',
  'Kit version recorded',
  isTemplate ? 'n/a' : stamp ? 'ok' : 'drift',
  isTemplate
    ? 'this is the kit template itself, which is stamped when it is scaffolded'
    : stamp
      ? `${stamp.version}, scaffolded ${stamp.scaffolded ?? 'unknown'}`
      : 'no stamp — this site predates the version stamp, so which kit it came from has to be worked out by hand',
);

/* ── D1 · a modern output format ──────────────────────────────────────────── */

const media = read('scripts/optimize-media.mjs');
if (!media) {
  add('D1', 'Modern image format', 'n/a', 'no scripts/optimize-media.mjs — this site has no kit media pipeline');
} else {
  /* ⚠ THE DECLARATION, NOT ANY MENTION OF THE WORD. A pipeline with AVIF turned
     OFF still documents how to turn it on — `Set FORMATS to ['webp'] to turn
     AVIF off` — so a bare search for the string reports the opposite of the
     truth on exactly the sites this exists for. */
  const formats = /const\s+FORMATS\s*=\s*\[([^\]]*)\]/.exec(media);
  const avif = formats ? /['"]avif['"]/.test(formats[1]) : false;
  add(
    'D1',
    'Modern image format',
    avif ? 'ok' : 'drift',
    avif
      ? 'the pipeline emits AVIF alongside WebP'
      : 'WebP only. AVIF is about 26% smaller at matched quality — measured, but MEASURE IT HERE before quoting a number, because the saving depends on the photography',
  );

  /* ── D6 · a pipeline that discards files in silence ─────────────────────── */
  const reports = /produced no image/.test(media);
  const catches = /failed to process/.test(media);
  add(
    'D6',
    'Pipeline reports what it dropped',
    reports && catches ? 'ok' : 'drift',
    reports && catches
      ? 'names skipped files, and one bad file no longer aborts the run'
      : `${!reports ? 'a non-raster file is dropped with no output and no warning' : ''}${!reports && !catches ? '; ' : ''}${!catches ? 'one corrupt file aborts the run midway, leaving the manifest describing a state that no longer exists' : ''}`,
  );

  const heic = /heic/i.test(media);
  add(
    'D1b',
    'HEIC accepted',
    heic ? 'ok' : 'drift',
    heic
      ? 'iPhone photographs convert'
      : 'a .heic is discarded with no output and no manifest entry, while the installed libvips reads it fine',
  );
}

/* ── D2 · source files that defeat review ─────────────────────────────────── */

try {
  const { tracked, binary } = binarySourceFiles();
  add(
    'D2',
    'Source files readable as text',
    binary.length ? 'drift' : 'ok',
    binary.length
      ? `${binary.length} tracked file(s) git calls BINARY — invisible to git diff, to grep, and to the provenance sweep: ${binary.join(', ')}`
      : `${tracked.length} tracked source file(s), all readable`,
  );
} catch (err) {
  add('D2', 'Source files readable as text', 'n/a', `git unavailable — ${err.message}`);
}

/* ── D5 · images the client cannot change ─────────────────────────────────── */

const literals = literalImages();
add(
  'D5',
  'Images are fields, not literals',
  literals.length ? 'drift' : 'ok',
  literals.length
    ? `${literals.length} hardcoded in pages, e.g. ${literals
        .slice(0, 3)
        .map((l) => `${l.value} (${l.file})`)
        .join(', ')} — each is an image the client can see and cannot change`
    : 'no hardcoded image references in pages',
);

/* ── D5b · copy the client cannot reach ───────────────────────────────────── */

const inline = literalContent();
add(
  'D5b',
  'Page copy is fields, not literals',
  inline.length ? 'drift' : 'ok',
  inline.length
    ? `${inline.length} block(s) declared inline in page frontmatter, holding ${inline.reduce((n, b) => n + b.strings, 0)} sentence(s) no editor can reach, e.g. ${inline
        .slice(0, 2)
        .map((b) => `${b.name}[${b.items}] in ${b.file}`)
        .join(', ')} — this is what "required sections cannot be edited" looks like in the source`
    : 'no inline content blocks in pages',
);

/* ── the CMS rows ─────────────────────────────────────────────────────────── */

const CONFIG = '.pages.yml';
if (!existsSync(CONFIG)) {
  for (const [id, title] of [
    ['D3', 'CMS image fields are pickers'],
    ['D4', 'CMS cannot delete undeclared keys'],
    ['D8', 'Client guide matches the CMS'],
  ]) {
    add(id, title, 'n/a', 'no .pages.yml — this site has no CMS');
  }
} else if (!parseYaml) {
  for (const [id, title] of [
    ['D3', 'CMS image fields are pickers'],
    ['D4', 'CMS cannot delete undeclared keys'],
    ['D8', 'Client guide matches the CMS'],
  ]) {
    add(id, title, 'n/a', 'yaml is not installed here, so the CMS config could not be read — `npm i -D yaml`');
  }
} else {
  /* D3 is analysed because no shipped check covers it. */
  let config = null;
  try {
    config = parseYaml(readFileSync(CONFIG, 'utf8')) ?? {};
  } catch (err) {
    config = null;
    add('D3', 'CMS image fields are pickers', 'n/a', `${CONFIG} does not parse — ${err.message}`);
  }

  if (config) {
    const flatten = (list) =>
      (list ?? []).flatMap((e) => (e?.type === 'group' ? flatten(e.items ?? e.content ?? []) : [e]));
    const textBoxes = [];
    /*
     * ⚠ RESOLVE `component:` FIRST, AND DO NOT MISTAKE A WRAPPER FOR A TEXT
     *   BOX. This got both halves wrong on a live trilingual site and
     *   reported 18 pickers as text boxes.
     *
     *   A picture is very often an OBJECT — `{ src, alt, isRender }` — reached
     *   through a shared `component: image_field`. Reading `f.type` on the
     *   wrapper finds `undefined`, so a field correctly named `image` was
     *   reported as an unset text box; and never descending into the
     *   component meant the `type: image` picker actually inside it was never
     *   seen at all.
     *
     *   So: a field is a text box only if it is neither a picker itself nor a
     *   wrapper holding one.
     */
    const componentOf = (f, seen = new Set()) => {
      if (!f) return null;
      if (!f.component) return f;
      if (seen.has(f.component)) return null;
      seen.add(f.component);
      const base = (config.components ?? {})[f.component];
      return base ? componentOf({ ...base, ...f, component: undefined }, seen) : null;
    };
    const walkFields = (fields, entry, prefix = '') => {
      for (const f of fields ?? []) {
        if (!f?.name) continue;
        const path = prefix ? `${prefix}.${f.name}` : f.name;
        const resolved = componentOf(f) ?? f;
        const sub = Array.isArray(resolved.fields) ? resolved.fields : null;
        const wrapsAPicker = (sub ?? []).some((c) => (componentOf(c) ?? c)?.type === 'image');
        if (
          /^(image|photo|poster|picture|cover|thumbnail)$/i.test(f.name) &&
          resolved.type !== 'image' &&
          !wrapsAPicker
        ) {
          textBoxes.push(`${entry}.${path} (type: ${resolved.type ?? 'unset'})`);
        }
        if (sub) walkFields(sub, entry, path);
      }
    };
    for (const entry of flatten(config.content)) walkFields(entry?.fields, entry?.name ?? '?');
    add(
      'D3',
      'CMS image fields are pickers',
      textBoxes.length ? 'drift' : 'ok',
      textBoxes.length
        ? `${textBoxes.length} image field(s) are text boxes, so the editor must type a key from memory: ${textBoxes.slice(0, 4).join(', ')}`
        : 'image fields use the picker',
    );
  }

  /* D4 and D8 have a shipped check. Drift means not having it. */
  const cms = kitScript('check-cms.mjs');
  const hasCms = cms === 'ok';
  add(
    'D4',
    'CMS cannot delete undeclared keys',
    hasCms ? 'ok' : 'drift',
    hasCms
      ? 'scripts/check-cms.mjs is present — run it'
      : cms === 'other'
        ? '⚠ scripts/check-cms.mjs exists and is NOT this check — a bespoke one, or an older vintage. It may well cover part of the same ground; read it rather than trusting this row either way'
        : '⚠ no check-cms.mjs. A CMS rewrites the whole file from its schema, so any key it does not declare is DELETED on the client\'s first save. Five audited sites, five failures, two losing data',
  );
  add(
    'D8',
    'Client guide matches the CMS',
    hasCms && existsSync(join('docs', 'handover.md')) ? 'ok' : 'drift',
    !existsSync(join('docs', 'handover.md'))
      ? 'no docs/handover.md — the client has a CMS and no instructions for it'
      : hasCms
        ? 'check-cms.mjs cross-references the guide against the config'
        : 'nothing checks the guide against the config; a guide that has gone stale does not read as stale, it reads as true',
  );
}

/* ── D7 · text over photographs ───────────────────────────────────────────── */

const contrast = kitScript('check-contrast.mjs');
const hasContrast = contrast === 'ok';
const declares = existsSync(join('src', 'data', 'contrast.json'));
add(
  'D7',
  'Text over photographs is measured',
  hasContrast ? (declares ? 'ok' : 'n/a') : 'drift',
  hasContrast
    ? declares
      ? 'regions declared and measured in build:production'
      : 'the check is present and this site declares no regions — correct if no text sits on a photograph'
    : contrast === 'other'
      ? '⚠ scripts/check-contrast.mjs exists and is NOT this check — on the site this was found, it measures CSS tokens against each other, while the hero text over a photograph had never been measured by anything'
      : 'no check-contrast.mjs. axe and pa11y report a flat ~1.01:1 for text on an image, so a photograph that makes the navigation unreadable passes every gate',
);

/* ── D9 · the accessibility run measures both palettes ────────────────────── */

/*
 * ⚠ THE DANGEROUS STATE HERE IS NOT "MISSING", IT IS "PRESENT AND INERT".
 *
 *   Every site the kit has delivered runs pa11y through a script that forces
 *   `prefers-color-scheme` with `--force-prefers-color-scheme`. That is not a
 *   Chrome switch. Chrome ignores flags it does not know WITHOUT A WORD, so
 *   both passes measure whatever scheme the machine is in — light twice on a CI
 *   runner — while printing "clean in light and dark", and `a11y:evidence`
 *   writes that sentence into a dated compliance pack.
 *
 *   So a site can carry the two-scheme runner, a green gate and an evidence
 *   pack, and have never measured its dark palette. Found in the kit's own
 *   template on 2026-09-20, by covering the a11y gate in `test:gates`.
 */
const schemeSources = (() => {
  try {
    return readdirSync('scripts')
      .filter((f) => f.endsWith('.mjs'))
      .map((f) => read(join('scripts', f)) ?? '')
      .concat(read(join('scripts', 'lib', 'schemes.mjs')) ?? '');
  } catch {
    return [];
  }
})();
const forcesScheme = schemeSources.some((src) => src.includes('--blink-settings=preferredColorScheme'));
const deadSchemeFlag = schemeSources.some((src) => src.includes('--force-prefers-color-scheme'));
const runsPa11y = schemeSources.some((src) => src.includes('pa11y'));

add(
  'D9',
  'Accessibility run measures both colour schemes',
  forcesScheme ? 'ok' : deadSchemeFlag || runsPa11y ? 'drift' : 'n/a',
  forcesScheme
    ? 'the scheme is forced, and the script verifies the forcing took effect before measuring'
    : deadSchemeFlag
      ? '⚠ --force-prefers-color-scheme is NOT a Chrome switch and is ignored in silence — this run measures one palette twice and reports it as two, including in any evidence pack. Copy scripts/lib/schemes.mjs and scripts/check-a11y.mjs from the current kit'
      : runsPa11y
        ? 'pa11y runs in whichever scheme the machine happens to be in — one palette measured, the other untested, and nothing says which'
        : 'no pa11y runner here, so there is no two-scheme claim to be wrong',
);

/* ── D10 · recon keeps the old site's documents ───────────────────────────── */

/*
 * ⚠ A PDF THE INVENTORY NEVER HELD CANNOT BE CHECKED BY ANYTHING DOWNSTREAM.
 *
 *   recon dropped every archived URL with a file extension as an asset — PDFs
 *   with the images — until 0.2.4. An old report or price list under
 *   /wp-content/uploads/ is often the most-linked URL a small site has, and
 *   nothing on the new site links to it, so verify, redirects and misses never
 *   saw it 404. Raised by a reader on r/astrojs, then confirmed by reading
 *   recon, which had filtered `.pdf` out by name.
 *
 *   It matters most on a site mid-migration: the inventory it already has is
 *   short, and re-running recon with the current scripts fixes it before launch.
 */
const reconSrc = read(join('scripts', 'recon.mjs'));
const keepsDocuments = !!reconSrc && /archived[K]ind/.test(reconSrc);
const hasInventory = existsSync(join('recon', 'urls.txt'));
add(
  'D10',
  "recon keeps the old site's documents",
  !reconSrc ? 'n/a' : keepsDocuments ? 'ok' : 'drift',
  !reconSrc
    ? 'no recon here, so there is no inventory to be short'
    : keepsDocuments
      ? 'PDFs and office files reach recon/urls.txt and recon/preserved.md, and verify checks each one'
      : "⚠ this recon drops the old site's PDFs and office files with its images, so verify, redirects and misses never see them 404. " +
        'Copy scripts/recon.mjs, scripts/redirects.mjs and scripts/lib/inventory.mjs from the current kit' +
        (hasInventory
          ? ' — this site has an inventory from the old recon: re-run it before go-live, or after launch read `npm run misses` for old documents that now 404'
          : ''),
);

/* ── D11 · production noindex on what is not a page ──────────────────────── */

/*
 * ⚠ ON PRODUCTION, /api/* AND /llms.txt WERE INDEXABLE.
 *
 *   Staging sent noindex on every response; production sent it on nothing,
 *   because pages carry their own meta tag and a JSON response or a text file
 *   has no <head> to carry one. A lead export link pasted somewhere public, or
 *   /llms.txt itself, could turn up as a search result with no title. Raised by
 *   a reader on r/astrojs. Until 0.2.5.
 */
const mwSrc = read(join('src', 'middleware.ts'));
const headersSrc = read(join('public', '_headers'));
const hasLlms = existsSync(join('src', 'pages', 'llms.txt.ts'));
const apiNoindex = !!mwSrc && /startsWith\('\/api\/'\)/.test(mwSrc) && /X-Robots-Tag/.test(mwSrc);
const llmsNoindex = !hasLlms || (!!headersSrc && /^\/llms\.txt\s*\n\s+X-Robots-Tag:\s*noindex/m.test(headersSrc));
const d11Missing = [!apiNoindex && '/api/* (src/middleware.ts)', !llmsNoindex && '/llms.txt (public/_headers)'].filter(Boolean);
/* The worse half-copy: the /llms.txt rule with the OLD staging-headers, which reads any X-Robots-Tag
   in the file as its own and writes nothing — every staging page indexable, and a dim "already
   present" line in the build log. */
const stagingSrc = read(join('scripts', 'staging-headers.mjs'));
const stagingFooled =
  !!stagingSrc && !!headersSrc && /^\/llms\.txt/m.test(headersSrc) && !/starBlock/.test(stagingSrc);
add(
  'D11',
  'Production noindex on API routes and llms.txt',
  !mwSrc ? 'n/a' : d11Missing.length || stagingFooled ? 'drift' : 'ok',
  !mwSrc
    ? 'no src/middleware.ts — this site has no Worker-rendered routes from the kit'
    : stagingFooled
      ? '⚠ STAGING IS INDEXABLE: public/_headers has the /llms.txt noindex rule, and this scripts/staging-headers.mjs reads it as ' +
        'the site-wide one and writes nothing. Copy scripts/staging-headers.mjs from the current kit, rebuild staging, and `curl -sI` a page'
      : d11Missing.length
      ? `⚠ indexable on production: ${d11Missing.join(' and ')}. Copy src/middleware.ts and src/lib/security-headers.ts, ` +
        'add the /llms.txt rule from public/_headers, and copy scripts/staging-headers.mjs — the old one reads that rule as the staging noindex and writes nothing'
      : 'every /api/* response and /llms.txt send X-Robots-Tag: noindex; pages keep their own meta tag',
);

/* ── report ───────────────────────────────────────────────────────────────── */

if (json) {
  console.log(JSON.stringify({ findings }, null, 2));
  process.exit(0);
}

const mark = { ok: `${GREEN}✓${RESET}`, drift: `${YELLOW}!${RESET}`, 'n/a': `${DIM}·${RESET}` };
const drifted = findings.filter((f) => f.status === 'drift');

console.log(`\n${BOLD}── Drift from the current kit ${'─'.repeat(28)}${RESET}\n`);
for (const f of findings) {
  console.log(`  ${mark[f.status]} ${f.title}`);
  console.log(`      ${DIM}${f.detail}${RESET}`);
}

console.log('');
if (!drifted.length) {
  console.log(`${GREEN}✓${RESET} nothing behind that this can see\n`);
} else {
  console.log(
    `${YELLOW}!${RESET} ${drifted.length} of ${findings.length} behind the current kit\n\n` +
      `  ${DIM}Nothing has been changed. Decide what is worth doing before doing any of it —\n` +
      `  some of these are invisible to visitors and some are a client unable to edit\n` +
      `  their own photographs, and they are not the same job.${RESET}\n`,
  );
}
