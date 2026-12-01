# Privacy Policy (Draft) — Hollowmere

**Status:** Draft for legal/publisher review (Checkpoint 7).  
**Last updated:** 2026-12-01  
**Applies to:** Hollowmere web client (PWA) and Android wrapper (`dev.hollowmere.game`).

---

## 1. Overview

Hollowmere is a single-player 2D pixel survival RPG. You can play completely offline on your device without creating an account or sending data over the network. An optional hosted Story Director mode uses a Supabase backend and server-side LLM proxy when configured by the publisher.

---

## 2. Data Stored Locally on Your Device

In both offline and hosted play, the client stores the following keys in your browser/WebView `localStorage` (see `apps/game/src/session.ts`, `apps/game/src/main.ts`, `apps/game/src/settings.ts`):

| Storage key | Contents | Purpose |
| --- | --- | --- |
| `hollowmere.save.v1` | Current run state, player coordinates, satchel, built structures, journal clues/rumors, onboarding setup/Run Bible | Resume your current journey across reloads or app restarts |
| `hollowmere.history.v1` | Last 30 run fingerprints and last 3 story lenses | Prevent consecutive runs from repeating the same crisis/villain/tone |
| `hollowmere.legends.v1` | Up to 20 short end-of-run legends and monument types | Place monuments from past runs into new villages on this device |
| `hollowmere.settings.v1` | Text size, high contrast, reduced motion, and key remappings | Persist accessibility and control preferences |

Local data never leaves your device in offline mode and can be cleared at any time through browser site data or Android app storage settings.

---

## 3. Data Processed in Optional Hosted Mode

When a publisher-hosted backend is connected via `window.hollowmereStoryTransport` (`packages/onboarding/src/proxy.ts` and `supabase/`):

1. **Anonymous Player Account (`public.players`):** An anonymous Supabase Auth user ID (`auth.uid()`) is created to isolate your runs and enforce per-player rate limits via Row-Level Security (RLS). No email, phone number, or real name is required.
2. **Run & Save Records (`public.runs`, `public.run_bibles`, `public.story_seeds`, `public.saves`, `public.fingerprints`):** Stores run seeds, onboarding archetype scores, validated Run Bibles, cloud saves, and novelty fingerprints strictly scoped to your anonymous player ID.
3. **Campfire Typed Input (`P1` / `P4`):** Your free-text campfire answer ("What you left behind") is capped at 120 characters, stripped of control characters, links, and profanity (`packages/director/src/sanitize.ts`), and sent through `supabase/functions/llm-proxy` to the configured LLM provider. **No LLM API keys are stored in the client or repository.**
4. **Shared World Features (`public.daily_modifiers`, `public.ghost_legends`):**
   - `daily-modifier` reads a shared daily world condition (weather/crier line) without identifying you.
   - `ghost-legends` stores anonymized end-of-run legend summaries (`legend_text`, `monument_type`, `tags`) that may appear as monuments in other players' villages. Only one legend may be submitted per owned run (`finish_run_legend`).
5. **Operational Telemetry (`public.llm_calls`, `public.llm_cache`, `public.content_gaps`):** Records model name, prompt ID/version, token counts, cost, latency, cache hits, and non-personal `library_gap` content requests to enforce daily spend caps and expand game content. These tables are restricted to server service-role access only.

---

## 4. Third-Party Services

- **LLM Providers (hosted mode only):** When `llm-proxy` is enabled, sanitized game state summaries and your short campfire/dialogue prompt inputs are processed by the configured provider (Anthropic or OpenAI) under that provider's API data-processing terms.
- **No Ad Networks or Cross-Site Trackers:** Hollowmere contains no third-party advertising SDKs, behavioral ad trackers, or third-party cookies.

---

## 5. Data Retention & Deletion

- **Local mode:** Delete data immediately by clearing browser storage / uninstalling the app.
- **Hosted mode (requires publisher contact endpoint before launch):** Deleting a player row in `auth.users` cascades to `players`, `runs`, `run_bibles`, `story_seeds`, `saves`, and `fingerprints` via `ON DELETE CASCADE`.

---

## 6. Children's Privacy & Contact

Hollowmere is not directed at children under 13 (or the applicable age of digital consent in your jurisdiction). Before public store release, the publisher must fill in:

- **Publisher / Controller Name:** `[PENDING HUMAN CHECKPOINT 7]`
- **Support & Privacy Contact Email:** `[PENDING HUMAN CHECKPOINT 7]`
- **Hosted Privacy Policy URL:** `[PENDING HUMAN CHECKPOINT 7]`
