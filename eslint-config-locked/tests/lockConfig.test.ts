import { describe, expect, it } from "vitest";

import { lockConfig } from "../src";

describe("lockConfig", () => {
  it("refuses comments that switch rules off", () => {
    const [entry] = lockConfig([{ rules: { eqeqeq: "error" } }]);

    expect(entry?.linterOptions?.noInlineConfig).toBe(true);
    expect(() => Object.assign(entry ?? {}, { rules: {} })).toThrow();
  });

  it.each([["warn"], [1], [["warn", "always"]]] as const)(
    "refuses the severity %s",
    (severity) => {
      expect(() =>
        lockConfig([{ rules: { eqeqeq: severity as "warn" } }])
      ).toThrow("eqeqeq is a warning");
    }
  );

  it("keeps an ignores-only entry global", () => {
    expect(lockConfig([{ ignores: ["dist"] }])).toEqual([
      { ignores: ["dist"] }
    ]);
  });
});
