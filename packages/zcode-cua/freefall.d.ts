import type { FreefallPolicy, FreefallSnapshot } from "./broker.js";
export declare function freefallAdmin(directory: string): {
  getFreefall(): Promise<FreefallSnapshot>;
  updateFreefall(policy: FreefallPolicy): Promise<FreefallSnapshot>;
  clearFreefall(throughId: number): Promise<FreefallSnapshot>;
};
