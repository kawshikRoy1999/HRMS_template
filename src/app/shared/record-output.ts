/**
 * Shared Excel export and print helpers for the record toolbar (guide 7.2: Excel, Print).
 * Excel export writes CSV with a UTF-8 BOM so Excel opens it with the right encoding.
 */

export type OutputRow = readonly (string | number | boolean | null | undefined)[];

function csvCell(value: OutputRow[number]): string {
  const text = value === null || value === undefined ? '' : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  // Prevent spreadsheet formula injection from user-entered text.
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function downloadCsv(fileName: string, rows: readonly OutputRow[], doc: Document = document): void {
  const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(doc.createElement('a'), { href: url, download: fileName.endsWith('.csv') ? fileName : `${fileName}.csv` });
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function fileSlug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'export';
}

export interface PrintSection {
  title: string;
  /** Label / value pairs, or a table when `columns` is given. */
  rows: readonly OutputRow[];
  columns?: readonly string[];
}

/**
 * Prints a record in a clean, monochrome document (no app chrome) from a hidden iframe. Built with DOM APIs, so
 * user-entered text is never parsed as HTML. No colours: print output uses the default ink.
 */
export function printDocument(title: string, subtitle: string, sections: readonly PrintSection[], host: Document = document): boolean {
  // A hidden iframe avoids pop-up blockers and keeps the user on the page.
  const frame = host.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: 'fixed', width: '0', height: '0', border: '0', inset: 'auto auto 0 0' });
  host.body.appendChild(frame);
  const view = frame.contentWindow;
  if (!view) { frame.remove(); return false; }
  const doc = view.document;
  doc.title = title;
  const style = doc.createElement('style');
  style.textContent = `
    body { margin: 24px; font: 12px/1.45 'Segoe UI', system-ui, sans-serif; }
    h1 { margin: 0; font-size: 20px; } .sub { margin: 2px 0 16px; opacity: .7; }
    h2 { margin: 18px 0 6px; padding-bottom: 3px; border-bottom: 1px solid; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; }
    table { width: 100%; border-collapse: collapse; } th, td { padding: 4px 6px; border: 1px solid; text-align: left; vertical-align: top; }
    th { width: 32%; font-weight: 600; } thead th { width: auto; }
    .printed { margin-top: 18px; font-size: 10px; opacity: .6; }
    @page { margin: 14mm; }`;
  doc.head.appendChild(style);
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) => {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const text = (value: OutputRow[number]) => value === null || value === undefined || value === '' ? '—' : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  doc.body.append(el('h1', title), el('p', subtitle, 'sub'));
  for (const section of sections) {
    if (!section.rows.length) continue;
    doc.body.append(el('h2', section.title));
    const table = el('table');
    if (section.columns) {
      const head = el('thead');
      const row = el('tr');
      section.columns.forEach(column => row.append(el('th', column)));
      head.append(row);
      table.append(head);
    }
    const body = el('tbody');
    for (const values of section.rows) {
      const row = el('tr');
      values.forEach((value, index) => row.append(!section.columns && index === 0 ? el('th', text(value)) : el('td', text(value))));
      body.append(row);
    }
    table.append(body);
    doc.body.append(table);
  }
  doc.body.append(el('p', `Printed ${new Date().toLocaleString('en-IN')}`, 'printed'));
  view.addEventListener('afterprint', () => window.setTimeout(() => frame.remove(), 0), { once: true });
  window.setTimeout(() => { view.focus(); view.print(); }, 50);
  // Clean up even if afterprint never fires.
  window.setTimeout(() => frame.isConnected && frame.remove(), 120_000);
  return true;
}
