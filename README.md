<p align="center">
  <img src="src/app/icon.svg" alt="BlinkBox Photo Booth icon" width="88" height="88" />
</p>

<h1 align="center">BlinkBox Photo Booth</h1>

<p align="center">
  Vintage-inspired photo keepsakes, made right on your device.
</p>

<p align="center">
  <a href="https://github.com/rakshixh/BlinkBox-PhotoBooth/actions/workflows/ci.yml"><img src="https://github.com/rakshixh/BlinkBox-PhotoBooth/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://blinkbox-photobooth.vercel.app/">Open BlinkBox</a>
  ·
  <a href="https://github.com/rakshixh/BlinkBox-PhotoBooth">View the repository</a>
</p>

---

Turn the photos you love into printed-looking keepsakes in a few taps. Choose a film look, pick a frame, add a caption, and save a JPEG. Editing happens in your browser, so your photos are never uploaded to a server.

## Make a keepsake

| Format             | Photos | Result                                                                 |
| ------------------ | -----: | ---------------------------------------------------------------------- |
| **Just the photo** |      1 | A filtered JPEG with no added frame or background.                     |
| **Instant print**  |      1 | An instant-print frame with a background, caption, and optional date.  |
| **3-photo strip**  |      3 | A classic vertical strip with individually framed photos.              |
| **4-photo strip**  |      4 | A longer strip for four moments.                                       |
| **Mini print**     |      1 | A compact, portrait keepsake with a caption.                           |
| **Story**          | 1 or 3 | A share-sized composition featuring an instant print or 3-photo strip. |

Every format has a live preview. Tap an empty frame to add a photo. Tap a filled frame to zoom, move, replace, or remove it, and drag to reposition the crop. You can choose photos from your device, drop or paste them, or use your camera.

## Film looks

BlinkBox starts with Original, which keeps your photo unchanged. There are twenty-four looks to choose from, in the same four groups as the picker. Each thumbnail shows the look on your own photo, and the live preview matches the saved JPEG.

### Colour film

- **Portrait 400** · Airy, warm wedding film.
- **Instant ’74** · Milky instant print with soft focus.
- **After Hours** · Night film with halos around bright lights.
- **Hand-Tinted** · Silver print with colour painted back in.
- **Slide ’58** · Deep reds and rich shadows.
- **Three-Strip** · Bold early-cinema colour.

### Colour glow

Modern colour looks with a soft glow around the bright parts of a photo.

- **Velvet Hour** · Red, amber, and jade, like a romantic late-night film.
- **Violet Hour** · Violet shadows against amber lights.
- **Sugar Neon** · Teal shadows with a candy-pink glow.
- **Powder Room** · Dreamy pastel pink haze.
- **Lacquer** · Glossy, saturated magazine colour.
- **Honey Sky** · Sunny golden glow.
- **Long Exposure** · Candlelit studio Polaroid.
- **Rainy Window** · Muted, painterly street film.

### Darkroom

- **Silver Booth** · Coin-operated silver print, 1950s.
- **Silver Screen** · Glowing Hollywood studio portrait.
- **Platinum** · Soft, matte fine-art print.
- **Selenium** · Crisp print with plum shadows.
- **Gilt Sepia** · Chocolate shadows and honey midtones.
- **Tintype** · Dark, dramatic 1860s metal plate.

### Booth classics

- **Booth Sepia** · Coin-operated, 1962.
- **Aged Strip** · Found in a grandparent's drawer.
- **Smoky Vignette** · Moody, soft, a little mysterious.
- **Clean Mono** · Sharp black & white, zero fuss.

Use the Strength slider to make a look softer or stronger, and New grain to change its grain and dust pattern. The Aged Paper background suits Aged Strip well.

## Highlights

- Twenty-four darkroom, colour film, and colour glow looks, an Original option, and fifteen print backgrounds.
- Six keepsake formats, including one-photo, three-photo, and four-photo layouts.
- Four caption styles, with an optional date and a choice to hide the BlinkBox mark.
- JPEG export at high quality, with matching preview and output geometry.
- Camera capture with front/back switching, a mirror option, countdown timer, screen flash, and optional shutter sound.
- Native sharing where the browser supports it, with a save option for other browsers.
- Responsive layout for phones, tablets, and desktop browsers.
- Installable PWA for a home-screen app experience.

## Privacy and offline use

BlinkBox has no photo-upload service, account system, or backend. The page itself is built ahead of time, and photos are decoded and edited only in the browser. A content security policy stops the page from contacting other sites, and a test checks that no code can send a photo. The service worker caches the app shell and same-origin static assets for offline revisits; it never caches photo files.

Connect once to load the app and prepare its offline cache. After that, the app can reopen without a connection if your browser retains the cache. Camera access requires a secure browser context: use `localhost` while developing and HTTPS when deployed.

### Add BlinkBox to your home screen

Open the deployed site in a supported browser and choose its install option. On iPhone or iPad, open BlinkBox in Safari, tap **Share**, then choose **Add to Home Screen**. Browser menus and install prompts vary by platform.

## Run locally

Use Node.js 20.19 or newer and npm.

```bash
git clone https://github.com/rakshixh/BlinkBox-PhotoBooth.git
cd BlinkBox-PhotoBooth
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To run the production version locally:

```bash
npm run build
npm run start
```

## Run with Docker

With Docker installed, build and start the production app:

```bash
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000). If that port is taken, set `BLINKBOX_PORT` in your shell or in a `.env` file, for example `BLINKBOX_PORT=8080`. Stop the app with `docker compose down`.

The image holds only the prebuilt site and a slim nginx server, with no Node.js, so it is about a 9 MB download. It runs as a non-root user with a read-only file system, and photos stay in the browser. Browsers allow the camera, installing, and offline use on `localhost` or over HTTPS, so put an HTTPS proxy in front of the container when you host it for other devices.

## Available scripts

| Command                | Description                                                        |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run dev`          | Start the development server.                                      |
| `npm run build`        | Create the production build.                                       |
| `npm run start`        | Serve the production build.                                        |
| `npm test`             | Run the tests with Node's built-in test runner.                    |
| `npm run lint`         | Run ESLint.                                                        |
| `npm run format`       | Format the project with Prettier.                                  |
| `npm run format:check` | Check the formatting without changing files.                       |
| `npm run check`        | Run lint, the formatting check, the tests, and a production build. |

Continuous integration runs `npm run check`, a check for known package vulnerabilities, and a Docker build.

The service worker runs only in the production build, so use `npm run build` and `npm run start` to try offline use.

## How it works

`src/engine/layout.js` defines the print geometry in design units. `src/engine/compose.js` draws a print from it at any scale, so the live preview and the JPEG share the same code.

Photos are cropped and developed in a web worker (`src/engine/looks/worker.js`), which keeps the interface smooth. Browsers without worker canvas support run the same code on the main thread. Previews use a small copy of each photo, and `src/engine/previewQueue.js` skips straight to the newest edit. The full-size photo is decoded only while saving.

The looks live in `src/engine/looks/catalog.js`. `film.js` renders the twenty film looks and `monochrome.js` renders the four classic looks.

### Add a film look

Use `makeFilmLook` in `src/engine/looks/catalog.js`, then add its id to `lookGroups` so it appears in the picker. Every setting is optional.

```js
makeFilmLook('your-look-id', 'Your Look', 'A short mood line', {
  exposure: 0.2,
  matrix: [1.1, -0.05, -0.05, 0, 1, 0, 0, -0.05, 1.05], // or channelMix for black and white
  soften: { amount: 0.2, radius: 0.012, glow: 0.2 },
  halation: { threshold: 0.6, radius: 0.015, amount: 1, color: '#ff5426' },
  curve: [
    [0, 0.02],
    [0.5, 0.5],
    [1, 0.98],
  ],
  grain: { amount: 0.04, chroma: 0.3 },
  vignette: { amount: 0.25, start: 0.5 },
});
```

For a glow, `soften` blurs the photo slightly and lets its own colours bloom, while `halation` adds a tinted halo around bright lights. Shape the colour with `cast`, `matrix`, and `rgbCurves`. Looks in the Colour glow group are also tested on light to deep skin tones, so skin does not turn purple.

For black-and-white looks, `tones` maps brightness to colours, and `handColor` washes the photo's own colour back in.

For a classic look, use `makeLook` with an `id`, `name`, short `note`, and `params`. The shared monochrome renderer reads its channel mix, levels, tone stops, diffusion, grain, vignette, and defect values; existing stages do not need a per-look implementation.

```js
makeLook('your-look-id', 'Your Look', 'A short line about the mood.', {
  channelMix: [0.3, 0.59, 0.11],
  blackPoint: 0.06,
  whitePoint: 0.97,
  contrast: 0.25,
  gradientStops: ['#141311', '#85817a', '#f3eee5'],
  grain: { amount: 0.1, size: 1.2 },
  vignette: { amount: 0.12, midpoint: 0.62, feather: 0.65 },
});
```

## Project structure

```text
src/app/              Routes, metadata, manifest, and icons
src/components/       Small server-friendly components shared by pages
src/config/           Site details, print formats, papers, fonts, and caption styles
src/engine/           Layout, drawing, looks, and export. No React and no app imports
src/features/booth/   The photobooth: components, hooks, and saving
src/features/pwa/     Service worker registration, installing, and the About dialog
src/styles/           Design tokens and breakpoints
public/               Service worker and install icons
docker/               Writes the nginx settings for the Docker image
tests/                Tests for the engine, layouts, looks, privacy, and security headers
securityHeaders.mjs   Security headers shared by Next.js and nginx
```

## Contributing

Ideas, bug reports, and code contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started, and please follow the [code of conduct](CODE_OF_CONDUCT.md). Report security problems as described in [SECURITY.md](SECURITY.md).

## License

BlinkBox is released under the [MIT License](LICENSE).
