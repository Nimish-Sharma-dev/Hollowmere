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
Measured across Day 1, Day 15, and Day 30 with offline fallback verification and dist secret scan:

| Checkpoint | Desktop Avg Frame | Mobile Avg Frame | DOM Nodes | Save Size (`localStorage`) |
| --- | ---: | ---: | ---: | ---: |
| Day 1 | 0.965 ms | 0.779 ms | 67 | 2,820 B |
| Day 15 | 0.975 ms | 0.855 ms | 67 | 17,294 B |
| Day 30 | 0.953 ms | 0.846 ms | 67 | 28,256 B |

---

## 2. Accessibility Checklist (`apps/game/src/settings.ts`, `main.ts`, `scene.ts`, `style.css`)

| Requirement | Implementation | Verified by |
| --- | --- | --- |
| **Text size scaling** | 3-step selector (`Normal`, `Large`, `XL`) persisted in `hollowmere.settings.v1` and applied via `:root[data-text-size]` without causing horizontal scroll (`scrollWidth <= innerWidth`) on desktop or mobile | `tests/browser/game.spec.ts` (desktop & mobile) |
| **Colorblind-safe / non-color cues** | HUD stat cards show unique symbol prefixes (`+`, `~`, `*`, `^`), explicit text status badges (`OK`, `LOW` < 45, `CRIT` < 25), and distinct border styles (solid / dashed / double) in addition to `<meter>`. Iron veins display bright ore-fleck markers, monuments display `✦` markers, and weather/phase are stated in text in `#day`. Optional High Contrast mode (`data-high-contrast="true"`) sharpens panel and button contrast. | `tests/browser/game.spec.ts` (desktop & mobile) |
| **Reduced motion** | Respects `prefers-reduced-motion: reduce` by default and exposes an in-game `Reduce motion` toggle (`data-reduced-motion="true"`) | `tests/browser/game.spec.ts` |
| **Pause & focus isolation** | `Pause` button and remappable Pause key (`Esc` default) pause simulation; modals mark `#toolbar` and `header` `inert` and hide background HUD/controls from screen readers and pointer events; window `blur` and `visibilitychange` pause automatically | `tests/browser/game.spec.ts` |
| **Input remapping** | All 10 actions (`up`, `down`, `left`, `right`, `interact`, `inventory`, `journal`, `strike`, `dodge`, `pause`) can be remapped in Settings; persisted in `localStorage`; toolbar `<kbd>`, `#prompt`, and in-world sprite prompt badge update dynamically | `tests/browser/game.spec.ts`, `tests/unit/settings-pwa.test.ts` |
