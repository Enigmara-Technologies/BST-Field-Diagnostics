import React, { useState } from "react";
import { BookmarkCheck, BookmarkPlus, Check, Send } from "lucide-react";
import { getLocalizedHealthMeta, getStrings } from "../i18n";
import { AppLanguage, HealthStatus, LiveMode, PlantDiagnosis, TranscriptEntry } from "../types";

interface DiagnosisPanelProps {
  diagnosis: PlantDiagnosis | null;
  transcript: TranscriptEntry[];
  liveMode: LiveMode;
  language: AppLanguage;
  isConnected: boolean;
  isAiThinking: boolean;
  isSaved: boolean;
  activeClumpId?: string;
  onToggleAction: (actionId: string) => void;
  onSaveDiagnosis: (plotLabel?: string) => void;
  onSendFollowUp: (text: string) => void;
}

export function getHealthStatusMeta(
  status: HealthStatus,
  language: AppLanguage = "en"
): {
  label: string;
  colorClass: string;
} {
  return getLocalizedHealthMeta(status, language);
}

export const DiagnosisPanel: React.FC<DiagnosisPanelProps> = ({
  diagnosis,
  transcript,
  liveMode,
  language,
  isConnected,
  isAiThinking,
  isSaved,
  activeClumpId,
  onToggleAction,
  onSaveDiagnosis,
  onSendFollowUp,
}) => {
  const t = getStrings(language);
  const [followUpText, setFollowUpText] = useState("");
  const [plotNote, setPlotNote] = useState("");
  const [activeSubTab, setActiveSubTab] = useState<"diagnosis" | "transcript">("diagnosis");

  const handleSubmitFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = followUpText.trim();
    if (!cleaned || !isConnected) return;
    onSendFollowUp(cleaned);
    setFollowUpText("");
  };

  return (
    <div className="flex flex-col h-full">
      {/* Sub-view segmented switcher */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--bst-border)]">
        <div
          role="tablist"
          aria-label="Inspector view"
          className="inline-flex items-center p-1 rounded-xl bg-[var(--bst-surface-muted)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === "diagnosis"}
            onClick={() => setActiveSubTab("diagnosis")}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === "diagnosis"
                ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                : "text-[var(--bst-ink-muted)] hover:text-[var(--bst-ink)]"
            }`}
          >
            {t.tabDiagnosis}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === "transcript"}
            onClick={() => setActiveSubTab("transcript")}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === "transcript"
                ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                : "text-[var(--bst-ink-muted)] hover:text-[var(--bst-ink)]"
            }`}
          >
            {t.tabTranscript} ({transcript.length})
          </button>
        </div>

        {isAiThinking && (
          <span className="text-xs font-medium text-[var(--bst-accent)] whitespace-nowrap">
            {t.reasoningStatus}
          </span>
        )}
      </div>

      {/* Main scrollable panel body */}
      <div className="flex-1 overflow-y-auto py-4 space-y-5">
        {activeSubTab === "diagnosis" ? (
          diagnosis ? (
            <>
              {/* Species & health verdict */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[var(--bst-ink-muted)]">
                    <span>{diagnosis.mode === "bamboo" ? t.bambooFieldCheck : t.plantScan}</span>
                    {diagnosis.growthHabit && diagnosis.growthHabit !== "Not Applicable" && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{diagnosis.growthHabit}</span>
                      </>
                    )}
                    {diagnosis.family && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{diagnosis.family}</span>
                      </>
                    )}
                    {diagnosis.confidence && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {diagnosis.confidence} {t.confidenceSuffix}
                        </span>
                      </>
                    )}
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      getHealthStatusMeta(diagnosis.healthStatus, language).colorClass
                    }`}
                  >
                    {getHealthStatusMeta(diagnosis.healthStatus, language).label}
                  </span>
                </div>

                <h2 className="font-display text-xl font-semibold text-[var(--bst-ink)] leading-snug">
                  {diagnosis.commonName}
                </h2>
                {diagnosis.scientificName && (
                  <p className="font-display italic text-sm text-[var(--bst-ink-muted)]">
                    {diagnosis.scientificName}
                  </p>
                )}

                {diagnosis.healthSummary && (
                  <p className="text-sm text-[var(--bst-ink)] leading-relaxed pt-1">
                    {diagnosis.healthSummary}
                  </p>
                )}

                {diagnosis.seasonalNote && (
                  <p className="text-xs text-[var(--bst-ink-muted)] leading-relaxed pt-1">
                    <span className="font-medium text-[var(--bst-ink)]">{t.seasonalContext}</span>{" "}
                    {diagnosis.seasonalNote}
                  </p>
                )}

                {diagnosis.inspectedParts && diagnosis.inspectedParts.length > 0 && (
                  <p className="text-xs text-[var(--bst-ink-muted)] pt-0.5">
                    {t.inspectedPrefix} {diagnosis.inspectedParts.join(" · ")}
                  </p>
                )}
              </div>

              {/* Detected problems */}
              {diagnosis.problems.length > 0 && (
                <div className="pt-4 border-t border-[var(--bst-border)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--bst-ink)]">
                      {t.detectedProblems}
                    </h3>
                    <span className="text-xs font-mono-tabular text-[var(--bst-ink-muted)]">
                      {diagnosis.problems.length} {t.foundSuffix}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--bst-border)]">
                    {diagnosis.problems.map((prob, index) => {
                      const sevLabel =
                        prob.severity === "high"
                          ? t.severityHigh
                          : prob.severity === "moderate"
                            ? t.severityModerate
                            : t.severityLow;
                      const sevColor =
                        prob.severity === "high"
                          ? "text-[var(--bst-critical)]"
                          : prob.severity === "moderate"
                            ? "text-[var(--bst-warn)]"
                            : "text-[var(--bst-healthy)]";

                      return (
                        <div key={`${prob.title}-${index}`} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-medium text-[var(--bst-ink)]">
                              {prob.title}
                            </span>
                            <span className={`text-xs font-medium shrink-0 ${sevColor}`}>
                              {sevLabel}
                            </span>
                          </div>
                          {prob.visualEvidence && (
                            <p className="text-xs text-[var(--bst-ink-muted)] mt-1 leading-relaxed">
                              {prob.visualEvidence}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Prioritized recommended actions */}
              {diagnosis.recommendedActions.length > 0 && (
                <div className="pt-4 border-t border-[var(--bst-border)] space-y-2.5">
                  <h3 className="text-sm font-semibold text-[var(--bst-ink)]">
                    {t.recommendedActions}
                  </h3>
                  <ul className="space-y-1.5">
                    {diagnosis.recommendedActions.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onToggleAction(item.id)}
                          className="w-full min-h-[44px] py-2 px-2.5 -mx-2.5 rounded-xl hover:bg-[var(--bst-surface-muted)] flex items-start gap-3 text-left transition-colors cursor-pointer"
                        >
                          <span
                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              item.completed
                                ? "bg-[var(--bst-accent)] border-[var(--bst-accent)] text-white"
                                : "border-[var(--bst-border)] bg-[var(--bst-surface)]"
                            }`}
                          >
                            {item.completed && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <span className="flex-1 space-y-0.5">
                            <span className="block text-[11px] font-medium text-[var(--bst-ink-muted)]">
                              {item.priority}
                            </span>
                            <span
                              className={`block text-sm leading-snug ${
                                item.completed
                                  ? "line-through text-[var(--bst-ink-muted)]"
                                  : "text-[var(--bst-ink)]"
                              }`}
                            >
                              {item.action}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Care Overview */}
              {diagnosis.careOverview &&
                (diagnosis.careOverview.watering ||
                  diagnosis.careOverview.light ||
                  diagnosis.careOverview.soilAndNutrients) && (
                  <div className="pt-4 border-t border-[var(--bst-border)] space-y-2.5">
                    <h3 className="text-sm font-semibold text-[var(--bst-ink)]">
                      {t.careGuidance}
                    </h3>
                    <dl className="space-y-2 text-xs">
                      {diagnosis.careOverview.watering && (
                        <div>
                          <dt className="font-medium text-[var(--bst-ink)]">{t.waterDrainage}</dt>
                          <dd className="text-[var(--bst-ink-muted)] leading-relaxed mt-0.5">
                            {diagnosis.careOverview.watering}
                          </dd>
                        </div>
                      )}
                      {diagnosis.careOverview.light && (
                        <div>
                          <dt className="font-medium text-[var(--bst-ink)]">{t.lightCanopy}</dt>
                          <dd className="text-[var(--bst-ink-muted)] leading-relaxed mt-0.5">
                            {diagnosis.careOverview.light}
                          </dd>
                        </div>
                      )}
                      {diagnosis.careOverview.soilAndNutrients && (
                        <div>
                          <dt className="font-medium text-[var(--bst-ink)]">{t.soilNutrients}</dt>
                          <dd className="text-[var(--bst-ink-muted)] leading-relaxed mt-0.5">
                            {diagnosis.careOverview.soilAndNutrients}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                )}

              {/* Save to Field Log / Clump History */}
              <div className="pt-4 border-t border-[var(--bst-border)] space-y-2.5">
                {!activeClumpId && (
                  <input
                    type="text"
                    value={plotNote}
                    onChange={(e) => setPlotNote(e.target.value)}
                    placeholder={t.plotNotePlaceholder}
                    className="w-full min-h-[44px] px-3 py-2 text-sm rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] text-[var(--bst-ink)] placeholder:text-[var(--bst-ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--bst-accent)]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSaveDiagnosis(plotNote.trim() || undefined)}
                  disabled={isSaved}
                  className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                    isSaved
                      ? "bg-[var(--bst-surface-muted)] text-[var(--bst-healthy)] cursor-default"
                      : "bg-[var(--bst-accent)] hover:bg-[var(--bst-accent-hover)] text-[var(--bst-accent-fg)]"
                  }`}
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="w-4 h-4 shrink-0" />
                      {activeClumpId
                        ? `${t.savedToClumpPrefix} ${activeClumpId}`
                        : t.savedToFieldLog}
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4 shrink-0" />
                      {activeClumpId
                        ? `${t.saveInspectionToPrefix} ${activeClumpId}`
                        : t.saveToFieldLog}
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="py-8 space-y-3 text-center">
              <p className="font-display text-lg font-medium text-[var(--bst-ink)]">
                {liveMode === "bamboo" ? t.emptyBambooTitle : t.emptyPlantsTitle}
              </p>
              <p className="text-sm text-[var(--bst-ink-muted)] max-w-sm mx-auto leading-relaxed">
                {liveMode === "bamboo" ? t.emptyBambooBody : t.emptyPlantsBody}
              </p>
            </div>
          )
        ) : (
          <div className="space-y-3">
            {transcript.length === 0 ? (
              <p className="text-sm text-[var(--bst-ink-muted)] text-center py-8">
                {t.emptyTranscript}
              </p>
            ) : (
              transcript.map((item) => (
                <div
                  key={item.id}
                  className={`space-y-0.5 ${
                    item.role === "system" ? "text-xs text-[var(--bst-ink-muted)] italic" : ""
                  }`}
                >
                  {item.role !== "system" && (
                    <div className="text-[11px] font-medium text-[var(--bst-ink-muted)] flex items-center gap-2">
                      <span
                        className={
                          item.role === "assistant"
                            ? "text-[var(--bst-accent)] font-semibold"
                            : "text-[var(--bst-ink)]"
                        }
                      >
                        {item.role === "assistant" ? t.speakerAssistant : t.speakerUser}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  )}
                  <p className="text-sm text-[var(--bst-ink)] leading-relaxed">{item.text}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Quick text follow-up input */}
      <form
        onSubmit={handleSubmitFollowUp}
        className="pt-3 border-t border-[var(--bst-border)] flex items-center gap-2"
      >
        <input
          type="text"
          value={followUpText}
          onChange={(e) => setFollowUpText(e.target.value)}
          disabled={!isConnected}
          placeholder={
            isConnected
              ? liveMode === "bamboo"
                ? t.followUpPlaceholderBamboo
                : t.followUpPlaceholderPlants
              : t.followUpPlaceholderIdle
          }
          className="flex-1 min-h-[44px] px-3.5 py-2 text-sm rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] text-[var(--bst-ink)] placeholder:text-[var(--bst-ink-muted)] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[var(--bst-accent)]"
        />
        <button
          type="submit"
          disabled={!isConnected || !followUpText.trim()}
          aria-label="Send question"
          className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--bst-accent)] hover:bg-[var(--bst-accent-hover)] disabled:opacity-40 text-[var(--bst-accent-fg)] flex items-center justify-center transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
