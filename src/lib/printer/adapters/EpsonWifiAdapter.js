/**
 * @fileoverview Epson Wi-Fi / Ethernet adapter using the Epson ePOS SDK.
 *
 * Requires the Epson ePOS SDK script loaded in index.html:
 *   <script src="https://cdn.epson-biz.com/modules/sd/epson-epos-sdk/2.x.x/epos-2.x.x.js"></script>
 *   Or the bundled version: /public/epson-epos.js
 *
 * Connection flow:
 *   1. Creates an ePOSDevice instance
 *   2. Connects via WebSocket to wss://{ip}:{port}/cgi-bin/epos/service.cgi
 *   3. Creates a Printer device on the ePOSDevice
 *   4. Sends ESC/POS commands
 */

const DEFAULT_PORT   = 8043; // Epson HTTPS port (use 8008 for HTTP)
const DEVICE_ID      = 'local_printer';
const DEVICE_TYPE    = 'type_printer';
const CRYPTO_ENABLED = false;

export class EpsonWifiAdapter {
  constructor() {
    this._eposDevice = null;
    this._printer    = null;
    this._ip         = null;
    this._port       = DEFAULT_PORT;
  }

  /**
   * Connect to an Epson printer over Wi-Fi using the ePOS SDK.
   * @param {string} ip
   * @param {number} [port]
   * @returns {Promise<void>}
   */
  connect(ip, port = DEFAULT_PORT) {
    return new Promise((resolve, reject) => {
      if (!window.epson?.ePOSDevice) {
        return reject(new Error(
          'Epson ePOS SDK not loaded. Add the SDK <script> tag to index.html.'
        ));
      }

      this._ip   = ip;
      this._port = port;
      this._eposDevice = new window.epson.ePOSDevice();

      this._eposDevice.connect(ip, port, (result) => {
        if (result !== 'OK' && result !== 'SSL_CONNECT_OK') {
          return reject(new Error(
            `Epson connection failed: ${result}. ` +
            `Tip: Open https://${ip}:${port} in a tab first to trust the self-signed cert.`
          ));
        }

        this._eposDevice.createDevice(
          DEVICE_ID,
          this._eposDevice[DEVICE_TYPE],
          { crypto: CRYPTO_ENABLED, buffer: false },
          (deviceObj, code) => {
            if (code !== 'OK') {
              return reject(new Error(`Failed to create Epson printer device: ${code}`));
            }
            this._printer = deviceObj;
            this._printer.timeout = 15000;
            resolve();
          }
        );
      });
    });
  }

  /**
   * Send raw ESC/POS bytes to the printer.
   * Uses the SDK's addCommand() + sendData() path.
   * @param {Uint8Array} escPosBytes
   * @returns {Promise<void>}
   */
  print(escPosBytes) {
    return new Promise((resolve, reject) => {
      if (!this._printer) return reject(new Error('Epson printer not connected'));

      this._printer.onreceive = (res) => {
        if (res.success) resolve();
        else reject(new Error(`Epson print error: ${res.code}`));
      };

      this._printer.onerror = (err) => reject(new Error(`Epson error: ${err.status}`));

      // Feed raw bytes using addCommand
      this._printer.addCommand(escPosBytes);
      this._printer.sendData();
    });
  }

  /**
   * Open the cash drawer via printer.
   * Uses DRAWER_1 pin with a 100ms pulse.
   * @returns {Promise<void>}
   */
  openDrawer() {
    return new Promise((resolve, reject) => {
      if (!this._printer) return reject(new Error('Epson printer not connected'));

      this._printer.onreceive = (res) => {
        if (res.success) resolve();
        else reject(new Error(`Epson drawer error: ${res.code}`));
      };

      this._printer.onerror = (err) => reject(new Error(`Epson error: ${err.status}`));

      // addPulse: DRAWER_1, PULSE_100
      this._printer.addPulse(
        this._printer.DRAWER_1,
        this._printer.PULSE_100
      );
      this._printer.sendData();
    });
  }

  /** Disconnect from the printer. */
  disconnect() {
    try {
      if (this._printer   && this._eposDevice) {
        this._eposDevice.deleteDevice(this._printer, () => {});
      }
      if (this._eposDevice) {
        this._eposDevice.disconnect();
      }
    } catch (_) { /* ignore */ }

    this._printer    = null;
    this._eposDevice = null;
  }

  /** @returns {boolean} */
  get isConnected() {
    return !!this._printer;
  }
}

export default EpsonWifiAdapter;
