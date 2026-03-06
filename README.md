# Universal POS Printer & Cash Drawer Integration

A plug-and-play, universally compatible receipt printer and cash drawer module for **React web POS apps deployed over HTTPS**. No Electron, no local server, no middleware — pure browser APIs and manufacturer SDKs.

---

## Browser Compatibility

| Feature          | Chrome (desktop) | Edge (desktop) | Firefox | Safari | Mobile Chrome |
| ---------------- | :--------------: | :------------: | :-----: | :----: | :-----------: |
| Wi-Fi / Ethernet |        ✅        |       ✅       |   ✅    |   ✅   |      ✅       |
| WebUSB           |        ✅        |       ✅       |   ❌    |   ❌   |      ❌       |
| Web Bluetooth    |        ✅        |       ✅       |   ❌    |   ❌   |  ⚠️ Partial   |
| Web Serial       |        ✅        |       ✅       |   ❌    |   ❌   |      ❌       |

> **Recommendation**: Use **Chrome or Edge** for full feature support.

---

## File Structure

```
src/
  lib/printer/
    index.js                  ← Public exports
    types.js                  ← JSDoc type definitions
    usePrinter.js             ← Main React hook
    EscPosBuilder.js          ← Fluent ESC/POS command builder
    formatReceipt.js          ← Receipt layout → ESC/POS bytes
    adapters/
      EpsonWifiAdapter.js     ← Epson ePOS SDK wrapper
      StarWifiAdapter.js      ← StarWebPRNT fetch-based adapter
      WebUsbAdapter.js        ← WebUSB API implementation
      BluetoothAdapter.js     ← Web Bluetooth (GATT) implementation
    utils/
      browserCompat.js        ← Feature detection
      printQueue.js           ← Job queue + retry logic
  components/
    PrinterSetupWizard.jsx    ← 4-step setup wizard
    PrinterStatusBar.jsx      ← Persistent status bar
  Demo.jsx                    ← Full demo / reference implementation
```

---

## Quick Start

```jsx
import { usePrinter } from "./lib/printer";
import { PrinterSetupWizard, PrinterStatusBar } from "./components";

function App() {
  const printer = usePrinter();

  // Auto-print after a sale
  const handleCheckout = async (receiptData) => {
    await printer.triggerPostSalePrint(receiptData);
  };

  return (
    <>
      <PrinterStatusBar
        printer={printer}
        onOpenSettings={() => setShowWizard(true)}
      />
    </>
  );
}
```

---

## Connection Types

### Wi-Fi — Epson

**Step 1: Add the ePOS SDK script tag**

```html
<!-- In index.html <head> -->
<script src="https://cdn.epson-biz.com/modules/sd/epson-epos-sdk/2.27.0/epos-2.27.0.js"></script>
```

Alternatively, download `epos-2.x.x.js` from [Epson Developer Site](https://download.epson-biz.com) and host it in `/public/`.

**Step 2: Trust the self-signed HTTPS certificate**

Epson printers serve a self-signed TLS cert on port `8043`. Browsers block it by default.

Before using the app, open **`https://<printer-ip>:8043`** in a Chrome tab → click **"Advanced" → "Proceed anyway"**. You only need to do this once per browser profile.

**Config example:**

```js
await printer.connect({
  type: "wifi",
  brand: "epson",
  ip: "192.168.1.100",
  port: 8043,
});
```

---

### Wi-Fi — STAR

STAR printers use `http://{ip}/StarWebPRNT/SendMessage` (port 80 by default).

> ⚠️ **Mixed-Content Warning**  
> If your POS app is served over **HTTPS**, Chrome/Edge will block HTTP requests to the printer (`Mixed Content` policy).
>
> **Workarounds:**
>
> 1. **STAR HTTPS endpoint**: Some STAR printers support HTTPS. Use `https` as the protocol in setup.
> 2. **HTTP POS (local LAN only)**: Serve your POS app over HTTP on your local network.
> 3. **Chrome flag (dev only)**: `chrome://flags/#unsafely-treat-insecure-origin-as-secure` — NOT for production.

**Config example:**

```js
await printer.connect({ type: "wifi", brand: "star", ip: "192.168.1.101" });
```

---

### USB (WebUSB)

- Requires **Chrome or Edge** desktop
- The printer must not be locked by a native driver (on Windows, use [Zadig](https://zadig.akeo.ie/) to install WinUSB if needed)
- Must be triggered from a user gesture (button click)

```js
await printer.connect({ type: "usb", brand: "epson" }); // shows browser device picker
```

---

### Bluetooth (Web Bluetooth)

- Requires **Chrome or Edge** desktop; iOS Safari not supported
- Printer must be in pairing/discoverable mode
- Must be triggered from a user gesture

```js
await printer.connect({ type: "bluetooth", brand: "star" });
```

---

## Finding Your Printer's IP Address

| Printer   | Method                                                               |
| --------- | -------------------------------------------------------------------- |
| **Epson** | Hold **FEED** button during power-on → prints IP on receipt          |
| **STAR**  | Hold **FEED** button during power-on → prints self-test page with IP |
| **Any**   | Check your router's DHCP client list at `192.168.1.1`                |
| **Epson** | Use **Epson Network Configuration Tool** (Windows/Mac)               |
| **STAR**  | Use **StarPRNT Connect** app (iOS/Android)                           |

---

## Paper Width

| Setting        | Chars/line | Paper              |
| -------------- | :--------: | ------------------ |
| `48` (default) |     48     | 80mm thermal paper |
| `32`           |     32     | 58mm thermal paper |

```js
printer.setPaperWidth(32); // switch to 58mm
```

---

## Adding a New Printer Brand

All adapters follow a common interface:

```js
class MyBrandAdapter {
  async connect(...args) { /* connect to device */ }
  async print(escPosBytes: Uint8Array) { /* send bytes to printer */ }
  async openDrawer() { /* fire drawer kick pulse */ }
  disconnect() { /* clean up connection */ }
  get isConnected(): boolean { /* return true if connected */ }
}
```

1. Create `src/lib/printer/adapters/MyBrandAdapter.js` implementing the interface above.
2. Add a case in `usePrinter.js` → `createAdapter()`:
   ```js
   case 'wifi':
     if (config.brand === 'mybrand') return { adapter: new MyBrandAdapter(), label: 'MyBrand Wi-Fi' };
   ```
3. Add the brand to `BRANDS` array in `PrinterSetupWizard.jsx`.

---

## ESC/POS Builder

```js
import { EscPosBuilder } from "./lib/printer";

const bytes = new EscPosBuilder()
  .init()
  .align("center")
  .bold(true)
  .fontSize(2)
  .text("STORE NAME")
  .newLine()
  .bold(false)
  .fontSize(1)
  .divider("=", 48)
  .align("left")
  .twoColumn("TOTAL:", "$14.95")
  .newLine()
  .qrCode("https://example.com/receipt/123")
  .cutPaper()
  .build(); // → Uint8Array
```

---

## Auto-Print After Sale

```js
const { triggerPostSalePrint } = usePrinter({
  onPrintError: (msg) => toast.error(msg), // called on failure
});

// After checkout:
await triggerPostSalePrint(receiptData);
// ↳ Prints receipt via job queue (max 3 retries)
// ↳ Opens cash drawer after successful print
```

---

## HTTPS & CORS Notes Summary

| Connection  | Protocol                 | CORS Issue?                    | Workaround                          |
| ----------- | ------------------------ | ------------------------------ | ----------------------------------- |
| Epson Wi-Fi | WebSocket WSS `8043`     | Self-signed cert browser block | Trust cert in browser tab once      |
| STAR Wi-Fi  | HTTP `80`                | Mixed-Content (HTTPS app)      | Use STAR HTTPS endpoint or HTTP app |
| USB         | Browser API (no network) | None                           | —                                   |
| Bluetooth   | Browser API (no network) | None                           | —                                   |

---

## Hardware Reference

| Hardware                     | Connection            | Notes                                       |
| ---------------------------- | --------------------- | ------------------------------------------- |
| Epson TM-M30II               | Wi-Fi, USB, Bluetooth | ePOS SDK for Wi-Fi                          |
| STAR TSP143III               | Wi-Fi, USB            | StarWebPRNT for Wi-Fi                       |
| STAR mC-Print3               | Wi-Fi, USB, Bluetooth | StarWebPRNT for Wi-Fi                       |
| APG VB452-BL1616 Cash Drawer | Via printer RJ11 port | Triggered by `drawerKick()` ESC/POS command |
| Any generic ESC/POS printer  | USB, Bluetooth        | Generic brand selection                     |
