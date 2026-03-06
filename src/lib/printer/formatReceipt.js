/**
 * @fileoverview Receipt formatter — converts ReceiptData into ESC/POS bytes.
 */

import { EscPosBuilder } from './EscPosBuilder.js';

/**
 * Format currency with $ sign.
 * @param {number} amount
 * @returns {string}
 */
function fmt(amount) {
  return `$${Math.abs(amount).toFixed(2)}`;
}

/**
 * Format a Date as human-readable date and time strings.
 * @param {Date} date
 * @returns {{ dateStr: string, timeStr: string }}
 */
function formatDateTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  const dateStr = d.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return { dateStr, timeStr };
}

/**
 * Build a complete receipt ESC/POS byte sequence.
 * @param {import('./types.js').ReceiptData} data
 * @param {number} [paperWidth=48] - Characters per line (48 = 80mm, 32 = 58mm)
 * @returns {Uint8Array}
 */
export function formatReceipt(data, paperWidth = 48) {
  const b = new EscPosBuilder();
  const { dateStr, timeStr } = formatDateTime(data.timestamp);
  const W = paperWidth;

  b.init();

  // ── Header ──────────────────────────────────────────────────────────────────
  b.align('center');
  b.bold(true).fontSize(2);
  b.text(data.storeName).newLine();
  b.fontSize(1).bold(false);

  if (data.storeAddress) b.text(data.storeAddress).newLine();
  if (data.storePhone)   b.text(data.storePhone).newLine();

  b.newLine();
  b.divider('=', W);

  // ── Transaction info ─────────────────────────────────────────────────────────
  b.align('left');
  b.text(`Transaction: #${data.transactionId}`).newLine();
  b.text(`Date: ${dateStr}  Time: ${timeStr}`).newLine();
  b.divider('-', W);

  // ── Column headers ───────────────────────────────────────────────────────────
  b.bold(true);
  b.threeColumn('Item', 'Qty', 'Total', W);
  b.bold(false);
  b.divider('-', W);

  // ── Line items ───────────────────────────────────────────────────────────────
  for (const item of data.items) {
    b.threeColumn(item.name, `x${item.qty}`, fmt(item.total), W);
  }

  b.divider('-', W);

  // ── Totals ───────────────────────────────────────────────────────────────────
  b.twoColumn('Subtotal:', fmt(data.subtotal), W);
  b.twoColumn('Tax:', fmt(data.tax), W);

  if (data.discount) {
    b.twoColumn('Discount:', `-${fmt(data.discount)}`, W);
  }

  b.divider('=', W);
  b.bold(true).fontSize(2);
  b.twoColumn('TOTAL:', fmt(data.total), W);
  b.fontSize(1).bold(false);
  b.divider('=', W);

  // ── Payment ──────────────────────────────────────────────────────────────────
  b.twoColumn('Payment:', data.paymentMethod, W);
  if (data.amountPaid != null) b.twoColumn('Paid:', fmt(data.amountPaid), W);
  if (data.change     != null) b.twoColumn('Change:', fmt(data.change), W);

  b.divider('-', W);

  // ── Footer ───────────────────────────────────────────────────────────────────
  b.align('center');
  b.text(data.footer || 'Thank you for visiting!').newLine();
  b.newLine();

  // QR code — transaction ID for lookup
  b.qrCode(`TXN:${data.transactionId}`, 6);
  b.newLine(2);

  b.divider('=', W);

  // ── Duplicate copy ────────────────────────────────────────────────────────────
  if (data.printDuplicate) {
    b.align('center').text('--- DUPLICATE COPY ---').newLine();
    // Re-print a minimal summary
    b.align('left');
    b.text(`Transaction: #${data.transactionId}`).newLine();
    b.twoColumn('TOTAL:', fmt(data.total), W);
    b.twoColumn('Payment:', data.paymentMethod, W);
    b.newLine(2);
    b.divider('=', W);
  }

  // ── Paper cut ────────────────────────────────────────────────────────────────
  b.cutPaper(false);

  return b.build();
}

/**
 * Build a minimal test-print receipt.
 * @param {number} [paperWidth=48]
 * @returns {Uint8Array}
 */
export function formatTestReceipt(paperWidth = 48) {
  return formatReceipt(
    {
      storeName:     'TEST PRINT OK',
      storeAddress:  'Printer is connected!',
      storePhone:    '',
      items:         [{ name: 'Test Item', qty: 1, unitPrice: 0, total: 0 }],
      subtotal:      0,
      tax:           0,
      total:         0,
      paymentMethod: 'Test',
      transactionId: 'TEST-001',
      timestamp:     new Date(),
      footer:        'Setup complete. Ready to print.',
    },
    paperWidth
  );
}

export default formatReceipt;
