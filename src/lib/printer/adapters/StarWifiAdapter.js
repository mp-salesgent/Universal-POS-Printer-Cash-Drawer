/**
 * @fileoverview STAR Receipt Printer Wi-Fi adapter using StarWebPRNT protocol.
 *
 * Sends commands via HTTP POST to:
 *   http://{ip}/StarWebPRNT/SendMessage
 *
 * ⚠️  CORS / Mixed-Content Note:
 *   STAR printers listen on HTTP (port 80) by default.
 *   If your POS is served over HTTPS, browsers will block HTTP requests
 *   as Mixed Content. Workarounds:
 *   1. Use STAR HTTPS endpoint if the printer firmware supports it (port 443).
 *   2. Use the printer's HTTP access from the LAN only (http:// POS deployment).
 *   3. Configure printer's IP in the browser's allowed mixed-content exceptions.
 *   See README.md for full details.
 */

// ESC/POS drawer kick bytes
const DRAWER_KICK_BYTES = [0x1b, 0x70, 0x00, 0x19, 0x78];

/**
 * Build a StarWebPRNT XML envelope around raw ESC/POS bytes.
 * @param {number[]} bytes
 * @returns {string} XML string
 */
function buildStarXml(bytes) {
  // Convert bytes to hex-encoded <data> elements
  const hexData = bytes.map(b => b.toString(16).padStart(2, '0').toUpperCase()).join('');
  return `<?xml version="1.0" encoding="utf-8"?>
<StarWebPRNT>
  <Request>
    <Data>${hexData}</Data>
  </Request>
</StarWebPRNT>`;
}

export class StarWifiAdapter {
  /**
   * @param {string} [protocol='http'] - 'http' or 'https'
   */
  constructor(protocol = 'http') {
    this._ip       = null;
    this._protocol = protocol;
    this._endpoint = null;
    this._reachable = false;
  }

  /**
   * Verify the printer is reachable.
   * @param {string} ip
   * @param {'http'|'https'} [protocol='http']
   * @returns {Promise<void>}
   */
  async connect(ip, protocol = 'http') {
    this._ip       = ip;
    this._protocol = protocol;
    this._endpoint = `${protocol}://${ip}/StarWebPRNT/SendMessage`;

    // Warn about mixed content
    if (typeof location !== 'undefined' &&
        location.protocol === 'https:' &&
        protocol === 'http') {
      console.warn(
        '[StarWifi] Mixed-Content warning: Your app runs on HTTPS but the STAR printer ' +
        `uses HTTP (${this._endpoint}). Browsers block this. ` +
        'See README for workarounds.'
      );
    }

    // Light connectivity check — GET printer status page
    try {
      await fetch(`${protocol}://${ip}/`, { method: 'HEAD', mode: 'no-cors', signal: AbortSignal.timeout(5000) });
      this._reachable = true;
    } catch (err) {
      this._reachable = false;
      throw new Error(
        `Cannot reach STAR printer at ${protocol}://${ip}. ` +
        `Ensure the printer is online and ${protocol === 'http' ? 'review the Mixed-Content note in README.' : 'the HTTPS cert is valid.'}`
      );
    }
  }

  /**
   * Send raw ESC/POS bytes to the STAR printer.
   * @param {Uint8Array} escPosBytes
   * @returns {Promise<void>}
   */
  async print(escPosBytes) {
    if (!this._endpoint) throw new Error('STAR printer not connected');

    const xmlBody = buildStarXml(Array.from(escPosBytes));

    const res = await fetch(this._endpoint, {
      method:  'POST',
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
      body:    xmlBody,
      mode:    'cors',
    });

    if (!res.ok) {
      throw new Error(`STAR print failed: HTTP ${res.status} ${res.statusText}`);
    }
  }

  /**
   * Open the cash drawer.
   * Sends raw ESC/POS drawer-kick bytes embedded in StarWebPRNT XML.
   * @returns {Promise<void>}
   */
  async openDrawer() {
    if (!this._endpoint) throw new Error('STAR printer not connected');

    const xmlBody = buildStarXml(DRAWER_KICK_BYTES);

    const res = await fetch(this._endpoint, {
      method:  'POST',
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
      body:    xmlBody,
      mode:    'cors',
    });

    if (!res.ok) {
      throw new Error(`STAR drawer open failed: HTTP ${res.status} ${res.statusText}`);
    }
  }

  /** Mark as disconnected (STAR is stateless HTTP — just reset state). */
  disconnect() {
    this._ip        = null;
    this._endpoint  = null;
    this._reachable = false;
  }

  /** @returns {boolean} */
  get isConnected() {
    return this._reachable;
  }
}

export default StarWifiAdapter;
