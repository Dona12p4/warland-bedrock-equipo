import { system, world } from "@minecraft/server";
import { WorldState } from "../core/WorldState.js";

/** One world-backed service for all sports; the core itself stays API-independent. */
export const sportsWorldState = new WorldState(world);
system.runInterval(() => sportsWorldState.retryPending(), 100);
