import { Money } from '@hakorem/kernel';
import type { Cell, ReportColumn, Tabular } from './reports';

/**
 * A report as a file (FR-RPT-005): the same rows and totals the screen shows, laid out for a spreadsheet or a PDF.
 * Money prints as cedis with two decimals (the column says GHS); a figure the export did not have prints empty. Pure:
 * the platform's writers turn these into bytes (a formula-looking cell is neutralised there).
 */

/** A cell as text in a file: pesewas as cedis, everything else as it is. */
export function cellText(column: ReportColumn, value: Cell | undefined): string {
  if (value === null || value === undefined) return '';
  if (column.type === 'PESEWAS' && typeof value === 'number') return Money.fromJsonInteger(value).toDecimalString();
  return String(value);
}

/** The header a column prints under: money columns say their currency. */
export function columnHeader(column: ReportColumn): string {
  return column.type === 'PESEWAS' ? `${column.label} (GHS)` : column.label;
}

/** The label of the totals row. */
export const TOTALS_LABEL = 'Total';

/**
 * The spreadsheet's rows: the header, one row per report row, then a totals row when the report has totals (its
 * first cell says Total; a total whose key is not a column is listed after it by name and amount).
 */
export function sheetRows(result: Tabular): string[][] {
  const header = result.columns.map(columnHeader);
  const body = result.rows.map((row) => result.columns.map((column) => cellText(column, row[column.key])));
  if (result.totals === null) return [header, ...body];
  const totals = result.totals;
  const inColumns = result.columns.map((column, index) => (index === 0 ? TOTALS_LABEL : cellText(column, totals[column.key])));
  const extra = Object.entries(totals)
    .filter(([key]) => !result.columns.some((column) => column.key === key))
    .map(([key, value]) => [totalLabel(key), key.endsWith('Pesewas') && typeof value === 'number' ? Money.fromJsonInteger(value).toDecimalString() : String(value ?? '')]);
  return [header, ...body, inColumns, ...extra];
}

/** `receivedPesewas` reads as `Received (GHS)`. */
export function totalLabel(key: string): string {
  const words = key.replace(/Pesewas$/, '').replace(/([A-Z])/g, ' $1').trim().toLowerCase();
  const label = words.charAt(0).toUpperCase() + words.slice(1);
  return key.endsWith('Pesewas') ? `${label} (GHS)` : label;
}

/** A line of the PDF, in the platform writer's terms. */
export interface ReportPdfLine {
  readonly cells: readonly string[];
  readonly size: number;
  readonly bold: boolean;
  readonly center: boolean;
  readonly rule: boolean;
}

const TITLE_SIZE = 14;
const TEXT_SIZE = 9;

/**
 * The PDF's lines: the report's name, what it covers and when its data was read, then the same table as the
 * spreadsheet, its header and totals in bold.
 */
export function pdfLines(title: string, subtitle: readonly string[], result: Tabular): ReportPdfLine[] {
  const line = (cells: readonly string[], bold = false, size = TEXT_SIZE): ReportPdfLine => ({ cells, size, bold, center: false, rule: false });
  const rule: ReportPdfLine = { cells: [], size: TEXT_SIZE, bold: false, center: false, rule: true };
  const rows = sheetRows(result);
  const [header, ...rest] = rows;
  const bodyCount = result.rows.length;
  return [
    line([title], true, TITLE_SIZE),
    ...subtitle.map((text) => line([text])),
    rule,
    line(header!, true),
    rule,
    ...rest.slice(0, bodyCount).map((cells) => line(cells)),
    ...(rest.length > bodyCount ? [rule, ...rest.slice(bodyCount).map((cells) => line(cells, true))] : []),
  ];
}
