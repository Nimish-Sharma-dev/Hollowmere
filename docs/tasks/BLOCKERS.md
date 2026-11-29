# M2/M4 external acceptance items

T026's live-model acceptance has not been run. No authenticated Supabase session/owned run, provider configuration with current pricing, or chosen live-evaluation spending limit was supplied for this task. The offline path, mock proxy integration and capped opt-in CLI are implemented and tested. Run `pnpm eval:m4 --live --max-usd <chosen limit up to 1>` with server-side provider variables and explicit token prices to produce a separate live report.

The supplied M3 Supabase deployment and database/RLS acceptance are also still external, as its original handoff states. This does not block the complete local M2 client or offline M4 onboarding.
