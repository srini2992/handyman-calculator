import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import seed from '../data/catalog.seed.json';
import { estimate, newProject, sampleInputs, type CatalogItem } from '../engine';
import { buildWorkbook } from './excel';
import { applyCsv, catalogToCsv } from './csv';

const catalog = seed as CatalogItem[];
const p = newProject({ name: 'Test' }, sampleInputs());
const e = estimate(p, catalog);

describe('excel export', () => {
  it('internal: exact columns, formulas, hyperlinks, frozen header, filters', async () => {
    const wb = await buildWorkbook(p, e, 'internal');
    const buf = await wb.xlsx.writeBuffer();
    const back = new ExcelJS.Workbook(); await back.xlsx.load(buf as ArrayBuffer);
    expect(back.worksheets.map((w) => w.name)).toEqual(['Summary', 'Materials', 'Labor', 'Notes']);
    const ms = back.getWorksheet('Materials')!;
    expect((ms.getRow(1).values as string[]).slice(1)).toEqual(['#', 'Section', 'Material', 'Qty Needed', 'Buffer %', 'Qty to Buy', 'Unit', 'Unit Price ($)', 'Cost to Buy ($)', 'Cost if Buffer Returned ($)', 'Reason for use', 'Price basis', 'Home Depot (link)', "Lowe's (link)", 'Include (Y/N)']);
    expect((ms.getCell('F2').value as ExcelJS.CellFormulaValue).formula).toBe('ROUNDUP(D2*(1+E2),0)');
    expect((ms.getCell('I2').value as ExcelJS.CellFormulaValue).formula).toBe('F2*H2');
    expect((ms.getCell('M2').value as ExcelJS.CellHyperlinkValue).hyperlink).toMatch(/homedepot\.com\/s\//);
    expect(ms.views[0].state).toBe('frozen');
    expect(ms.autoFilter).toBeTruthy();
    expect(ms.getCell('A2').font?.name).toBe('Arial');
    expect(ms.getCell('D2').font?.color?.argb).toBe('FF0000FF');
  });
  it('client: hides price basis, buffer, return cost and markup lines', async () => {
    const wb = await buildWorkbook(p, e, 'client');
    const ms = wb.getWorksheet('Materials')!;
    const heads = (ms.getRow(1).values as string[]).slice(1);
    expect(heads).not.toContain('Price basis'); expect(heads).not.toContain('Buffer %'); expect(heads).not.toContain('Cost if Buffer Returned ($)');
    const text = JSON.stringify(wb.getWorksheet('Summary')!.getSheetValues());
    expect(text).not.toMatch(/Overhead|Profit|Markup|Contingency/);
    expect(text).toContain('TOTAL');
  });
});

describe('csv price book', () => {
  it('round-trips and applies edits', () => {
    const csv = catalogToCsv(catalog);
    expect(csv.split('\n')[0]).toContain('key,section,name');
    const r = applyCsv('key,name,price\nstud_92,Stud,4.5', catalog);
    expect(r.items.find((i) => i.key === 'stud_92')!.price).toBe(4.5);
    expect(r.added).toBe(0);
  });
});
