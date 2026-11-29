# Full-page layout fixes for the uploaded version

The user's Hollowmere-fullscreen.zip is now the source baseline in the current Hollowmere folder. A source backup was created beside the project before replacement. Existing installed dependencies and local artifacts were retained.

Scope: apps/game/src/main.ts, scene.ts, style.css, tests/browser/game.spec.ts and this documentation. Character animation, dialogue, resources, rules screen and gameplay from the upload are preserved. No M5-M7 implementation or engine/contract edits.

Both camera dimensions now follow the viewport at integer pixel scale. Weather, night shading, camp and combat presentation adapt to the new camera size. Touch controls appear on narrow screens and coarse-pointer devices, including landscape phones. Notices sit above the touch row. Dialogs render above the HUD and controls, and underlying toolbar/header controls are inert while a dialog is open. Tests target stable interaction IDs instead of keyboard-hint text hidden on mobile.

Regression coverage checks portrait and landscape touch access, full canvas coverage, notice separation and modal input isolation. Run pnpm verify and pnpm test:e2e.

Validation: pnpm verify passed (216 unit tests); browser suite passed 15 tests with one intentional duplicate-gallery skip. All 93 engine/shared/content/director/backend files match the uploaded archive.
