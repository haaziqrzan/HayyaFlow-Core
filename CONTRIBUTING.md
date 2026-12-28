# Working on Core

Keep timing code independent of permissions, UI and storage. For each changed rule add a deterministic test with a civil date, explicit zone and expected instant. Use public city centres or synthetic locations. For calculation changes cite an independent reference and state the tolerance.

Run `npm test` and `node example.mjs` on Node 24. Run `npm exec --yes --package=typescript@5.9.3 -- tsc --noEmit` for static checking. Describe changed assumptions in TIMING.md and mention any impact on the app's pinned copy in your pull request.
