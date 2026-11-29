# Map visual restyle

Requested: restyle the playable village using the user's supplied retro pixel reference.

Scope: `apps/game/src/world.ts`, `map-art.ts`, `scene.ts`, `assets/sprites.json`, asset manifest, preview tooling, regression checks and handoff documentation. M1/M3 engine contracts and M5–M7 remain outside this change.

Design: bright textured grass, layered woodland border, red-brick facades and terracotta roof strips, compact homes, narrow earth paths, rectangular water with pixel ripples, crop rows, northern stone ground, and western foundation ruins. All terrain art is original code; the reference image is not used as a raster background.

Integration: one deterministic painter feeds Phaser's cached ground texture and SVG previews. Location/resource IDs and coordinates remain unchanged. Smaller homes and a contained pond open previously blocked cells; no formerly walkable tiles become blocked. Decorative crops, ruins and trees do not add new resource or story mechanics.

Acceptance: full `pnpm verify`, desktop/mobile browser gameplay suite, map preview inspection, connected-map checks and old-walkability compatibility check. Keep generation off the frame loop.
