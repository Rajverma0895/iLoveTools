export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface InvoiceCalculationInput {
  items: InvoiceLineItem[];
  discountValue: number;
  discountType: "percent" | "amount";
  taxRatePct: number;
  shippingAmount: number;
}

export function formatCurrencyAmount(amount: number, currency: string): string {
  const locale = currency === "INR" ? "en-IN" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function calculateInvoiceTotals(input: InvoiceCalculationInput) {
  const subtotal = input.items.reduce(
    (sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.unitPrice),
    0,
  );
  const rawDiscount =
    input.discountType === "percent"
      ? subtotal * (Math.max(0, Math.min(100, input.discountValue)) / 100)
      : Math.max(0, input.discountValue);
  const discountAmount = Math.min(subtotal, rawDiscount);
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxableAmount * (Math.max(0, input.taxRatePct) / 100);
  const shipping = Math.max(0, input.shippingAmount);
  const total = taxableAmount + taxAmount + shipping;

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    shipping,
    total,
  };
}

export function calculateProfitMarginMarkup(cost: number, sellingPrice: number) {
  const grossProfit = sellingPrice - cost;
  const marginPct = sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0;
  const markupPct = cost > 0 ? (grossProfit / cost) * 100 : 0;
  return { grossProfit, marginPct, markupPct };
}

export function solvePriceFromMargin(cost: number, targetMarginPct: number) {
  if (targetMarginPct >= 100) {
    throw new Error("Target margin must be below 100%.");
  }
  const price = cost / (1 - targetMarginPct / 100);
  return calculateProfitMarginMarkup(cost, price);
}

export function calculateGst(options: {
  amount: number;
  gstRatePct: number;
  discountPct: number;
  mode: "exclusive" | "inclusive";
}) {
  const grossInput = Math.max(0, options.amount);
  const discountFactor = 1 - Math.max(0, Math.min(100, options.discountPct)) / 100;
  const discountedInput = grossInput * discountFactor;
  const rate = Math.max(0, options.gstRatePct) / 100;

  let baseAmount = 0;
  let taxAmount = 0;
  let totalAmount = 0;

  if (options.mode === "exclusive") {
    baseAmount = discountedInput;
    taxAmount = baseAmount * rate;
    totalAmount = baseAmount + taxAmount;
  } else {
    totalAmount = discountedInput;
    baseAmount = totalAmount / (1 + rate);
    taxAmount = totalAmount - baseAmount;
  }

  return {
    discountSaved: grossInput - discountedInput,
    baseAmount,
    taxAmount,
    cgst: taxAmount / 2,
    sgst: taxAmount / 2,
    igst: taxAmount,
    totalAmount,
  };
}

export function calculateBreakEven(fixedCosts: number, variableCostPerUnit: number, pricePerUnit: number) {
  const contributionMargin = pricePerUnit - variableCostPerUnit;
  if (contributionMargin <= 0) {
    return {
      reachable: false,
      contributionMargin,
      breakEvenUnits: Infinity,
      breakEvenRevenue: Infinity,
    };
  }
  const breakEvenUnits = Math.ceil(fixedCosts / contributionMargin);
  return {
    reachable: true,
    contributionMargin,
    breakEvenUnits,
    breakEvenRevenue: breakEvenUnits * pricePerUnit,
  };
}

export function calculateRoiAndCagr(initialInvestment: number, finalValue: number, years: number) {
  if (initialInvestment <= 0) throw new Error("Initial investment must be greater than 0.");
  if (years <= 0) throw new Error("Duration in years must be greater than 0.");
  const netGain = finalValue - initialInvestment;
  const roiPct = (netGain / initialInvestment) * 100;
  const cagrPct =
    finalValue > 0 ? (Math.pow(finalValue / initialInvestment, 1 / years) - 1) * 100 : -100;
  return { netGain, roiPct, cagrPct };
}

export interface DepreciationYearRow {
  year: number;
  openingValue: number;
  depreciation: number;
  accumulated: number;
  closingValue: number;
}

export function calculateDepreciationSchedule(
  assetCost: number,
  salvageValue: number,
  usefulLifeYears: number,
  method: "straight-line" | "double-declining",
): DepreciationYearRow[] {
  const cost = Math.max(0, assetCost);
  const salvage = Math.max(0, Math.min(cost, salvageValue));
  const life = Math.max(1, Math.min(50, Math.round(usefulLifeYears)));
  const rows: DepreciationYearRow[] = [];
  let bookValue = cost;
  let accumulated = 0;

  if (method === "straight-line") {
    const annual = (cost - salvage) / life;
    for (let y = 1; y <= life; y += 1) {
      const dep = y === life ? Math.max(0, bookValue - salvage) : annual;
      accumulated += dep;
      const closing = Math.max(salvage, bookValue - dep);
      rows.push({
        year: y,
        openingValue: bookValue,
        depreciation: dep,
        accumulated,
        closingValue: closing,
      });
      bookValue = closing;
    }
    return rows;
  }

  const rate = 2 / life;
  for (let y = 1; y <= life; y += 1) {
    let dep = bookValue * rate;
    if (bookValue - dep < salvage || y === life) {
      dep = Math.max(0, bookValue - salvage);
    }
    accumulated += dep;
    const closing = Math.max(salvage, bookValue - dep);
    rows.push({
      year: y,
      openingValue: bookValue,
      depreciation: dep,
      accumulated,
      closingValue: closing,
    });
    bookValue = closing;
  }
  return rows;
}
