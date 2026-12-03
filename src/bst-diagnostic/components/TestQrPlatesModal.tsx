import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer, QrCode, X } from "lucide-react";
import { ClumpRecord } from "../types";
import { BstLogoMark } from "./BstLogoMark";

interface TestQrPlatesModalProps {
  open: boolean;
  clumps: ClumpRecord[];
  onClose: () => void;
  onSimulateScan: (clumpId: string) => void;
}

/**
 * Generates crisp Error Correction Level H (30%) QR codes modeled after
 * laser-etched aluminum field plates so users can print or scan off-screen immediately.
 */
export const TestQrPlatesModal: React.FC<TestQrPlatesModalProps> = ({
  open,
  clumps,
  onClose,
  onSimulateScan,
}) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [encodeAsUrl, setEncodeAsUrl] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function generateAll() {
      const next: Record<string, string> = {};
      for (const clump of clumps) {
        const payload = encodeAsUrl
          ? `https://bst.app/c/${clump.clumpId}`
          : clump.clumpId;
        try {
          next[clump.clumpId] = await QRCode.toDataURL(payload, {
            errorCorrectionLevel: "H",
            margin: 2,
            width: 240,
            color: {
              dark: "#101813",
              light: "#FFFFFF",
            },
          });
        } catch {
          // ignore individual failure
        }
      }
      if (!cancelled) {
        setQrMap(next);
      }
    }

    void generateAll();
    return () => {
      cancelled = true;
    };
  }, [clumps, encodeAsUrl, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Printable Test QR Plates"
    >
      <div
        id="bst-print-qr-sheet"
        className="w-full sm:max-w-3xl max-h-[92dvh] bg-[var(--bst-surface)] rounded-t-3xl sm:rounded-2xl border border-[var(--bst-border)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--bst-border)] no-print">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--bst-ink)]">
              Printable Test QR Plates
            </h2>
            <p className="text-xs text-[var(--bst-ink-muted)] mt-0.5">
              Error Correction Level H (30%) for outdoor aluminum etching. Print or scan directly from screen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[var(--bst-surface-muted)] flex items-center justify-center text-[var(--bst-ink)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[var(--bst-bg)] border-b border-[var(--bst-border)] no-print">
          <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bst-surface-muted)]">
            <button
              type="button"
              onClick={() => setEncodeAsUrl(false)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                !encodeAsUrl
                  ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                  : "text-[var(--bst-ink-muted)]"
              }`}
            >
              Short ID (BST-001)
            </button>
            <button
              type="button"
              onClick={() => setEncodeAsUrl(true)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                encodeAsUrl
                  ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                  : "text-[var(--bst-ink-muted)]"
              }`}
            >
              Full URL (bst.app/c/...)
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--bst-accent)] hover:bg-[var(--bst-accent-hover)] text-[var(--bst-accent-fg)] text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            Print Plates
          </button>
        </div>

        {/* Aluminum-plate-styled QR grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {clumps.map((clump) => {
            const payload = encodeAsUrl
              ? `https://bst.app/c/${clump.clumpId}`
              : clump.clumpId;
            return (
              <div
                key={clump.clumpId}
                className="rounded-2xl border border-[var(--bst-border)] bg-[var(--bst-bg)] p-4 flex flex-col justify-between gap-3 break-inside-avoid"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BstLogoMark size={20} className="text-[var(--bst-accent)] shrink-0" />
                    <div>
                      <div className="font-mono-tabular text-base font-semibold text-[var(--bst-ink)]">
                        {clump.clumpId}
                      </div>
                      <div className="text-[11px] text-[var(--bst-ink-muted)]">
                        Bamboo Synergy Technologies
                      </div>
                    </div>
                  </div>
                  {/* Simulated rivet hole markers for physical aluminum plate alignment */}
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full border border-[var(--bst-border)] bg-[var(--bst-surface)] mt-1"
                  />
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-28 h-28 rounded-xl bg-white p-1.5 border border-[var(--bst-border)] shrink-0 flex items-center justify-center">
                    {qrMap[clump.clumpId] ? (
                      <img
                        src={qrMap[clump.clumpId]}
                        alt={`QR plate for ${clump.clumpId}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="w-8 h-8 text-[var(--bst-ink-muted)]" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1 text-xs">
                    <div className="font-medium text-[var(--bst-ink)] leading-snug">
                      {clump.speciesCommon}
                    </div>
                    <div className="font-display italic text-[var(--bst-ink-muted)]">
                      {clump.speciesScientific}
                    </div>
                    <div className="text-[var(--bst-ink-muted)]">
                      {clump.outgrowerPartner}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[var(--bst-ink-muted)] truncate">
                      {payload}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSimulateScan(clump.clumpId);
                    onClose();
                  }}
                  className="no-print w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] hover:bg-[var(--bst-surface-muted)] text-xs font-semibold text-[var(--bst-ink)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Load {clump.clumpId} Dossier Now
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
