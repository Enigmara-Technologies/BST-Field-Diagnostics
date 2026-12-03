import React, { useMemo, useState } from "react";
import { Printer, Search, Sprout, Video } from "lucide-react";
import { ClumpRecord, HarvestStatus } from "../types";
import { ClumpDossierCard } from "./ClumpDossierCard";

interface ClumpsDirectoryViewProps {
  clumps: ClumpRecord[];
  loading: boolean;
  onInspectLive: (clump: ClumpRecord) => void;
  onLoadPhotoIntoScanner: (photoUrl: string, clump: ClumpRecord) => void;
  onOpenPrintModal: () => void;
}

export const ClumpsDirectoryView: React.FC<ClumpsDirectoryViewProps> = ({
  clumps,
  loading,
  onInspectLive,
  onLoadPhotoIntoScanner,
  onOpenPrintModal,
}) => {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | HarvestStatus>("All");
  const [selectedId, setSelectedId] = useState<string | null>(clumps[0]?.clumpId || null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clumps.filter((c) => {
      if (statusFilter !== "All" && c.harvestInfo.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.clumpId.toLowerCase().includes(q) ||
        c.speciesCommon.toLowerCase().includes(q) ||
        c.speciesScientific.toLowerCase().includes(q) ||
        c.outgrowerPartner.toLowerCase().includes(q) ||
        c.farmLocation.toLowerCase().includes(q)
      );
    });
  }, [clumps, query, statusFilter]);

  const selectedClump =
    filtered.find((c) => c.clumpId === selectedId) || filtered[0] || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8 space-y-5">
      {/* Top heading & Test QR Plates button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[var(--bst-ink)]">
            Outgrower Clump Registry
          </h1>
          <p className="text-sm text-[var(--bst-ink-muted)] mt-1">
            Loaded from <span className="font-mono-tabular">public/clumps/clumps.json</span> and matched photos in{" "}
            <span className="font-mono-tabular">public/clumps/images/</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPrintModal}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--bst-accent)] hover:bg-[var(--bst-accent-hover)] text-[var(--bst-accent-fg)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-4 h-4 shrink-0" />
          Print Test QR Plates
        </button>
      </div>

      {/* Search & Harvest Filter */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--bst-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by clump ID, outgrower partner, species, or zone..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] text-[var(--bst-ink)] placeholder:text-[var(--bst-ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--bst-accent)]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bst-surface-muted)] overflow-x-auto">
          {(["All", "Ready", "Monitoring", "Resting", "Establishing"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab
                  ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                  : "text-[var(--bst-ink-muted)] hover:text-[var(--bst-ink)]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--bst-ink-muted)]">
          Loading clump records...
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center space-y-2 border border-[var(--bst-border)] rounded-2xl bg-[var(--bst-surface)]">
          <Sprout className="w-7 h-7 mx-auto text-[var(--bst-ink-muted)]" />
          <p className="text-sm font-medium text-[var(--bst-ink)]">No matching clumps found</p>
          <p className="text-xs text-[var(--bst-ink-muted)]">
            Try clearing your search filter or adding entries to public/clumps/clumps.json.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Clump list */}
          <div className="lg:col-span-5 divide-y divide-[var(--bst-border)] border border-[var(--bst-border)] rounded-2xl bg-[var(--bst-surface)] overflow-hidden">
            {filtered.map((clump) => {
              const isSelected = selectedClump?.clumpId === clump.clumpId;
              const openIssues = clump.problemHistory.filter((p) => p.status !== "Resolved").length;
              return (
                <button
                  key={clump.clumpId}
                  type="button"
                  onClick={() => setSelectedId(clump.clumpId)}
                  className={`w-full p-4 text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[var(--bst-surface-muted)]"
                      : "hover:bg-[var(--bst-bg)]"
                  }`}
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--bst-surface-muted)] border border-[var(--bst-border)] shrink-0">
                    {clump.lastPhoto?.url ? (
                      <img
                        src={clump.lastPhoto.url}
                        alt={clump.clumpId}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Sprout className="w-5 h-5 text-[var(--bst-ink-muted)]" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-semibold text-[var(--bst-ink)]">
                        {clump.clumpId}
                      </span>
                      <span className="text-xs font-mono-tabular text-[var(--bst-ink-muted)]">
                        {clump.harvestInfo.harvestableCulms} ready
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-[var(--bst-ink)] truncate">
                      {clump.speciesCommon}
                    </div>
                    <div className="text-xs text-[var(--bst-ink-muted)] truncate">
                      {clump.outgrowerPartner} · {clump.farmLocation}
                    </div>
                    <div className="text-[11px] font-medium pt-0.5">
                      {openIssues > 0 ? (
                        <span className="text-[var(--bst-warn)]">
                          ▲ {openIssues} active issue{openIssues > 1 ? "s" : ""}
                        </span>
                      ) : (
                        <span className="text-[var(--bst-healthy)]">● Healthy</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Dossier Inspector */}
          <div className="lg:col-span-7 border border-[var(--bst-border)] rounded-2xl bg-[var(--bst-surface)] p-5">
            {selectedClump ? (
              <ClumpDossierCard
                clump={selectedClump}
                onInspectLive={onInspectLive}
                onLoadPhotoIntoScanner={onLoadPhotoIntoScanner}
              />
            ) : (
              <div className="py-10 text-center text-sm text-[var(--bst-ink-muted)]">
                Select a clump to inspect its record.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick shortcut footer note */}
      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--bst-ink-muted)]">
        <span>
          Ready for Lovable.dev: pass a custom Supabase <span className="font-mono-tabular">clumpProvider</span> prop to replace the local JSON adapter.
        </span>
        {selectedClump && (
          <button
            type="button"
            onClick={() => onInspectLive(selectedClump)}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--bst-accent)] hover:underline whitespace-nowrap cursor-pointer"
          >
            <Video className="w-3.5 h-3.5" />
            Launch Live Check on {selectedClump.clumpId}
          </button>
        )}
      </div>
    </div>
  );
};
