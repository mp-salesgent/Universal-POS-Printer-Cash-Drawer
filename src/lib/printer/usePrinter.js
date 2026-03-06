/**
 * @fileoverview Main React hook for universal POS printer integration.
 *
 * Usage:
 *   const { connect, disconnect, print, openDrawer, status, error, connectionType, printerBrand } = usePrinter();
 */

import { useState, useCallback, useRef } from 'react';
import { EpsonWifiAdapter }  from './adapters/EpsonWifiAdapter.js';
import { StarWifiAdapter }   from './adapters/StarWifiAdapter.js';
import { WebUsbAdapter }     from './adapters/WebUsbAdapter.js';
import { BluetoothAdapter }  from './adapters/BluetoothAdapter.js';
import { PrintQueue }        from './utils/printQueue.js';
import { formatReceipt, formatTestReceipt } from './formatReceipt.js';

const STORAGE_KEY = 'pos_printer_config';

/**
 * Load saved config from localStorage.
 * @returns {import('./types.js').PrinterConfig|null}
 */
function loadSavedConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Save config to localStorage.
 * @param {import('./types.js').PrinterConfig} config
 */
function saveConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch { /* ignore */ }
}

/**
 * Create the correct adapter instance for a given config.
 * @param {import('./types.js').PrinterConfig} config
 * @returns {{ adapter: object, label: string }}
 */
function createAdapter(config) {
  switch (config.type) {
    case 'wifi':
      if (config.brand === 'epson') return { adapter: new EpsonWifiAdapter(),  label: 'Epson Wi-Fi' };
      if (config.brand === 'star')  return { adapter: new StarWifiAdapter(),   label: 'STAR Wi-Fi' };
      // Generic Wi-Fi — use STAR adapter (StarWebPRNT or raw ESC/POS)
      return { adapter: new StarWifiAdapter(), label: 'Generic Wi-Fi' };

    case 'usb':
      return { adapter: new WebUsbAdapter(), label: `USB (${config.brand})` };

    case 'bluetooth':
      return { adapter: new BluetoothAdapter(), label: `Bluetooth (${config.brand})` };

    default:
      throw new Error(`Unknown connection type: ${config.type}`);
  }
}

/**
 * Universal POS printer hook.
 *
 * @param {{ onPrintError?: (msg: string) => void }} [options]
 * @returns {{
 *   connect: (config: import('./types.js').PrinterConfig) => Promise<void>,
 *   disconnect: () => void,
 *   print: (receiptData: import('./types.js').ReceiptData) => Promise<void>,
 *   openDrawer: () => Promise<void>,
 *   testPrint: () => Promise<void>,
 *   status: import('./types.js').PrinterStatus,
 *   error: string|null,
 *   connectionType: import('./types.js').ConnectionType,
 *   printerBrand: import('./types.js').PrinterBrand,
 *   printerLabel: string|null,
 *   savedConfig: import('./types.js').PrinterConfig|null,
 *   lastReceipt: import('./types.js').ReceiptData|null,
 *   queueState: { pending: number, processing: boolean, lastError: string|null },
 *   triggerPostSalePrint: (receiptData: import('./types.js').ReceiptData) => Promise<void>,
 *   paperWidth: number,
 *   setPaperWidth: (w: number) => void,
 * }}
 */
export function usePrinter(options = {}) {
  const [status,         setStatus]         = useState('disconnected');
  const [error,          setError]           = useState(null);
  const [connectionType, setConnectionType]  = useState(null);
  const [printerBrand,   setPrinterBrand]    = useState(null);
  const [printerLabel,   setPrinterLabel]    = useState(null);
  const [lastReceipt,    setLastReceipt]     = useState(null);
  const [paperWidth,     setPaperWidth]      = useState(48);
  const [queueState,     setQueueState]      = useState({ pending: 0, processing: false, lastError: null });
  const [savedConfig,    setSavedConfig]     = useState(loadSavedConfig);

  /** @type {React.MutableRefObject<object|null>} */
  const adapterRef = useRef(null);
  /** @type {React.MutableRefObject<PrintQueue|null>} */
  const queueRef   = useRef(null);

  // ── Internal helpers ────────────────────────────────────────────────────────

  const _setError = useCallback((msg) => {
    setError(msg);
    setStatus('error');
    options.onPrintError?.(msg);
  }, [options]);

  const _ensureQueue = useCallback(() => {
    if (!queueRef.current) {
      queueRef.current = new PrintQueue(
        async (receiptData) => {
          const bytes = formatReceipt(receiptData, paperWidth);
          await adapterRef.current.print(bytes);
        },
        setQueueState
      );
    }
    return queueRef.current;
  }, [paperWidth]);

  // ── connect ─────────────────────────────────────────────────────────────────

  const connect = useCallback(async (config) => {
    // Disconnect existing adapter first
    if (adapterRef.current) {
      try { adapterRef.current.disconnect?.(); } catch { /* ignore */ }
      adapterRef.current = null;
      queueRef.current   = null;
    }

    setStatus('connecting');
    setError(null);
    setConnectionType(config.type ?? null);
    setPrinterBrand(config.brand ?? null);

    try {
      const { adapter, label } = createAdapter(config);
      adapterRef.current = adapter;
      setPrinterLabel(label);

      // Call adapter-specific connect with the right args
      if (config.type === 'wifi') {
        const port = config.port ?? (config.brand === 'epson' ? 8043 : undefined);
        await adapter.connect(config.ip, port);
      } else if (config.type === 'usb') {
        await adapter.connect(config.brand);
      } else if (config.type === 'bluetooth') {
        await adapter.connect(config.brand);
      }

      saveConfig(config);
      setSavedConfig(config);
      setStatus('ready');
      setError(null);
    } catch (err) {
      adapterRef.current = null;
      _setError(err?.message ?? 'Connection failed');
      throw err; // Re-throw so callers (e.g. wizard) can handle the failure correctly
    }
  }, [_setError]);

  // ── disconnect ──────────────────────────────────────────────────────────────

  const disconnect = useCallback(() => {
    try { adapterRef.current?.disconnect?.(); } catch { /* ignore */ }
    adapterRef.current = null;
    queueRef.current   = null;
    setStatus('disconnected');
    setConnectionType(null);
    setPrinterBrand(null);
    setPrinterLabel(null);
    setError(null);
  }, []);

  // ── print ───────────────────────────────────────────────────────────────────

  const print = useCallback(async (receiptData) => {
    if (!adapterRef.current) throw new Error('Printer not connected');

    setStatus('printing');
    try {
      await _ensureQueue().enqueue(receiptData);
      setLastReceipt(receiptData);
      setStatus('ready');
    } catch (err) {
      _setError(err?.message ?? 'Print failed');
      throw err;
    }
  }, [_ensureQueue, _setError]);

  // ── openDrawer ──────────────────────────────────────────────────────────────

  const openDrawer = useCallback(async () => {
    if (!adapterRef.current) throw new Error('Printer not connected');
    try {
      await adapterRef.current.openDrawer();
    } catch (err) {
      _setError(err?.message ?? 'Drawer open failed');
      throw err;
    }
  }, [_setError]);

  // ── testPrint ───────────────────────────────────────────────────────────────

  const testPrint = useCallback(async () => {
    if (!adapterRef.current) throw new Error('Printer not connected');
    setStatus('printing');
    try {
      const bytes = formatTestReceipt(paperWidth);
      await adapterRef.current.print(bytes);
      setStatus('ready');
    } catch (err) {
      _setError(err?.message ?? 'Test print failed');
      throw err;
    }
  }, [paperWidth, _setError]);

  // ── triggerPostSalePrint ────────────────────────────────────────────────────

  const triggerPostSalePrint = useCallback(async (receiptData) => {
    await print(receiptData);
    // Small delay then open drawer
    await new Promise(r => setTimeout(r, 300));
    await openDrawer();
  }, [print, openDrawer]);

  return {
    connect,
    disconnect,
    print,
    openDrawer,
    testPrint,
    triggerPostSalePrint,
    status,
    error,
    connectionType,
    printerBrand,
    printerLabel,
    savedConfig,
    lastReceipt,
    queueState,
    paperWidth,
    setPaperWidth,
  };
}

export default usePrinter;
