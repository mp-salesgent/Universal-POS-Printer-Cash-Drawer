/**
 * @fileoverview Web Bluetooth adapter for BLE receipt printers.
 *
 * Supports:
 *   - Epson BLE (TM-P60II, TM-P80, etc.) — uses standard Serial Port Profile / custom GATT
 *   - STAR BLE (SM-L series, etc.) — uses standard GATT
 *   - Generic ESC/POS over BLE (SPP-like GATT service)
 *
 * Requires Chrome or Edge (desktop). navigator.bluetooth must exist.
 * Must be called from a user gesture.
 *
 * Reference GATT UUIDs:
 *   Standard SPP:  service 0000110b-0000-1000-8000-00805f9b34fb
 *   Epson custom:  service e7810a71-73ae-499d-8c15-faa9aef0c3f2
 *   STAR custom:   service 00001101-0000-1000-8000-00805f9b34fb
 *   Generic write: characteristic 0000110b-0000-1000-8000-00805f9b34fb
 */

const CHUNK_SIZE = 512;

// GATT Service & Characteristic UUIDs by brand
const GATT_PROFILES = {
  epson: {
    serviceUUIDs:    ['e7810a71-73ae-499d-8c15-faa9aef0c3f2'],
    writeCharUUIDs:  ['bef8d6c9-9c21-4c9e-b632-bd58c1009f9f'],
  },
  star: {
    serviceUUIDs:    ['00001101-0000-1000-8000-00805f9b34fb'],
    writeCharUUIDs:  ['00001101-0000-1000-8000-00805f9b34fb'],
  },
  generic: {
    serviceUUIDs:    [
      '000018f0-0000-1000-8000-00805f9b34fb', // generic ESC/POS BLE
      'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Epson
      '00001101-0000-1000-8000-00805f9b34fb', // SPP
    ],
    writeCharUUIDs:  [
      '00002af1-0000-1000-8000-00805f9b34fb',
      'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
    ],
  },
};

export class BluetoothAdapter {
  constructor() {
    /** @type {BluetoothDevice|null} */
    this._device      = null;
    /** @type {BluetoothRemoteGATTCharacteristic|null} */
    this._writeChar   = null;
    this._server      = null;
  }

  /**
   * Scan and pair a Bluetooth printer.
   * Must be triggered from a user gesture.
   * @param {'epson'|'star'|'generic'} [brand='generic']
   * @returns {Promise<void>}
   */
  async connect(brand = 'generic') {
    if (!navigator.bluetooth) {
      throw new Error('Web Bluetooth is not supported. Use Chrome or Edge (desktop).');
    }

    const profile = GATT_PROFILES[brand] ?? GATT_PROFILES.generic;

    this._device = await navigator.bluetooth.requestDevice({
      filters:         profile.serviceUUIDs.map(uuid => ({ services: [uuid] })),
      optionalServices: profile.serviceUUIDs,
    });

    this._server = await this._device.gatt.connect();

    // Try each known service UUID until one works
    let writeChar = null;
    for (const svcUUID of profile.serviceUUIDs) {
      try {
        const service = await this._server.getPrimaryService(svcUUID);
        for (const charUUID of profile.writeCharUUIDs) {
          try {
            const char = await service.getCharacteristic(charUUID);
            if (char.properties.writeWithoutResponse || char.properties.write) {
              writeChar = char;
              break;
            }
          } catch (_) { /* characteristic not found, try next */ }
        }
        if (writeChar) break;
      } catch (_) { /* service not found, try next UUID */ }
    }

    if (!writeChar) {
      await this._server.disconnect();
      throw new Error(
        'No writable GATT characteristic found. ' +
        'Ensure the printer is in pairing mode and the correct brand is selected.'
      );
    }

    this._writeChar = writeChar;

    // Listen for unexpected disconnect
    this._device.addEventListener('gattserverdisconnected', () => {
      this._writeChar = null;
      this._server    = null;
    });
  }

  /**
   * Write ESC/POS bytes to the BLE characteristic in chunks.
   * @param {Uint8Array} escPosBytes
   * @returns {Promise<void>}
   */
  async print(escPosBytes) {
    if (!this._writeChar) throw new Error('Bluetooth printer not connected');

    const useResponse = this._writeChar.properties.write &&
                        !this._writeChar.properties.writeWithoutResponse;

    for (let offset = 0; offset < escPosBytes.length; offset += CHUNK_SIZE) {
      const chunk = escPosBytes.slice(offset, offset + CHUNK_SIZE);
      if (useResponse) {
        await this._writeChar.writeValue(chunk);
      } else {
        await this._writeChar.writeValueWithoutResponse(chunk);
      }
      // Small delay between chunks to avoid buffer overflow
      await new Promise(r => setTimeout(r, 20));
    }
  }

  /**
   * Open the cash drawer via ESC/POS bytes.
   * @returns {Promise<void>}
   */
  async openDrawer() {
    await this.print(new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0x78]));
  }

  /** Disconnect from the BLE device. */
  disconnect() {
    try { this._server?.disconnect(); } catch (_) {}
    this._device    = null;
    this._writeChar = null;
    this._server    = null;
  }

  /** @returns {boolean} */
  get isConnected() {
    return !!this._writeChar;
  }

  /** @returns {string|null} */
  get deviceName() {
    return this._device?.name ?? null;
  }
}

export default BluetoothAdapter;
