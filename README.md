# KridiNa — كريدينا (public docs site)

Static, dependency-free bilingual (Arabic at root, French under `fr/`) informational site for the KridiNa app: overview, help, support, privacy, terms and data deletion.
Informational only: no checkout, payment links or license activation. No tracking, no external CDNs, system fonts only.

Status: in preparation. The app is "coming soon" (no store link yet).

## Layout
- `index.html`, `help/`, `support/`, `privacy/`, `terms/`, `data-deletion/` — Arabic (`lang="ar" dir="rtl"`).
- `fr/...` — the same pages in French (`lang="fr" dir="ltr"`). Every page has a language switch.
- `assets/` — `style.css` (brand tokens), `logo.svg`, `play-icon.png`.
- All URLs are relative so the site works under a GitHub Pages project subpath (`/kridina-site/`).

## Check
```
node tests/check-site.mjs
```
No npm dependencies. Verifies internal links/assets, lang/dir/title/description, AR/FR parity, no root-absolute links, sitemap coverage.

## Owner actions (before publishing)
- **Pages must be enabled by the owner** (Settings > Pages > Build and deployment > Source: GitHub Actions). The repository is currently **private**; nothing is published until the owner decides (GitHub Pages availability for private repos depends on the plan; review current GitHub terms, and keep the site informational).
- Placeholders (all filled; no publisher name by owner choice): `[OWNER_SUPPORT_EMAIL]`, `[DATE]` (privacy/terms effective date), `[FACEBOOK_PAGE_URL]`, `[SITE_URL]` (in `sitemap.xml` and `robots.txt`). `[PLAY_URL]` is not used yet: add a store link only after the Play listing is live.
- Privacy and terms are drafts pending legal review (Algerian law 18-07 as amended).
- Replace screenshot slots in `help/` with real screenshots from the release build.
- Keep the site's claims aligned with the app's actual behaviour and the Play Data Safety form.

The workflow `.github/workflows/pages.yml` runs the check, then deploys with least privilege (`contents: read`, `pages: write`, `id-token: write`) on push to `main` or manual dispatch.
