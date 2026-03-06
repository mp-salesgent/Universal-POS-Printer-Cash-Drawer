/**
 * @fileoverview ESC/POS command builder for thermal receipt printers.
 * Supports any printer that accepts raw ESC/POS commands.
 */

// ----- ESC/POS Command Constants -----
const ESC = 0x1b;
const GS  = 0x1d;
const LF  = 0x0a;
const NUL = 0x00;

const CMD = {
  INIT:           [ESC, 0x40],
  ALIGN_LEFT:     [ESC, 0x61, 0x00],
  ALIGN_CENTER:   [ESC, 0x61, 0x01],
  ALIGN_RIGHT:    [ESC, 0x61, 0x02],
  BOLD_ON:        [ESC, 0x45, 0x01],
  BOLD_OFF:       [ESC, 0x45, 0x00],
  DOUBLE_SIZE_ON: [GS,  0x21, 0x11],
  DOUBLE_SIZE_OFF:[GS,  0x21, 0x00],
  CUT_FULL:       [GS,  0x56, 0x00],
  CUT_PARTIAL:    [GS,  0x56, 0x01],
  DRAWER_PIN2:    [ESC, 0x70, 0x00, 0x19, 0x78],
  DRAWER_PIN5:    [ESC, 0x70, 0x01, 0x19, 0x78],
  // QR Code commands
  QR_MODEL:       [GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00],
  QR_SIZE:        [GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x06],
  QR_CORRECTION:  [GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x30],
  QR_PRINT:       [GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30],
};

/**
 * Code Page 437 mapping table (Unicode → CP437).
 * Only covers common characters used in receipts.
 */
const CP437_MAP = {
  '€': 0xee, '©': 0xa9, '®': 0xae, '™': 0x99,
  '£': 0x9c, '¥': 0x9d, '°': 0xf8, '±': 0xf1,
  '¿': 0xa8, '¡': 0xad, 'á': 0xa0, 'é': 0x82,
  'í': 0xa1, 'ó': 0xa2, 'ú': 0xa3, 'ñ': 0xa4,
  'Ñ': 0xa5, 'ç': 0x87, 'à': 0x85, 'è': 0x8a,
  'ì': 0x8d, 'ò': 0x95, 'ù': 0x97, 'ü': 0x81,
  'Ü': 0x9a, 'ä': 0x84, 'Ä': 0x8e, 'ö': 0x94,
  'Ö': 0x99, '─': 0xc4, '═': 0xcd, '█': 0xdb,
};

/**
 * Convert a string to CP437 byte array.
 * @param {string} str
 * @returns {number[]}
 */
function toCP437(str) {
  const bytes = [];
  for (const char of str) {
    const code = char.charCodeAt(0);
    if (code < 0x80) {
      bytes.push(code);
    } else if (CP437_MAP[char] !== undefined) {
      bytes.push(CP437_MAP[char]);
    } else {
      bytes.push(0x3f); // '?' fallback
    }
  }
  return bytes;
}

/**
 * Fluent ESC/POS command builder.
 * @example
 * const bytes = new EscPosBuilder()
 *   .init()
 *   .align('center')
 *   .bold(true)
 *   .text('STORE NAME')
 *   .newLine()
 *   .bold(false)
 *   .cutPaper()
 *   .build();
 */
export class EscPosBuilder {
  constructor() {
    /** @type {number[]} */
    this._buffer = [];
  }

  /**
   * Append raw bytes to the buffer.
   * @param {number[]} bytes
   * @returns {this}
   */
  _push(bytes) {
    this._buffer.push(...bytes);
    return this;
  }

  /** Initialize printer (clears settings). @returns {this} */
  init() {
    return this._push(CMD.INIT);
  }

  /**
   * Set text alignment.
   * @param {'left'|'center'|'right'} pos
   * @returns {this}
   */
  align(pos) {
    if (pos === 'center') return this._push(CMD.ALIGN_CENTER);
    if (pos === 'right')  return this._push(CMD.ALIGN_RIGHT);
    return this._push(CMD.ALIGN_LEFT);
  }

  /**
   * Toggle bold text.
   * @param {boolean} on
   * @returns {this}
   */
  bold(on) {
    return this._push(on ? CMD.BOLD_ON : CMD.BOLD_OFF);
  }

  /**
   * Toggle double-size text.
   * @param {1|2} size
   * @returns {this}
   */
  fontSize(size) {
    return this._push(size === 2 ? CMD.DOUBLE_SIZE_ON : CMD.DOUBLE_SIZE_OFF);
  }

  /**
   * Print a text string (CP437 encoded).
   * @param {string} str
   * @returns {this}
   */
  text(str) {
    return this._push(toCP437(str));
  }

  /**
   * Print one or more newlines.
   * @param {number} [count=1]
   * @returns {this}
   */
  newLine(count = 1) {
    for (let i = 0; i < count; i++) this._buffer.push(LF);
    return this;
  }

  /**
   * Print a full-width divider line.
   * @param {string} [char='-'] - Character to repeat
   * @param {number} [width=48]
   * @returns {this}
   */
  divider(char = '-', width = 48) {
    return this.text(char.repeat(width)).newLine();
  }

  /**
   * Print two strings side-by-side filling a line.
   * @param {string} left
   * @param {string} right
   * @param {number} [width=48]
   * @returns {this}
   */
  twoColumn(left, right, width = 48) {
    const gap = Math.max(1, width - left.length - right.length);
    return this.text(left + ' '.repeat(gap) + right).newLine();
  }

  /**
   * Print a three-column line (name, qty, total).
   * @param {string} name
   * @param {string} qty
   * @param {string} total
   * @param {number} [width=48]
   * @returns {this}
   */
  threeColumn(name, qty, total, width = 48) {
    const qtyPad = 6;
    const totalPad = 8;
    const namePad = width - qtyPad - totalPad;
    const nameStr = name.length > namePad ? name.substring(0, namePad - 1) + '…' : name;
    const line = nameStr.padEnd(namePad) + qty.padStart(qtyPad) + total.padStart(totalPad);
    return this.text(line).newLine();
  }

  /**
   * Print a QR code.
   * @param {string} data
   * @param {number} [size=6]
   * @returns {this}
   */
  qrCode(data, size = 6) {
    const dataBytes = toCP437(data);
    const storeLength = dataBytes.length + 3;
    const pL = storeLength & 0xff;
    const pH = (storeLength >> 8) & 0xff;

    // Set QR model
    this._push(CMD.QR_MODEL);
    // Set size
    this._push([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, size]);
    // Set error correction
    this._push(CMD.QR_CORRECTION);
    // Store data
    this._push([GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30, ...dataBytes]);
    // Print
    this._push(CMD.QR_PRINT);
    return this;
  }

  /**
   * Print barcode (Code 39).
   * @param {string} data
   * @param {'CODE39'|'CODE128'} [type='CODE39']
   * @returns {this}
   */
  barcode(data, type = 'CODE39') {
    const typeCode = type === 'CODE128' ? 0x49 : 0x45; // CODE128=73, CODE39=69
    const dataBytes = toCP437(data);
    this._push([GS, 0x6b, typeCode, dataBytes.length]);
    this._push(dataBytes);
    return this;
  }

  /**
   * Cut the paper.
   * @param {boolean} [full=false] - Full cut vs partial cut
   * @returns {this}
   */
  cutPaper(full = false) {
    this.newLine(4);
    return this._push(full ? CMD.CUT_FULL : CMD.CUT_PARTIAL);
  }

  /**
   * Open the cash drawer.
   * @param {2|5} [pin=2] - Drawer kick pin (2 or 5)
   * @returns {this}
   */
  drawerKick(pin = 2) {
    return this._push(pin === 5 ? CMD.DRAWER_PIN5 : CMD.DRAWER_PIN2);
  }

  /**
   * Build the final byte array.
   * @returns {Uint8Array}
   */
  build() {
    return new Uint8Array(this._buffer);
  }

  /**
   * Reset the buffer.
   * @returns {this}
   */
  reset() {
    this._buffer = [];
    return this;
  }
}

export default EscPosBuilder;
