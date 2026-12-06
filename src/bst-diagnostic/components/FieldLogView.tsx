import React, { useMemo, useState } from "react";
import { Check, ClipboardCheck, Copy, Sprout, Trash2 } from "lucide-react";
import { getStrings } from "../i18n";
import { AppLanguage, PlantDiagnosis } from "../types";
import { getHealthStatusMeta } from "./DiagnosisPanel";

interface FieldLogViewProps {
  entries: PlantDiagnosis[];
  language: AppLanguage;
  onToggleEntryAction: (entryId: string, actionId: string) => void;
  onDeleteEntry: (entryId: string) => void;
}

export const FieldLogView: React.FC<FieldLogViewProps> = ({
  entries,
  language,
  onToggleEntryAction,
  onDeleteEntry,
}) => {
  const t = getStrings(language);
  const [filter, setFilter] = useState<"all" | "bamboo" | "plants" | "problems">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      if (filter === "bamboo") return entry.mode === "bamboo";
      if (filter === "plants") return entry.mode === "plants";
      if (filter === "problems") return entry.healthStatus !== "healthy";
      return true;
    });
  }, [entries, filter]);

  const handleCopyReport = async (entry: PlantDiagnosis) => {
    const lines = [
      `BST Field Diagnostic — ${entry.commonName} (${entry.scientificName || "N/A"})`,
      entry.clumpId ? `Clump ID: ${entry.clumpId}` : null,
      entry.plotLabel ? `Location: ${entry.plotLabel}` : null,
      `Date: ${new Date(entry.capturedAt).toLocaleString()}`,
      `Health Status: ${getHealthStatusMeta(entry.healthStatus, language).label}`,
      `Summary: ${entry.healthSummary}`,
      entry.problems.length > 0
        ? `${t.detectedProblems}:\n${entry.problems.map((p) => `- [${p.severity}] ${p.title}: ${p.visualEvidence}`).join("\n")}`
        : `${t.detectedProblems}: None`,
      entry.recommendedActions.length > 0
        ? `${t.recommendedActions}:\n${entry.recommendedActions.map((a) => `- [${a.priority}] ${a.completed ? "(Done) " : ""}${a.action}`).join("\n")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(lines);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[var(--bst-ink)]">
            {t.fieldLogTitle}
          </h1>
          <p className="text-sm text-[var(--bst-ink-muted)] mt-1">{t.fieldLogSubtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bst-surface-muted)] overflow-x-auto">
          {(
            [
              ["all", t.filterAll],
              ["bamboo", t.modeBamboo],
              ["plants", t.modePlants],
              ["problems", t.filterProblems],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === id
                  ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                  : "text-[var(--bst-ink-muted)] hover:text-[var(--bst-ink)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-14 px-6 text-center border border-[var(--bst-border)] rounded-2xl bg-[var(--bst-surface)] space-y-2">
          <Sprout className="w-7 h-7 mx-auto text-[var(--bst-ink-muted)]" />
          <p className="font-display text-lg font-medium text-[var(--bst-ink)]">
            {t.noSavedInspections}
          </p>
          <p className="text-sm text-[var(--bst-ink-muted)] max-w-md mx-auto">
            {t.noSavedInspectionsHint}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((entry) => {
            const statusMeta = getHealthStatusMeta(entry.healthStatus, language);
            return (
              <article
                key={entry.id}
                className="rounded-2xl border border-[var(--bst-border)] bg-[var(--bst-surface)] overflow-hidden flex flex-col"
              >
                {entry.snapshotDataUrl && (
                  <div className="aspect-[16/10] bg-[var(--bst-surface-muted)] overflow-hidden border-b border-[var(--bst-border)]">
                    <img
                      src={entry.snapshotDataUrl}
                      alt={entry.commonName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-[var(--bst-ink-muted)]">
                        {entry.clumpId && (
                          <>
                            <span className="font-mono-tabular font-semibold text-[var(--bst-ink)]">
                              {entry.clumpId}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{entry.mode === "bamboo" ? t.modeBamboo : t.modePlants}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {new Date(entry.capturedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <span className={`font-semibold whitespace-nowrap ${statusMeta.colorClass}`}>
                        {statusMeta.label}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-[var(--bst-ink)]">
                      {entry.commonName}
                    </h2>
                    {entry.scientificName && (
                      <p className="font-display italic text-xs text-[var(--bst-ink-muted)]">
                        {entry.scientificName}
                      </p>
                    )}
                    {entry.plotLabel && (
                      <p className="text-xs text-[var(--bst-ink-muted)]">{entry.plotLabel}</p>
                    )}
                    <p className="text-sm text-[var(--bst-ink)] leading-relaxed pt-1">
                      {entry.healthSummary}
                    </p>
                  </div>

                  {entry.recommendedActions.length > 0 && (
                    <div className="pt-3 border-t border-[var(--bst-border)] space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--bst-ink)]">
                        {t.fieldActionChecklist}
                      </div>
                      {entry.recommendedActions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => onToggleEntryAction(entry.id, act.id)}
                          className="w-full min-h-[40px] py-1.5 px-2 -mx-2 rounded-lg hover:bg-[var(--bst-surface-muted)] flex items-start gap-2.5 text-left transition-colors cursor-pointer"
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              act.completed
                                ? "bg-[var(--bst-accent)] border-[var(--bst-accent)] text-white"
                                : "border-[var(--bst-border)] bg-[var(--bst-surface)]"
                            }`}
                          >
                            {act.completed && <Check className="w-3 h-3" />}
                          </span>
                          <span
                            className={`text-xs leading-snug ${
                              act.completed
                                ? "line-through text-[var(--bst-ink-muted)]"
                                : "text-[var(--bst-ink)]"
                            }`}
                          >
                            <span className="font-medium text-[var(--bst-ink-muted)] mr-1.5">
                              {act.priority}:
                            </span>
                            {act.action}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto pt-3 border-t border-[var(--bst-border)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyReport(entry)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--bst-border)] hover:bg-[var(--bst-surface-muted)] text-xs font-medium text-[var(--bst-ink)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === entry.id ? (
                        <>
                          <ClipboardCheck className="w-3.5 h-3.5 text-[var(--bst-healthy)]" />
                          {t.reportCopied}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          {t.copyReport}
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.commonName}`}
                      className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-[var(--bst-surface-muted)] text-[var(--bst-ink-muted)] hover:text-[var(--bst-critical)] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
