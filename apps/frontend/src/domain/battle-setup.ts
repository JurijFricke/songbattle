import type { BattleSource, BracketSize } from "@songbattle/contracts";

export interface BattleSetup {
  songCount: BracketSize;
  source: BattleSource;
}
