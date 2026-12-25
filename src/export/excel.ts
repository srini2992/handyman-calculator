import type ExcelJS from 'exceljs';
import type { Estimate, Project } from '../engine';
import { JOB_LABELS, SECTIONS, sectionLabel } from '../engine';

export type ExportMode = 'internal' | 'client';
const FONT = 'Arial';
const BLUE = { argb: 'FF0000FF' };
const USD = '"$"#,##0.00';
const HEADER_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF9A3412' } };

const base = (c: ExcelJS.Cell, o: Partial<ExcelJS.Font> = {}) => { c.font = { name: FONT, size: 10, ...o }; };
function header(row: ExcelJS.Row) {
  row.eachCell((c) => { c.font = { name: FONT, size: 10, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = HEADER_FILL; c.alignment = { vertical: 'middle', wrapText: true }; });
  row.height = 30;
}

export async function buildWorkbook(p: Project, e: Estimate, mode: ExportMode): Promise<ExcelJS.Workbook> {
  const { default: Runtime } = await import('exceljs'); // lazy-loaded: keeps the main bundle small
  const wb = new Runtime.Workbook();
  wb.creator = 'Handyman Estimator';
  wb.created = new Date();
  const client = mode === 'client';
  const taxRate = p.inputs.adv.taxRate / 100;
  const matIncl = e.summary.materialsIncluded;
  // Labor-only quotes list materials at store prices (the client buys them), so no scaling.
  const matScale = client && matIncl ? (e.totals.taxableBuy > 0 ? e.summary.client.materials / e.totals.taxableBuy : 1) : 1;

  const ss = wb.addWorksheet('Summary'); // first tab; filled in below once Materials row refs are known

  /* ---------------- Materials ---------------- */
  const ms = wb.addWorksheet('Materials', { views: [{ state: 'frozen', ySplit: 1, xSplit: 3 }] });
  type Col = { header: string; width: number; key: string };
  const all: Col[] = [
    { header: '#', width: 5, key: 'n' }, { header: 'Section', width: 26, key: 'section' }, { header: 'Material', width: 46, key: 'name' },
    { header: 'Qty Needed', width: 11, key: 'need' }, { header: 'Buffer %', width: 9, key: 'buf' }, { header: 'Qty to Buy', width: 11, key: 'buy' },
    { header: 'Unit', width: 9, key: 'unit' }, { header: 'Unit Price ($)', width: 12, key: 'price' }, { header: 'Cost to Buy ($)', width: 14, key: 'cost' },
    { header: 'Cost if Buffer Returned ($)', width: 16, key: 'ret' }, { header: 'Reason for use', width: 60, key: 'reason' },
    { header: 'Price basis', width: 24, key: 'basis' }, { header: 'Home Depot (link)', width: 16, key: 'hd' }, { header: "Lowe's (link)", width: 14, key: 'lo' },
    { header: 'Include (Y/N)', width: 10, key: 'inc' },
  ];
  const hidden = client ? new Set(['basis', 'buf', 'ret']) : new Set<string>();
  const cols = all.filter((c) => !hidden.has(c.key));
  const L = (key: string) => String.fromCharCode(65 + cols.findIndex((c) => c.key === key)); // column letter
  ms.columns = cols.map((c) => ({ header: c.header, width: c.width, key: c.key }));
  header(ms.getRow(1));
  const lines = e.lines.filter((l) => !client || l.include);
  lines.forEach((l, idx) => {
    const r = idx + 2;
    const price = l.price * (client ? matScale : 1);
    const row = ms.getRow(r);
    const buyFormula = l.pack ? `ROUNDUP(${L('need')}${r}*(1+${L('buf')}${r})/${l.pack},0)*${l.pack}` : `ROUNDUP(${L('need')}${r}*(1+${L('buf')}${r}),0)`;
    const vals: Record<string, ExcelJS.CellValue> = {
      n: idx + 1, section: l.sectionLabel, name: l.name, need: l.qtyNeeded, buf: l.buffer,
      buy: client ? l.qtyToBuy : { formula: buyFormula, result: l.qtyToBuy },
      unit: l.unit, price, cost: { formula: `${L('buy')}${r}*${L('price')}${r}`, result: l.qtyToBuy * price },
      ret: { formula: `${L('need')}${r}*${L('price')}${r}`, result: l.qtyNeeded * price }, reason: l.reason,
      basis: `${l.priceBasis} (updated ${l.priceDate})`,
      hd: { text: l.hdIsSearch ? 'Home Depot search' : 'Home Depot', hyperlink: l.hdUrl },
      lo: { text: l.lowesIsSearch ? "Lowe's search" : "Lowe's", hyperlink: l.lowesUrl }, inc: l.include ? 'Y' : 'N',
    };
    for (const c of cols) {
      const cell = row.getCell(L(c.key));
      cell.value = vals[c.key];
      base(cell);
      if (['need', 'buf', 'price', 'inc'].includes(c.key)) base(cell, { color: BLUE });
      if (c.key === 'hd' || c.key === 'lo') base(cell, { color: { argb: 'FF1D4ED8' }, underline: true });
      if (['price', 'cost', 'ret'].includes(c.key)) cell.numFmt = USD;
      if (c.key === 'buf') cell.numFmt = '0%';
      if (c.key === 'need') cell.numFmt = '#,##0.##';
      if (c.key === 'reason') cell.alignment = { wrapText: true, vertical: 'top' };
    }
  });
  const last = lines.length + 1;
  ms.autoFilter = { from: 'A1', to: `${L('inc')}1` };
  const rng = (key: string) => `${L(key)}2:${L(key)}${last}`;
  const incSum = (key: string, extra = '') => `SUMIFS(${rng(key)},${rng('inc')},"Y"${extra})`;
  const t0 = last + 2;
  const trow = (label: string, formula: string, result: number, bold = false) => {
    const r = ms.getRow(ms.rowCount + 1);
    r.getCell(L('name')).value = label; base(r.getCell(L('name')), { bold });
    const c = r.getCell(L('cost')); c.value = { formula, result }; c.numFmt = USD; base(c, { bold });
    return r.number;
  };
  ms.getRow(t0 - 1).values = [];
  const taxableF = `${incSum('cost')}-${incSum('cost', `,${rng('section')},"${SECTIONS[14]}"`)}`;
  const rowTax = trow('Materials subtotal (taxable lines)', taxableF, client ? e.totals.taxableBuy * matScale : e.totals.taxableBuy);
  const rowTaxAmt = trow(`Sales tax (${p.inputs.adv.taxRate}%)`, `${L('cost')}${rowTax}*${taxRate}`, (client ? e.totals.taxableBuy * matScale : e.totals.taxableBuy) * taxRate);
  const rowPerm = trow('Permits & disposal allowances (non-taxable)', incSum('cost', `,${rng('section')},"${SECTIONS[14]}"`), client ? e.totals.nonTaxableBuy * matScale : e.totals.nonTaxableBuy);
  trow('Materials grand total with tax', `${L('cost')}${rowTax}+${L('cost')}${rowTaxAmt}+${L('cost')}${rowPerm}`, (client ? (e.totals.taxableBuy * (1 + taxRate) + e.totals.nonTaxableBuy) * matScale : e.totals.grandBuy), true);

  /* ---------------- Labor ---------------- */
  const ls = wb.addWorksheet('Labor', { views: [{ state: 'frozen', ySplit: 1 }] });
  ls.columns = [
    { header: 'Task', width: 38 }, { header: 'Role', width: 22 }, { header: 'Driver', width: 36 }, { header: 'Hours (scenario/assist applied)', width: 16 },
    { header: 'Rate ($/h)', width: 12 }, { header: 'Cost ($)', width: 14 }, { header: 'Type', width: 14 },
  ];
  header(ls.getRow(1));
  const showRates = !client;
  e.labor.rows.forEach((r, i) => {
    const row = ls.getRow(i + 2);
    row.getCell(1).value = r.name; row.getCell(2).value = r.roleLabel; row.getCell(3).value = r.flat != null ? 'flat price' : r.driver;
    row.getCell(4).value = Number(r.hours.toFixed(1)); row.getCell(5).value = showRates ? r.rate : null;
    row.getCell(6).value = client ? null : r.flat != null ? r.flat : { formula: `D${i + 2}*E${i + 2}`, result: r.cost };
    row.getCell(7).value = r.sub ? 'Subcontract' : 'Labor';
    row.eachCell((c) => base(c));
    [4, 5].forEach((n) => base(row.getCell(n), { color: BLUE }));
    row.getCell(5).numFmt = USD; row.getCell(6).numFmt = USD;
  });
  if (client) { ls.spliceColumns(5, 2); /* drop rate/cost columns; totals appear on Summary */ }
  const ltr = ls.rowCount + 2;
  if (!client) {
    ls.getCell(`A${ltr}`).value = 'Total'; base(ls.getCell(`A${ltr}`), { bold: true });
    ls.getCell(`D${ltr}`).value = { formula: `SUM(D2:D${ltr - 2})`, result: e.labor.totalHours }; base(ls.getCell(`D${ltr}`), { bold: true });
    ls.getCell(`F${ltr}`).value = { formula: `SUM(F2:F${ltr - 2})`, result: e.labor.total }; ls.getCell(`F${ltr}`).numFmt = USD; base(ls.getCell(`F${ltr}`), { bold: true });
  }
  ls.getCell(`A${ltr + 2}`).value = `Scenario: ${p.labor.scenario}; crew ${p.labor.crew}; ${p.labor.hoursPerDay} h/day; est. ${e.labor.weeks.toFixed(1)} weeks`; base(ls.getCell(`A${ltr + 2}`), { italic: true });

  /* ---------------- Summary (first sheet) ---------------- */
  ss.columns = [{ width: 46 }, { width: 18 }, { width: 18 }];
  const put = (r: number, a: ExcelJS.CellValue, b?: ExcelJS.CellValue, c?: ExcelJS.CellValue, o: { bold?: boolean; fmt?: string; blue?: boolean } = {}) => {
    const row = ss.getRow(r);
    row.getCell(1).value = a; if (b !== undefined) row.getCell(2).value = b; if (c !== undefined) row.getCell(3).value = c;
    row.eachCell((cell) => base(cell, { bold: o.bold }));
    if (o.fmt) { row.getCell(2).numFmt = o.fmt; row.getCell(3).numFmt = o.fmt; }
    if (o.blue) base(row.getCell(2), { color: BLUE });
  };
  const title = `${JOB_LABELS[p.inputs.jobType]} Estimate`;
  put(1, client ? title : `${title} (INTERNAL)`, undefined, undefined, { bold: true }); ss.getCell('A1').font = { name: FONT, size: 14, bold: true };
  put(2, `${p.name} - ${p.versionLabel}`);
  put(3, `Client: ${p.clientName}   ${p.clientPhone}   ${p.clientEmail}`);
  put(4, `Address: ${p.address}`);
  put(5, `Date: ${new Date().toLocaleDateString()}   Status: ${p.status}${p.inputs.jobType === 'basement' ? `   Area: ${p.inputs.sqft.toLocaleString()} sq ft` : ''}`);
  let r = 7;
  const secStart = r + 1;
  if (!client) {
    put(r, 'Materials by section', 'Cost to Buy', 'Net if buffer returned', { bold: true }); header(ss.getRow(r));
    const used = e.totals.bySection;
    used.forEach((s) => {
      r++;
      const name = sectionLabel(s.section);
      put(r, name, { formula: `SUMIFS(Materials!${L('cost')}:${L('cost')},Materials!${L('section')}:${L('section')},"${name}",Materials!${L('inc')}:${L('inc')},"Y")`, result: s.costToBuy },
        { formula: `SUMIFS(Materials!${L('ret')}:${L('ret')},Materials!${L('section')}:${L('section')},"${name}",Materials!${L('inc')}:${L('inc')},"Y")`, result: s.costIfReturned }, { fmt: USD });
    });
    r++; put(r, 'Materials lines subtotal', { formula: `SUM(B${secStart}:B${r - 1})`, result: e.totals.taxableBuy + e.totals.nonTaxableBuy }, { formula: `SUM(C${secStart}:C${r - 1})`, result: e.totals.taxableReturned + e.totals.nonTaxableReturned }, { bold: true, fmt: USD });
    r += 2;
  }
  const s = e.summary;
  const rows: [string, number, string | null][] = [];
  put(r, 'Totals', 'Amount', undefined, { bold: true }); header(ss.getRow(r)); r++;
  const first = r;
  const add = (label: string, val: number, formula: string | null, bold = false) => { put(r, label, formula ? { formula, result: val } : val, undefined, { bold, fmt: USD }); rows.push([label, val, formula]); const at = r; r++; return at; };
  if (client) {
    add(s.permits > 0 ? 'Labor & fees' : 'Labor', s.client.labor, null);
    if (matIncl) add('Materials (incl. sales tax)', s.client.materials, null);
    if (s.client.changeOrders) add('Approved change orders', s.client.changeOrders, null);
    put(r, 'TOTAL', { formula: `SUM(B${first}:B${r - 1})`, result: s.grand }, undefined, { bold: true, fmt: USD }); r++;
    if (!matIncl) { put(r, 'Materials purchased by client (est. incl. tax, NOT included above)', s.clientMaterials, undefined, { fmt: USD }); r++; }
  } else {
    // Labor and materials are two separate prices.
    const lb = add('Labor (self-performed)', s.labor, `SUMIFS(Labor!F:F,Labor!G:G,"Labor")`);
    const sb = add('Subcontractors (licensed trades)', s.subs, `SUMIFS(Labor!F:F,Labor!G:G,"Subcontract")`);
    const pm = add('Permits / disposal / fees', s.permits, `Materials!${L('cost')}${rowPerm}`);
    const bs = add('Labor cost', s.laborBase, `B${lb}+B${sb}+B${pm}`, true);
    const oh = add(`Overhead (${p.business.overhead}%)`, s.overhead, `B${bs}*${p.business.overhead / 100}`);
    const pf = add(`Profit (${p.business.profit}%)`, s.profit, `(B${bs}+B${oh})*${p.business.profit / 100}`);
    const ct = add(`Contingency (${p.business.contingency}%)`, s.contingency, `B${bs}*${p.business.contingency / 100}`);
    const lp = add(`LABOR PRICE (min. charge ${p.business.minCharge})`, s.laborPrice, `MAX(B${bs}+B${oh}+B${pf}+B${ct},${p.business.minCharge})`, true);
    let mp: number;
    if (matIncl) {
      const mt = add('Materials subtotal (taxable)', s.materialsBuy, `Materials!${L('cost')}${rowTax}`);
      const tx = add(`Sales tax (${p.inputs.adv.taxRate}%)`, s.tax, `B${mt}*${taxRate}`);
      const mk = add(`Markup on materials (${p.business.markupMaterials}%)`, s.materialsMarkup, `B${mt}*${p.business.markupMaterials / 100}`);
      mp = add('MATERIALS PRICE', s.materialsPrice, `B${mt}+B${tx}+B${mk}`, true);
    } else mp = add('MATERIALS PRICE (homeowner buys from list)', 0, null, true);
    const co = add('Approved change orders', s.changeOrders, null);
    const gt = add(s.agreed ? 'QUOTED TOTAL' : 'GRAND TOTAL', s.quoted, `B${lp}+B${mp}+B${co}`, true);
    if (s.agreed) {
      add('Agreed labor price', s.laborFinal, null);
      if (matIncl) add('Agreed materials price', s.materialsFinal, null);
      const dc = add('Discount agreed with client', -s.discount, null);
      add('FINAL AGREED TOTAL', s.grand, `B${gt}+B${dc}`, true);
    }
    // labor + subs values (kept as numbers so they stay editable on this sheet)
    if (matIncl) add('Material net if buffer is returned (incl. tax)', s.materialsNetIfReturned, null);
    else add('Materials purchased by client (est. incl. tax, not in price)', s.clientMaterials, null);
  }
  if (s.costPerSqft > 0) put(r, 'Cost per sq ft', s.costPerSqft, undefined, { fmt: USD });
  r += 2;
  put(r, 'Payment schedule', 'Amount', '%', { bold: true }); header(ss.getRow(r)); r++;
  s.schedule.forEach((x) => { put(r, x.label, x.amount, x.pct / 100, { fmt: USD }); ss.getCell(`C${r}`).numFmt = '0%'; r++; });

  /* ---------------- Notes ---------------- */
  const ns = wb.addWorksheet('Notes');
  ns.columns = [{ width: 120 }];
  let nr = 1;
  const block = (title: string, items: string[]) => {
    if (!items.length) return;
    ns.getCell(`A${nr}`).value = title; base(ns.getCell(`A${nr}`), { bold: true, size: 11 }); nr++;
    items.forEach((t) => { const c = ns.getCell(`A${nr}`); c.value = `- ${t}`; c.alignment = { wrapText: true, vertical: 'top' }; base(c); nr++; });
    nr++;
  };
  block('Assumptions', e.assumptions);
  block('Exclusions', e.exclusions);
  block('Notes', e.warnings);
  if (!client) block('Ohio / local code notes', e.codeNotes);
  if (p.notes.trim()) block('Project notes', [p.notes.trim()]);
  void SECTIONS;
  return wb;
}

export async function workbookBlob(p: Project, e: Estimate, mode: ExportMode): Promise<Blob> {
  const wb = await buildWorkbook(p, e, mode);
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export const exportFileName = (p: Project, mode: ExportMode) =>
  `${(p.name || 'estimate').replace(/[^a-z0-9]+/gi, '_')}_${p.versionLabel.replace(/\s+/g, '')}_${mode}.xlsx`;
