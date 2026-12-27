# Frank Verdict: briefing

## What it is

A one-screen web app that says whether a photo shows a hot dog. Asked for by
the owner on 27 December 2026: "Build this as an app for HintWise. It will be
hosted on netlify. I want a simple interface. Create a Pisan-labs repo. Build
it fully, push and then I will hand it to another session to create dns and
connect it".

## Decisions

The building session chose these; the owner has not confirmed them one by one.

- **Name and look:** Frank Verdict, its own. Not the TV show's name or design.
- **The model runs in the browser.** No server, no key, no cost per use, and
  photos stay on the device.
- **Three answers, not two.** Between 35 and 65 it says "Hard to say."
- **A hot dog is a sausage in a bun.** A bare sausage is not one.
- **A last layer of its own,** trained on public photos whose collections name
  no license; the photos are not here (scripts/model/README.md).
- **Own repository** (option B in claude-built-apps `docs/new-app-guide.md`),
  with the HintWise footer, theme switch and visit counter.

## Non-goals

- No sign-in, stored history, leaderboard or sharing.
- No naming of what else is in the photo.
- Hosted on Netlify since 27 December 2026; a push to main deploys it.
