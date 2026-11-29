# Characters, collectables and conversation options

- `assets/characters.json`: one `Look` per person (palette pairs, hair, headwear, outfit, deco, prop). Ids match `npcs.json` plus `player`.
- `apps/game/src/characters.ts`: pure layered pixel generator. 16x24 frames, 3 views (down, up, side; right = flipped left), poses `idle0-1`, `walk0-3`, `work0-1`, a talking mouth variant, automatic dark outline. `node tools/char-preview.ts [out.png] [scale] [closeup]` renders every frame to a PNG.
- `apps/game/src/actors.ts`: builds one canvas sheet per character at start-up and animates them (walk cycle while moving, breathing idle, work swing, mouth while talking). Nothing is generated in the frame loop.
- Villagers turn to face you within ~4 tiles and during conversation; those with a tool (Maren) hammer while at work; others glance about.
- Collectables: a floating icon (log, berries, stone, ore) bobs above each live node with a halo and twinkle, leaps when you are in reach, and an `E` bubble marks the current target. The `#prompt` line names the action ("Chop oak tree", "Talk to Maren").
- Conversation options (`dialogue.ts`): `dialogueOptions` ranks the eight angles per person, then shifts them by what they are doing (working / home / out / called away), the hour, and trust (distrustful people will not confide or banter). Each person has their own button wording, voice and stage directions. Secret roles never influence what is shown.
- Still 2D pixel art, per AGENTS.md. No new game mechanics: options map onto the existing angles.
