import { readFileSync, readdirSync } from "node:fs";
const dir = "apps/game/dist/assets";
const source = readdirSync(dir)
  .filter((f) => f.endsWith(".js"))
  .map((f) => readFileSync(`${dir}/${f}`, "utf8"))
  .join("\n");
for (const forbidden of [
  "You are the Story Director of",
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "api.anthropic.com",
  "api.openai.com",
])
  if (source.includes(forbidden))
    throw new Error(`Server-only code in client bundle: ${forbidden}`);
console.log(
  "Client boundary: no prompt constitution, provider endpoints, or secret environment variables in bundle.",
);
