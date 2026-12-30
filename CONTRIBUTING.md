# Contributing to BlinkBox

Thank you for helping. Bug reports, new looks, and accessibility fixes are all welcome.

By taking part, you agree to follow the [code of conduct](CODE_OF_CONDUCT.md). Report security or privacy problems [privately](SECURITY.md), not in an issue.

## Make a change

1. Open an issue first for anything larger than a small fix. Issues labelled `good first issue` are a good place to start.
2. Fork the repository and create a branch from `main`.
3. Install Node.js 20.19 or newer, run `npm install`, then `npm run dev`.
4. Make your change. Add or update a test when you change how something works.
5. Run `npm run check`. It runs the same lint, formatting, test, and build steps as the pull request checks.
6. Open a pull request to `main` and fill in the template. Keep each pull request to one topic.

To add a look, follow [Add a film look](README.md#add-a-film-look) in the README.

## Ground rules

- **Photos never leave the browser.** Do not add uploads, analytics, or requests that carry photo data. `tests/privacy.test.js` guards this.
- **Keep `src/engine` free of React and app imports.** It uses relative imports with file extensions so that Node can test it directly.
- **The preview and the JPEG must match.** Draw in design units and multiply by `scale`.
- **Only add images you may publish.** Use your own work or images with a clear licence, and get permission from anyone shown.
- Test interface changes with a keyboard, at 320 pixels wide, and on a desktop.

## Licence

Your contribution is released under the project's [MIT License](LICENSE).
