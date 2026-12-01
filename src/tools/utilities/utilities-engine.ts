// Safe recursive-descent mathematical expression evaluator (ZERO eval or new Function)
export function evaluateMathExpression(expr: string, angleUnit: "deg" | "rad" = "deg"): number {
  const input = expr.replace(/\s+/g, "");
  if (!input) throw new Error("Enter an expression.");

  let pos = 0;

  const peek = () => input[pos] ?? "";
  const consume = () => input[pos++] ?? "";

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parsePower();
      if (op === "*") left *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero.");
        left /= right;
      } else {
        if (right === 0) throw new Error("Modulo by zero.");
        left %= right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek() === "^") {
      consume();
      const exp = parsePower(); // Right-associative
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === "+") {
      consume();
      return parseUnary();
    }
    if (peek() === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const toRad = (v: number) => (angleUnit === "deg" ? (v * Math.PI) / 180 : v);

  const parsePrimary = (): number => {
    if (peek() === "(") {
      consume();
      const val = parseExpression();
      if (consume() !== ")") throw new Error("Missing closing parenthesis ')'.");
      return val;
    }

    if (/[0-9.]/.test(peek())) {
      const start = pos;
      while (/[0-9.eE]/.test(peek())) {
        if ((peek() === "e" || peek() === "E") && (input[pos + 1] === "+" || input[pos + 1] === "-")) {
          consume();
        }
        consume();
      }
      const num = Number(input.slice(start, pos));
      if (!Number.isFinite(num)) throw new Error("Invalid number literal.");
      return num;
    }

    if (/[a-zA-Z_]/.test(peek())) {
      const start = pos;
      while (/[a-zA-Z0-9_]/.test(peek())) consume();
      const name = input.slice(start, pos).toLowerCase();

      if (peek() === "(") {
        consume();
        const arg = parseExpression();
        if (consume() !== ")") throw new Error(`Missing ')' after ${name}(...).`);
        switch (name) {
          case "sin":
            return Math.sin(toRad(arg));
          case "cos":
            return Math.cos(toRad(arg));
          case "tan":
            return Math.tan(toRad(arg));
          case "sqrt":
            if (arg < 0) throw new Error("Square root of negative number.");
            return Math.sqrt(arg);
          case "abs":
            return Math.abs(arg);
          case "log":
          case "log10":
            if (arg <= 0) throw new Error("Logarithm argument must be positive.");
            return Math.log10(arg);
          case "ln":
            if (arg <= 0) throw new Error("Natural log argument must be positive.");
            return Math.log(arg);
          case "ceil":
            return Math.ceil(arg);
          case "floor":
            return Math.floor(arg);
          case "round":
            return Math.round(arg);
          default:
            throw new Error(`Unknown function "${name}".`);
        }
      }

      if (name === "pi") return Math.PI;
      if (name === "e") return Math.E;
      throw new Error(`Unknown identifier "${name}".`);
    }

    throw new Error(`Unexpected token "${peek()}" at position ${pos + 1}.`);
  };

  const result = parseExpression();
  if (pos < input.length) {
    throw new Error(`Unexpected trailing character "${peek()}" at position ${pos + 1}.`);
  }
  if (!Number.isFinite(result)) {
    throw new Error("Result exceeds finite number range.");
  }
  return result;
}

export interface UnitCategorySpec {
  id: string;
  label: string;
  units: Array<{ id: string; label: string; toBase: (v: number) => number; fromBase: (v: number) => number }>;
}

const factorUnit = (id: string, label: string, factor: number) => ({
  id,
  label,
  toBase: (v: number) => v * factor,
  fromBase: (v: number) => v / factor,
});

export const UNIT_CATEGORIES: UnitCategorySpec[] = [
  {
    id: "length",
    label: "Length",
    units: [
      factorUnit("m", "Meters (m)", 1),
      factorUnit("km", "Kilometers (km)", 1000),
      factorUnit("cm", "Centimeters (cm)", 0.01),
      factorUnit("mm", "Millimeters (mm)", 0.001),
      factorUnit("mi", "Miles (mi)", 1609.344),
      factorUnit("yd", "Yards (yd)", 0.9144),
      factorUnit("ft", "Feet (ft)", 0.3048),
      factorUnit("in", "Inches (in)", 0.0254),
    ],
  },
  {
    id: "weight",
    label: "Weight / Mass",
    units: [
      factorUnit("kg", "Kilograms (kg)", 1),
      factorUnit("g", "Grams (g)", 0.001),
      factorUnit("mg", "Milligrams (mg)", 1e-6),
      factorUnit("lb", "Pounds (lb)", 0.45359237),
      factorUnit("oz", "Ounces (oz)", 0.028349523125),
      factorUnit("t", "Metric Tonnes (t)", 1000),
    ],
  },
  {
    id: "temperature",
    label: "Temperature",
    units: [
      { id: "c", label: "Celsius (°C)", toBase: (v) => v, fromBase: (v) => v },
      { id: "f", label: "Fahrenheit (°F)", toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      { id: "k", label: "Kelvin (K)", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  {
    id: "area",
    label: "Area",
    units: [
      factorUnit("sqm", "Square Meters (m²)", 1),
      factorUnit("sqkm", "Square Kilometers (km²)", 1e6),
      factorUnit("sqft", "Square Feet (ft²)", 0.09290304),
      factorUnit("acre", "Acres", 4046.8564224),
      factorUnit("ha", "Hectares (ha)", 10000),
    ],
  },
  {
    id: "volume",
    label: "Volume",
    units: [
      factorUnit("l", "Liters (L)", 1),
      factorUnit("ml", "Milliliters (mL)", 0.001),
      factorUnit("gal", "US Gallons", 3.785411784),
      factorUnit("cup", "US Cups", 0.2365882365),
      factorUnit("m3", "Cubic Meters (m³)", 1000),
    ],
  },
  {
    id: "speed",
    label: "Speed",
    units: [
      factorUnit("mps", "Meters/sec (m/s)", 1),
      factorUnit("kmh", "Kilometers/hr (km/h)", 1 / 3.6),
      factorUnit("mph", "Miles/hr (mph)", 0.44704),
      factorUnit("kn", "Knots (kn)", 0.5144444444),
    ],
  },
  {
    id: "time",
    label: "Time",
    units: [
      factorUnit("s", "Seconds (s)", 1),
      factorUnit("min", "Minutes", 60),
      factorUnit("hr", "Hours", 3600),
      factorUnit("day", "Days", 86400),
      factorUnit("wk", "Weeks", 604800),
    ],
  },
  {
    id: "data",
    label: "Digital Storage",
    units: [
      factorUnit("B", "Bytes (B)", 1),
      factorUnit("KB", "Kilobytes (KB · 10³)", 1000),
      factorUnit("MB", "Megabytes (MB · 10⁶)", 1e6),
      factorUnit("GB", "Gigabytes (GB · 10⁹)", 1e9),
      factorUnit("KiB", "Kibibytes (KiB · 2¹⁰)", 1024),
      factorUnit("MiB", "Mebibytes (MiB · 2²⁰)", 1048576),
      factorUnit("GiB", "Gibibytes (GiB · 2³⁰)", 1073741824),
    ],
  },
];

export function calculateDateDifference(startIso: string, endIso: string) {
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${endIso}T00:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    throw new Error("Provide valid dates.");
  }

  const swapped = s > e;
  const from = swapped ? e : s;
  const to = swapped ? s : e;

  let years = to.getUTCFullYear() - from.getUTCFullYear();
  let months = to.getUTCMonth() - from.getUTCMonth();
  let days = to.getUTCDate() - from.getUTCDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 0)).getUTCDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  let weekdays = 0;
  const cursor = new Date(from.getTime());
  for (let i = 0; i < totalDays && i < 40_000; i += 1) {
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) weekdays += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return {
    swapped,
    years,
    months,
    days,
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    remainderDays: totalDays % 7,
    totalHours: totalDays * 24,
    weekdaysEstimate: weekdays,
  };
}

export interface AmortizationRow {
  month: number;
  emi: number;
  principalPaid: number;
  interestPaid: number;
  remainingBalance: number;
}

export function calculateLoanEmi(principal: number, annualRatePct: number, months: number) {
  const p = Math.max(0, principal);
  const n = Math.max(1, Math.round(months));
  const r = Math.max(0, annualRatePct) / 12 / 100;

  let emi = 0;
  if (r === 0) {
    emi = p / n;
  } else {
    const factor = Math.pow(1 + r, n);
    emi = (p * r * factor) / (factor - 1);
  }

  const schedule: AmortizationRow[] = [];
  let balance = p;
  let totalInterest = 0;

  for (let m = 1; m <= n; m += 1) {
    const interestPaid = balance * r;
    const principalPaid = Math.min(balance, emi - interestPaid);
    balance = Math.max(0, balance - principalPaid);
    totalInterest += interestPaid;
    schedule.push({
      month: m,
      emi: principalPaid + interestPaid,
      principalPaid,
      interestPaid,
      remainingBalance: balance,
    });
  }

  return {
    monthlyEmi: emi,
    totalPayment: p + totalInterest,
    totalInterest,
    schedule,
  };
}

export interface CompoundRow {
  year: number;
  balance: number;
  contributed: number;
  interest: number;
}

export function calculateCompoundGrowth(options: {
  principal: number;
  annualRatePct: number;
  years: number;
  monthlyContribution: number;
  compoundingPerYear: 1 | 4 | 12 | 365;
  mode: "compound" | "simple";
}): {
  finalBalance: number;
  totalContributed: number;
  totalInterest: number;
  rows: CompoundRow[];
} {
  const years = Math.max(1, Math.min(80, Math.round(options.years)));
  const r = options.annualRatePct / 100;
  const rows: CompoundRow[] = [];

  if (options.mode === "simple") {
    let contributed = options.principal;
    let totalInterest = 0;
    for (let y = 1; y <= years; y += 1) {
      const yearlyDeposit = options.monthlyContribution * 12;
      contributed += yearlyDeposit;
      totalInterest += options.principal * r + (yearlyDeposit * r * 0.5);
      const balance = contributed + totalInterest;
      rows.push({ year: y, balance, contributed, interest: totalInterest });
    }
    const last = rows[rows.length - 1] ?? { balance: options.principal, contributed: options.principal, interest: 0 };
    return {
      finalBalance: last.balance,
      totalContributed: last.contributed,
      totalInterest: last.interest,
      rows,
    };
  }

  // Monthly simulation with effective monthly rate derived from chosen compounding frequency
  const n = options.compoundingPerYear;
  const effectiveAnnual = Math.pow(1 + r / n, n) - 1;
  const monthlyRate = Math.pow(1 + effectiveAnnual, 1 / 12) - 1;

  let balance = options.principal;
  let contributed = options.principal;

  for (let y = 1; y <= years; y += 1) {
    for (let m = 1; m <= 12; m += 1) {
      balance = balance * (1 + monthlyRate) + options.monthlyContribution;
      contributed += options.monthlyContribution;
    }
    rows.push({
      year: y,
      balance,
      contributed,
      interest: balance - contributed,
    });
  }

  const last = rows[rows.length - 1] ?? { balance, contributed, interest: balance - contributed };
  return {
    finalBalance: last.balance,
    totalContributed: last.contributed,
    totalInterest: last.interest,
    rows,
  };
}

export function calculateBmi(weightKg: number, heightCm: number) {
  if (weightKg <= 0 || heightCm <= 0) {
    throw new Error("Weight and height must be positive numbers.");
  }
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  let category = "Normal weight";
  if (bmi < 18.5) category = "Underweight";
  else if (bmi >= 25 && bmi < 30) category = "Overweight";
  else if (bmi >= 30) category = "Obesity";
  return {
    bmi: Math.round(bmi * 10) / 10,
    category,
  };
}

// Static fallback reference rates vs USD (explicitly labeled offline snapshot)
export const OFFLINE_REFERENCE_RATES_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  INR: 84.4,
  JPY: 152.0,
  CAD: 1.39,
  AUD: 1.52,
  CHF: 0.88,
  SGD: 1.34,
};

export async function fetchFrankfurterRates(base = "USD"): Promise<{
  base: string;
  date: string;
  rates: Record<string, number>;
}> {
  const res = await fetch(`https://api.frankfurter.app/latest?from=${encodeURIComponent(base)}`);
  if (!res.ok) {
    throw new Error(`Exchange rate service returned HTTP ${res.status}.`);
  }
  const data = (await res.json()) as {
    base: string;
    date: string;
    rates: Record<string, number>;
  };
  return {
    base: data.base,
    date: data.date,
    rates: { [data.base]: 1, ...data.rates },
  };
}
