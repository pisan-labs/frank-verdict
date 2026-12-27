# Handoff: put Frank Verdict online

For the session that connects Netlify and DNS. Written 27 December 2026 by the
session that built the app, and updated the same day as the steps were done.

## What Netlify needs

All of it is in `netlify.toml`, so the import screen should fill itself in:

| Setting | Value |
|---|---|
| Repository, branch | `pisan-labs/frank-verdict`, `main` |
| Build command | `npm run build` |
| Publish folder | `dist` |
| Node | 22 |
| Environment variables, functions, database | none |
| Site name | `frank-verdict` (the redirect to the real address expects it) |
| Address | `frank-verdict.hintwise.org` |

The headers in `netlify.toml` matter: `Permissions-Policy` has to keep
`camera=(self)`, or the camera button stops working, and `/assets/*` is kept by
browsers for a year, which is safe because those names change with their content.
The rest of the Content-Security-Policy is a `<meta>` tag the build adds
(`csp.ts`). It allows WebAssembly (`'wasm-unsafe-eval'`); don't replace it with
a stricter shared one.

## Steps

Done on 27 December 2026: 1 to 7, apart from the real phone checks in "Live
check" and the registry row, which is Keeper's (an inbox item in
hintwise-workflow has it ready). The first deploy failed, see "The first
deploy" below.

1. **Make the repository public** (GitHub, Settings, General, Danger Zone). It
   was created private because the building session could make only private
   ones. The other apps' repositories are public, and the page links to this
   one. This is the owner's to do or approve.
2. **Import it in Netlify** with the settings above. The owner's Netlify login
   is needed to link a repository. Turn off deploy previews and branch deploys.
3. **Attach `frank-verdict.hintwise.org`** ("Attach custom domain" in
   claude-built-apps; it waits for the owner's approval). Until then the
   `netlify.app` address only redirects to an address that does not answer.
4. **Register the visit counter:** Supabase admin,
   `analytics-register frank-verdict https://frank-verdict.hintwise.org`.
   Without it the app works and visits are not counted.
5. **Turn on web analytics** in Netlify (the site, Analytics & metrics). It
   counts from Netlify's own server logs and adds no script or cookie to the
   page, so the Content-Security-Policy needs no change.
6. **Do the live check below.**
7. **List it:** `registry/apps.md` and a project card in hintwise-workflow,
   `OWN_REPO_APPS` in claude-built-apps `scripts/footer-audit.mjs`, and the
   catalog.

## The first deploy

It stopped at the install: "No matching version found for lru-cache@11.6.8". The
lockfile had 38 packages less than two weeks old, that one published the day
before, and Netlify could not find it yet. The lockfile was rebuilt with
`npm install --package-lock-only --before=2026-12-13` in an empty folder, so
every version was at least two weeks old. The headline font went from 6.0.0 to
5.3.1 for this; the page looks the same, pixel for pixel. Do the same when
updating packages.

"Attach custom domain" also ended red, because no deploy was there to answer
yet. It had made the DNS record and set the address before that.

## Live check

Seen on 27 December 2026 in a cloud browser at the real address: it opens over
https with no console errors, the drawing says "Hot dog." (93), the footer
shows, the `netlify.app` address goes to the real one, and **Use the camera**
answers "No camera found" there, so the page is allowed to ask for one. The two
`curl` lines below were not run: that session could not reach the address from
its shell.

```bash
curl -s https://frank-verdict.hintwise.org/ | grep -c data-site-footer
```

prints `1`.

```bash
curl -sI https://frank-verdict.hintwise.org/ | grep -i permissions-policy
```

shows `camera=(self)`.

Then, because browsers allow the camera only over https and none of this has
been tried on a real phone:

- [ ] On an iPhone (Safari) and an Android phone (Chrome): **Use the camera**,
      allow it, **Check it** on a real hot dog and on something else.
- [ ] The camera light goes off after the check, and after switching tabs.
- [ ] **Turn camera** shows when the phone has two, and turns it.
- [ ] Refuse the camera: the page says it is blocked and offers a photo.
- [ ] **Choose a photo** with one from the phone's own library (iPhones save HEIC).
- [ ] **Or check our drawing** says "Hot dog."
- [ ] The first check on mobile data: how long until the verdict?
- [ ] The browser console shows no blocked request.

## What was checked, and how

- 60 unit tests, and 9 walkthroughs of the built page in Chromium 158 with the
  real model, Chromium's pretend camera and its real policy in force: camera
  allowed and refused, model failing to load and tried again, unreadable file,
  keyboard, 320 to 1280 px wide, and an axe accessibility scan in light and
  dark, which found nothing.
- 1,312 photos scored in Chromium (README.md, "How well it does").
- 67 of those photos again in WebKitGTK 2.52, a relative of Safari: the same
  verdict on every one, scores within 7 points.
- A check took about 0.1 s on the build machine and 0.45 s with its processor
  slowed six times.

## Not checked

- Any real phone, Safari itself, Firefox, or a real camera.
- The `ignore` rule in `netlify.toml` that skips builds for documentation-only
  changes.
- Lighthouse.

## Questions for the owner

1. The name, Frank Verdict. The address and the counter now use it too.
2. The last layer was trained on public photo collections that name no license
   (scripts/model/README.md). No photo is in the repository or the app.

## Undoing it

Netlify, Deploys: open an earlier deploy and choose "Publish deploy". The app
stores nothing, so there is nothing else to undo.
