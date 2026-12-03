# M7 Performance & Accessibility Report (T037)

## 1. Measured Performance vs. Budgets

Measured on the playable 80x60 village with 8 story NPCs, 12 townsfolk residents, weather particles, and HTML overlay HUD:

| Metric | Budget | Measured (Desktop 1280x900) | Measured (Mobile 390x844) | Status |
| --- | --- | --- | --- | --- |
| `VillageScene.update()` avg frame time | <= 8.0 ms (60 fps target = 16.6 ms) | 0.728 ms (89 frames) | 0.727 ms (88 frames) | Pass |
| `VillageScene.update()` max frame time | <= 16.6 ms | 3.100 ms | 4.200 ms | Pass |
| Active gameplay DOM node count | <= 250 nodes | 67 nodes | 67 nodes | Pass |
| Initial boot to interactive title (dev Vite) | <= 5,000 ms | 2,196 ms | 3,274 ms | Pass |
| App JS bundle (gzipped) | <= 150 KB | 77.10 KB (`index-*.js`) | — | Pass |
| Phaser engine chunk (gzipped) | <= 400 KB (split chunk) | 356.83 KB (`phaser-*.js`) | — | Pass |
| Client CSS bundle (gzipped) | <= 10 KB | 2.36 KB (`index-*.css`) | — | Pass |

### Optimizations applied (`apps/game/src/scene.ts`)
- Avoided redundant `player.useSheet(...)` texture rebinding when the active tool sheet has not changed between frames.
- Avoided clearing `combatLayer` on every non-combat frame when `combatLayer.length === 0`.
- Disabled collectable bobbing and sparkle updates when `reducedMotion` is enabled.

### 30-Day Browser Soak Stability (`tests/browser/game.spec.ts` Phase 6)
A single mounted village advanced through the rest and inventory controls. The test started an open-ended run at the chapel with food, checked the displayed day after every in-game day, and verified that the saved player was alive at all three checkpoints. Timing covers the work inside `VillageScene.update()` over each sampling interval. Mobile measurements use a browser viewport with touch emulation.

| Checkpoint | Desktop mean update (samples) | Mobile mean update (samples) | DOM nodes on both | Save bytes on both |
| --- | ---: | ---: | ---: | ---: |
| Day 1 | 1.119 ms (27) | 1.152 ms (29) | 67 | 3,119 |
| Day 15 | 0.622 ms (369) | 0.669 ms (316) | 67 | 3,119 |
| Day 30 | 0.514 ms (348) | 0.560 ms (326) | 67 | 3,106 |

---

## 2. Accessibility Checklist (`apps/game/src/settings.ts`, `main.ts`, `scene.ts`, `style.css`)

| Requirement | Implementation | Verified by |
| --- | --- | --- |
| **Text size scaling** | 3-step selector (`Normal`, `Large`, `XL`) persisted in `hollowmere.settings.v1` and applied via `:root[data-text-size]` without causing horizontal scroll (`scrollWidth <= innerWidth`) on desktop or mobile | `tests/browser/game.spec.ts` (desktop & mobile) |
| **Colorblind-safe / non-color cues** | HUD stat cards show unique symbol prefixes (`+`, `~`, `*`, `^`), explicit text status badges (`OK`, `LOW` < 45, `CRIT` < 25), and distinct border styles (solid / dashed / double) in addition to `<meter>`. Iron veins display bright ore-fleck markers, monuments display `✦` markers, and weather/phase are stated in text in `#day`. Optional High Contrast mode (`data-high-contrast="true"`) sharpens panel and button contrast. | `tests/browser/game.spec.ts` (desktop & mobile) |
| **Reduced motion** | Respects `prefers-reduced-motion: reduce` by default and exposes an in-game `Reduce motion` toggle (`data-reduced-motion="true"`) | `tests/browser/game.spec.ts` |
| **Pause & focus isolation** | `Pause` button and remappable Pause key (`Esc` default) pause simulation; modals mark `#toolbar` and `header` `inert` and hide background HUD/controls from screen readers and pointer events; window `blur` and `visibilitychange` pause automatically | `tests/browser/game.spec.ts` |
| **Input remapping** | All 10 actions (`up`, `down`, `left`, `right`, `interact`, `inventory`, `journal`, `strike`, `dodge`, `pause`) can be remapped in Settings; persisted in `localStorage`; toolbar `<kbd>`, `#prompt`, and in-world sprite prompt badge update dynamically | `tests/browser/game.spec.ts`, `tests/unit/settings-pwa.test.ts` |
