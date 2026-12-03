export type InspectionMode = "plants" | "bamboo" | "qr";

export type LiveMode = "plants" | "bamboo";

export type AppTab = "scanner" | "clumps" | "log";

export type HealthStatus = "healthy" | "needs_attention" | "critical";

export type SeverityLevel = "low" | "moderate" | "high";

export type ActionPriority = "Immediate" | "This Week" | "Ongoing";

export type HarvestStatus = "Ready" | "Monitoring" | "Establishing" | "Resting";

export type LiveModelMode = "fast" | "extended";

export type VoiceName = "Zephyr" | "Kore" | "Puck" | "Charon" | "Fenrir";

export type VideoSource = "camera" | "photo" | "screen" | "off";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "error";

export interface ClumpProblemEntry {
  id: string;
  date: string;
  title: string;
  severity: SeverityLevel;
  status: "Resolved" | "Monitoring" | "Open";
  summary: string;
  actionTaken?: string;
}

export interface ClumpHarvestInfo {
  status: HarvestStatus;
  matureCulms: number;
  harvestableCulms: number;
  lastHarvestDate: string | null;
  lastHarvestCulms: number;
  nextHarvestWindow: string;
  notes: string;
}

export interface ClumpPhotoRecord {
  url: string;
  capturedAt: string;
  notes: string;
}

export interface ClumpRecord {
  clumpId: string;
  qrAliases?: string[];
  outgrowerPartner: string;
  farmLocation: string;
  coordinates?: string;
  speciesCommon: string;
  speciesScientific: string;
  growthHabit: "Clumping" | "Running" | "Unknown";
  plantedDate: string;
  lastPhoto?: ClumpPhotoRecord;
  harvestInfo: ClumpHarvestInfo;
  problemHistory: ClumpProblemEntry[];
}

export interface ClumpsDatasetFile {
  schemaVersion?: string;
  organization?: string;
  imageBasePath?: string;
  clumps: ClumpRecord[];
}

export interface DetectedProblem {
  title: string;
  severity: SeverityLevel;
  visualEvidence: string;
}

export interface RecommendedAction {
  id: string;
  priority: ActionPriority;
  action: string;
  completed: boolean;
}

export interface PlantDiagnosis {
  id: string;
  mode: LiveMode;
  clumpId?: string;
  plotLabel?: string;
  capturedAt: string;
  snapshotDataUrl?: string;
  commonName: string;
  scientificName: string;
  family?: string;
  confidence?: "High" | "Moderate" | "Uncertain";
  healthStatus: HealthStatus;
  healthSummary: string;
  growthHabit?: "Clumping" | "Running" | "Not Applicable" | "Unknown";
  inspectedParts?: string[];
  seasonalNote?: string;
  problems: DetectedProblem[];
  recommendedActions: RecommendedAction[];
  careOverview?: {
    watering?: string;
    light?: string;
    soilAndNutrients?: string;
  };
}

export interface TranscriptEntry {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  timestamp: string;
}

export interface ClumpPromptContext {
  clumpId: string;
  speciesCommon: string;
  speciesScientific: string;
  growthHabit: string;
  outgrowerPartner: string;
  farmLocation: string;
  plantedDate: string;
  harvestStatus: string;
  matureCulms: number;
  harvestableCulms: number;
  nextHarvestWindow?: string;
  recentProblems: Array<{
    date: string;
    title: string;
    severity: string;
    status: string;
    summary: string;
    actionTaken?: string;
  }>;
}

/**
 * Pluggable repository interface so Lovable.dev can swap the default local JSON +
 * public/clumps/images adapter for Supabase without changing any UI component.
 */
export interface ClumpRepository {
  listClumps(): Promise<ClumpRecord[]>;
  getClumpByCode(rawQrOrId: string): Promise<ClumpRecord | null>;
  recordInspection(clumpId: string, diagnosis: PlantDiagnosis): Promise<ClumpRecord | null>;
}

export interface BSTFieldDiagnosticProps {
  /**
   * Optional explicit WebSocket URL to the Gemini Live relay (e.g. wss://your-relay.run.app/api/live).
   * Falls back to import.meta.env.VITE_BST_LIVE_WS_URL, then same-origin /api/live.
   */
  serverWsUrl?: string;
  /**
   * Pluggable clump database adapter (defaults to /clumps/clumps.json + /clumps/images/<id>.jpg).
   * Pass a Supabase-backed implementation here when integrating into Lovable.dev.
   */
  clumpProvider?: ClumpRepository;
  /** Initial active mode on mount. Defaults to "bamboo". */
  defaultMode?: InspectionMode;
  /** Optional custom brand title in the header. Defaults to "BST Field Diagnostic". */
  brandName?: string;
  /** Optional localStorage key for field logs. Defaults to "bst_field_log_v1". */
  storageKey?: string;
  /** Callback fired whenever Gemini Live produces a structured plant or bamboo diagnosis. */
  onDiagnosis?: (diagnosis: PlantDiagnosis) => void;
  /** Callback fired whenever a field technician saves a diagnosis entry or clump inspection. */
  onSaveEntry?: (entry: PlantDiagnosis) => void;
}
