import { useState, useCallback, useEffect } from 'react';
import { printerCapabilities, getBrowserWarning } from '../lib/printer/index.js';

// ── Design tokens ─────────────────────────────────────────────────────────────
const C = {
  bg:         '#0f1117',
  surface:    '#1a1d27',
  card:       '#21253a',
  border:     '#2d3147',
  accent:     '#6c63ff',
  accentHov:  '#7c74ff',
  accentSoft: 'rgba(108,99,255,0.15)',
  success:    '#22c55e',
  warning:    '#f59e0b',
  error:      '#ef4444',
  text:       '#e2e8f0',
  textSub:    '#8892a4',
  textMuted:  '#4a5568',
  white:      '#ffffff',
};

const STEPS = ['Connection Type', 'Printer Brand', 'Configure', 'Test & Save'];

const CONNECTION_TYPES = [
  {
    id: 'wifi',
    icon: '📡',
    label: 'Wi-Fi / Ethernet',
    desc: 'Connect via printer IP address. Works in any browser.',
    supported: true,
  },
  {
    id: 'usb',
    icon: '🔌',
    label: 'USB',
    desc: 'Direct USB cable connection via WebUSB API.',
    supported: printerCapabilities.usb,
    warning: getBrowserWarning('usb'),
  },
  {
    id: 'bluetooth',
    icon: '📶',
    label: 'Bluetooth (BLE)',
    desc: 'Wireless Bluetooth pairing via Web Bluetooth API.',
    supported: printerCapabilities.bluetooth,
    warning: getBrowserWarning('bluetooth'),
  },
];

const BRANDS = [
  {
    id: 'epson',
    icon: '🖨',
    label: 'Epson',
    desc: 'TM-M30II, TM-T88VI, TM-P60/P80 and all Epson TM series.',
  },
  {
    id: 'star',
    icon: '⭐',
    label: 'STAR',
    desc: 'TSP143III, mC-Print3, SM-L series.',
  },
  {
    id: 'generic',
    icon: '⚙️',
    label: 'Generic ESC/POS',
    desc: 'Any printer that accepts raw ESC/POS commands.',
  },
];

// ── Sub-components ─────────────────────────────────────────────────────────────

function StepIndicator({ current, total }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginBottom: 32 }}>
      {STEPS.map((label, i) => {
        const done   = i < current;
        const active = i === current;
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div style={{
                width: 36, height: 36, borderRadius: '50%',
                background: done ? C.success : active ? C.accent : C.card,
                border: `2px solid ${done ? C.success : active ? C.accent : C.border}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, fontWeight: 700, color: done || active ? C.white : C.textMuted,
                transition: 'all 0.3s',
              }}>
                {done ? '✓' : i + 1}
              </div>
              <span style={{ fontSize: 10, color: active ? C.accent : C.textMuted, fontWeight: active ? 600 : 400, whiteSpace: 'nowrap' }}>
                {label}
              </span>
            </div>
            {i < total - 1 && (
              <div style={{
                width: 56, height: 2, marginBottom: 22,
                background: done ? C.success : C.border,
                transition: 'background 0.3s',
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function SelectionCard({ item, selected, onSelect }) {
  const isSelected = selected === item.id;
  return (
    <button
      onClick={() => (item.supported !== false) && onSelect(item.id)}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 14,
        background: isSelected ? C.accentSoft : C.card,
        border: `2px solid ${isSelected ? C.accent : C.border}`,
        borderRadius: 12, padding: '16px 20px', cursor: item.supported === false ? 'not-allowed' : 'pointer',
        textAlign: 'left', width: '100%', opacity: item.supported === false ? 0.55 : 1,
        transition: 'all 0.2s', outline: 'none',
      }}
    >
      <span style={{ fontSize: 28, flexShrink: 0 }}>{item.icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: isSelected ? C.accent : C.text }}>{item.label}</div>
        <div style={{ fontSize: 12, color: C.textSub, marginTop: 3, lineHeight: 1.5 }}>{item.desc}</div>
        {item.warning && (
          <div style={{ marginTop: 6, fontSize: 11, color: C.warning, background: 'rgba(245,158,11,0.08)', borderRadius: 6, padding: '4px 8px' }}>
            ⚠ {item.warning}
          </div>
        )}
      </div>
      <div style={{
        width: 20, height: 20, borderRadius: '50%', flexShrink: 0, marginTop: 2,
        border: `2px solid ${isSelected ? C.accent : C.border}`,
        background: isSelected ? C.accent : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {isSelected && <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.white }} />}
      </div>
    </button>
  );
}

function Btn({ children, onClick, variant = 'primary', disabled = false, loading = false, style = {} }) {
  const styles = {
    primary: { background: C.accent, color: C.white, border: 'none' },
    outline: { background: 'transparent', color: C.accent, border: `1.5px solid ${C.accent}` },
    danger:  { background: C.error, color: C.white, border: 'none' },
    ghost:   { background: 'transparent', color: C.textSub, border: `1.5px solid ${C.border}` },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        ...styles[variant], borderRadius: 10, padding: '10px 22px', fontSize: 14,
        fontWeight: 600, cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled || loading ? 0.6 : 1, transition: 'opacity 0.2s, transform 0.1s',
        display: 'flex', alignItems: 'center', gap: 8, ...style,
      }}
    >
      {loading && <span style={{ fontSize: 12 }}>⏳</span>}
      {children}
    </button>
  );
}

function InputField({ label, value, onChange, placeholder, type = 'text', hint, extra }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 13, fontWeight: 600, color: C.textSub }}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          background: C.card, border: `1.5px solid ${C.border}`, borderRadius: 10,
          padding: '10px 14px', color: C.text, fontSize: 14, outline: 'none',
          fontFamily: 'inherit',
        }}
      />
      {hint && <span style={{ fontSize: 11, color: C.textMuted }}>{hint}</span>}
      {extra}
    </div>
  );
}

function Alert({ type = 'info', children }) {
  const colors = { info: C.accent, warning: C.warning, success: C.success, error: C.error };
  const icons  = { info: 'ℹ', warning: '⚠', success: '✓', error: '✕' };
  const c = colors[type];
  return (
    <div style={{
      background: `${c}18`, border: `1px solid ${c}44`, borderRadius: 10,
      padding: '12px 16px', display: 'flex', gap: 10, alignItems: 'flex-start',
    }}>
      <span style={{ color: c, fontSize: 16, flexShrink: 0 }}>{icons[type]}</span>
      <span style={{ fontSize: 13, color: C.text, lineHeight: 1.6 }}>{children}</span>
    </div>
  );
}

// ── IP Tooltip ────────────────────────────────────────────────────────────────

function IpTooltip() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setOpen(v => !v)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.accent, fontSize: 12, padding: 0 }}
      >
        💡 How to find my printer's IP
      </button>
      {open && (
        <div style={{
          position: 'absolute', bottom: '120%', left: 0, zIndex: 100,
          background: C.card, border: `1px solid ${C.border}`, borderRadius: 12,
          padding: 16, width: 280, boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
        }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: C.text, marginBottom: 8 }}>📋 Finding Your Printer IP</div>
          <ul style={{ margin: 0, padding: '0 0 0 16px', color: C.textSub, fontSize: 12, lineHeight: 2 }}>
            <li><b>Epson:</b> Hold FEED button on startup → prints config</li>
            <li><b>STAR:</b> Hold FEED button → prints self-test page with IP</li>
            <li><b>Router admin:</b> Check DHCP client list at 192.168.1.1</li>
            <li><b>Epson Utility:</b> Use Epson Network Config Tool</li>
            <li><b>STAR Utility:</b> Use StarPRNT Connect app</li>
          </ul>
          <button onClick={() => setOpen(false)} style={{ marginTop: 10, background: 'none', border: 'none', cursor: 'pointer', color: C.accent, fontSize: 12 }}>
            Close ✕
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

/**
 * 4-step printer setup wizard.
 *
 * Props:
 *   printer — result of usePrinter()
 *   onComplete — called when setup is saved
 *   onSkip — called when user dismisses wizard
 */
export function PrinterSetupWizard({ printer, onComplete, onSkip }) {
  const [step,          setStep]          = useState(0);
  const [connType,      setConnType]      = useState('wifi');
  const [brand,         setBrand]         = useState('epson');
  const [ip,            setIp]            = useState('');
  const [port,          setPort]          = useState('');
  const [protocol,      setProtocol]      = useState('http');
  const [paperWidth,    setPaperWidth]    = useState(48);
  const [testStatus,    setTestStatus]    = useState(null); // null | 'testing' | 'ok' | 'error'
  const [testMsg,       setTestMsg]       = useState('');
  const [drawerStatus,  setDrawerStatus]  = useState(null);

  const canNext = useCallback(() => {
    if (step === 0) return !!connType;
    if (step === 1) return !!brand;
    if (step === 2 && connType === 'wifi') return !!ip.trim();
    if (step === 2) return true; // USB/BT have no manual input
    return true;
  }, [step, connType, brand, ip]);

  const handleNext = () => {
    if (step < STEPS.length - 1) setStep(s => s + 1);
  };

  const handleBack = () => setStep(s => Math.max(0, s - 1));

  const buildConfig = useCallback(() => {
    if (connType === 'wifi') {
      return { type: 'wifi', brand, ip: ip.trim(), port: port ? parseInt(port, 10) : undefined };
    }
    return { type: connType, brand };
  }, [connType, brand, ip, port]);

  const handleConnect = useCallback(async () => {
    setTestStatus('testing');
    setTestMsg('Connecting to printer…');
    try {
      const config = buildConfig();
      await printer.connect(config);
      setTestStatus('ok');
      setTestMsg('Printer connected successfully!');
    } catch (err) {
      setTestStatus('error');
      setTestMsg(err?.message ?? 'Connection failed');
    }
  }, [buildConfig, printer]);

  const handleTestPrint = useCallback(async () => {
    setTestStatus('testing');
    setTestMsg('Sending test print…');
    try {
      await printer.testPrint();
      setTestStatus('ok');
      setTestMsg('Test print sent! Check your printer.');
    } catch (err) {
      setTestStatus('error');
      setTestMsg(err?.message ?? 'Test print failed');
    }
  }, [printer]);

  const handleTestDrawer = useCallback(async () => {
    setDrawerStatus('testing');
    try {
      await printer.openDrawer();
      setDrawerStatus('ok');
    } catch (err) {
      setDrawerStatus('error');
    }
  }, [printer]);

  const handleSave = useCallback(() => {
    printer.setPaperWidth(paperWidth);
    onComplete?.();
  }, [printer, paperWidth, onComplete]);

  // ── Render steps ─────────────────────────────────────────────────────────────

  const renderStep = () => {
    switch (step) {
      case 0: // Connection type
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 15, color: C.textSub, marginBottom: 4 }}>
              Choose how your printer connects to this device.
            </div>
            {CONNECTION_TYPES.map(ct => (
              <SelectionCard key={ct.id} item={ct} selected={connType} onSelect={setConnType} />
            ))}
          </div>
        );

      case 1: // Brand
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 15, color: C.textSub, marginBottom: 4 }}>
              Select your printer brand for optimized command sequences.
            </div>
            {BRANDS.map(b => (
              <SelectionCard key={b.id} item={b} selected={brand} onSelect={setBrand} />
            ))}
          </div>
        );

      case 2: // Configure
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {connType === 'wifi' && (
              <>
                <Alert type="info">
                  Enter your printer's IP address. Make sure the printer is on the same Wi-Fi network as this device.
                </Alert>
                <InputField
                  label="Printer IP Address"
                  value={ip}
                  onChange={setIp}
                  placeholder="e.g. 192.168.1.100"
                  hint={<IpTooltip />}
                />
                <InputField
                  label={`Port (optional — default: ${brand === 'epson' ? '8043 HTTPS' : '80 HTTP'})`}
                  value={port}
                  onChange={setPort}
                  placeholder={brand === 'epson' ? '8043' : '80'}
                  type="number"
                />
                {brand === 'star' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <label style={{ fontSize: 13, fontWeight: 600, color: C.textSub }}>Protocol</label>
                    <div style={{ display: 'flex', gap: 10 }}>
                      {['http', 'https'].map(p => (
                        <button key={p} onClick={() => setProtocol(p)} style={{
                          flex: 1, padding: '10px 0', borderRadius: 10,
                          background: protocol === p ? C.accentSoft : C.card,
                          border: `1.5px solid ${protocol === p ? C.accent : C.border}`,
                          color: protocol === p ? C.accent : C.textSub,
                          fontWeight: 600, fontSize: 13, cursor: 'pointer',
                          textTransform: 'uppercase',
                        }}>{p}</button>
                      ))}
                    </div>
                    {protocol === 'http' && (
                      <Alert type="warning">
                        HTTP may be blocked if this app is served over HTTPS (Mixed Content policy).
                        Use HTTPS if your STAR printer supports it. See README for details.
                      </Alert>
                    )}
                  </div>
                )}
                {brand === 'epson' && (
                  <Alert type="warning">
                    Epson uses a self-signed HTTPS certificate. Before connecting, open{' '}
                    <strong>https://{ip || '&lt;IP&gt;'}:8043</strong> in a new tab and click "Accept Risk" to trust it.
                  </Alert>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 600, color: C.textSub }}>Paper Width</label>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {[{ w: 48, label: '80mm (48 chars)' }, { w: 32, label: '58mm (32 chars)' }].map(opt => (
                      <button key={opt.w} onClick={() => setPaperWidth(opt.w)} style={{
                        flex: 1, padding: '10px 0', borderRadius: 10,
                        background: paperWidth === opt.w ? C.accentSoft : C.card,
                        border: `1.5px solid ${paperWidth === opt.w ? C.accent : C.border}`,
                        color: paperWidth === opt.w ? C.accent : C.textSub,
                        fontWeight: 600, fontSize: 12, cursor: 'pointer',
                      }}>{opt.label}</button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {connType === 'usb' && (
              <>
                <Alert type="info">
                  Click "Connect" on the next step. A browser prompt will appear — select your printer from the list.
                  Make sure the USB cable is plugged in and the printer is powered on.
                </Alert>
                <Alert type="warning">
                  WebUSB requires <strong>Chrome or Edge</strong> (desktop). The printer must not be claimed by another driver.
                  On Windows, you may need to install WinUSB via Zadig.
                </Alert>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 600, color: C.textSub }}>Paper Width</label>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {[{ w: 48, label: '80mm (48 chars)' }, { w: 32, label: '58mm (32 chars)' }].map(opt => (
                      <button key={opt.w} onClick={() => setPaperWidth(opt.w)} style={{
                        flex: 1, padding: '10px 0', borderRadius: 10,
                        background: paperWidth === opt.w ? C.accentSoft : C.card,
                        border: `1.5px solid ${paperWidth === opt.w ? C.accent : C.border}`,
                        color: paperWidth === opt.w ? C.accent : C.textSub,
                        fontWeight: 600, fontSize: 12, cursor: 'pointer',
                      }}>{opt.label}</button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {connType === 'bluetooth' && (
              <>
                <Alert type="info">
                  Enable Bluetooth on this device and ensure your printer is in pairing mode.
                  A browser device picker will appear after clicking "Connect" on the next step.
                </Alert>
                <Alert type="warning">
                  Web Bluetooth requires <strong>Chrome or Edge</strong> (desktop). iOS Safari does not support it.
                </Alert>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 600, color: C.textSub }}>Paper Width</label>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {[{ w: 48, label: '80mm (48 chars)' }, { w: 32, label: '58mm (32 chars)' }].map(opt => (
                      <button key={opt.w} onClick={() => setPaperWidth(opt.w)} style={{
                        flex: 1, padding: '10px 0', borderRadius: 10,
                        background: paperWidth === opt.w ? C.accentSoft : C.card,
                        border: `1.5px solid ${paperWidth === opt.w ? C.accent : C.border}`,
                        color: paperWidth === opt.w ? C.accent : C.textSub,
                        fontWeight: 600, fontSize: 12, cursor: 'pointer',
                      }}>{opt.label}</button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        );

      case 3: // Test & Save
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontSize: 15, color: C.textSub }}>
              Connect to your printer and run a test print. Your settings will be saved once complete.
            </div>

            {/* Connection status */}
            <div style={{
              background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16,
              display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Printer Connection</span>
                <StatusDot status={printer.status} />
              </div>
              <div style={{ fontSize: 12, color: C.textSub }}>
                {connType === 'wifi' ? `${brand.toUpperCase()} @ ${ip}` : `${brand.toUpperCase()} via ${connType.toUpperCase()}`}
              </div>
              <Btn onClick={handleConnect} loading={printer.status === 'connecting'} style={{ width: 'fit-content' }}>
                {printer.status === 'ready' ? '✓ Connected — Reconnect' : '🔌 Connect Printer'}
              </Btn>
            </div>

            {testMsg && (
              <Alert type={testStatus === 'ok' ? 'success' : testStatus === 'error' ? 'error' : 'info'}>
                {testMsg}
              </Alert>
            )}

            {/* Test actions */}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Btn
                onClick={handleTestPrint}
                disabled={printer.status !== 'ready'}
                loading={testStatus === 'testing'}
                variant="outline"
              >
                🖨 Test Print
              </Btn>
              <Btn
                onClick={handleTestDrawer}
                disabled={printer.status !== 'ready'}
                variant="outline"
              >
                {drawerStatus === 'ok' ? '✓ Drawer Opened' : drawerStatus === 'error' ? '✕ Drawer Error' : '🗄 Test Drawer'}
              </Btn>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20,
    }}>
      <div style={{
        background: C.surface, borderRadius: 20, border: `1px solid ${C.border}`,
        width: '100%', maxWidth: 520, maxHeight: '90vh', overflow: 'auto',
        boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
      }}>
        {/* Header */}
        <div style={{
          padding: '24px 28px 0', borderBottom: `1px solid ${C.border}`,
          paddingBottom: 20, position: 'sticky', top: 0, background: C.surface, zIndex: 1,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>🖨 Printer Setup</div>
              <div style={{ fontSize: 12, color: C.textSub, marginTop: 2 }}>
                Step {step + 1} of {STEPS.length} — {STEPS[step]}
              </div>
            </div>
            {onSkip && (
              <button onClick={onSkip} style={{
                background: 'none', border: 'none', cursor: 'pointer', color: C.textMuted,
                fontSize: 20, lineHeight: 1, padding: 4,
              }}>✕</button>
            )}
          </div>
          <StepIndicator current={step} total={STEPS.length} />
        </div>

        {/* Body */}
        <div style={{ padding: '24px 28px' }}>
          {renderStep()}
        </div>

        {/* Footer */}
        <div style={{
          padding: '16px 28px 24px', borderTop: `1px solid ${C.border}`,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          position: 'sticky', bottom: 0, background: C.surface,
        }}>
          <Btn onClick={handleBack} variant="ghost" disabled={step === 0}>
            ← Back
          </Btn>
          <div style={{ display: 'flex', gap: 10 }}>
            {step < STEPS.length - 1 ? (
              <Btn onClick={handleNext} disabled={!canNext()}>
                Next →
              </Btn>
            ) : (
              <Btn onClick={handleSave} style={{ background: C.success }}>
                ✓ Save & Finish
              </Btn>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Status Dot (shared) ───────────────────────────────────────────────────────

function StatusDot({ status }) {
  const color = {
    ready:        C.success,
    connecting:   C.warning,
    printing:     C.accent,
    error:        C.error,
    disconnected: C.textMuted,
  }[status] ?? C.textMuted;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{
        width: 10, height: 10, borderRadius: '50%', background: color,
        boxShadow: status === 'ready' ? `0 0 8px ${C.success}` : 'none',
        animation: status === 'connecting' || status === 'printing' ? 'pulse 1.2s ease-in-out infinite' : 'none',
      }} />
      <span style={{ fontSize: 12, color, fontWeight: 600, textTransform: 'capitalize' }}>{status}</span>
    </div>
  );
}

export { StatusDot };
export default PrinterSetupWizard;
