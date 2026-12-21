# Contributing to Voprosimus

Thank you for taking the time to improve the project. Bug reports, reproducible test cases, documentation improvements, and focused pull requests are welcome.

## Before opening an issue

- Search existing issues for the same problem or request.
- For a bug, include the browser and operating system, steps to reproduce, expected behaviour, actual behaviour, and relevant console errors.
- Do not publish private SDP connection offers/answers, TURN credentials, personal information, or other secrets in an issue.

## Development setup

1. Install Node.js 22 or newer.
2. Clone or fork the repository.
3. Run `npm start` and open the local URL printed by the server.
4. Run `npm run check` before submitting a pull request.

The project has no third-party npm dependencies and no compilation or bundling step.

## Project conventions

- Keep browser-facing paths relative. The app is a static site and is intended to work from a subdirectory as well as a local HTTP server.
- Preserve the dependency order of classic scripts in `index.html`. Many files attach APIs to the global `window` object and are not ES modules.
- Keep question data and translations in their existing category/localisation files. Avoid mixing generated data with runtime logic.
- Keep changes focused. Add or update a regression test for behavioural changes.
- Use descriptive file names and UTF-8 text. Prefer LF line endings for source files.
- Do not commit credentials, private invitations, user data, local editor settings, or generated test output.

## Pull request checklist

- [ ] The change has a clear description and rationale.
- [ ] `npm run check` passes.
- [ ] New behaviour has regression coverage where practical.
- [ ] User-facing text is available in both Russian and English.
- [ ] Relative asset paths and the script loading order remain valid.
- [ ] Networking and privacy documentation is updated when relevant.

For substantial gameplay changes, include manual test steps and note any browser-specific limitations.
