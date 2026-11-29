import type { ContentBundle } from "../../../packages/shared/src/index.ts";
import items from "../../../packages/content/data/items.json";
import recipes from "../../../packages/content/data/recipes.json";
import nodes from "../../../packages/content/data/nodes.json";
import enemies from "../../../packages/content/data/enemies.json";
import structures from "../../../packages/content/data/structures.json";
import npcs from "../../../packages/content/data/npcs.json";
import events from "../../../packages/content/data/events.json";
import thresholds from "../../../packages/content/data/thresholds.json";
import locations from "../../../packages/content/data/locations.json";
export const content = {
  items,
  recipes,
  nodes,
  enemies,
  structures,
  npcs,
  events,
  thresholds,
  locations,
} as ContentBundle;
