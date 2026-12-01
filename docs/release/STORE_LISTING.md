# Store Listing & Marketing Kit — Hollowmere

## App Identity
- **Title:** Hollowmere
- **Package / App ID:** `dev.hollowmere.game`
- **Genre:** 2D Pixel Survival RPG / Narrative Mystery
- **Target Platforms:** Web (PWA), Android (Capacitor)
- **Offline Support:** Full offline play (fallback Story Director, local saves, local Chronicle & Ghost Monuments)

## Short Description (<= 80 chars)
Survive the frost in a 2D pixel village where every run hides a different crisis.

## Full Store Description
Winter is closing in on Hollowmere, and the village remembers.

Arrive beside a dying campfire, answer seven questions that shape your past, and step into an 80x60 pixel settlement of 8 core villagers and 12 local townsfolk. Gather wood, berries, stone, and bog iron; craft tools and warm coats; fend off wolves at the forest edge; and manage your health, hunger, warmth, and energy through shifting weather and day-night cycles.

**Every run is a different mystery:**
- Hidden antagonists, motives, secrets, and midpoint twists are cast fresh each journey.
- Villagers keep daily schedules, remember what they witness, and mutate rumors overnight.
- Village-wide dilemmas force hard choices between hope, fear, trust, and unity.
- Reach six distinct ending families, earn your archetype title, download a 6-page illustrated Chronicle PNG, and leave a Ghost Monument that future travellers discover in their own village.

**Built for accessible, offline-first play:**
- Plays completely offline with local saves and a deterministic fallback Story Director.
- Three UI text sizes (Normal, Large, XL), High Contrast mode, Reduced Motion toggle, non-color HUD status badges (`OK` / `LOW` / `CRIT`), and full keyboard remapping plus mobile touch controls.

## Store Assets Inventory
- **App Icons:**
  - `apps/game/public/icons/icon-180.png` (180x180 Apple touch icon)
  - `apps/game/public/icons/icon-192.png` (192x192 PWA / Android icon)
  - `apps/game/public/icons/icon-512.png` (512x512 PWA / Play Store high-res icon)
- **Screenshots (`docs/release/screenshots/`):**
  1. `01-campfire-title.png` — Campfire title & prelude atmosphere
  2. `02-daylight-village.png` — Daylight expanded village, NPCs, and HUD
  3. `03-villager-dialogue.png` — Villager conversation and relationship choices
  4. `04-night-wolf-encounter.png` — Night lighting and forest-edge wolf encounter
  5. `05-chronicle-ending.png` — Illustrated 6-page Chronicle storybook & ending reveal
- **Trailer Capture Notes:**
  - Capture 1280x720 integer-scaled video via Playwright/OBS walking from the campfire prelude through daylight gathering, forge crafting, villager dialogue, wolf combat, and Chronicle page turn (`BUILD_PLAN.md` §2.2).
