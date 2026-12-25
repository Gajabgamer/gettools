<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="public/logo-light.svg" />
    <img src="public/logo-light.svg" alt="Toolsome Logo" width="220" />
  </picture>

  <br /><br />

  <p><strong>Toolsome — <a href="https://toolso.me/">Toolso.me</a></strong></p>
  <p>Free browser tools for images, PDFs, audio, video and code. Standard tools run locally. Online Clipboard uses temporary storage for transfers between devices.</p>

  <p>
    <a href="https://toolso.me"><img src="https://img.shields.io/badge/Website-toolso.me-4D61DA?style=flat-square" alt="Website" /></a>
    <img src="https://img.shields.io/badge/Categories-14-3B82F6?style=flat-square" alt="14 Categories" />
    <img src="https://img.shields.io/badge/Guides-19-0EA5E9?style=flat-square" alt="19 Guides" />
    <img src="https://img.shields.io/badge/Pre--rendered_Routes-170-10B981?style=flat-square" alt="170 Pre-rendered Routes" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-64748B?style=flat-square" alt="MIT License" /></a>
  </p>

  <p>
    <a href="#features">Features</a> &middot;
    <a href="#tech-stack">Tech Stack</a> &middot;
    <a href="#local-development">Local Development</a> &middot;
    <a href="#content-workflow">Content Workflow</a> &middot;
    <a href="#deployment">Deployment</a> &middot;
    <a href="#license">License</a>
  </p>
</div>

---

## Overview

**Toolsome** is a clean, English-only web platform built on top of the MIT-licensed [OmniTools](https://github.com/iib0011/omni-tools) utility engine. It pairs everyday client-side utilities across 14 categories with 19 step-by-step use-case guides, a story-driven tech blog, and build-time static HTML pre-rendering for fast crawling and indexing.

> **Privacy by architecture:** Images, PDFs, audio, video, text, and structured data stay inside browser memory using JavaScript and WebAssembly. There is no file-upload backend or user account database.

## Features

### Utility Categories (14)

| Category | Examples |
| --- | --- |
| **Image & PNG** | Resize, compress, crop, rotate, watermark, OCR (`tesseract.js`), background removal, QR code generation, JPG/PNG/WebP conversion |
| **PDF** | Merge, split, rotate, password-protect, PDF-to-PNG conversion |
| **Video & Audio** | Trim, crop, convert, extract audio using single-threaded WebAssembly (`@ffmpeg/ffmpeg`) |
| **JSON, CSV & XML** | Prettify, minify, validate, compare, convert between JSON, CSV, TSV, and XML |
| **Text & Lists** | Split, diff/compare, remove duplicates, sort, case conversion, regex and string cleanup |
| **Time, Numbers & GIF** | Unix timestamp conversion, date calculators, unit converters, math utilities, GIF tools |

### Interface & Platform

- **Responsive studio layout:** Collapsible sidebar (`252px`), compact hairline settings panels, auto-collapse on tool pages, and persistent brand header.
- **Instant command search:** Press `Ctrl+K` / `Cmd+K` anywhere to jump to any tool.
- **Accessible theming:** Light, dark, and system themes with WCAG AA verified accents (`#4D61DA` light / `#8596F5` dark) and thin cross-browser scrollbars.
- **Bookmarked favorites:** Pin frequently used tools locally via `localStorage`.
- **Guides & Blog:** 19 task-specific `/use-cases/*` guides (with reference tables and FAQs) plus a Markdown-powered `/blog` with copyable code snippets, share links, and related tool cards.
- **Full legal & info pages:** `/about`, `/privacy`, `/terms`, and `/contact` linked globally in the footer.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 5 (`@vitejs/plugin-react-swc`), Material UI 5, Emotion, React Router 6
- **Processing Engines:** `@ffmpeg/ffmpeg`, `pdf-lib`, `pdfjs-dist`, `tesseract.js`, `@imgly/background-removal`, `browser-image-compression`, `jimp`, `qrcode`, `react-filerobot-image-editor`
- **Content & Security:** `marked` + `dompurify` (Markdown rendering), `react-helmet`
- **SEO & Pre-rendering:** Custom `scripts/generate-sitemap.mjs` and `scripts/prerender-meta.mjs` (powered by `esbuild`) injecting semantic HTML inside `#root`, canonical URLs, OpenGraph tags, and route-specific JSON-LD across all **170** routes
- **Hosting Config:** Cloudflare Workers Static Assets (`wrangler.jsonc`, `public/_headers`), plus `vercel.json`

## Project Structure

```text
gettools/
├── public/
│   ├── _headers              # Security & cache headers (no blocking COEP)
│   ├── ads.txt               # Authorized digital sellers record
│   ├── llms.txt              # Concise index for AI search agents
│   ├── robots.txt            # Search & AI crawler permissions
│   ├── sitemap.xml           # Auto-generated at build time (170 URLs)
│   └── locales/en/           # English-only copy and tool metadata
├── scripts/
│   ├── generate-sitemap.mjs  # Builds public/sitemap.xml from repo routes
│   ├── prerender-meta.mjs    # Injects static HTML, canonicals & JSON-LD
│   ├── draft-post.mjs        # Local Gemini CLI drafter (Blog + X package)
│   ├── admin-server.mjs      # Local-only Admin Studio backend (127.0.0.1:4177)
│   └── admin-ui.html         # Local-only Admin Studio UI
├── src/
│   ├── components/           # Shell, sidebar, command search, tool workspace
│   ├── config/               # siteConfig, adsConfig, muiConfig, routesConfig
│   ├── content/blog/         # Published Markdown posts (drafts/ is gitignored)
│   ├── data/                 # blog loader, useCases (19 guides), legalPages
│   └── pages/                # home, guides, blog, info, use-cases, tools/*
├── wrangler.jsonc            # Cloudflare Static Assets & observability config
└── vite.config.ts
```

## Local Development

### Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** 9+

### Setup & Run

```bash
git clone https://github.com/Gajabgamer/gettools.git
cd gettools
npm install
npm run dev
```

The dev server starts at `http://localhost:5173`.

### Useful Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Generate `sitemap.xml`, run `tsc`, build `dist/`, and pre-render all 170 routes |
| `npm run serve` | Preview the built `dist/` bundle locally |
| `npm run sitemap` | Regenerate `public/sitemap.xml` only |
| `npm run typecheck` | Run TypeScript checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint with `--max-warnings=0 --fix` |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run script:create:tool` | Scaffold a new tool module |
| `npm run admin` | Start the local-only Content Admin Studio (`http://127.0.0.1:4177`) |
| `npm run draft -- --topic "..."` | Generate a review-first blog + X draft from the CLI |

> **Windows / low-memory tip:** If `vite build` hits the default Node heap limit, run:
> ```powershell
> $env:NODE_OPTIONS="--max-old-space-size=4096"; npm run build
> ```

## Cloud publishing studio

Open /admin/studio or /admin/analytics on toolso.me from any browser. Cloudflare Access protects /admin/* with an eight-hour email-code session for the owner. The Worker verifies the signed Access token and owner email before serving pages or API responses. When changing owners, update both the Cloudflare allow policy and the SHA-256 digest of the lowercase email in worker/owner.js. Sign out from the header when finished.

1. Load trending headlines or search Hacker News and DEV. Open the original before relying on any claim. Draft from story sends only the headline as inspiration and keeps the source URL. Draft from idea uses a built-in prompt instead. Both prepare an editable headline, summary, article and photo keyword.
2. In Writing assistant, generate from notes or rewrite up to 12,000 characters of an article. Review the suggestion before replacing text. Check facts, add an example and resolve verification markers. Cloudflare Workers AI allows 12 writing attempts per UTC day in this studio. Notes and unused suggestions last only while the editor is open.
3. Choose a local cover, upload a file, search WordPress CC0 photos through Openverse or generate a FLUX illustration (six attempts per UTC day). Check the original photo and rights before use. The studio crops to 1200 by 690, stores a WebP copy with the article and displays its credit. Add alternative text and save before switching devices.
4. Publishing creates a live snapshot in Cloudflare Durable Object storage. Drafts and live copies are separate. Cloud edits take precedence over repository Markdown for the same slug. They persist across deployments and are not committed to Git.
5. The Worker updates the public blog, article HTML, and sitemap. Select the published post or all sitemap URLs to notify IndexNow. A receipt confirms submission only.

6. After publication, edit the suggested caption and open X or Threads to review and send. Sharing never happens automatically.

After building, use `node scripts/check-owner.cjs` with local Wrangler 4 and Playwright Chromium to test locally signed Access assertions, owner access, draft privacy, image upload, publication and indexing. The local test substitutes responses for discovery, photos, AI and IndexNow.

## Local content workflow

Toolsome includes an optional, **local-only** publishing workflow for writing tech stories and developer guides without ever exposing API keys in the frontend bundle or auto-publishing unreviewed AI content.

1. Copy `.env.example` to `.env.local` (gitignored).
2. Run `npm run admin` and open `http://127.0.0.1:4177`.
3. Add your keys once in **API Keys**:
   - `GEMINI_API_KEY` (Google AI Studio)
   - `NEWS_API_KEY` (optional; falls back to free Hacker News search)
   - `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_TOKEN_SECRET` (optional; zero-key X Composer mode works without them)
4. Draft from recent news or your own angle, fact-check any `[VERIFY: ...]` markers, edit in Markdown, publish to `src/content/blog/`, rebuild, and share as an aligned X post + reply.

For the local workflow, API keys and unpublished drafts stay on your machine (`.env.local`, `drafts/`, and `src/content/blog/drafts/` are excluded by `.gitignore`).

## Deployment

### Cloudflare Workers (Static Assets) or Cloudflare Pages

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variables:**
  - `NODE_OPTIONS=--max-old-space-size=4096`
  - `SITE_URL=https://toolso.me` *(override if deploying to another domain)*
  - `VITE_SITE_URL=https://toolso.me`
  - `VITE_CONTACT_EMAIL=hello@gettools.tech`

Static assets are configured via [wrangler.jsonc](wrangler.jsonc) with `not_found_handling: "404-page"` and `observability.logs` enabled. Security/cache headers and `/ads.txt` content-type rules live in [public/_headers](public/_headers).

> **Note on ads & headers:** Toolsome uses single-threaded FFmpeg WASM, so **no** `Cross-Origin-Embedder-Policy: require-corp` header is set — third-party scripts such as Google AdSense load without isolation conflicts.

### Domain migration

Keep both domains on the same Worker and preserve the ClipStore binding. The old domain serves its own sitemap, API, download links and [optional preference transfer](https://gettools.tech/migrate). Cloudflare's GetTools redirect rule sends HTTP pages and www traffic directly to the corresponding Toolsome URL. The Worker handles HTTPS redirects for the old apex. Keep both Search Console verification records.

After a build, run `node scripts/check-cutover.mjs` to check public DNS, redirects, API availability and sitemap coverage. To test the legacy downloads and burn-after-read locally, run Wrangler in local development mode on port 8791 and run `node scripts/check-migration.mjs` in a second terminal.

Docker publishing is optional. Configure the repository variable `DOCKERHUB_IMAGE` with an image you own and set the `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` secrets to enable it.

## Translation coverage

<!-- I18N-COVERAGE:START -->
| Language | Translation status | Missing keys |
|----------|--------------------|--------------|
<!-- I18N-COVERAGE:END -->

## Attribution & License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

Built on the open-source utility engine from [OmniTools](https://github.com/iib0011/omni-tools) by Ibrahima Gaye Coulibaly and contributors. Original copyright notices and MIT license terms are preserved.

## Contact

- Website: [https://toolso.me](https://toolso.me)
- Email: [hello@gettools.tech](mailto:hello@gettools.tech)
- Issues & feedback: [GitHub Issues](https://github.com/Gajabgamer/gettools/issues)

## Tables workspace

Open /tables and choose Try demo to compare two weekly supplier lists. For your own data, select a UTF-8 CSV or TSV, an XLSX worksheet or a clear English table screenshot. Check the first row, numbers and row count before importing. Excel formulas use their cached values. Image recognition runs locally and can miss cells. The optional Tables extension in /extensions?ext=tables captures rendered HTML tables only. It cannot include offscreen virtual rows, other pages or arbitrary document layouts.

Use Automate with instructions in the cleanup panel. For example, enter `trim; remove duplicates; sort by Code asc; flag missing Price` for a table with Code and Price columns. Commands create a preview. If an English on-device browser model is already available, Ask on-device AI can propose the same operations from the column headings and a prompt. Unknown operations and invalid columns are rejected. There is no cloud inference fallback.

- Save recipe stores headings, key choices and rules, including replacement text, in the current browser. The landing screen can export or import a recipe and run it on up to ten CSV or TSV files.
- Keep a snapshot downloads a private .tables.json file containing source values and rules. Reopen it in the file picker and review the steps before comparing the next file. It includes excluded rows and columns.
- Append another file requires one-to-one column mapping. Comparison accepts a single or two-part unique identifier. Excel exports contain text values to preserve leading zeros. The Changes sheet is present when comparing.
- Rebuild extension ZIPs with npm run build:extensions. Run the production build and serve dist on localhost port 4178, then run node scripts/check-tables.cjs and node scripts/check-table-inputs.cjs. Set TEST_CHROME=1 for installed Chrome. Run node scripts/check-table-capture.cjs with Playwright Chromium installed to verify the packaged extension against synthetic rows and local production assets.

### Ordered cleanup

In Tables, open **Add transformation**. Steps read the previous step’s result. Use Trim before Remove duplicates to combine rows that differ only in whitespace. Click a step to edit its settings, pause it with the checkbox, or use the arrows to reorder it. Inspect the changed cells and excluded source rows before applying.

- Leave duplicate keys empty to match entire rows. Selected columns identify groups. Missing keys remain separate. Review keeps conflicting records until you decide. Merge blanks combines complementary fields only. Per-group decisions apply to the current run. A batch with unresolved conflicts requires individual review.
- The quality percentage counts rows with no detected issue. Date order, email and phone checks are heuristics. Currency formatting uses the selected input locale and never performs an exchange conversion.
- Regular expressions use RE2 syntax, optional g, i and m flags and numbered capture replacements. Split retains the original and creates two columns at the first separator. Choose sort columns in priority order.
- Recipe files include literal values, conditions and column headings. Verify the contents before sharing or running an imported recipe. Available local AI models can propose ordered steps for review. Manual and command controls also work without a model.
- Use node scripts/check-table-builder.cjs against the local production preview to check conflict review, the eight-record cleanup example, export and tool handoffs.
