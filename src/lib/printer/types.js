/**
 * @fileoverview Type definitions (JSDoc) for the Universal POS Printer module.
 */

/**
 * @typedef {'disconnected'|'connecting'|'ready'|'printing'|'error'} PrinterStatus
 */

/**
 * @typedef {'wifi'|'usb'|'bluetooth'|null} ConnectionType
 */

/**
 * @typedef {'epson'|'star'|'generic'|null} PrinterBrand
 */

/**
 * @typedef {Object} WifiConfig
 * @property {'wifi'} type
 * @property {'epson'|'star'|'generic'} brand
 * @property {string} ip
 * @property {number} [port]
 */

/**
 * @typedef {Object} UsbConfig
 * @property {'usb'} type
 * @property {'epson'|'star'|'generic'} brand
 */

/**
 * @typedef {Object} BluetoothConfig
 * @property {'bluetooth'} type
 * @property {'epson'|'star'|'generic'} brand
 */

/**
 * @typedef {WifiConfig|UsbConfig|BluetoothConfig} PrinterConfig
 */

/**
 * @typedef {Object} ReceiptItem
 * @property {string} name
 * @property {number} qty
 * @property {number} unitPrice
 * @property {number} total
 */

/**
 * @typedef {Object} ReceiptData
 * @property {string} storeName
 * @property {string} [storeAddress]
 * @property {string} [storePhone]
 * @property {string} [logoBase64]      - Base64 encoded image for header logo
 * @property {ReceiptItem[]} items
 * @property {number} subtotal
 * @property {number} tax
 * @property {number} [discount]
 * @property {number} total
 * @property {string} paymentMethod
 * @property {number} [amountPaid]
 * @property {number} [change]
 * @property {string} transactionId
 * @property {Date} timestamp
 * @property {string} [footer]
 * @property {boolean} [printDuplicate]
 */

/**
 * @typedef {Object} PrinterCapabilities
 * @property {boolean} wifi
 * @property {boolean} usb
 * @property {boolean} bluetooth
 * @property {boolean} webSerial
 */

/**
 * @typedef {Object} PrintJob
 * @property {string} id
 * @property {ReceiptData} receiptData
 * @property {number} retries
 * @property {Function} resolve
 * @property {Function} reject
 */

export default {};
