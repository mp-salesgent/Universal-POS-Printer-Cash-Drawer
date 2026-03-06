import { useState, useCallback } from 'react';
import { usePrinter } from './lib/printer/index.js';
import { PrinterSetupWizard } from './components/PrinterSetupWizard.jsx';
import { PrinterStatusBar }   from './components/PrinterStatusBar.jsx';

const C = {
  bg:          '#0f1117',
  surface:     '#1a1d27',
  card:        '#21253a',
  border:      '#2d3147',
  accent:      '#6c63ff',
  accentSoft:  'rgba(108,99,255,0.15)',
  success:     '#22c55e',
  successSoft: 'rgba(34,197,94,0.1)',
  warning:     '#f59e0b',
  error:       '#ef4444',
  errorSoft:   'rgba(239,68,68,0.1)',
  text:        '#e2e8f0',
  textSub:     '#8892a4',
  textMuted:   '#4a5568',
  white:       '#ffffff',
};

// ── Mock sale data ────────────────────────────────────────────────────────────
const DEFAULT_ITEMS = [
  { name: 'Cappuccino Large', qty: 2, unitPrice: 5.00, total: 10.00 },
  { name: 'Blueberry Muffin', qty: 1, unitPrice: 3.50, total: 3.50  },
  { name: 'Croissant',        qty: 1, unitPrice: 4.50, total: 4.50  },
];

function genTxnId() {
  return `TXN-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function Toast({ msg, type = 'error', onRetry, onDismiss }) {
  const bg    = type === 'success' ? C.successSoft : C.errorSoft;
  const color = type === 'success' ? C.success    : C.error;
  const border= type === 'success' ? C.success    : C.error;

  return (
    <div style={{
      position: 'fixed', top: 24, right: 24, zIndex: 2000,
      background: bg, border: `1px solid ${border}44`, borderRadius: 14,
      padding: '14px 18px', maxWidth: 340, boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      display: 'flex', flexDirection: 'column', gap: 10,
      fontFamily: "'Inter','Segoe UI',sans-serif",
      animation: 'slideIn 0.3s ease',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <span style={{ fontSize: 18 }}>{type === 'success' ? '✅' : '❌'}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color }}>{type === 'success' ? 'Success' : 'Print Error'}</div>
          <div style={{ fontSize: 12, color: C.text, marginTop: 3, lineHeight: 1.5 }}>{msg}</div>
        </div>
        <button onClick={onDismiss} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textMuted, fontSize: 16 }}>✕</button>
      </div>
      {onRetry && (
        <button onClick={onRetry} style={{
          background: C.error, color: C.white, border: 'none', borderRadius: 8,
          padding: '8px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', alignSelf: 'flex-start',
        }}>
          🔄 Retry Print
        </button>
      )}
    </div>
  );
}

function SaleItem({ item }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '12px 0', borderBottom: `1px solid ${C.border}`,
    }}>
      <div>
        <div style={{ fontWeight: 600, fontSize: 14, color: C.text }}>{item.name}</div>
        <div style={{ fontSize: 12, color: C.textSub }}>x{item.qty} × ${item.unitPrice.toFixed(2)}</div>
      </div>
      <div style={{ fontWeight: 700, fontSize: 15, color: C.text }}>${item.total.toFixed(2)}</div>
    </div>
  );
}

function Btn({ children, onClick, variant = 'primary', disabled = false, loading = false, fullWidth = false }) {
  const styles = {
    primary:  { background: C.accent,   color: C.white, border: 'none' },
    success:  { background: C.success,  color: C.white, border: 'none' },
    outline:  { background: 'transparent', color: C.accent, border: `1.5px solid ${C.accent}` },
    ghost:    { background: 'transparent', color: C.textSub, border: `1.5px solid ${C.border}` },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        ...styles[variant], borderRadius: 12, padding: '12px 24px', fontSize: 14,
        fontWeight: 700, cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled || loading ? 0.5 : 1, transition: 'all 0.2s',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        width: fullWidth ? '100%' : 'auto', fontFamily: 'inherit',
      }}
    >
      {loading && '⏳ '}
      {children}
    </button>
  );
}

// ── Demo Main ──────────────────────────────────────────────────────────────────

export default function Demo() {
  const [showWizard,  setShowWizard]  = useState(false);
  const [toast,       setToast]       = useState(null);
  const [lastRecData, setLastRecData] = useState(null);
  const [checking,    setChecking]    = useState(false);
  const [paid,        setPaid]        = useState(20.00);

  const printer = usePrinter({
    onPrintError: (msg) => {
      setToast({ type: 'error', msg, retryData: lastRecData });
    },
  });

  const { status, triggerPostSalePrint, openDrawer, print, savedConfig } = printer;

  const subtotal  = DEFAULT_ITEMS.reduce((s, i) => s + i.total, 0);
  const tax       = parseFloat((subtotal * 0.1).toFixed(2));
  const discount  = 1.00;
  const total     = parseFloat((subtotal + tax - discount).toFixed(2));
  const change    = parseFloat((paid - total).toFixed(2));

  const buildReceiptData = useCallback(() => ({
    storeName:     'The Corner Café',
    storeAddress:  '42 Main Street, Suite 1',
    storePhone:    '+1 (555) 234-5678',
    items:         DEFAULT_ITEMS,
    subtotal,
    tax,
    discount,
    total,
    paymentMethod: 'Cash',
    amountPaid:    paid,
    change:        change > 0 ? change : 0,
    transactionId: genTxnId(),
    timestamp:     new Date(),
    footer:        'Thank you for visiting The Corner Café! ☕',
    printDuplicate: false,
  }), [subtotal, tax, discount, total, paid, change]);

  const handleCheckout = useCallback(async () => {
    if (status !== 'ready') {
      setToast({ type: 'error', msg: 'Printer is not connected. Click "Settings" to configure.' });
      return;
    }
    setChecking(true);
    const receiptData = buildReceiptData();
    setLastRecData(receiptData);
    try {
      await triggerPostSalePrint(receiptData);
      setToast({ type: 'success', msg: 'Receipt printed and cash drawer opened!' });
    } catch (err) {
      setToast({ type: 'error', msg: err?.message ?? 'Print failed', retryData: receiptData });
    }
    setChecking(false);
  }, [status, buildReceiptData, triggerPostSalePrint]);

  const handleRetryPrint = useCallback(async () => {
    if (!toast?.retryData) return;
    setToast(null);
    try {
      await print(toast.retryData);
      setToast({ type: 'success', msg: 'Receipt re-printed successfully!' });
    } catch (err) {
      setToast({ type: 'error', msg: err?.message ?? 'Retry failed', retryData: toast.retryData });
    }
  }, [toast, print]);

  const handleManualDrawer = useCallback(async () => {
    try {
      await openDrawer();
      setToast({ type: 'success', msg: 'Cash drawer opened!' });
    } catch (err) {
      setToast({ type: 'error', msg: err?.message ?? 'Drawer failed' });
    }
  }, [openDrawer]);

  return (
    <>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${C.bg}; font-family: 'Inter','Segoe UI',system-ui,sans-serif; }
        @keyframes slideIn { from{transform:translateX(100%);opacity:0} to{transform:translateX(0);opacity:1} }
        @keyframes fadeIn  { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
        input:focus { outline: 2px solid ${C.accent}; }
        ::-webkit-scrollbar { width: 6px; } 
        ::-webkit-scrollbar-track { background: ${C.bg}; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 3px; }
      `}</style>

      {/* Toast */}
      {toast && (
        <Toast
          msg={toast.msg}
          type={toast.type}
          onRetry={toast.retryData ? handleRetryPrint : undefined}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* Setup Wizard */}
      {showWizard && (
        <PrinterSetupWizard
          printer={printer}
          onComplete={() => setShowWizard(false)}
          onSkip={() => setShowWizard(false)}
        />
      )}

      {/* Main layout */}
      <div style={{ minHeight: '100vh', background: C.bg, color: C.text, paddingBottom: 72 }}>

        {/* Top bar */}
        <div style={{
          background: C.surface, borderBottom: `1px solid ${C.border}`,
          padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 60,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 22 }}>🖨</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 16, color: C.text }}>Universal POS</div>
              <div style={{ fontSize: 11, color: C.textSub }}>Printer & Cash Drawer Integration</div>
            </div>
          </div>
          <button
            onClick={() => setShowWizard(true)}
            style={{
              background: status === 'ready' ? C.successSoft : C.accentSoft,
              border: `1px solid ${status === 'ready' ? C.success : C.accent}`,
              borderRadius: 10, padding: '7px 16px', color: status === 'ready' ? C.success : C.accent,
              fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
              display: 'flex', alignItems: 'center', gap: 7,
            }}
          >
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: status === 'ready' ? C.success : status === 'error' ? C.error : C.warning,
              display: 'inline-block',
              boxShadow: status === 'ready' ? `0 0 6px ${C.success}` : 'none',
            }} />
            {savedConfig ? `${savedConfig.brand?.toUpperCase()} · ${savedConfig.type?.toUpperCase()}` : 'Configure Printer'}
          </button>
        </div>

        {/* Content */}
        <div style={{ maxWidth: 980, margin: '0 auto', padding: '32px 24px', display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24 }}>

          {/* Left: mock POS sale */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Order items */}
            <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
              <div style={{ padding: '18px 24px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18 }}>☕</span>
                <span style={{ fontWeight: 800, fontSize: 16, color: C.text }}>Current Order</span>
                <span style={{
                  marginLeft: 'auto', background: C.accentSoft, color: C.accent,
                  borderRadius: 20, padding: '2px 10px', fontSize: 12, fontWeight: 700,
                }}>
                  {DEFAULT_ITEMS.length} items
                </span>
              </div>
              <div style={{ padding: '0 24px' }}>
                {DEFAULT_ITEMS.map((item, i) => <SaleItem key={i} item={item} />)}
              </div>
            </div>

            {/* Totals */}
            <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { label: 'Subtotal', val: `$${subtotal.toFixed(2)}` },
                  { label: 'Tax (10%)', val: `$${tax.toFixed(2)}` },
                  { label: 'Discount', val: `-$${discount.toFixed(2)}`, color: C.success },
                ].map(row => (
                  <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: C.textSub, fontSize: 14 }}>{row.label}</span>
                    <span style={{ fontWeight: 600, fontSize: 14, color: row.color ?? C.text }}>{row.val}</span>
                  </div>
                ))}
                <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: 18, color: C.text }}>TOTAL</span>
                  <span style={{ fontWeight: 800, fontSize: 22, color: C.accent }}>${total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Payment & amount paid */}
            <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: C.text, marginBottom: 14 }}>💳 Payment</div>
              <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                {['Cash', 'Card', 'Mobile'].map(m => (
                  <div key={m} style={{
                    flex: 1, textAlign: 'center', padding: '10px 0', borderRadius: 10,
                    background: m === 'Cash' ? C.accentSoft : C.card,
                    border: `1.5px solid ${m === 'Cash' ? C.accent : C.border}`,
                    color: m === 'Cash' ? C.accent : C.textSub,
                    fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  }}>{m}</div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: C.textSub, marginBottom: 6 }}>Amount Paid</div>
                  <input
                    type="number"
                    value={paid}
                    onChange={e => setPaid(parseFloat(e.target.value) || 0)}
                    style={{
                      width: '100%', background: C.card, border: `1.5px solid ${C.border}`,
                      borderRadius: 10, padding: '10px 14px', color: C.text, fontSize: 15,
                      fontWeight: 700, fontFamily: 'inherit',
                    }}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: C.textSub, marginBottom: 6 }}>Change Due</div>
                  <div style={{
                    background: change >= 0 ? C.successSoft : C.errorSoft,
                    border: `1.5px solid ${change >= 0 ? C.success : C.error}`,
                    borderRadius: 10, padding: '10px 14px',
                    color: change >= 0 ? C.success : C.error,
                    fontSize: 15, fontWeight: 700,
                  }}>
                    ${Math.max(0, change).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: actions + printer status */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Checkout button */}
            <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: C.text, marginBottom: 6 }}>🚀 Complete Sale</div>
              <div style={{ fontSize: 12, color: C.textSub, marginBottom: 16, lineHeight: 1.6 }}>
                Charges the customer, auto-prints the receipt, and opens the cash drawer.
              </div>
              <Btn onClick={handleCheckout} loading={checking} fullWidth variant="success">
                ✓ Checkout & Print Receipt
              </Btn>
            </div>

            {/* Manual controls */}
            <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: C.text, marginBottom: 14 }}>⚡ Manual Controls</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Btn
                  onClick={() => printer.testPrint().catch(e => setToast({ type: 'error', msg: e.message }))}
                  disabled={status !== 'ready'}
                  variant="outline"
                  fullWidth
                >
                  🖨 Test Print
                </Btn>
                <Btn onClick={handleManualDrawer} disabled={status !== 'ready'} variant="outline" fullWidth>
                  🗄 Open Drawer
                </Btn>
                <Btn onClick={() => setShowWizard(true)} variant="ghost" fullWidth>
                  ⚙ Printer Settings
                </Btn>
              </div>
            </div>

            {/* Printer status card */}
            <div style={{ background: C.surface, borderRadius: 16, border: `1px solid ${C.border}`, padding: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: C.text, marginBottom: 14 }}>📊 Printer Status</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { label: 'Status',     val: printer.status,         color: status === 'ready' ? C.success : status === 'error' ? C.error : C.warning },
                  { label: 'Type',       val: printer.connectionType ?? '—' },
                  { label: 'Brand',      val: printer.printerBrand    ?? '—' },
                  { label: 'Label',      val: printer.printerLabel    ?? '—' },
                  { label: 'Queue',      val: `${printer.queueState?.pending ?? 0} job(s)` },
                ].map(row => (
                  <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: C.textSub }}>{row.label}</span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: row.color ?? C.text, textTransform: 'capitalize' }}>{row.val}</span>
                  </div>
                ))}
              </div>
              {printer.error && (
                <div style={{
                  marginTop: 14, background: C.errorSoft, border: `1px solid ${C.error}44`,
                  borderRadius: 8, padding: '10px 12px', fontSize: 12, color: C.error, lineHeight: 1.5,
                }}>
                  {printer.error}
                </div>
              )}
            </div>

            {/* Setup prompt if no config */}
            {!savedConfig && (
              <div style={{
                background: 'rgba(108,99,255,0.08)', border: `1px solid ${C.accent}44`,
                borderRadius: 16, padding: 20, animation: 'fadeIn 0.5s ease',
              }}>
                <div style={{ fontSize: 28, textAlign: 'center', marginBottom: 10 }}>🖨</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: C.text, textAlign: 'center', marginBottom: 6 }}>
                  No Printer Configured
                </div>
                <div style={{ fontSize: 12, color: C.textSub, textAlign: 'center', lineHeight: 1.6, marginBottom: 14 }}>
                  Set up your printer to enable auto-printing after each sale.
                </div>
                <Btn onClick={() => setShowWizard(true)} fullWidth>
                  🚀 Setup Printer
                </Btn>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Status bar */}
      <PrinterStatusBar printer={printer} onOpenSettings={() => setShowWizard(true)} />
    </>
  );
}
