import {
  ClumpProblemEntry,
  ClumpPromptContext,
  ClumpRecord,
  ClumpRepository,
  ClumpsDatasetFile,
  PlantDiagnosis,
} from "./types";

const LOCAL_UPDATES_KEY = "bst_clump_local_updates_v1";

interface LocalClumpOverlay {
  lastPhoto?: ClumpRecord["lastPhoto"];
  addedProblems: ClumpProblemEntry[];
}

/**
 * Normalizes a laser-etched QR code payload into a canonical clump ID.
 * Supports both bare clump IDs ("BST-001") and full URLs ("https://bst.app/c/BST-001?src=plate").
 */
export function normalizeClumpCode(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const parsed = new URL(trimmed);
      const queryId =
        parsed.searchParams.get("clump") ||
        parsed.searchParams.get("id") ||
        parsed.searchParams.get("code");
      if (queryId) {
        return queryId.trim().toUpperCase();
      }
      const segments = parsed.pathname.split("/").filter(Boolean);
      const last = segments[segments.length - 1];
      if (last) {
        return decodeURIComponent(last).trim().toUpperCase();
      }
    }
  } catch {
    // Fall through to plain ID parsing
  }

  // Handle path-like strings without protocol (e.g. "bst.app/c/BST-001")
  if (trimmed.includes("/")) {
    const parts = trimmed.split("/").filter(Boolean);
    const last = parts[parts.length - 1]?.split("?")[0] || "";
    if (last) return last.trim().toUpperCase();
  }

  return trimmed.toUpperCase();
}

export function buildClumpPromptContext(clump: ClumpRecord): ClumpPromptContext {
  return {
    clumpId: clump.clumpId,
    speciesCommon: clump.speciesCommon,
    speciesScientific: clump.speciesScientific,
    growthHabit: clump.growthHabit,
    outgrowerPartner: clump.outgrowerPartner,
    farmLocation: clump.farmLocation,
    plantedDate: clump.plantedDate,
    harvestStatus: clump.harvestInfo.status,
    matureCulms: clump.harvestInfo.matureCulms,
    harvestableCulms: clump.harvestInfo.harvestableCulms,
    nextHarvestWindow: clump.harvestInfo.nextHarvestWindow,
    recentProblems: clump.problemHistory.slice(0, 4).map((p) => ({
      date: p.date,
      title: p.title,
      severity: p.severity,
      status: p.status,
      summary: p.summary,
      actionTaken: p.actionTaken,
    })),
  };
}

function readLocalOverlays(): Record<string, LocalClumpOverlay> {
  try {
    const raw = localStorage.getItem(LOCAL_UPDATES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LocalClumpOverlay>;
  } catch {
    return {};
  }
}

function writeLocalOverlays(overlays: Record<string, LocalClumpOverlay>): void {
  try {
    localStorage.setItem(LOCAL_UPDATES_KEY, JSON.stringify(overlays));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface LocalClumpRepositoryOptions {
  /** Path to the static JSON manifest. Defaults to "/clumps/clumps.json". */
  jsonUrl?: string;
  /** Base folder for convention-matched images (<clumpId>.jpg). Defaults to "/clumps/images". */
  imageBasePath?: string;
}

/**
 * Default pre-Lovable ClumpRepository backed by /public/clumps/clumps.json and
 * convention-matched photos in /public/clumps/images/<clumpId>.jpg.
 */
export function createLocalClumpRepository(
  options: LocalClumpRepositoryOptions = {}
): ClumpRepository {
  const jsonUrl = options.jsonUrl || "/clumps/clumps.json";
  const defaultImageBase = options.imageBasePath || "/clumps/images";
  let cachedClumps: ClumpRecord[] | null = null;
  let resolvedImageBase = defaultImageBase;

  async function loadBaseClumps(): Promise<ClumpRecord[]> {
    if (cachedClumps) return cachedClumps;
    const response = await fetch(jsonUrl, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Could not load clump dataset from ${jsonUrl} (${response.status})`);
    }
    const payload = (await response.json()) as ClumpsDatasetFile;
    if (payload.imageBasePath) {
      resolvedImageBase = payload.imageBasePath.replace(/\/$/, "");
    }
    cachedClumps = (payload.clumps || []).map((item) => ({
      ...item,
      lastPhoto: item.lastPhoto
        ? {
            ...item.lastPhoto,
            url: item.lastPhoto.url || `${resolvedImageBase}/${item.clumpId}.jpg`,
          }
        : {
            url: `${resolvedImageBase}/${item.clumpId}.jpg`,
            capturedAt: item.plantedDate,
            notes: "Reference photo matched by clump ID.",
          },
    }));
    return cachedClumps;
  }

  function applyOverlay(clump: ClumpRecord, overlays: Record<string, LocalClumpOverlay>): ClumpRecord {
    const overlay = overlays[clump.clumpId.toUpperCase()];
    if (!overlay) return clump;
    return {
      ...clump,
      lastPhoto: overlay.lastPhoto || clump.lastPhoto,
      problemHistory: [...overlay.addedProblems, ...clump.problemHistory],
    };
  }

  return {
    async listClumps(): Promise<ClumpRecord[]> {
      const base = await loadBaseClumps();
      const overlays = readLocalOverlays();
      return base.map((c) => applyOverlay(c, overlays));
    },

    async getClumpByCode(rawQrOrId: string): Promise<ClumpRecord | null> {
      const normalized = normalizeClumpCode(rawQrOrId);
      if (!normalized) return null;
      const all = await this.listClumps();
      const matched = all.find((clump) => {
        if (clump.clumpId.toUpperCase() === normalized) return true;
        return (clump.qrAliases || []).some(
          (alias) => normalizeClumpCode(alias) === normalized || alias.trim().toUpperCase() === rawQrOrId.trim().toUpperCase()
        );
      });
      return matched || null;
    },

    async recordInspection(clumpId: string, diagnosis: PlantDiagnosis): Promise<ClumpRecord | null> {
      const normalized = normalizeClumpCode(clumpId);
      const overlays = readLocalOverlays();
      const existing = overlays[normalized] || { addedProblems: [] };

      if (diagnosis.snapshotDataUrl) {
        existing.lastPhoto = {
          url: diagnosis.snapshotDataUrl,
          capturedAt: diagnosis.capturedAt,
          notes: diagnosis.healthSummary,
        };
      }

      const today = diagnosis.capturedAt.slice(0, 10);
      if (diagnosis.problems.length > 0) {
        const newProblems: ClumpProblemEntry[] = diagnosis.problems.map((prob, idx) => ({
          id: `live-${diagnosis.id}-${idx}`,
          date: today,
          title: prob.title,
          severity: prob.severity,
          status: diagnosis.healthStatus === "critical" ? "Open" : "Monitoring",
          summary: prob.visualEvidence,
          actionTaken: diagnosis.recommendedActions[0]?.action || "Logged via BST Field Diagnostic live check.",
        }));
        existing.addedProblems = [...newProblems, ...existing.addedProblems];
      } else {
        existing.addedProblems = [
          {
            id: `live-${diagnosis.id}-ok`,
            date: today,
            title: "Live Field Check — Healthy",
            severity: "low",
            status: "Resolved",
            summary: diagnosis.healthSummary,
            actionTaken: diagnosis.recommendedActions[0]?.action || "Continue routine monitoring.",
          },
          ...existing.addedProblems,
        ];
      }

      overlays[normalized] = existing;
      writeLocalOverlays(overlays);
      return this.getClumpByCode(normalized);
    },
  };
}
