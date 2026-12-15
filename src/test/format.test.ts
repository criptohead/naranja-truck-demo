import { describe, expect, it } from "vitest";
import { estimateLine, formatCOP } from "@/lib/format";

describe("COP formatting", () => {
  it("formats 4000 as $ 4.000", () => {
    expect(formatCOP(4000)).toBe("$ 4.000");
  });
  it("formats 1500000 as $ 1.500.000", () => {
    expect(formatCOP(1500000)).toBe("$ 1.500.000");
  });
});

describe("juice builder preview", () => {
  it("is (size price + vitamins) × quantity", () => {
    // Naranja 14oz (6000) + Vitafer (2000) + Tarrito rojo (1000), ×2
    expect(estimateLine(6000, [2000, 1000], 2)).toBe(18000);
  });
});
