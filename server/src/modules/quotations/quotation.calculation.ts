export type QuotationLineInput = {
  quantity: number;
  unitPricePaise: number;
};

export function calculateQuotationTotals(items: QuotationLineInput[], taxRateBps: number) {
  if (!items.length) throw new Error("A quotation must contain at least one item");
  if (!Number.isSafeInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10000) {
    throw new Error("Tax rate must be between 0 and 10,000 basis points");
  }

  const lineTotals = items.map(({ quantity, unitPricePaise }) => {
    if (!Number.isSafeInteger(quantity) || quantity < 1 ||
      !Number.isSafeInteger(unitPricePaise) || unitPricePaise < 0) {
      throw new Error("Quantity and unit price must be valid whole numbers");
    }
    const lineTotalPaise = quantity * unitPricePaise;
    if (!Number.isSafeInteger(lineTotalPaise)) throw new Error("Quotation line total is too large");
    return lineTotalPaise;
  });

  const subtotalPaise = lineTotals.reduce((sum, value) => sum + value, 0);
  if (!Number.isSafeInteger(subtotalPaise)) throw new Error("Quotation subtotal is too large");
  const taxPaise = Math.round(subtotalPaise * taxRateBps / 10000);
  const totalPaise = subtotalPaise + taxPaise;
  if (!Number.isSafeInteger(totalPaise)) throw new Error("Quotation total is too large");
  return { lineTotals, subtotalPaise, taxPaise, totalPaise };
}
