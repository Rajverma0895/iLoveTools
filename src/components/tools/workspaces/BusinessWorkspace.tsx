"use client";

import * as React from "react";
import { Download, Plus, Printer, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  calculateBreakEven,
  calculateDepreciationSchedule,
  calculateGst,
  calculateInvoiceTotals,
  calculateProfitMarginMarkup,
  calculateRoiAndCagr,
  formatCurrencyAmount,
  solvePriceFromMargin,
  type InvoiceLineItem,
} from "@/tools/business/business-engine";
import { serializeTableToCsv } from "@/tools/data/data-engine";
import { downloadText } from "@/lib/processing/file-io";
import { formatNumber } from "@/lib/utils/format";
import type { ToolWorkspaceProps } from "@/types/tools";

export default function BusinessWorkspace({ tool }: ToolWorkspaceProps) {
  // Invoice state
  const [docType, setDocType] = React.useState<"Invoice" | "Receipt" | "Quotation">("Invoice");
  const [currency, setCurrency] = React.useState("INR");
  const [invNumber, setInvNumber] = React.useState("INV-2026-001");
  const [invDate, setInvDate] = React.useState("2026-11-30");
  const [dueDate, setDueDate] = React.useState("");

  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        setInvDate(new Date().toISOString().slice(0, 10));
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [fromOrg, setFromOrg] = React.useState("Acme Studio Pvt. Ltd.\nBengaluru, India");
  const [billTo, setBillTo] = React.useState("Client Name\nAddress / GSTIN");
  const [items, setItems] = React.useState<InvoiceLineItem[]>([
    { id: "1", description: "Design & Prototyping", quantity: 1, unitPrice: 25000 },
    { id: "2", description: "Frontend Implementation", quantity: 2, unitPrice: 18000 },
  ]);
  const [discountVal, setDiscountVal] = React.useState(0);
  const [discountType, setDiscountType] = React.useState<"percent" | "amount">("percent");
  const [taxRatePct, setTaxRatePct] = React.useState(18);
  const [shipping, setShipping] = React.useState(0);
  const [notes, setNotes] = React.useState("Thank you for your business.");

  // Profit / Margin / Markup
  const [costPrice, setCostPrice] = React.useState(600);
  const [sellPrice, setSellPrice] = React.useState(1000);
  const [targetMargin, setTargetMargin] = React.useState(40);

  // GST
  const [gstAmount, setGstAmount] = React.useState(10000);
  const [gstRate, setGstRate] = React.useState(18);
  const [gstDiscount, setGstDiscount] = React.useState(0);
  const [gstMode, setGstMode] = React.useState<"exclusive" | "inclusive">("exclusive");

  // Break-Even / ROI / CAGR
  const [fixedCost, setFixedCost] = React.useState(50000);
  const [varCost, setVarCost] = React.useState(150);
  const [unitPrice, setUnitPrice] = React.useState(400);
  const [roiInitial, setRoiInitial] = React.useState(100000);
  const [roiFinal, setRoiFinal] = React.useState(165000);
  const [roiYears, setRoiYears] = React.useState(3);

  // Salary & Commission
  const [salAmount, setSalAmount] = React.useState(60000);
  const [salPeriod, setSalPeriod] = React.useState<"hourly" | "monthly" | "annual">("annual");
  const [hoursPerWeek, setHoursPerWeek] = React.useState(40);
  const [salesVolume, setSalesVolume] = React.useState(200000);
  const [commRate, setCommRate] = React.useState(5);

  // Depreciation & Cash Flow
  const [depCost, setDepCost] = React.useState(120000);
  const [depSalvage, setDepSalvage] = React.useState(15000);
  const [depLife, setDepLife] = React.useState(5);
  const [depMethod, setDepMethod] = React.useState<"straight-line" | "double-declining">("straight-line");
  const [cashReserve, setCashReserve] = React.useState(500000);
  const [monthlyRev, setMonthlyRev] = React.useState(80000);
  const [monthlyExp, setMonthlyExp] = React.useState(110000);

  if (tool.id === "invoice-generator") {
    const totals = calculateInvoiceTotals({
      items,
      discountValue: discountVal,
      discountType,
      taxRatePct,
      shippingAmount: shipping,
    });
    const fmt = (n: number) => formatCurrencyAmount(n, currency);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex flex-wrap gap-2">
            <select aria-label="Document type" value={docType} onChange={(e) => setDocType(e.target.value as typeof docType)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-sm">
              <option value="Invoice">Invoice</option>
              <option value="Receipt">Receipt</option>
              <option value="Quotation">Quotation</option>
            </select>
            <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-surface)] px-2.5 text-sm">
              {["INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                downloadText(
                  JSON.stringify({ docType, invNumber, invDate, dueDate, currency, fromOrg, billTo, items, totals }, null, 2),
                  `${invNumber}.json`,
                  "application/json",
                )
              }
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>JSON</span>
            </Button>
            <Button size="sm" variant="primary" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="space-y-6 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">{docType}</h2>
                <div className="mt-2 grid gap-2 sm:grid-cols-3 text-xs">
                  <div>
                    <label htmlFor="inv-no" className="text-[var(--text-muted)]">Number</label>
                    <input id="inv-no" type="text" value={invNumber} onChange={(e) => setInvNumber(e.target.value)} className="mt-0.5 block w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-1 font-mono" />
                  </div>
                  <div>
                    <label htmlFor="inv-date" className="text-[var(--text-muted)]">Date</label>
                    <input id="inv-date" type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} className="mt-0.5 block w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-1" />
                  </div>
                  <div>
                    <label htmlFor="inv-due" className="text-[var(--text-muted)]">Due Date</label>
                    <input id="inv-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-0.5 block w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-1" />
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-[var(--text-muted)]">Total Amount</div>
                <div className="font-mono text-2xl font-bold text-[var(--accent-text)]">{fmt(totals.total)}</div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inv-from" className="block text-xs font-medium text-[var(--text-secondary)]">From</label>
                <textarea id="inv-from" rows={3} value={fromOrg} onChange={(e) => setFromOrg(e.target.value)} className="mt-1 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2 text-sm" />
              </div>
              <div>
                <label htmlFor="inv-to" className="block text-xs font-medium text-[var(--text-secondary)]">Bill To</label>
                <textarea id="inv-to" rows={3} value={billTo} onChange={(e) => setBillTo(e.target.value)} className="mt-1 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2 text-sm" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Line Items</h3>
                <Button
                  size="sm"
                  variant="secondary"
                  className="print:hidden"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      { id: String(Date.now()), description: "", quantity: 1, unitPrice: 0 },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Item</span>
                </Button>
              </div>
              <div className="space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="grid grid-cols-12 items-center gap-2">
                    <input
                      aria-label="Item description"
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, description: e.target.value } : it)))
                      }
                      placeholder="Service or product description"
                      className="col-span-6 min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5 text-sm"
                    />
                    <input
                      aria-label="Quantity"
                      type="number"
                      min={0}
                      value={item.quantity}
                      onChange={(e) =>
                        setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, quantity: Number(e.target.value) } : it)))
                      }
                      className="col-span-2 min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm font-mono"
                    />
                    <input
                      aria-label="Unit price"
                      type="number"
                      min={0}
                      value={item.unitPrice}
                      onChange={(e) =>
                        setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, unitPrice: Number(e.target.value) } : it)))
                      }
                      className="col-span-3 min-h-9 rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm font-mono"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="col-span-1 print:hidden"
                      aria-label="Remove item"
                      disabled={items.length <= 1}
                      onClick={() => setItems((prev) => prev.filter((it) => it.id !== item.id))}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-6 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inv-notes" className="block text-xs font-medium text-[var(--text-secondary)]">Notes &amp; Payment Terms</label>
                <textarea id="inv-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] p-2 text-xs" />
              </div>

              <div className="space-y-2 text-sm">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label htmlFor="inv-tax" className="text-[var(--text-muted)]">Tax / GST %</label>
                    <input id="inv-tax" type="number" min={0} max={100} value={taxRatePct} onChange={(e) => setTaxRatePct(Number(e.target.value))} className="mt-1 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="inv-disc" className="text-[var(--text-muted)]">Discount</label>
                      <button
                        type="button"
                        onClick={() => setDiscountType((t) => (t === "percent" ? "amount" : "percent"))}
                        className="font-mono text-[10px] text-[var(--accent-text)] hover:underline"
                      >
                        {discountType === "percent" ? "%" : currency}
                      </button>
                    </div>
                    <input id="inv-disc" type="number" min={0} value={discountVal} onChange={(e) => setDiscountVal(Number(e.target.value))} className="mt-1 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono" />
                  </div>
                  <div>
                    <label htmlFor="inv-ship" className="text-[var(--text-muted)]">Shipping</label>
                    <input id="inv-ship" type="number" min={0} value={shipping} onChange={(e) => setShipping(Number(e.target.value))} className="mt-1 min-h-8 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 font-mono" />
                  </div>
                </div>
                <div className="space-y-1 border-t border-[var(--border-subtle)] pt-2 font-mono text-xs">
                  <div className="flex justify-between"><span>Subtotal</span><span>{fmt(totals.subtotal)}</span></div>
                  {totals.discountAmount > 0 ? <div className="flex justify-between text-[var(--success)]"><span>Discount</span><span>-{fmt(totals.discountAmount)}</span></div> : null}
                  <div className="flex justify-between"><span>Tax ({taxRatePct}%)</span><span>{fmt(totals.taxAmount)}</span></div>
                  {totals.shipping > 0 ? <div className="flex justify-between"><span>Shipping</span><span>{fmt(totals.shipping)}</span></div> : null}
                  <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1.5 text-base font-bold"><span>Total</span><span>{fmt(totals.total)}</span></div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "profit-margin-markup") {
    const pmm = calculateProfitMarginMarkup(costPrice, sellPrice);
    let solved = null;
    try {
      solved = solvePriceFromMargin(costPrice, targetMargin);
    } catch {
      solved = null;
    }
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Profit, Margin &amp; Markup</h2></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pm-cost" className="block text-xs text-[var(--text-secondary)]">Cost</label>
                <input id="pm-cost" type="number" value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
              <div>
                <label htmlFor="pm-sell" className="block text-xs text-[var(--text-secondary)]">Selling Price</label>
                <input id="pm-sell" type="number" value={sellPrice} onChange={(e) => setSellPrice(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center font-mono">
              <div className="rounded bg-[var(--bg-subtle)] p-2.5"><div className="font-sans text-[11px] text-[var(--text-muted)]">Profit</div><div className="font-semibold">{formatNumber(pmm.grossProfit)}</div></div>
              <div className="rounded bg-[var(--bg-subtle)] p-2.5"><div className="font-sans text-[11px] text-[var(--text-muted)]">Margin</div><div className="font-semibold text-[var(--accent-text)]">{formatNumber(pmm.marginPct)}%</div></div>
              <div className="rounded bg-[var(--bg-subtle)] p-2.5"><div className="font-sans text-[11px] text-[var(--text-muted)]">Markup</div><div className="font-semibold">{formatNumber(pmm.markupPct)}%</div></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Target Margin Price Solver</h2></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label htmlFor="pm-target" className="block text-xs text-[var(--text-secondary)]">Desired Gross Margin % (&lt; 100%)</label>
              <input id="pm-target" type="number" min={0} max={99.9} value={targetMargin} onChange={(e) => setTargetMargin(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
            </div>
            {solved ? (
              <div className="rounded bg-[var(--bg-subtle)] p-4 font-mono text-sm">
                Recommended Price: <strong className="text-lg text-[var(--accent-text)]">{formatNumber(costPrice + solved.grossProfit)}</strong>
                <div className="mt-1 text-xs text-[var(--text-secondary)]">Markup equivalent: {formatNumber(solved.markupPct)}%</div>
              </div>
            ) : <p className="text-xs text-[var(--danger)]">Target margin must be under 100%.</p>}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "gst-tax-calculator") {
    const gst = calculateGst({ amount: gstAmount, gstRatePct: gstRate, discountPct: gstDiscount, mode: gstMode });
    return (
      <div className="space-y-4">
        <div className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
          Simplified informational tax arithmetic only—does not replace professional tax or GST compliance advice.
        </div>
        <Card>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-4">
            <div>
              <label htmlFor="gst-amt" className="block text-xs text-[var(--text-secondary)]">Amount</label>
              <input id="gst-amt" type="number" min={0} value={gstAmount} onChange={(e) => setGstAmount(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
            </div>
            <div>
              <label htmlFor="gst-rate" className="block text-xs text-[var(--text-secondary)]">GST / Tax Slab %</label>
              <select id="gst-rate" value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm">
                {[0, 3, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="gst-disc" className="block text-xs text-[var(--text-secondary)]">Discount %</label>
              <input id="gst-disc" type="number" min={0} max={100} value={gstDiscount} onChange={(e) => setGstDiscount(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2.5" />
            </div>
            <div>
              <label htmlFor="gst-mode" className="block text-xs text-[var(--text-secondary)]">Calculation Mode</label>
              <select id="gst-mode" value={gstMode} onChange={(e) => setGstMode(e.target.value as typeof gstMode)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-sm">
                <option value="exclusive">Add Tax (Exclusive)</option>
                <option value="inclusive">Extract Tax (Inclusive)</option>
              </select>
            </div>
          </CardContent>
        </Card>
        <div className="grid gap-3 sm:grid-cols-4 font-mono">
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">Base Net Price</div><div className="mt-1 text-lg font-semibold">{formatNumber(gst.baseAmount)}</div></div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">CGST ({gstRate / 2}%)</div><div className="mt-1 text-lg font-semibold">{formatNumber(gst.cgst)}</div></div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">SGST ({gstRate / 2}%)</div><div className="mt-1 text-lg font-semibold">{formatNumber(gst.sgst)}</div></div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">Total Payable</div><div className="mt-1 text-lg font-semibold text-[var(--accent-text)]">{formatNumber(gst.totalAmount)}</div></div>
        </div>
      </div>
    );
  }

  if (tool.id === "break-even-roi-calculator") {
    const be = calculateBreakEven(fixedCost, varCost, unitPrice);
    let roi = null;
    try {
      roi = calculateRoiAndCagr(roiInitial, roiFinal, roiYears);
    } catch {
      roi = null;
    }

    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><h2 className="text-sm font-semibold">Break-Even Unit Economics</h2></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div><label htmlFor="be-fix" className="text-xs text-[var(--text-secondary)]">Fixed Costs</label><input id="be-fix" type="number" value={fixedCost} onChange={(e) => setFixedCost(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
              <div><label htmlFor="be-var" className="text-xs text-[var(--text-secondary)]">Var Cost / Unit</label><input id="be-var" type="number" value={varCost} onChange={(e) => setVarCost(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
              <div><label htmlFor="be-price" className="text-xs text-[var(--text-secondary)]">Price / Unit</label><input id="be-price" type="number" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            </div>
            {be.reachable ? (
              <div className="space-y-1 rounded bg-[var(--bg-subtle)] p-3 font-mono text-sm">
                <div>Break-Even Volume: <strong>{be.breakEvenUnits.toLocaleString()} units</strong></div>
                <div>Break-Even Revenue: <strong>{formatNumber(be.breakEvenRevenue)}</strong></div>
                <div className="text-xs text-[var(--text-secondary)]">Contribution Margin / Unit: {formatNumber(be.contributionMargin)}</div>
              </div>
            ) : (
              <p role="alert" className="text-xs text-[var(--danger)]">Price must exceed variable cost to reach break-even.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><h2 className="text-sm font-semibold">ROI &amp; CAGR Calculator</h2></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div><label htmlFor="roi-i" className="text-xs text-[var(--text-secondary)]">Initial Value</label><input id="roi-i" type="number" value={roiInitial} onChange={(e) => setRoiInitial(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
              <div><label htmlFor="roi-f" className="text-xs text-[var(--text-secondary)]">Final Value</label><input id="roi-f" type="number" value={roiFinal} onChange={(e) => setRoiFinal(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
              <div><label htmlFor="roi-y" className="text-xs text-[var(--text-secondary)]">Years</label><input id="roi-y" type="number" step={0.5} min={0.5} value={roiYears} onChange={(e) => setRoiYears(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            </div>
            {roi ? (
              <div className="grid grid-cols-3 gap-2 rounded bg-[var(--bg-subtle)] p-3 text-center font-mono text-sm">
                <div><div className="font-sans text-[11px] text-[var(--text-muted)]">Net Gain</div><div className="font-semibold">{formatNumber(roi.netGain)}</div></div>
                <div><div className="font-sans text-[11px] text-[var(--text-muted)]">Total ROI</div><div className="font-semibold text-[var(--accent-text)]">{formatNumber(roi.roiPct)}%</div></div>
                <div><div className="font-sans text-[11px] text-[var(--text-muted)]">CAGR</div><div className="font-semibold text-[var(--success)]">{formatNumber(roi.cagrPct)}%</div></div>
              </div>
            ) : <p className="text-xs text-[var(--danger)]">Initial investment and duration must be positive.</p>}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (tool.id === "salary-commission-calculator") {
    const annualHours = Math.max(1, hoursPerWeek * 52);
    const annualBase =
      salPeriod === "annual"
        ? salAmount
        : salPeriod === "monthly"
          ? salAmount * 12
          : salAmount * annualHours;
    const commission = Math.max(0, salesVolume) * (Math.max(0, commRate) / 100);
    const totalAnnual = annualBase + commission;

    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="grid gap-4 pt-4 sm:grid-cols-5">
            <div><label htmlFor="sal-amt" className="text-xs text-[var(--text-secondary)]">Base Pay</label><input id="sal-amt" type="number" value={salAmount} onChange={(e) => setSalAmount(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            <div><label htmlFor="sal-per" className="text-xs text-[var(--text-secondary)]">Pay Period</label><select id="sal-per" value={salPeriod} onChange={(e) => setSalPeriod(e.target.value as typeof salPeriod)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs"><option value="annual">Annual</option><option value="monthly">Monthly</option><option value="hourly">Hourly</option></select></div>
            <div><label htmlFor="sal-hrs" className="text-xs text-[var(--text-secondary)]">Hours / Week</label><input id="sal-hrs" type="number" min={1} max={100} value={hoursPerWeek} onChange={(e) => setHoursPerWeek(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            <div><label htmlFor="sal-vol" className="text-xs text-[var(--text-secondary)]">Sales Volume</label><input id="sal-vol" type="number" min={0} value={salesVolume} onChange={(e) => setSalesVolume(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            <div><label htmlFor="sal-comm" className="text-xs text-[var(--text-secondary)]">Commission %</label><input id="sal-comm" type="number" min={0} step={0.5} value={commRate} onChange={(e) => setCommRate(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
          </CardContent>
        </Card>
        <div className="grid gap-3 sm:grid-cols-4 font-mono">
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">Hourly Rate</div><div className="mt-1 text-lg font-semibold">{formatNumber(totalAnnual / annualHours)}</div></div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">Monthly Total</div><div className="mt-1 text-lg font-semibold">{formatNumber(totalAnnual / 12)}</div></div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">Commission</div><div className="mt-1 text-lg font-semibold text-[var(--success)]">{formatNumber(commission)}</div></div>
          <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"><div className="font-sans text-xs text-[var(--text-muted)]">Annual Total</div><div className="mt-1 text-lg font-semibold text-[var(--accent-text)]">{formatNumber(totalAnnual)}</div></div>
        </div>
      </div>
    );
  }

  // Depreciation & Cash Flow Runway
  const depRows = calculateDepreciationSchedule(depCost, depSalvage, depLife, depMethod);
  const netBurn = monthlyExp - monthlyRev;
  const runwayMonths = netBurn > 0 ? cashReserve / netBurn : Infinity;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><h2 className="text-sm font-semibold">Monthly Cash Flow &amp; Runway</h2></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4">
          <div><label htmlFor="cf-cash" className="text-xs text-[var(--text-secondary)]">Cash Reserve</label><input id="cf-cash" type="number" value={cashReserve} onChange={(e) => setCashReserve(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
          <div><label htmlFor="cf-rev" className="text-xs text-[var(--text-secondary)]">Monthly Inflow</label><input id="cf-rev" type="number" value={monthlyRev} onChange={(e) => setMonthlyRev(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
          <div><label htmlFor="cf-exp" className="text-xs text-[var(--text-secondary)]">Monthly Outflow</label><input id="cf-exp" type="number" value={monthlyExp} onChange={(e) => setMonthlyExp(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
          <div className="flex flex-col justify-center rounded bg-[var(--bg-subtle)] px-3 py-2">
            <div className="text-[11px] text-[var(--text-muted)]">Estimated Runway</div>
            <div className="font-mono text-base font-semibold">
              {runwayMonths === Infinity ? (
                <Badge tone="success">Cash-flow positive</Badge>
              ) : (
                `${formatNumber(runwayMonths, "en-US", 1)} months`
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Asset Depreciation Schedule</h2>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              downloadText(
                serializeTableToCsv(
                  ["year", "openingValue", "depreciation", "accumulated", "closingValue"],
                  depRows.map((r) => ({ ...r })),
                ),
                "depreciation.csv",
                "text/csv",
              )
            }
          >
            Export CSV
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div><label htmlFor="dep-c" className="text-xs text-[var(--text-secondary)]">Asset Cost</label><input id="dep-c" type="number" value={depCost} onChange={(e) => setDepCost(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            <div><label htmlFor="dep-s" className="text-xs text-[var(--text-secondary)]">Salvage Value</label><input id="dep-s" type="number" value={depSalvage} onChange={(e) => setDepSalvage(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            <div><label htmlFor="dep-l" className="text-xs text-[var(--text-secondary)]">Life (Years)</label><input id="dep-l" type="number" min={1} max={40} value={depLife} onChange={(e) => setDepLife(Number(e.target.value))} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2" /></div>
            <div><label htmlFor="dep-m" className="text-xs text-[var(--text-secondary)]">Method</label><select id="dep-m" value={depMethod} onChange={(e) => setDepMethod(e.target.value as typeof depMethod)} className="mt-1 min-h-9 w-full rounded border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 text-xs"><option value="straight-line">Straight-Line</option><option value="double-declining">Double-Declining</option></select></div>
          </div>
          <div className="overflow-auto rounded border border-[var(--border-subtle)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-subtle)]">
                <tr>
                  <th scope="col" className="px-3 py-2">Year</th>
                  <th scope="col" className="px-3 py-2">Opening</th>
                  <th scope="col" className="px-3 py-2">Depreciation</th>
                  <th scope="col" className="px-3 py-2">Accumulated</th>
                  <th scope="col" className="px-3 py-2">Closing Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                {depRows.map((r) => (
                  <tr key={r.year}>
                    <td className="px-3 py-1.5">{r.year}</td>
                    <td className="px-3 py-1.5">{formatNumber(r.openingValue)}</td>
                    <td className="px-3 py-1.5">{formatNumber(r.depreciation)}</td>
                    <td className="px-3 py-1.5">{formatNumber(r.accumulated)}</td>
                    <td className="px-3 py-1.5">{formatNumber(r.closingValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
