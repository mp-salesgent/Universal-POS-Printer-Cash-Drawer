/**
 * @fileoverview WebUSB adapter for receipt printers.
 *
 * Supported vendor IDs:
 *   0x04b8 — Epson
 *   0x0519 — STAR
 *   (any USB printer via generic filter)
 *
 * Requires Chrome or Edge (desktop). navigator.usb must exist.
 * Must be called from a user gesture (button click).
 */

const CHUNK_SIZE = 512; // Max bytes per USB transfer

/** Known printer vendor IDs */
const KNOWN_VENDORS = [
  { vendorId: 0x04b8, label: 'Epson' },
  { vendorId: 0x0519, label: 'STAR' },
];

/**
 * Find the bulk-OUT endpoint from a USB interface.
 * @param {USBInterface} iface
 * @returns {USBEndpoint|undefined}
 */
function findBulkOutEndpoint(iface) {
  return iface.alternate.endpoints.find(
    ep => ep.direction === 'out' && ep.type === 'bulk'
  );
}

export class WebUsbAdapter {
  constructor() {
    /** @type {USBDevice|null} */
    this._device           = null;
    this._endpointNumber   = null;
    this._interfaceNumber  = null;
  }

  /**
   * Request and open a USB printer device.
   * Must be called from a user gesture (e.g., button click).
   * @param {'epson'|'star'|'generic'} [brand='generic']
   * @returns {Promise<void>}
   */
  async connect(brand = 'generic') {
    if (!navigator.usb) {
      throw new Error('WebUSB is not supported in this browser. Use Chrome or Edge.');
    }

    // Build filter list
    let filters;
    if (brand === 'epson') {
      filters = [{ vendorId: 0x04b8 }];
    } else if (brand === 'star') {
      filters = [{ vendorId: 0x0519 }];
    } else {
      // Generic: show all known vendors first, then any
      filters = [...KNOWN_VENDORS.map(v => ({ vendorId: v.vendorId })), {}];
    }

    // Prompt user to pick a USB device
    this._device = await navigator.usb.requestDevice({ filters });

    await this._device.open();

    // Select configuration 1 (standard for most printers)
    if (this._device.configuration === null) {
      await this._device.selectConfiguration(1);
    }

    // Find an interface with a bulk-OUT endpoint
    let found = false;
    for (const iface of this._device.configuration.interfaces) {
      const ep = findBulkOutEndpoint(iface);
      if (ep) {
        this._interfaceNumber = iface.interfaceNumber;
        this._endpointNumber  = ep.endpointNumber;
        await this._device.claimInterface(iface.interfaceNumber);
        found = true;
        break;
      }
    }

    if (!found) {
      await this._device.close();
      this._device = null;
      throw new Error('No compatible bulk-OUT endpoint found on this USB device.');
    }
  }

  /**
   * Send ESC/POS bytes to the USB printer in chunks.
   * @param {Uint8Array} escPosBytes
   * @returns {Promise<void>}
   */
  async print(escPosBytes) {
    if (!this._device) throw new Error('USB printer not connected');

    // Send in CHUNK_SIZE chunks
    for (let offset = 0; offset < escPosBytes.length; offset += CHUNK_SIZE) {
      const chunk = escPosBytes.slice(offset, offset + CHUNK_SIZE);
      const result = await this._device.transferOut(this._endpointNumber, chunk);
      if (result.status !== 'ok') {
        throw new Error(`USB transfer failed at offset ${offset}: ${result.status}`);
      }
    }
  }

  /**
   * Open the cash drawer via ESC/POS drawer-kick bytes.
   * @param {2|5} [pin=2]
   * @returns {Promise<void>}
   */
  async openDrawer(pin = 2) {
    const bytes = pin === 5
      ? new Uint8Array([0x1b, 0x70, 0x01, 0x19, 0x78])
      : new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0x78]);
    await this.print(bytes);
  }

  /** Release USB interface and close device. */
  async disconnect() {
    if (!this._device) return;
    try {
      await this._device.releaseInterface(this._interfaceNumber);
      await this._device.close();
    } catch (_) { /* ignore */ }
    this._device          = null;
    this._endpointNumber  = null;
    this._interfaceNumber = null;
  }

  /** @returns {boolean} */
  get isConnected() {
    return !!this._device;
  }

  /** @returns {string|null} Device name if connected */
  get deviceName() {
    return this._device
      ? `${this._device.manufacturerName ?? ''} ${this._device.productName ?? ''}`.trim() || 'USB Printer'
      : null;
  }
}

export default WebUsbAdapter;
