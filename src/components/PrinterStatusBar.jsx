import { useState, useCallback } from 'react';
import { StatusDot } from './PrinterSetupWizard.jsx';

const C = {
  bg:        '#0f1117',
  surface:   '#1a1d27',
  card:      '#21253a',
  border:    '#2d3147',
  accent:    '#6c63ff',
  success:   '#22c55e',
  warning:   '#f59e0b',
  error:     '#ef4444',
  text:      '#e2e8f0',
  textSub:   '#8892a4',
  textMuted: '#4a5568',
  white:     '#ffffff',
};

function BarButton({ children, onClick, disabled = false, title }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered && !disabled ? 'rgba(108,99,255,0.15)' : 'transparent',
        border: `1px solid ${C.border}`,
        borderRadius: 8, padding: '6px 14px', color: disabled ? C.textMuted : C.text,
        fontSize: 12, fontWeight: 600, cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.15s',
        fontFamily: 'inherit', whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  );
}

/**
 * Persistent status bar for the POS printer.
 *
 * Props:
 *   printer — result of usePrinter()
 *   onOpenSettings — callback to open the setup wizard
 */
export function PrinterStatusBar({ printer, onOpenSettings }) {
  const [drawerMsg, setDrawerMsg] = useState(null);
  const [printMsg,  setPrintMsg]  = useState(null);

  const handleOpenDrawer = useCallback(async () => {
    setDrawerMsg('Opening…');
    try {
      await printer.openDrawer();
      setDrawerMsg('✓ Opened!');
      setTimeout(() => setDrawerMsg(null), 2000);
    } catch (err) {
      setDrawerMsg('✕ Error');
      setTimeout(() => setDrawerMsg(null), 3000);
    }
  }, [printer]);

  const handleReprintLast = useCallback(async () => {
    if (!printer.lastReceipt) return;
    setPrintMsg('Printing…');
    try {
      await printer.print(printer.lastReceipt);
      setPrintMsg('✓ Sent!');
      setTimeout(() => setPrintMsg(null), 2000);
    } catch (err) {
      setPrintMsg('✕ Failed');
      setTimeout(() => setPrintMsg(null), 3000);
    }
  }, [printer]);

  const handleReconnect = useCallback(async () => {
    if (!printer.savedConfig) {
      onOpenSettings?.();
      return;
    }
    try {
      await printer.connect(printer.savedConfig);
    } catch { /* error shown in status */ }
  }, [printer, onOpenSettings]);

  const isReady = printer.status === 'ready';

  return (
    <>
      {/* CSS keyframes injected once */}
      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes slideUp { from{transform:translateY(100%);opacity:0} to{transform:translateY(0);opacity:1} }
      `}</style>

      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 900,
        background: C.surface, borderTop: `1px solid ${C.border}`,
        display: 'flex', alignItems: 'center', gap: 12, padding: '8px 20px',
        boxShadow: '0 -4px 24px rgba(0,0,0,0.4)',
        animation: 'slideUp 0.3s ease',
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
      }}>
        {/* Status indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 120 }}>
          <StatusDot status={printer.status} />
        </div>

        {/* Printer info */}
        <div style={{
          borderLeft: `1px solid ${C.border}`, paddingLeft: 12,
          flex: 1, minWidth: 0,
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {printer.printerLabel ?? 'No Printer Configured'}
          </div>
          {printer.savedConfig?.ip && (
            <div style={{ fontSize: 11, color: C.textMuted }}>{printer.savedConfig.ip}</div>
          )}
          {printer.error && (
            <div style={{ fontSize: 11, color: C.error, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {printer.error}
            </div>
          )}
          {printer.queueState?.pending > 0 && (
            <div style={{ fontSize: 11, color: C.warning }}>
              {printer.queueState.pending} job(s) queued
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
          {!isReady && (
            <BarButton onClick={handleReconnect} disabled={printer.status === 'connecting'} title="Reconnect to printer">
              {printer.status === 'connecting' ? '⏳ Connecting…' : '🔄 Reconnect'}
            </BarButton>
          )}

          <BarButton
            onClick={handleOpenDrawer}
            disabled={!isReady}
            title="Open cash drawer"
          >
            🗄 {drawerMsg ?? 'Open Drawer'}
          </BarButton>

          <BarButton
            onClick={handleReprintLast}
            disabled={!isReady || !printer.lastReceipt}
            title="Reprint last receipt"
          >
            🖨 {printMsg ?? 'Reprint Last'}
          </BarButton>

          <BarButton onClick={onOpenSettings} title="Printer settings">
            ⚙ Settings
          </BarButton>
        </div>
      </div>
    </>
  );
}

export default PrinterStatusBar;
