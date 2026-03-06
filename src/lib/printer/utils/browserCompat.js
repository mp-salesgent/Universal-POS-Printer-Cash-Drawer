/**
 * @fileoverview Browser capability detection for POS printer connections.
 */

/**
 * Detected browser capabilities for printer connection methods.
 * @type {import('../types.js').PrinterCapabilities}
 */
export const printerCapabilities = {
  wifi:      true,                               // Always available in any browser over HTTPS
  usb:       typeof navigator !== 'undefined' && 'usb' in navigator,
  bluetooth: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
  webSerial: typeof navigator !== 'undefined' && 'serial' in navigator,
};

/**
 * Return a human-readable warning string if a connection type
 * is not supported in the current browser, or null if supported.
 * @param {'wifi'|'usb'|'bluetooth'|'webSerial'} type
 * @returns {string|null}
 */
export function getBrowserWarning(type) {
  if (printerCapabilities[type]) return null;

  const chromeTip = 'This feature requires Chrome or Edge (desktop).';

  switch (type) {
    case 'usb':
      return `WebUSB is not supported in this browser. ${chromeTip}`;
    case 'bluetooth':
      return `Web Bluetooth is not supported in this browser. ${chromeTip}`;
    case 'webSerial':
      return `Web Serial is not supported in this browser. ${chromeTip}`;
    default:
      return null;
  }
}

/**
 * Detect browser name for display purposes.
 * @returns {string}
 */
export function detectBrowser() {
  const ua = navigator?.userAgent || '';
  if (ua.includes('Edg/'))    return 'Edge';
  if (ua.includes('Chrome/')) return 'Chrome';
  if (ua.includes('Firefox/'))return 'Firefox';
  if (ua.includes('Safari/')) return 'Safari';
  return 'Unknown';
}

/**
 * Check if running on HTTPS (required for some SDK connections).
 * @returns {boolean}
 */
export function isHttps() {
  return typeof location !== 'undefined' && location.protocol === 'https:';
}

export default printerCapabilities;
