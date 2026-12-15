import { describe, expect, it } from "vitest";
import { calculateQuotationTotals } from "./quotation.calculation";

describe("quotation totals", () => {
  it("calculates subtotal and tax using integer paise", () => {
    expect(calculateQuotationTotals([
      { quantity: 2, unitPricePaise: 12550 },
      { quantity: 1, unitPricePaise: 5000 },
    ], 1800)).toEqual({
      lineTotals: [25100, 5000],
      subtotalPaise: 30100,
      taxPaise: 5418,
      totalPaise: 35518,
    });
  });

  it("supports zero tax without floating point currency", () => {
    expect(calculateQuotationTotals([{ quantity: 3, unitPricePaise: 1 }], 0).totalPaise).toBe(3);
  });

  it("rejects invalid quantities, prices and tax rates", () => {
    expect(() => calculateQuotationTotals([{ quantity: 0, unitPricePaise: 100 }], 0)).toThrow();
    expect(() => calculateQuotationTotals([{ quantity: 1, unitPricePaise: -1 }], 0)).toThrow();
    expect(() => calculateQuotationTotals([{ quantity: 1, unitPricePaise: 100 }], 10001)).toThrow();
  });

  it("rejects totals that exceed safe integer precision", () => {
    expect(() => calculateQuotationTotals([{ quantity: 10000, unitPricePaise: Number.MAX_SAFE_INTEGER }], 0)).toThrow();
  });
});
