# Hollowmere

*Same village. Same people. A completely different game for you.*

> **Hollowmere** is a working title. It is a retro 2D pixel survival RPG with a headless TypeScript simulation engine, a Phaser web/PWA/Android client, and an AI Story Director that adapts the crisis, cast roles, and ending to how you play.

## Table of Contents

1. [Quick Start](#quick-start)
2. [Playable Modes & Controls](#playable-modes--controls)
3. [Recent Gameplay & System Updates](#recent-gameplay--system-updates)
4. [Workspace Architecture](#workspace-architecture)
5. [Project Documentation](#project-documentation)
6. [Game Concept & Design](#game-concept--design)
   - [The idea in one minute](#1-the-idea-in-one-minute)
   - [What kind of game is it?](#2-what-kind-of-game-is-it)
   - [The promise to the player](#3-the-promise-to-the-player)
   - [A run from start to finish](#4-a-run-from-start-to-finish)
   - [The world](#5-the-world)
   - [The survival loop](#6-the-survival-loop)
   - [Why every run is different](#7-why-every-run-is-different)
   - [Two players, one village](#8-two-players-one-village)
   - [Feature overview](#9-feature-overview)
   - [The village as a living character](#10-the-village-as-a-living-character)
   - [Endings](#11-endings)
   - [Tone and look](#12-tone-and-look)
   - [Design pillars](#13-design-pillars)
   - [What it is not](#14-what-it-is-not)
   - [Who it is for](#15-who-it-is-for)
   - [Roadmap (in plain terms)](#16-roadmap-in-plain-terms)
   - [FAQ](#17-faq)

---

## Quick Start

**Prerequisites:** Node.js `>=22.18` and `pnpm@9.12.0`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the local Vite URL (by default `http://127.0.0.1:5173`).

### Common Commands

| Command | Purpose |
|---|---|
| `pnpm verify` | Run typecheck, package & client unit tests, content/asset lint, map compile, Vite build, client secret boundary check, Prettier check, and stance/rumor/endings sims |
| `pnpm test:e2e` | Run Playwright desktop & mobile browser tests (defaults to Edge; set `PLAYWRIGHT_CHANNEL=chromium` for Chromium) |
| `pnpm eval:m4` | Run the offline Story Director divergence evaluation |
| `pnpm m7:baseline` | Run `pnpm verify`, 500 seeded 3-day Director scenarios, continuity checks, and gap harvesting |
| `pnpm build` | Build the production web/PWA bundle into `apps/game/dist` |
| `pnpm android:apk` | Sync Capacitor and assemble the Android debug APK |

---

## Playable Modes & Controls

From the title screen you can start in three ways:

- **Begin your story:** Answer seven questions at the Campfire Prelude to generate your Run Bible, starting kit, arrival scenario, and day-one contact.
- **Explore without the prelude:** Jump straight into the village in sandbox survival mode with no model calls.
- **Continue saved journey:** Resume a saved run from browser `localStorage`, restoring world state, position, indoor rooms, missions, and built structures.

### Default Controls

| Action | Default Input | Notes |
|---|---|---|
| Move | `W` `A` `S` `D` or Arrow keys | On-screen directional pad also available |
| Interact | `E` (or **Interact** button) | Talk to villagers, gather, inspect field sites, enter/exit shelters, use beds/hearths |
| Satchel | `I` | Eat food, use remedies, equip clothing or weapons |
| Journal | `J` | Review daily mission progress, story history, clues, rumors, and relationships |
| Strike | `Space` | Real-time combat melee/ranged attack |
| Dodge | `Shift` | Real-time combat dodge |
| Pause | `Esc` | Pause and open menu |

All bindings can be remapped in **Settings**, alongside accessibility options for text size (**Normal**, **Large**, **XL**), **High contrast**, and **Reduce motion**.

---

## Recent Gameplay & System Updates

- **Branching Daily Missions & Crisis Chapters:** Day 1 assigns an opening request (`provisions`, `firewood`, `refuge`, or `accounts`) tied to the active crisis (`poisoned_well`, `chapel_cult`, `hoarded_stores`, or `winter_raiders`). Subsequent days progress through multi-day investigation chapters across **council** and **witness** routes, letting you either put findings on the public record at the meeting hall or entrust them privately to a witness through final crisis resolution.
- **Playable Shelter Interiors:** Cottages, the inn, chapel, mill, and player-built shelters can now be entered through their doorways. Inside the 2D room view (`RoomView`), hearths restore warmth and offer daily bread, beds let you sleep until morning, and indoor location persists across saves.
- **Mission Compass & Survival Warnings:** The HUD displays the active mission step, a live directional compass needle and bearing toward your next contact, resource, shelter, or investigation site, contextual survival warnings (starvation, freezing, exhaustion, combat), and a **Rest until morning** advance button once the day's work is done.
- **Richer Village Conversations & Pacing:** The 8 core story-role NPCs have custom greetings, angle-specific responses, and helpful tasks, while the 12 local residents across the expanded 80×60 map offer interactive topic conversations. In-game days run at 240 ticks × `0.5s` (2 real minutes per day).
- **Resilient LLM Proxy & Local Failover:** `packages/director` and `supabase/functions/llm-proxy` support Anthropic, OpenAI, automatic local 4B Ollama failover with recovery, and deterministic offline fallbacks so the game remains playable without network access or API keys.

---

## Workspace Architecture

| Path | Responsibility |
|---|---|
| `apps/game` | Phaser 2D pixel client, HUD, room interiors, missions, navigation, audio, PWA & Capacitor shell |
| `packages/engine` | Pure headless TypeScript simulation (time, weather, stats, gathering, crafting, combat, schedules, invariants) — never imports Phaser |
| `packages/content` | Authored village data (NPCs, events, items, recipes, fallback dialogue) and content linter |
| `packages/director` | Story Director prompts, schemas, Run Bible generator, memory/rumor/chronicle/legend logic, provider client |
| `packages/onboarding` | Campfire Prelude question flow and Run Bible assembly |
| `packages/shared` | Shared TypeScript contracts and IDs |
| `packages/evals` | Divergence, integration simulation, and quality evaluation scripts |
| `supabase/functions` | Edge functions (`llm-proxy`, `daily-modifier`, `ghost-legends`) keeping model keys off the client |
| `assets/` & `tools/` | 16×16 pixel/audio assets, `assets/manifest.json`, map compiler, and asset/client lint tools |
| `tests/` | Unit tests (`tests/unit`) and Playwright end-to-end tests (`tests/browser`) |

---

## Project Documentation

- [AGENTS.md](AGENTS.md) — Hard constraints, workspace lanes, and definition of done
- [START_HERE.md](START_HERE.md) & [HANDOFF.md](HANDOFF.md) — Contributor entry points and verification overview
- [TECH_STACK.md](TECH_STACK.md) — Technology choices and architecture rationale
- [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) — Full milestone build plan
- [docs/PROMPTS.md](docs/PROMPTS.md) — Story Director prompt design
- [docs/STATE.md](docs/STATE.md) & [docs/M7_HANDOFF.md](docs/M7_HANDOFF.md) — Current project state and M7 release hardening notes

---

## Game Concept & Design

### 1. The idea in one minute

Hollowmere is a retro 2D pixel survival RPG set in a small, struggling village at the edge of a harsh wilderness. You gather, craft, build, hunt and fight to survive, like in the classic pixel survival games. What is different is the storyteller.

Behind the scenes, an **AI Story Director** watches how *you* play and decides what the world does next. It decides who in the village is your friend and who is your enemy, what secret is rotting underneath the village, what crisis arrives and when, and how the whole thing ends.

The village and the people are always the same, so the game stays authored, readable and fair. But the **roles those people play change from player to player.** The blacksmith who becomes your best friend in one game may arrest you in someone else's. The poisoned well that destroys one village never exists in another, because that player's village is dealing with a cult instead.

Two friends can finish the game, sit down together and find that they disagree about who the villain was.

That conversation is the product.

### 2. What kind of game is it?

- **Genre:** survival RPG with a story that adapts to the player
- **View:** top-down 2D, pixel art, a classic 16-bit era look
- **Session:** a full run takes a few hours, split into in-game days. Each day is a short, self-contained chunk of play, so it works in short sessions too
- **Play style:** exploration, resource gathering, crafting, light base-building, real-time melee and ranged combat, conversations, and difficult choices
- **Platform feel:** easy to pick up on a phone, comfortable on a computer

### 3. The promise to the player

1. **"The game noticed what I did."** The world reacts visibly and explains why.
2. **"My story is mine."** Nobody else gets the same villain, the same crisis or the same ending.
3. **"The people feel real."** Characters remember you, hold grudges, tell lies and change their minds.
4. **"Every choice costs something."** Survival is about scarcity, so kindness and cruelty both have a price.
5. **"I want to compare notes."** The game gives you something to talk about afterwards.

### 4. A run from start to finish

#### Step 1: The Campfire Prelude

Before the game begins, you sit by a fire with a mysterious stranger who asks you **seven questions**. They never feel like a quiz. They feel like a late-night conversation:

- *"One loaf of bread. A hungry child and a hungry soldier. Who eats?"*
- *"You find a locked chest in an empty house. What do you do?"*
- *"Describe, in one sentence, what you are running from."* (you type this one yourself)

Your answers decide:

- where and how you arrive (a wounded refugee at the gate, a thief hiding in the forest, a traveler caught in a storm)
- what you carry
- who is nearby when the game begins
- how the village first treats you
- the story that will be built around you

#### Step 2: Arrival

Scene one is different for every player. You wake up already in the middle of a situation shaped by your answers, and the village looks at you in a way that depends on who you seem to be.

#### Step 3: The days

Each day has a rhythm:

- **Morning:** the village stirs. Rumors have spread. The world of the day is announced (a heavy snowfall, a market day, a blood moon).
- **Daytime:** you explore, gather, craft, fight, trade and talk. Events and people find you.
- **Evening:** campfire conversations, quiet moments, a ghost story from a stranger.
- **Night:** danger, secrets and clues. The things that happen at night are rarely the same twice.

#### Step 4: The turn

Around the middle of the story, something shifts. A secret surfaces, a trusted person is revealed to have been hiding something, or the real danger turns out to be somewhere else entirely. Which twist you get depends on your run.

#### Step 5: The ending

There are many endings, and each one is shaped by who you became, who you saved, who you abandoned and what the village turned into.

#### Step 6: Your Chronicle

When it ends, you receive a **storybook** of your run. It tells your story in pixel-art pages, shows what different villagers said about you (they do not agree), reveals the hidden title the game gave you, and hints at **secrets you never found**. You can share it.

### 5. The world

#### The village of Hollowmere

A small settlement of farms, a forge, a mill, a chapel, a watchtower and a meeting hall, surrounded by forest, marsh, hills and the ruins of something older. It is cut off from the larger world and the winters are cruel. The village is not safe, but it is not hopeless either. Whether it survives depends largely on you.

#### The cast

The same people live in Hollowmere in every game. What changes is **what they are secretly doing, what they want, and how they feel about you.**

| Character | Who they appear to be | What they might secretly be (depending on your run) |
|---|---|---|
| **Maren Ironhand** | The blacksmith | Your first friend / a hardened rival / a smuggler / a loyal protector |
| **Tobin the Miller** | A gentle old man with a failing mill | A victim / a liar / the keeper of the village's oldest secret |
| **Sister Edda** | The healer at the chapel | A saint / a cult leader / a grieving woman hiding a mistake |
| **Captain Voss** | Leader of the village guard | A hero / a coward / a tyrant in waiting |
| **Pip** | A sharp-eyed orphan | The only one who sees the truth / a thief / the village's hope |
| **Wren** | A hunter who lives at the forest edge | A guide / a spy / the first to leave |
| **Mayor Alder** | The village head | A weary leader / the hoarder / the traitor |
| **Bram the Peddler** | A traveling trader | A friend with supplies / a swindler / not a trader at all |

Every character has a personality, a way of speaking, a memory of what you have done to them, and a set of possible roles. The Story Director decides which one they take in your game.

### 6. The survival loop

The survival side of the game is classic and satisfying on its own:

- **Needs:** health, hunger, warmth and energy. The cold is a constant enemy.
- **Gathering:** chop trees, mine stone and ore, forage berries, fish, hunt.
- **Crafting:** make tools, weapons, clothing, torches, traps and remedies.
- **Building:** raise a shelter, light fires, set up a workshop, fortify the village.
- **Seasons:** the weather shifts. Winter forces hard decisions about food and fuel.
- **Combat:** simple, readable, real-time fights against wolves, bandits, cultists and worse.
- **The village economy:** you can feed the village, rob it, trade with it, protect it or abandon it.

Scarcity is the engine of the drama. When food is short, every kindness feels expensive.

### 7. Why every run is different

This is the heart of the game. Several layers work together, and none of them depends on pure randomness. They all depend on you.

- **The Story Director:** The Director is the game's storyteller. It does not run the rules (hunger, damage and crafting are fixed and fair); it decides what story the rules play out in. It reads how you play and challenges you rather than only flattering you.
- **Shuffled roles:** The cast is fixed, but their roles are not. In one run the miller is a victim; in another he is the one who poisoned the well.
- **A different crisis:** Every run has a hidden problem at the root of the village's troubles—a poisoned well, a cult in the chapel, hoarded stores, or winter raiders.
- **Secrets and clues:** Each run hides several secrets, with clues scattered to discover across the village.
- **Relationships between the villagers:** Villagers love, fear, owe and resent each other. Helping one person may anger another.
- **A world with a memory:** Villagers remember what you do and talk to each other, so word spreads and mutates.
- **Rumors and gossip:** Stories about you get exaggerated, twisted, or misattributed—and often point toward real secrets.
- **Ghost legends:** Finished runs become monuments, graves, statues, or songs in future runs.
- **World of the day:** Each day, a world-wide condition applies to everyone (eternal winter, a plague rumor, a traveling circus, a blood moon).

#### A hidden title for you

Secretly, the game decides what kind of person you are, watches your choices, and reveals your title at the end:

| Title | Who you are |
|---|---|
| **The Lone Wolf** | Self-reliant, distrustful, always moving |
| **The Peacemaker** | You settle disputes and avoid violence |
| **The Scavenger** | You survive on whatever you can take |
| **The Tyrant** | You rule through fear and force |
| **The Shepherd** | You protect and carry others |
| **The Trickster** | You lie, bargain and slip away |

### 8. Two players, one village

Asha and Ravi both start Hollowmere on the same day.

#### Asha

At the campfire: she shares the bread with the child. She would never open a locked chest. She types: *"I'm running from a fire that took my home."*

- She arrives as a wounded refugee at the village gate.
- Maren the blacksmith takes her in. They become close friends.
- The village's hidden problem is a poisoned well.
- Mayor Alder is secretly the traitor, hoarding clean water and selling it.
- Pip is the only villager who has seen the truth, and nobody is listening.
- She spends the winter rationing food and rebuilding trust while the Director tests what her kindness costs.
- **Her ending:** the village survives, scarred. She is named **The Shepherd**. Her Chronicle tells her that Captain Voss was hiding a secret she never found.

#### Ravi

At the campfire: he takes the loaf for himself. He cracks the chest open. He types: *"I'm running from a debt."*

- He arrives in the forest with a stolen satchel and is caught by Maren, who becomes his rival.
- The village's hidden problem is a cult in the chapel, with Sister Edda as its secret leader.
- Mayor Alder is only a tired leader genuinely trying to hold things together.
- Bram the peddler offers Ravi a dangerous deal while the Director tests his greed.
- **His ending:** the village empties and he is left standing in the ruins. He is named **The Scavenger**. Villagers speak of him very differently.

#### When they compare notes

> **Asha:** "Maren was my best friend. The mayor was the villain."
> **Ravi:** "Maren tried to arrest me! And the mayor? He was fine. It was Sister Edda."
> **Asha:** "Sister Edda healed me!"

Same village. Same people. Two completely different games.

### 9. Feature overview

| Feature | What it gives the player |
|---|---|
| **Campfire Prelude** | A personal start shaped by your answers |
| **Story Director** | A story that reads and responds to your style |
| **Shuffled roles** | The same cast, a different truth every run |
| **Hidden crises** | A different root problem in every village |
| **Secrets and clues** | Mysteries that reward attention |
| **NPC memory** | Characters who remember what you did |
| **Rumors and gossip** | A living information network, never fully accurate |
| **Hidden title** | A reveal at the end that reframes your run |
| **Living village** | A community that thrives, starves, riots or leaves |
| **Moral dilemmas** | Hard choices with lasting consequences |
| **Lifelines and pressure** | The game is neither too easy nor unfair |
| **Ghost legends** | A world shaped by other players' stories |
| **World of the day** | A shared daily twist |
| **The Chronicle** | A shareable storybook of your run, including what you never found out |

### 10. The village as a living character

The village has moods that change with your choices: **Hope**, **Fear**, **Hunger**, **Trust in you**, and **Unity**. You do not see these as menus—you see lit windows at night, empty streets, a festival in the square or a boarded-up chapel. When those moods reach a tipping point, big things happen:

- **Hope high:** a festival, new arrivals, a golden age
- **Fear high:** curfews, informants, a riot
- **Hunger high:** theft, famine, desperate choices
- **Trust high:** villagers offer help, secrets and gifts
- **Unity low:** the village splits into factions
- **Everything low:** the village falls or empties

### 11. Endings

Endings come in families, and each family has variations depending on who survived and what you did:

- **A golden age:** the village thrives
- **Scarred survival:** it endures, but it is changed
- **Exodus:** the village empties and everyone leaves
- **Collapse:** the village falls
- **Ruler of the ruins:** you take control of what is left
- **A lonely road:** you walk away alone
- **Something else:** the village becomes something strange (a cult, a legend, a haunting)
- **Legend:** your story passes into the world for others to find

### 12. Tone and look

- **Art:** crisp, warm, readable pixel art. Cozy colors by day, deep blues and ember-oranges by night. Snow, rain, fire and fog are all part of the mood.
- **Music:** gentle chip-style melodies that change with the village's mood. Hopeful when it thrives, thin and wary when it starves.
- **Writing:** short, specific, human. Villagers say small, strange, concrete things. They do not give speeches.
- **Tone:** mostly grounded and a little dark. There is room for warmth, humor and mystery. Never grim for the sake of it.

### 13. Design pillars

1. **Same world, different truth.** The setting is stable. The story underneath it is not.
2. **The world must explain itself.** Whenever the game reacts to you, it shows you why.
3. **Surprise over flattery.** The game should challenge you, not only reflect you.
4. **Small pieces, endless combinations.** Many modular scenes, characters and secrets combined in unexpected ways beat a few long stories.
5. **Fair rules, flexible story.** Survival rules never cheat. Only the story adapts.
6. **Always conversation-worthy.** Every run should leave you with something to say to a friend.

### 14. What it is not

- Not an infinite random sandbox. The village, the cast and the world are authored and consistent.
- Not a chatbot you talk to freely. You play a game with a storyteller, and the storyteller works behind the scenes.
- Not a copy of any existing game. It takes inspiration from the pixel survival genre and builds its own world, characters and art.

### 15. Who it is for

- Fans of cozy-but-tense pixel survival games
- Players who love story-rich RPGs with choices that matter
- Players who like to compare outcomes and share stories
- People who enjoy replaying a game and finding something new

### 16. Roadmap (in plain terms)

1. **The first village.** One village, eight core characters, a handful of crises, a full run from campfire to Chronicle. The goal is to prove that two players really end up in different games.
2. **The full launch.** More characters, more crises, more events, more endings, richer rumors, a bigger world of ghost legends, and polish.
3. **Beyond.** New villages and regions, seasonal events, community challenges and shared world stories.

### 17. FAQ

- **Is it multiplayer?** Not in real time. But players share a world through ghost legends, the daily world condition and shareable Chronicles.
- **Will I see the same story twice?** Very unlikely. Roles, crises, secrets, relationships and endings are all combined differently every run, and your own choices keep reshaping them.
- **Can the storyteller break the rules?** No. Survival rules, combat and crafting are fixed and fair. The storyteller decides which events happen and who is involved, not whether you take damage.
- **What if I want to see everything?** You cannot, in one run. That is the point. Your Chronicle will tell you what you missed.
- **Can I play offline?** The game always has a fallback storyteller that keeps it playable, so the experience degrades gracefully instead of breaking.
