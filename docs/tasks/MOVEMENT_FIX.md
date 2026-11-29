# Doorway movement recovery

Fix the reported stationary player in story openings. Scope: apps/game/src/world.ts, session.ts, tests/unit/integration.test.ts, tests/browser/game.spec.ts.

Building entrances were authored on integer tile boundaries. The center tile was walkable but the 0.2-tile collision radius extended into the wall. Ordinary frame-sized steps could not escape the overlap in any direction. New sessions now validate the full footprint. Old saves that straddle a wall are moved to the center of their existing walkable tile when loaded; already-clear positions and all engine state remain unchanged. Blocked/invalid saved tiles are still rejected.

Regression checks cover all authored locations, small movement steps, old doorway save migration, unchanged valid saves, and walking after the actual chapel story opening on desktop/mobile.
