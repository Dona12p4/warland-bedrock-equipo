import { FieldMatchStore } from "../core/FieldMatch.js";
import { sportsWorldState } from "./WorldStateAdapter.js";

export const fieldMatches = new FieldMatchStore(sportsWorldState);
