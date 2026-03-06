import { describe, it, expect } from "vitest";
import {
  personalityPool,
  selectPersonalities,
} from "../../src/players/personalities.js";

describe("personalityPool", () => {
  it("has 7 personalities", () => {
    expect(personalityPool).toHaveLength(7);
  });

  it("each personality has name, description, traits", () => {
    for (const p of personalityPool) {
      expect(p.name).toBeTruthy();
      expect(p.description).toBeTruthy();
      expect(p.traits).toBeTruthy();
    }
  });
});

describe("selectPersonalities", () => {
  it("returns requested count", () => {
    expect(selectPersonalities(2)).toHaveLength(2);
    expect(selectPersonalities(5)).toHaveLength(5);
    expect(selectPersonalities(7)).toHaveLength(7);
  });

  it("returns first N from pool", () => {
    const selected = selectPersonalities(3);
    expect(selected[0].name).toBe("Nova");
    expect(selected[1].name).toBe("Sable");
    expect(selected[2].name).toBe("Rook");
  });
});
