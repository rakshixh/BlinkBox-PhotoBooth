# Contributing to BlinkBox

Thank you for helping. Bug reports, new looks, and accessibility fixes are all welcome.

1. Open an issue first for anything larger than a small fix.
2. Fork the repository and create a branch.
3. Run `npm install`, then `npm run dev`.
4. Run `npm run check` before you open a pull request.

## Ground rules

- **Photos never leave the browser.** Do not add uploads, analytics, or requests that carry photo data. `tests/privacy.test.js` guards this.
- **Keep `src/engine` free of React and app imports.** It uses relative imports with file extensions so that Node can test it directly.
- **The preview and the JPEG must match.** Draw in design units and multiply by `scale`.
- **Only add images you may publish.** Use your own work or images with a clear licence, and get permission from anyone shown.
- Test interface changes with a keyboard, at 320 pixels wide, and on a desktop.
