# frank-verdict: instructions for sessions working here

A HintWise app in its own repository (option B in claude-built-apps
`docs/new-app-guide.md`). Read BRIEFING.md, the end of CHANGES.md, and
HANDOFF.md for what is left to do.

- **Before every commit:** `npm run check`, and `npm run e2e` when the page or the model changed.
- **After changing the model, the views or the two lines:** run `npm run score` again and update the numbers in README.md and `index.html`. They must agree.
- **Updating packages:** only versions at least two weeks old, and rebuild the lockfile as HANDOFF.md, "The first deploy", says. A newer one broke the first Netlify build.
- **Photos never leave the browser.** Add no request that carries one, and send no verdict to the visit counter.
- **No photos in this repository** unless their license allows it and is recorded in `public/licenses.txt`.
- **Platform copies are byte for byte:** the footer in `index.html`, `public/hw-events.js`, `src/lib/hw-theme.js`. `test/platform-copies.test.ts` pins them.
- **No em dashes** in the page or the documents. Plain words.
- **No AI model names** in files or commits, apart from the network this app runs.
- **Commits:** Conventional Commits, ending with `Co-Authored-By: Claude <noreply@anthropic.com>`.
- **CHANGES.md** is append-only: `YYYY-MM-DD [type] description`, one line each.
