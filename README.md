# Marimba de bolsillo

Tocá una marimba virtual gratis desde el celular o la compu, grabá tu ritmo y compartilo por WhatsApp.

**Live site: https://marimba.ediloaz.com**

[![CI](https://github.com/ediloaz/marimba-cr/actions/workflows/ci.yml/badge.svg)](https://github.com/ediloaz/marimba-cr/actions/workflows/ci.yml)

<p>
  <img src="docs/screenshots/desktop-dark.webp" alt="The marimba in dark mode on a desktop" width="640" />
  <img src="docs/screenshots/mobile-light.webp" alt="The marimba in light mode on a phone, after sliding a finger across the bars" width="180" />
</p>

A virtual marimba that anyone can play at once on a phone, tablet or computer, record without trying and send by
WhatsApp. No sign-up, backend, database, microphone or samples.

## Features

- **Eight wooden bars**, one diatonic octave from C4 to C5 (A = 440 Hz). Play them by touch (multitouch and sliding a
  finger across them), dragging the pressed mouse, or the keys `A S D F G H J K`. A held key sounds once.
- **Original synthesized sound** with the Web Audio API: per hit, sine partials tuned like a marimba bar (1 : 4 : ~10)
  with their own decays, a detuned copy of the fundamental for the resonator, a filtered mallet noise and a small
  generated room. One reusable `AudioContext`, a limiter, a voice cap, volume and mute.
- **Memory of the last 16 hits** with their timing, drawn as a tiny piano roll. _Repetir_ replays them on the audio
  clock while the bars light up; a replay never records.
- **Sharing:** WhatsApp, the system share sheet or a copied link. The take travels in the URL fragment, validated on
  load; a broken link shows a notice and the instrument keeps working.
- **Every hit reacts:** the bar dips and wobbles, lights where it was struck, sends a wave and its resonator glows
  (only the light with `prefers-reduced-motion`).
- Mobile first from 360 px, light and dark themes, keyboard navigation between bars (arrow keys, Enter), static
  rendering, Open Graph image, `WebApplication` and `FAQPage` structured data, sitemap and robots.

## How it works

| Where                      | What                                                                                    |
| -------------------------- | --------------------------------------------------------------------------------------- |
| `src/domain/notes.ts`      | The eight notes, their keys and equal-tempered frequencies                              |
| `src/domain/take.ts`       | Recording: the last 16 hits as gaps rounded to 10 ms and capped at 4 s                  |
| `src/domain/share-code.ts` | The link format, its validation and the WhatsApp message                                |
| `src/audio/`               | The synthesis engine and the replay scheduler (audio clock + animation frames)          |
| `src/components/marimba/`  | The instrument (pointer and keyboard input, animations), timeline, controls and sharing |

A shared link looks like `https://marimba.ediloaz.com/#r=as25d25f50`: each hit is the key of its bar followed by the
gap since the previous hit in tens of milliseconds. The fragment never reaches a server, so every shared take is the
same canonical page for search engines.

Browsers start audio only after a user gesture, and on phones pressing a finger does not count as one: the very
first note waits for the finger to lift and then plays exactly once. From then on every bar sounds on press.

## Getting started

Requires Node.js 24 (see `.nvmrc`) and pnpm 10 (`corepack enable` installs the pinned version).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000.

## Configuration

- **Identity** (name, URLs, locale `es-CR`, SEO copy, footer links and feature flags): `src/config/site.ts`.
- **Look:** the brand color (`--primary: #b45309`) in `src/styles/theme.css` and the fonts in `src/app/fonts.ts`.
- **Indexing:** search engines see the site only when `seo.indexing` is `true` in `src/config/site.ts` and the build is a
  Vercel production deploy. Previews and local builds stay out of search results.

## Scripts

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `pnpm dev`           | Start the development server                        |
| `pnpm build`         | Build for production (every route static)           |
| `pnpm start`         | Serve the production build                          |
| `pnpm lint`          | Run ESLint                                          |
| `pnpm format`        | Format every file with Prettier                     |
| `pnpm format:check`  | Check formatting without writing                    |
| `pnpm typecheck`     | Type-check without emitting                         |
| `pnpm test`          | Run the test suite once                             |
| `pnpm test:coverage` | Run the suite with coverage thresholds (as CI does) |

Conventions and where each piece goes: [DEVELOPMENT.md](DEVELOPMENT.md).

## Deploy

Import the repository in Vercel with the Next.js preset; no environment variables are needed. `main` deploys to
production and every pull request gets a preview.

## License

[MIT](LICENSE)

Built from [Ediloaz Toolkit Template](https://github.com/ediloaz/ediloaz-toolkit-template).
