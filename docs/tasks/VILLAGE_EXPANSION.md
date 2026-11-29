# Village expansion and closer camera

User-authorized M2 world/client refinement. Scope: apps/game/src/world.ts, expansion.ts, map-art.ts, scene.ts, interaction.ts, main.ts; assets/characters.json and manifest; preview tooling; map/client/browser regression tests; docs.

Expand 48x36 to 80x60 tiles, keeping original locations, resource IDs and all original walkable cells. Add twelve houses and four larger buildings: bakery, inn, storehouse and granary. Connect eastern market streets and gardens and southern cottages/orchards to the old village. Add twelve named local residents with independent appearances, authored conversations and daytime/nighttime placement. These are local village characters, not additions to the director's cast-role pool; they do not implement M5 memories, rumors or dilemmas. Shops are landmarks and conversations, not new trading mechanics.

Closer integer-pixel camera (minimum 3x, responsive logical viewport) preserves full-page coverage. Original engine/story state and save schema remain untouched; previous doorway recovery remains enabled. M5, M6 and M7 remain separate milestones.

Validation: pnpm verify passed (200 supplied tests + 19 client tests); browser suite passed 17 checks with one duplicate-gallery skip. Coverage includes crossing the former boundary, local resident conversation, doorway clearance, fullscreen camera and touch layouts. Original engine, content, director, backend and shared-contract files remain unchanged from the committed baseline.
