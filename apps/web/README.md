# Shifora landing page

Marketing site for the Shifora Android app. Next.js App Router, TypeScript, Tailwind CSS v4, motion, lucide-react.

Languages: English (at `/`), German, Arabic (RTL), French, Spanish, Turkish (at `/de`, `/ar`, `/fr`, `/es`, `/tr`).
Pages: home, `/blog` and article pages, `/privacy`, `/terms`, `/delete-account`, custom 404.

## Requirements

- Node.js 20.9 or newer
- npm

## Install and run (Windows CMD)

```cmd
cd shifora-landing
npm install
copy .env.example .env.local
notepad .env.local
npm run dev
```

Open http://localhost:3000

## Environment variables

Set them in `.env.local` (and in Vercel project settings).

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public https address of the site. Used for canonical links, sitemap, Open Graph and the QR code. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Contact email shown in the footer and used on the delete-account page. If empty, email buttons are hidden. |
| `NEXT_PUBLIC_APK_URL` | Optional. Full URL of the APK if it is hosted elsewhere. Overrides the local file. |
| `NEXT_PUBLIC_APK_VERSION` | Version label shown in the download section. Default `0.1.0`. |

## Adding the APK

The download button currently points to the Expo build page of the latest build (set as the default in `src\lib\site.ts`). To use a different link, set `NEXT_PUBLIC_APK_URL`. To serve the file from this site instead, clear that variable's default in `site.ts` and use the local file steps below.

1. Copy your file to `public\shifora\shifora.apk`.
2. Build or restart the dev server.

The download button, file size and QR code appear automatically. The QR code is shown only when the site address is a public https URL, so set `NEXT_PUBLIC_SITE_URL` first.

Until the file exists (and no `NEXT_PUBLIC_APK_URL` is set) the page shows a disabled "Coming soon" button and hides the QR code.

The APK file is ignored by git (see `.gitignore`). If you deploy through git on Vercel, either remove that line from `.gitignore` or host the file elsewhere and use `NEXT_PUBLIC_APK_URL`. Vercel limits a single static file to 100 MB on the Hobby plan.

## Screenshots

Real app screenshots live in `public\screenshots\`. You can replace any file under the same name. Phone frames and ratios adapt to the image size.

## Blog

Articles live in `src\content\posts.ts` (English). To add one, copy an existing entry, give it a new `slug`, `title`, `excerpt`, `date` (YYYY-MM-DD) and `blocks`, then rebuild. The blog pages, navigation labels and notes are translated in all six languages (`src\dictionaries\blog-ui.ts`); article text is English only for now. Pages for every language are generated from the same list and added to the sitemap automatically.

## Production build

```cmd
npm run lint
npm run typecheck
npm run build
npm run start
```

`npm run start` serves on http://localhost:3000.

The site does not use `output: "export"`. English is served at `/` through rewrites in `next.config.ts`, which need a Node server or Vercel.

## Deploy on Vercel

1. Push the project to a GitHub repository.
2. In Vercel choose Add New, Project, and import the repository.
3. Framework preset: Next.js (detected automatically). Build command and output directory stay at their defaults.
4. Add the environment variables from the table above.
5. Deploy.

To use a custom domain, add it in Vercel under Settings, Domains, then set `NEXT_PUBLIC_SITE_URL` to that address and redeploy.

## Project structure

```
src/app/[locale]/        pages (home, privacy, terms, delete-account) and root layout
src/app/global-not-found.tsx   custom 404
src/components/          sections and shared components
src/dictionaries/        one file per language, en.ts defines the type; blog-ui.ts holds blog strings
src/content/posts.ts     blog articles
src/lib/                 i18n, SEO, APK and site helpers
src/fonts/               local woff2 fonts (Figtree, Fraunces, Noto Sans Arabic)
public/screenshots/      app screenshots
public/shifora/          place shifora.apk here
```

## Before launch

- The Privacy and Terms pages are drafts marked "Draft, pending legal review". Have a lawyer review the English text and every translation.
- Translations in German, Arabic, French, Spanish and Turkish were written without a native review. Have native speakers check them.
- Set the real contact email and site URL.
