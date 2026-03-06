/**
 * @fileoverview Public API surface for the Universal POS Printer module.
 *
 * Usage:
 *   import { usePrinter, EscPosBuilder, formatReceipt, printerCapabilities } from '@/lib/printer';
 */

// Hook
export { usePrinter }              from './usePrinter.js';

// Core utilities
export { EscPosBuilder }           from './EscPosBuilder.js';
export { formatReceipt, formatTestReceipt } from './formatReceipt.js';

// Browser capability detection
export { printerCapabilities, getBrowserWarning, detectBrowser, isHttps }
  from './utils/browserCompat.js';

// Queue
export { PrintQueue }              from './utils/printQueue.js';

// Adapters (for advanced use / custom brand integrations)
export { EpsonWifiAdapter }        from './adapters/EpsonWifiAdapter.js';
export { StarWifiAdapter }         from './adapters/StarWifiAdapter.js';
export { WebUsbAdapter }           from './adapters/WebUsbAdapter.js';
export { BluetoothAdapter }        from './adapters/BluetoothAdapter.js';
