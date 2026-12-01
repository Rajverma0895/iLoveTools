"use client";

import * as React from "react";
import { Download, RefreshCw } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  calculateBmi,
  calculateCompoundGrowth,
  calculateDateDifference,
  calculateLoanEmi,
  evaluateMathExpression,
  fetchFrankfurterRates,
  OFFLINE_REFERENCE_RATES_USD,
  UNIT_CATEGORIES,
} from "@/tools/utilities/utilities-engine";
import { serializeTableToCsv } from "@/tools/data/data-engine";
import { downloadText } from "@/lib/processing/file-io";
import { formatNumber } from "@/lib/utils/format";
import type { ToolWorkspaceProps } from "@/types/tools";

export default function UtilitiesWorkspace({ tool }: ToolWorkspaceProps) {
  // Scientific Calculator
  const [expr, setExpr] = React.useState("sqrt(144) + 2^5");
  const [angleUnit, setAngleUnit] = React.useState<"deg" | "rad">("deg");
  const [tape, setTape] = React.useState<Array<{ expr: string; result: string }>>([]);

  // Percentage
  const [pctA, setPctA] = React.useState(15);
  const [pctB, setPctB] = React.useState(240);
  const [chgOld, setChgOld] = React.useState(120);
  const [chgNew, setChgNew] = React.useState(150);

  // Units
  const [unitCatId, setUnitCatId] = React.useState("length");
  const [unitFromId, setUnitFromId] = React.useState("m");
  const [unitToId, setUnitToId] = React.useState("ft");
  const [unitVal, setUnitVal] = React.useState(10);

  // Date & Age
  const [dateStart, setDateStart] = React.useState("1995-05-15");
  const [dateEnd, setDateEnd] = React.useState("2026-11-30");

  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        setDateEnd(new Date().toISOString().slice(0, 10));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Loan / EMI
  const [loanPrincipal, setLoanPrincipal] = React.useState(500000);
  const [loanRate, setLoanRate] = React.useState(8.5);
  const [loanMonths, setLoanMonths] = React.useState(60);
  const [loanCurrency, setLoanCurrency] = React.useState("INR");

  // Compound Interest
  const [ciPrincipal, setCiPrincipal] = React.useState(10000);
  const [ciRate, setCiRate] = React.useState(8);
  const [ciYears, setCiYears] = React.useState(20);
  const [ciMonthly, setCiMonthly] = React.useState(200);
  const [ciFreq, setCiFreq] = React.useState<1 | 4 | 12 | 365>(12);
  const [ciMode, setCiMode] = React.useState<"compound" | "simple">("compound");

  // Currency & BMI
  const [cbTab, setCbTab] = React.useState<"currency" | "bmi">("currency");
  const [curAmount, setCurAmount] = React.useState(100);
  const [curFrom, setCurFrom] = React.useState("USD");
  const [curTo, setCurTo] = React.useState("INR");
  const [ratesMap, setRatesMap] = React.useState<Record<string, number>>(OFFLINE_REFERENCE_RATES_USD);
  const [ratesSource, setRatesSource] = React.useState("Offline Reference Snapshot (USD base)");
  const [ratesLoading, setRatesLoading] = React.useState(false);
  const [ratesErr, setRatesErr] = React.useState("");

  const [bmiSystem, setBmiSystem] = React.useState<"metric" | "imperial">("metric");
  const [weightVal, setWeightVal] = React.useState(70);
  const [heightVal, setHeightVal] = React.useState(175);

  if (tool.id === "scientific-calculator") {
    let liveOutput = "";
    let liveErr = "";
    try {
      const val = evaluateMathExpression(expr, angleUnit);
      liveOutput = String(Math.round(val * 1e12) / 1e12);
    } catch (e) {
      liveErr = e instanceof Error ? e.message : "Syntax error";
    }

    const commitToTape = () => {
      if (!liveErr && liveOutput) {
        setTape((prev) => [{ expr, result: liveOutput }, ...prev.slice(0, 14)]);
      }
    };

    const keys = [
      "(", ")", "^", "sqrt(",
      "7", "8", "9", "/",
      "4", "5", "6", "*",
      "1", "2", "3", "-",
      "0", ".", "pi", "+",
      "sin(", "cos(", "tan(", "ln(",
    ];

    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <h2 className="text-sm font-semibold">Expression Calculator (Safe Parser)</h2>
            <Button size="sm" variant="subtle" onClick={() => setAngleUnit((u) => (u === "deg" ? "rad" : "deg"))}>
              Angle: {angleUnit.toUpperCase()}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              aria-label="Mathematical expression"
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitToTape();
              }}
              className="min-h-12 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 font-mono text-lg"
            />
            <div className="flex items-center justify-between rounded bg-[var(--bg-subtle)] px-4 py-3">
              <span className="text-xs text-[var(--text-muted)]">Result</span>
              {liveErr ? (
                <span role="alert" className="font-mono text-xs text-[var(--danger)]">{liveErr}</span>
              ) : (
                <span className="font-mono text-2xl font-semibold text-[var(--accent-text)]">{liveOutput}</span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {keys.map((k) => (
                <Button key={k} variant="secondary" size="md" className="font-mono" onClick={() => setExpr((e) => `${e}${k}`)}>
                  {k}
                </Button>
              ))}
              <Button variant="ghost" onClick={() => setExpr("")}>Clear</Button>
              <Button variant="primary" className="col-span-3" onClick={commitToTape}>Save to Tape (=)</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader><h2 className="text-sm font-semibold">History Tape</h2></CardHeader>
          <CardContent>
            {tape.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Press Enter or Save to keep expressions here.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] font-mono text-xs">
                {tape.map((item, idx) => (
                  <li key={idx} className="flex items-center justify-between py-2">
                    <button type="button" onClick={() => setExpr(item.expr)} className="truncate text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                      {item.expr}
                    </button>
                    <span className="font-semibold text-[var(--accent-text)]">= {item.result}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "percentage-calculator") {
    const xPctOfY = (pctA / 100) * pctB;
    const xIsPctOfY = pctB !== 0 ? (pctA / pctB) * 100 : 0;
    const pctChange = chgOld !== 0 ? ((chgNew - chgOld) / Math.abs(chgOld)) * 100 : 0;
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Percentage &amp; Ratio</h2></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pct-a" className="block text-xs text-[var(--text-secondary)]">Value A</label>
                <input id="pct-a" type="number" value={pctA} onChange={(e) => setPctA(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
              <div>
                <label htmlFor="pct-b" className="block text-xs text-[var(--text-secondary)]">Value B</label>
                <input id="pct-b" type="number" value={pctB} onChange={(e) => setPctB(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
            </div>
            <div className="space-y-2 rounded bg-[var(--bg-subtle)] p-3 text-sm">
              <div>{pctA}% of {pctB} = <strong className="font-mono">{formatNumber(xPctOfY, "en-US", 4)}</strong></div>
              <div>{pctA} is <strong className="font-mono">{formatNumber(xIsPctOfY, "en-US", 4)}%</strong> of {pctB}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Percentage Increase / Decrease</h2></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="chg-old" className="block text-xs text-[var(--text-secondary)]">Original Value</label>
                <input id="chg-old" type="number" value={chgOld} onChange={(e) => setChgOld(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
              <div>
                <label htmlFor="chg-new" className="block text-xs text-[var(--text-secondary)]">New Value</label>
                <input id="chg-new" type="number" value={chgNew} onChange={(e) => setChgNew(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
            </div>
            <div className="rounded bg-[var(--bg-subtle)] p-3 text-sm">
              Change: <strong className="font-mono">{pctChange >= 0 ? "+" : ""}{formatNumber(pctChange, "en-US", 2)}%</strong>
              <span className="ml-2 text-xs text-[var(--text-secondary)]">({formatNumber(chgNew - chgOld)})</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "unit-converter") {
    const spec = UNIT_CATEGORIES.find((c) => c.id === unitCatId) ?? UNIT_CATEGORIES[0]!;
    const fromU = spec.units.find((u) => u.id === unitFromId) ?? spec.units[0]!;
    const toU = spec.units.find((u) => u.id === unitToId) ?? spec.units[1] ?? spec.units[0]!;
    const baseVal = fromU.toBase(unitVal);
    const converted = toU.fromBase(baseVal);

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {UNIT_CATEGORIES.map((cat) => (
            <Button
              key={cat.id}
              size="sm"
              variant={cat.id === unitCatId ? "primary" : "secondary"}
              onClick={() => {
                setUnitCatId(cat.id);
                setUnitFromId(cat.units[0]?.id ?? "");
                setUnitToId(cat.units[1]?.id ?? cat.units[0]?.id ?? "");
              }}
            >
              {cat.label}
            </Button>
          ))}
        </div>

        <Card>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-3">
            <div>
              <label htmlFor="unit-in-val" className="block text-xs text-[var(--text-secondary)]">Value</label>
              <input id="unit-in-val" type="number" value={unitVal} onChange={(e) => setUnitVal(Number(e.target.value))} className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 font-mono" />
            </div>
            <div>
              <label htmlFor="unit-from" className="block text-xs text-[var(--text-secondary)]">From</label>
              <select id="unit-from" value={fromU.id} onChange={(e) => setUnitFromId(e.target.value)} className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                {spec.units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="unit-to" className="block text-xs text-[var(--text-secondary)]">To</label>
              <select id="unit-to" value={toU.id} onChange={(e) => setUnitToId(e.target.value)} className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                {spec.units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
              </select>
            </div>
          </CardContent>
        </Card>

        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="text-xs text-[var(--text-muted)]">Converted Output</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[var(--accent-text)]">
            {formatNumber(converted, "en-US", 6)} {toU.label}
          </div>
        </div>
      </div>
    );
  }

  if (tool.id === "date-age-calculator") {
    let diff = null;
    let err = "";
    try {
      diff = calculateDateDifference(dateStart, dateEnd);
    } catch (e) {
      err = e instanceof Error ? e.message : "Invalid date";
    }
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="date-start" className="block text-xs text-[var(--text-secondary)]">Start / Birth Date</label>
            <input id="date-start" type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="date-end" className="block text-xs text-[var(--text-secondary)]">End / Target Date</label>
            <input id="date-end" type="date" value={dateEnd} onChange={(e) => setDateEnd(e.target.value)} className="mt-1 min-h-10 w-full rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm" />
          </div>
        </div>
        {err ? <p role="alert" className="text-xs text-[var(--danger)]">{err}</p> : null}
        {diff ? (
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Exact Breakdown</div>
              <div className="mt-1 font-mono text-lg font-semibold">
                {diff.years}y {diff.months}m {diff.days}d
              </div>
            </div>
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Total Days</div>
              <div className="mt-1 font-mono text-lg font-semibold">{diff.totalDays.toLocaleString()}</div>
            </div>
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Total Weeks</div>
              <div className="mt-1 font-mono text-lg font-semibold">{diff.totalWeeks}w {diff.remainderDays}d</div>
            </div>
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="text-xs text-[var(--text-muted)]">Weekdays (Mon–Fri)</div>
              <div className="mt-1 font-mono text-lg font-semibold">{diff.weekdaysEstimate.toLocaleString()}</div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  if (tool.id === "loan-emi-calculator") {
    const loan = calculateLoanEmi(loanPrincipal, loanRate, loanMonths);
    const fmt = (n: number) =>
      new Intl.NumberFormat(loanCurrency === "INR" ? "en-IN" : "en-US", {
        style: "currency",
        currency: loanCurrency,
        maximumFractionDigits: 2,
      }).format(n);

    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-4">
            <div>
              <label htmlFor="emi-p" className="block text-xs text-[var(--text-secondary)]">Principal</label>
              <input id="emi-p" type="number" min={0} value={loanPrincipal} onChange={(e) => setLoanPrincipal(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
            </div>
            <div>
              <label htmlFor="emi-r" className="block text-xs text-[var(--text-secondary)]">Annual Rate %</label>
              <input id="emi-r" type="number" min={0} step={0.1} value={loanRate} onChange={(e) => setLoanRate(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
            </div>
            <div>
              <label htmlFor="emi-m" className="block text-xs text-[var(--text-secondary)]">Months</label>
              <input id="emi-m" type="number" min={1} max={480} value={loanMonths} onChange={(e) => setLoanMonths(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
            </div>
            <div>
              <label htmlFor="emi-c" className="block text-xs text-[var(--text-secondary)]">Currency</label>
              <select id="emi-c" value={loanCurrency} onChange={(e) => setLoanCurrency(e.target.value)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm">
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Monthly EMI</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[var(--accent-text)]">{fmt(loan.monthlyEmi)}</div>
          </div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Total Interest</div>
            <div className="mt-1 font-mono text-xl font-semibold">{fmt(loan.totalInterest)}</div>
          </div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Total Payable</div>
            <div className="mt-1 font-mono text-xl font-semibold">{fmt(loan.totalPayment)}</div>
          </div>
        </div>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Amortization Schedule</h2>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                downloadText(
                  serializeTableToCsv(
                    ["month", "emi", "principalPaid", "interestPaid", "remainingBalance"],
                    loan.schedule.map((r) => ({ ...r })),
                  ),
                  "loan-schedule.csv",
                  "text/csv",
                )
              }
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
          </CardHeader>
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[var(--bg-subtle)]">
                <tr>
                  <th scope="col" className="px-3 py-2">Month</th>
                  <th scope="col" className="px-3 py-2">Payment</th>
                  <th scope="col" className="px-3 py-2">Principal</th>
                  <th scope="col" className="px-3 py-2">Interest</th>
                  <th scope="col" className="px-3 py-2">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                {loan.schedule.map((r) => (
                  <tr key={r.month}>
                    <td className="px-3 py-1.5">{r.month}</td>
                    <td className="px-3 py-1.5">{fmt(r.emi)}</td>
                    <td className="px-3 py-1.5">{fmt(r.principalPaid)}</td>
                    <td className="px-3 py-1.5">{fmt(r.interestPaid)}</td>
                    <td className="px-3 py-1.5">{fmt(r.remainingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    );
  }

  if (tool.id === "compound-interest-calculator") {
    const growth = calculateCompoundGrowth({
      principal: ciPrincipal,
      annualRatePct: ciRate,
      years: ciYears,
      monthlyContribution: ciMonthly,
      compoundingPerYear: ciFreq,
      mode: ciMode,
    });
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label htmlFor="ci-p" className="block text-xs text-[var(--text-secondary)]">Principal</label>
              <input id="ci-p" type="number" value={ciPrincipal} onChange={(e) => setCiPrincipal(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" />
            </div>
            <div>
              <label htmlFor="ci-r" className="block text-xs text-[var(--text-secondary)]">Rate (% / yr)</label>
              <input id="ci-r" type="number" step={0.1} value={ciRate} onChange={(e) => setCiRate(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" />
            </div>
            <div>
              <label htmlFor="ci-y" className="block text-xs text-[var(--text-secondary)]">Years</label>
              <input id="ci-y" type="number" min={1} max={60} value={ciYears} onChange={(e) => setCiYears(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" />
            </div>
            <div>
              <label htmlFor="ci-m" className="block text-xs text-[var(--text-secondary)]">Monthly Deposit</label>
              <input id="ci-m" type="number" min={0} value={ciMonthly} onChange={(e) => setCiMonthly(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" />
            </div>
            <div>
              <label htmlFor="ci-mode" className="block text-xs text-[var(--text-secondary)]">Type</label>
              <select id="ci-mode" value={ciMode} onChange={(e) => setCiMode(e.target.value as typeof ciMode)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs">
                <option value="compound">Compound</option>
                <option value="simple">Simple</option>
              </select>
            </div>
            <div>
              <label htmlFor="ci-f" className="block text-xs text-[var(--text-secondary)]">Compounding</label>
              <select id="ci-f" disabled={ciMode === "simple"} value={ciFreq} onChange={(e) => setCiFreq(Number(e.target.value) as 1 | 4 | 12 | 365)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs">
                <option value={1}>Yearly</option>
                <option value={4}>Quarterly</option>
                <option value={12}>Monthly</option>
                <option value={365}>Daily</option>
              </select>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Final Balance</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[var(--accent-text)]">{formatNumber(growth.finalBalance)}</div>
          </div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Total Contributed</div>
            <div className="mt-1 font-mono text-xl font-semibold">{formatNumber(growth.totalContributed)}</div>
          </div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">Interest Earned</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[var(--success)]">{formatNumber(growth.totalInterest)}</div>
          </div>
        </div>

        <Card>
          <CardContent className="h-64 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growth.rows}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="year" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="balance" name="Total Balance" stroke="#1D4ED8" fill="#1D4ED8" fillOpacity={0.2} />
                <Area type="monotone" dataKey="contributed" name="Contributed" stroke="#15803D" fill="#15803D" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Currency & BMI Calculator
  const fromRate = ratesMap[curFrom] ?? 1;
  const toRate = ratesMap[curTo] ?? 1;
  const convertedCurrency = (curAmount / fromRate) * toRate;

  let bmiOut: { bmi: number; category: string } | null = null;
  try {
    const kg = bmiSystem === "metric" ? weightVal : weightVal * 0.45359237;
    const cm = bmiSystem === "metric" ? heightVal : heightVal * 2.54;
    bmiOut = calculateBmi(kg, cm);
  } catch {
    bmiOut = null;
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button size="sm" variant={cbTab === "currency" ? "primary" : "secondary"} onClick={() => setCbTab("currency")}>Currency Converter</Button>
        <Button size="sm" variant={cbTab === "bmi" ? "primary" : "secondary"} onClick={() => setCbTab("bmi")}>BMI Calculator</Button>
      </div>

      {cbTab === "currency" ? (
        <Card>
          <CardHeader>
            <div>
              <h2 className="text-sm font-semibold">Currency Converter</h2>
              <p className="text-xs text-[var(--text-muted)]">Source: {ratesSource}</p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={ratesLoading}
              onClick={async () => {
                setRatesLoading(true);
                setRatesErr("");
                try {
                  const res = await fetchFrankfurterRates("USD");
                  setRatesMap(res.rates);
                  setRatesSource(`European Central Bank via Frankfurter (${res.date})`);
                } catch (e) {
                  setRatesErr(e instanceof Error ? e.message : "Could not fetch live rates.");
                } finally {
                  setRatesLoading(false);
                }
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${ratesLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>Fetch Live ECB Rates</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {ratesErr ? <p role="alert" className="text-xs text-[var(--danger)]">{ratesErr}</p> : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <input aria-label="Amount" type="number" min={0} value={curAmount} onChange={(e) => setCurAmount(Number(e.target.value))} className="min-h-10 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 font-mono" />
              <select aria-label="From currency" value={curFrom} onChange={(e) => setCurFrom(e.target.value)} className="min-h-10 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                {Object.keys(ratesMap).sort().map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select aria-label="To currency" value={curTo} onChange={(e) => setCurTo(e.target.value)} className="min-h-10 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm">
                {Object.keys(ratesMap).sort().map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="rounded bg-[var(--bg-subtle)] p-4 font-mono text-xl font-semibold text-[var(--accent-text)]">
              {formatNumber(curAmount)} {curFrom} = {formatNumber(convertedCurrency)} {curTo}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Body Mass Index (BMI)</h2>
            <div className="flex gap-2">
              <Button size="sm" variant={bmiSystem === "metric" ? "primary" : "secondary"} onClick={() => setBmiSystem("metric")}>Metric (kg/cm)</Button>
              <Button size="sm" variant={bmiSystem === "imperial" ? "primary" : "secondary"} onClick={() => setBmiSystem("imperial")}>Imperial (lb/in)</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bmi-w" className="block text-xs text-[var(--text-secondary)]">
                  Weight ({bmiSystem === "metric" ? "kg" : "lb"})
                </label>
                <input id="bmi-w" type="number" min={1} value={weightVal} onChange={(e) => setWeightVal(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
              <div>
                <label htmlFor="bmi-h" className="block text-xs text-[var(--text-secondary)]">
                  Height ({bmiSystem === "metric" ? "cm" : "inches"})
                </label>
                <input id="bmi-h" type="number" min={1} value={heightVal} onChange={(e) => setHeightVal(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
            </div>
            {bmiOut ? (
              <div className="flex items-center justify-between rounded bg-[var(--bg-subtle)] p-4">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">BMI Score</div>
                  <div className="font-mono text-2xl font-semibold">{bmiOut.bmi}</div>
                </div>
                <Badge tone="accent">{bmiOut.category}</Badge>
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
