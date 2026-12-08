<p align="center">
  <img src="app/icon.svg" alt="BlinkBox Photo Booth icon" width="88" height="88" />
</p>

<h1 align="center">BlinkBox Photo Booth</h1>

<p align="center">
  Vintage-inspired photo keepsakes, made right on your device.
</p>

<p align="center">
  <a href="https://blinkbox-photobooth.vercel.app/">Open BlinkBox</a>
  ·
  <a href="https://github.com/rakshixh/BlinkBox-PhotoBooth">View the repository</a>
</p>

---

Turn the photos you love into printed-looking keepsakes in a few taps. Choose a film look, pick a frame, add a caption, and save a JPEG. Editing happens in your browser, so your photos are never uploaded to a server.

## Make a keepsake

| Format | Photos | Result |
| --- | ---: | --- |
| **Single photo** | 1 | A filtered JPEG with no added frame or background. |
| **Polaroid** | 1 | An instant-print frame with a background, caption, and optional date. |
| **3-photo strip** | 3 | A classic vertical strip with individually framed photos. |
| **4-photo strip** | 4 | A longer strip for four moments. |
| **Mini print** | 1 | A compact, portrait keepsake with a caption. |
| **Story** | 1 or 3 | A share-sized composition featuring a Polaroid or 3-photo strip. |

Every format has a live preview. For multi-photo prints, drag within a frame to reposition its crop, pinch or scroll to zoom, tap a frame to replace its photo, and use the frame controls to change the order. You can upload photos or capture them with your camera.

## Film looks

The looks are data-driven and share the same rendering pipeline:

**Featured**

- Disposable '98
- Y2K Digicam
- Tungsten 800
- Instant 600
- Booth 1962
- Golden Hour 400
- Slide '72
- Dreamy Bloom

**More looks**

- VHS Home Video
- Cross Process
- Tintype 1860
- Riso Zine
- Cyanotype
- Original

Adjust look strength, use **Surprise me** to try a different treatment, and choose a background for framed prints. Disposable '98 and Y2K Digicam also offer per-photo date stamps.

## Highlights

- Fourteen vintage-inspired looks and fourteen print backgrounds.
- Six keepsake formats, including one-photo, three-photo, and four-photo layouts.
- Four caption styles, with an optional date and a choice to hide the BlinkBox mark.
- JPEG export at high quality, with matching preview and output geometry.
- Camera capture with front/back switching, a mirror option, countdown timer, screen flash, and optional shutter sound.
- Native sharing where the browser supports it, with a save option for other browsers.
- Responsive layout for phones, tablets, and desktop browsers.
- Installable PWA for a home-screen app experience.

## Privacy and offline use

BlinkBox has no photo-upload service, account system, or backend. Photos are decoded and edited locally in the browser. The service worker caches the app shell and same-origin static assets for offline revisits; it never caches photo files.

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

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Create the production build. |
| `npm run start` | Serve the production build. |
| `npm run lint` | Run ESLint with the Next.js core web vitals rules. |
| `npm run format` | Format JavaScript, JSON, SCSS, and Markdown files with Prettier. |

## How it works

`lib/booth/layout.js` defines the print geometry in design units. `lib/booth/compose.js` uses that geometry to draw the keepsake, while `components/StripPreview/StripPreview.jsx` paints the same composition into the live preview canvas. `lib/booth/export.js` creates the JPEG from the same composition code.

Film looks live in `lib/booth/looks.js` as parameter objects. `lib/booth/looks/renderLook.js` coordinates browser rendering and worker requests, while the worker imports the standalone `renderCore.js` pipeline. That separation keeps the WebGL2 shader and Canvas2D pixel fallback worker-safe without a circular chunk dependency. Photo orientation, crop, look strength, seeded grain, and overlays flow through the same renderer. Export contexts use sRGB and JPEG quality `0.92`.

### Add a film look

Add a look object in `lib/booth/looks.js` with an `id`, `name`, short `note`, `tier`, and `params`. The shared renderer reads its exposure, color, curve, grain, vignette, and overlay values; existing stages do not need a per-look implementation.

```js
makeLook(
  'your-look-id',
  'Your Look',
  'A short line about the mood.',
  'hero',
  {
    exposure: 0.05,
    temperature: 0.06,
    contrast: 1.08,
    saturation: 1.05,
    grain: { amount: 0.08, size: 1, chroma: 0.04 },
    vignette: { amount: 0.12, midpoint: 0.62, feather: 0.65 },
  },
)
```

## Project structure

```text
app/                    Next.js routes, metadata, fonts, manifest, and global styles
components/             Booth UI, camera/upload controls, preview, and reusable pickers
data/data.js            Copy, backgrounds, caption styles, and shared booth settings
hooks/                  Photo sessions and offline app-cache lifecycle
lib/booth/              Layout, composition, export, looks, and worker rendering
lib/downloadCanvas.js   JPEG save and Web Share helpers
public/                 Service worker, install icons, and local illustration assets
styles/                 Shared design tokens, Sass variables, and responsive mixins
```

## Contributing

Ideas, bug reports, and code contributions are welcome. Open an issue or submit a pull request in the [BlinkBox Photo Booth repository](https://github.com/rakshixh/BlinkBox-PhotoBooth).

## License

BlinkBox is released under the [MIT License](LICENSE).
