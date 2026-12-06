import React, { useState } from "react";
import { Calendar, Camera, MapPin, Sprout, User, Video } from "lucide-react";
import { getStrings } from "../i18n";
import { AppLanguage, ClumpRecord } from "../types";

interface ClumpDossierCardProps {
  clump: ClumpRecord;
  language: AppLanguage;
  onInspectLive: (clump: ClumpRecord) => void;
  onLoadPhotoIntoScanner?: (photoUrl: string, clump: ClumpRecord) => void;
  compact?: boolean;
}

function formatShortDate(iso: string | null | undefined, emptyLabel: string): string {
  if (!iso) return emptyLabel;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getClumpAge(plantedDate: string): string {
  const planted = new Date(plantedDate);
  if (Number.isNaN(planted.getTime())) return "";
  const months = Math.max(
    1,
    Math.floor((Date.now() - planted.getTime()) / (1000 * 60 * 60 * 24 * 30.4375))
  );
  if (months < 24) return `${months} mo`;
  const years = (months / 12).toFixed(1);
  return `${years} yrs`;
}

function getHarvestStatusDisplay(
  status: ClumpRecord["harvestInfo"]["status"],
  language: AppLanguage
): {
  label: string;
  colorClass: string;
} {
  const t = getStrings(language);
  switch (status) {
    case "Ready":
      return { label: t.harvestReady, colorClass: "text-[var(--bst-healthy)]" };
    case "Monitoring":
      return { label: t.harvestMonitoring, colorClass: "text-[var(--bst-warn)]" };
    case "Resting":
      return { label: t.harvestHold, colorClass: "text-[var(--bst-critical)]" };
    default:
      return { label: t.harvestEstablishing, colorClass: "text-[var(--bst-ink-muted)]" };
  }
}

export const ClumpDossierCard: React.FC<ClumpDossierCardProps> = ({
  clump,
  language,
  onInspectLive,
  onLoadPhotoIntoScanner,
  compact = false,
}) => {
  const t = getStrings(language);
  const [imgFailed, setImgFailed] = useState(false);
  const harvestDisplay = getHarvestStatusDisplay(clump.harvestInfo.status, language);
  const openProblems = clump.problemHistory.filter((p) => p.status !== "Resolved");

  return (
    <div className="space-y-5">
      {/* Header identity block */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--bst-ink-muted)]">
          <div className="flex items-center gap-2 font-mono-tabular font-medium text-[var(--bst-ink)]">
            <span>{clump.clumpId}</span>
            <span aria-hidden="true" className="text-[var(--bst-border)]">
              /
            </span>
            <span className="font-sans font-normal text-[var(--bst-ink-muted)]">
              {clump.growthHabit}
            </span>
            <span aria-hidden="true" className="text-[var(--bst-border)]">
              ·
            </span>
            <span className="font-sans font-normal text-[var(--bst-ink-muted)]">
              {t.agePrefix} {getClumpAge(clump.plantedDate)}
            </span>
          </div>
          <span className={`font-medium whitespace-nowrap ${harvestDisplay.colorClass}`}>
            {harvestDisplay.label}
          </span>
        </div>

        <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--bst-ink)] leading-snug">
          {clump.speciesCommon}
        </h2>
        <p className="font-display italic text-sm text-[var(--bst-ink-muted)]">
          {clump.speciesScientific}
        </p>

        <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--bst-ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 shrink-0" />
            {clump.outgrowerPartner}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            {clump.farmLocation}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            {t.plantedPrefix} {formatShortDate(clump.plantedDate, t.noneRecorded)}
          </span>
        </div>
      </div>

      {/* Primary field action CTA */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onInspectLive(clump)}
          className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--bst-accent)] hover:bg-[var(--bst-accent-hover)] text-[var(--bst-accent-fg)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] whitespace-nowrap cursor-pointer"
        >
          <Video className="w-4 h-4 shrink-0" />
          {t.inspectClumpLive}
        </button>
        {onLoadPhotoIntoScanner && clump.lastPhoto?.url && !imgFailed && (
          <button
            type="button"
            onClick={() => onLoadPhotoIntoScanner(clump.lastPhoto!.url, clump)}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] hover:bg-[var(--bst-surface-muted)] text-[var(--bst-ink)] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Camera className="w-4 h-4 shrink-0" />
            {t.testPhotoLive}
          </button>
        )}
      </div>

      {/* Last recorded field photograph */}
      {clump.lastPhoto && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--bst-ink-muted)]">
            <span className="font-medium text-[var(--bst-ink)]">{t.lastRecordedPhoto}</span>
            <span className="font-mono-tabular">
              {formatShortDate(clump.lastPhoto.capturedAt, t.noneRecorded)}
            </span>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface-muted)] aspect-[4/3]">
            {!imgFailed ? (
              <img
                src={clump.lastPhoto.url}
                alt={`${clump.clumpId} ${clump.speciesCommon} field photo`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-[var(--bst-ink-muted)]">
                <Sprout className="w-7 h-7 mb-2 opacity-60" />
                <p className="text-xs font-medium text-[var(--bst-ink)]">
                  {clump.lastPhoto.url}
                </p>
              </div>
            )}
          </div>
          {clump.lastPhoto.notes && (
            <p className="text-xs text-[var(--bst-ink-muted)] leading-relaxed">
              {clump.lastPhoto.notes}
            </p>
          )}
        </div>
      )}

      {/* Harvesting overview */}
      <div className="pt-4 border-t border-[var(--bst-border)] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--bst-ink)]">{t.harvestingOverview}</h3>
          <span className="text-xs text-[var(--bst-ink-muted)]">
            {clump.harvestInfo.nextHarvestWindow}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 py-2.5 border-y border-[var(--bst-border)]">
          <div>
            <div className="text-[11px] text-[var(--bst-ink-muted)]">{t.matureCulms}</div>
            <div className="font-mono-tabular text-lg font-semibold text-[var(--bst-ink)] mt-0.5">
              {clump.harvestInfo.matureCulms}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--bst-ink-muted)]">{t.harvestable}</div>
            <div className="font-mono-tabular text-lg font-semibold text-[var(--bst-accent)] mt-0.5">
              {clump.harvestInfo.harvestableCulms}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--bst-ink-muted)]">{t.lastYield}</div>
            <div className="font-mono-tabular text-lg font-semibold text-[var(--bst-ink)] mt-0.5">
              {clump.harvestInfo.lastHarvestCulms}
            </div>
          </div>
        </div>

        <div className="text-xs text-[var(--bst-ink-muted)] space-y-1">
          <p>
            <span className="font-medium text-[var(--bst-ink)]">{t.lastHarvestPrefix}</span>{" "}
            {formatShortDate(clump.harvestInfo.lastHarvestDate, t.noneRecorded)}
          </p>
          <p className="leading-relaxed">{clump.harvestInfo.notes}</p>
        </div>
      </div>

      {/* Problem & treatment history */}
      <div className="pt-4 border-t border-[var(--bst-border)] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--bst-ink)]">{t.problemHistory}</h3>
          <span className="text-xs font-mono-tabular text-[var(--bst-ink-muted)]">
            {openProblems.length > 0
              ? `${openProblems.length} ${t.activeIssuesSuffix}`
              : `${clump.problemHistory.length} ${t.loggedSuffix}`}
          </span>
        </div>

        {clump.problemHistory.length === 0 ? (
          <p className="text-xs text-[var(--bst-ink-muted)] py-2">{t.noHealthIssues}</p>
        ) : (
          <div className="divide-y divide-[var(--bst-border)]">
            {(compact ? clump.problemHistory.slice(0, 3) : clump.problemHistory).map((entry) => {
              const severityText =
                entry.severity === "high"
                  ? t.severityHigh
                  : entry.severity === "moderate"
                    ? t.severityModerate
                    : t.severityLow;
              const severityClass =
                entry.severity === "high"
                  ? "text-[var(--bst-critical)]"
                  : entry.severity === "moderate"
                    ? "text-[var(--bst-warn)]"
                    : "text-[var(--bst-healthy)]";

              return (
                <div key={entry.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-medium text-[var(--bst-ink)]">{entry.title}</div>
                    <span className={`text-xs font-medium shrink-0 ${severityClass}`}>
                      {severityText}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--bst-ink-muted)] flex items-center gap-2 font-mono-tabular">
                    <span>{formatShortDate(entry.date, t.noneRecorded)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">{entry.status}</span>
                  </div>
                  <p className="text-xs text-[var(--bst-ink-muted)] leading-relaxed">
                    {entry.summary}
                  </p>
                  {entry.actionTaken && (
                    <p className="text-xs text-[var(--bst-ink)] leading-relaxed pt-0.5">
                      <span className="text-[var(--bst-ink-muted)]">{t.actionTakenPrefix}</span>{" "}
                      {entry.actionTaken}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
