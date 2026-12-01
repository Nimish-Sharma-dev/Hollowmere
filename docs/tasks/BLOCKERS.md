# M2/M4 external acceptance items



T026's live-model acceptance has not been run. No authenticated Supabase session/owned run, provider configuration with current pricing, or chosen live-evaluation spending limit was supplied for this task. The offline path, mock proxy integration and capped opt-in CLI are implemented and tested. Run `pnpm eval:m4 --live --max-usd <chosen limit up to 1>` with server-side provider variables and explicit token prices to produce a separate live report.



The supplied M3 Supabase deployment and database/RLS acceptance are also still external, as its original handoff states. This does not block the complete local M2 client or offline M4 onboarding.



## M5–M6 acceptance



Local checks use deterministic dialogue, daily conditions, endings and legends. The authenticated P3/P4 provider path requires the host's owned run and user token. A disposable PostgreSQL 16 instance accepted the schema and legend migration. The local checks covered rejection of another owner, run completion, duplicate submissions and restricted RPC privileges. Shared Supabase daily conditions and legend storage still need a deployed project with its migrations and an authenticated test player for live acceptance.



Checkpoints 2 and 8 need human art review. Run the browser suite to generate desktop and mobile village and night screenshots in `artifacts/`. Compare the forest edge, roof contrast, villager silhouettes and HUD legibility with the supplied visual reference.

## M7 acceptance

- **T036 on-device APK install & boot**: `pnpm android:apk` builds `android/app/build/outputs/apk/debug/app-debug.apk` cleanly against Android SDK Platform 37, and PWA offline precaching is tested via `apps/game/dist/sw.js` and Playwright. No physical Android device (`adb devices` empty) or AVD system image (`emulator.exe -list-avds` empty) was present on the build host, so live emulator/device boot and APK save-resume could not be executed offline here.
- **T038 external sign-offs**: Store listing, icons, screenshots, privacy policy draft and release checklist are complete in `docs/release/`, while publisher identity/legal contact (`PRIVACY_POLICY.md`), release signing keystore, live Supabase project/LLM secrets, and human Checkpoints 1–8 remain external human decisions.
