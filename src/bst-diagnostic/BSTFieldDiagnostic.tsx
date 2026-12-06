import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import jsQR from "jsqr";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  ChevronUp,
  Flashlight,
  FlashlightOff,
  Globe,
  ImagePlus,
  Leaf,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  Printer,
  QrCode,
  RefreshCw,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Square,
  Video,
  X,
} from "lucide-react";
import { createLocalClumpRepository, normalizeClumpCode } from "./clumpRepository";
import { BstLogoMark } from "./components/BstLogoMark";
import { ClumpDossierCard } from "./components/ClumpDossierCard";
import { ClumpsDirectoryView } from "./components/ClumpsDirectoryView";
import { DiagnosisPanel, getHealthStatusMeta } from "./components/DiagnosisPanel";
import { FieldLogView } from "./components/FieldLogView";
import { TestQrPlatesModal } from "./components/TestQrPlatesModal";
import { VoiceWaveform } from "./components/VoiceWaveform";
import { getStrings } from "./i18n";
import {
  AppLanguage,
  AppTab,
  BSTFieldDiagnosticProps,
  ClumpRecord,
  InspectionMode,
  LiveMode,
  LiveModelMode,
  PlantDiagnosis,
} from "./types";
import { useLiveDiagnostic } from "./useLiveDiagnostic";

const LANGUAGE_STORAGE_KEY = "bst_field_lang_v1";

function formatTimer(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const BSTFieldDiagnostic: React.FC<BSTFieldDiagnosticProps> = ({
  serverWsUrl,
  clumpProvider,
  defaultMode = "bamboo",
  brandName = "BST Field Diagnostic",
  storageKey = "bst_field_log_v1",
  onDiagnosis,
  onSaveEntry,
}) => {
  const repository = useMemo(
    () => clumpProvider || createLocalClumpRepository(),
    [clumpProvider]
  );

  const [activeTab, setActiveTab] = useState<AppTab>("scanner");
  const [activeMode, setActiveMode] = useState<InspectionMode>(defaultMode);
  const [lastLiveMode, setLastLiveMode] = useState<LiveMode>(
    defaultMode === "plants" ? "plants" : "bamboo"
  );
  const [modelMode, setModelMode] = useState<LiveModelMode>("fast");
  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return saved === "fil" ? "fil" : "en";
    } catch {
      return "en";
    }
  });
  const [autoReactEnabled, setAutoReactEnabled] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const t = useMemo(() => getStrings(language), [language]);

  // Clump registry & QR scan state
  const [clumps, setClumps] = useState<ClumpRecord[]>([]);
  const [clumpsLoading, setClumpsLoading] = useState(true);
  const [scannedClump, setScannedClump] = useState<ClumpRecord | null>(null);
  const [activeClump, setActiveClump] = useState<ClumpRecord | null>(null);
  const [unmatchedQrCode, setUnmatchedQrCode] = useState<string | null>(null);
  const [manualCodeInput, setManualCodeInput] = useState("");
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [savedDiagnosisIds, setSavedDiagnosisIds] = useState<Record<string, boolean>>({});

  // Field Log persistence
  const [fieldLog, setFieldLog] = useState<PlantDiagnosis[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as PlantDiagnosis[]) : [];
    } catch {
      return [];
    }
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastQrDecodeRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const refreshClumps = useCallback(async () => {
    setClumpsLoading(true);
    try {
      const list = await repository.listClumps();
      setClumps(list);
    } catch {
      setClumps([]);
    } finally {
      setClumpsLoading(false);
    }
  }, [repository]);

  useEffect(() => {
    void refreshClumps();
  }, [refreshClumps]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(fieldLog));
    } catch {
      // Ignore quota errors
    }
  }, [fieldLog, storageKey]);

  const handleDiagnosisReceived = useCallback(
    (diagnosis: PlantDiagnosis) => {
      onDiagnosis?.(diagnosis);
      // Automatically surface urgent problems on mobile
      if (diagnosis.healthStatus === "critical") {
        setMobileSheetOpen(true);
      }
    },
    [onDiagnosis]
  );

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  const live = useLiveDiagnostic({
    serverWsUrl,
    liveMode: lastLiveMode,
    modelMode,
    language,
    autoReactEnabled,
    activeClump,
    onDiagnosis: handleDiagnosisReceived,
  });

  const isLiveConnected = live.connectionStatus === "connected";
  const isLiveConnecting = live.connectionStatus === "connecting";

  const handleLanguageSwitch = useCallback(
    (nextLang: AppLanguage) => {
      if (nextLang === language) return;
      setLanguage(nextLang);
      if ((isLiveConnected || isLiveConnecting) && activeMode !== "qr") {
        void live.startSession({
          mode: activeMode,
          clump: activeMode === "bamboo" ? activeClump : null,
          language: nextLang,
          modelMode,
          autoReactEnabled,
        });
      }
    },
    [
      activeClump,
      activeMode,
      autoReactEnabled,
      isLiveConnected,
      isLiveConnecting,
      language,
      live,
      modelMode,
    ]
  );

  // Start rear camera automatically when in scanner tab
  useEffect(() => {
    if (activeTab === "scanner" && live.videoSource === "camera" && !live.cameraReady && !live.cameraError) {
      void live.startCameraPreview();
    }
  }, [activeTab, live]);

  // Lookup QR code payload (supports bare IDs like BST-001 and full URLs)
  const handleLookupQrCode = useCallback(
    async (rawCode: string) => {
      const normalized = normalizeClumpCode(rawCode);
      if (!normalized) return;

      const match = await repository.getClumpByCode(rawCode);
      if (match) {
        setScannedClump(match);
        setUnmatchedQrCode(null);
        setMobileSheetOpen(true);
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(35);
          } catch {
            // ignore unsupported haptics
          }
        }
      } else {
        setScannedClump(null);
        setUnmatchedQrCode(normalized);
        setMobileSheetOpen(true);
      }
    },
    [repository]
  );

  // Real-time jsQR scanner loop when activeMode === "qr" (iOS Safari safe!)
  useEffect(() => {
    if (activeTab !== "scanner" || activeMode !== "qr") return;

    if (!qrCanvasRef.current) {
      qrCanvasRef.current = document.createElement("canvas");
    }

    const interval = window.setInterval(() => {
      const canvas = qrCanvasRef.current;
      if (!canvas) return;
      const sourceEl =
        live.videoSource === "photo" ? live.photoImgRef.current : live.videoRef.current;
      if (!sourceEl) return;

      const srcW =
        sourceEl instanceof HTMLVideoElement ? sourceEl.videoWidth : sourceEl.naturalWidth;
      const srcH =
        sourceEl instanceof HTMLVideoElement ? sourceEl.videoHeight : sourceEl.naturalHeight;
      if (!srcW || !srcH) return;

      const scale = Math.min(1, 640 / Math.max(srcW, srcH));
      const w = Math.max(1, Math.round(srcW * scale));
      const h = Math.max(1, Math.round(srcH * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(sourceEl, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
        inversionAttempts: "attemptBoth",
      });

      if (decoded?.data) {
        const now = Date.now();
        if (
          decoded.data === lastQrDecodeRef.current.code &&
          now - lastQrDecodeRef.current.at < 2600
        ) {
          return;
        }
        lastQrDecodeRef.current = { code: decoded.data, at: now };
        void handleLookupQrCode(decoded.data);
      }
    }, 220);

    return () => window.clearInterval(interval);
  }, [activeMode, activeTab, handleLookupQrCode, live.photoImgRef, live.videoRef, live.videoSource]);

  const handleModeSwitch = useCallback(
    (nextMode: InspectionMode) => {
      if (nextMode === activeMode) return;
      setActiveMode(nextMode);
      setSettingsOpen(false);

      if (nextMode === "qr") {
        if (isLiveConnected || isLiveConnecting) {
          live.stopSession();
        }
        if (live.videoSource !== "camera") {
          void live.startCameraPreview();
        }
        return;
      }

      setLastLiveMode(nextMode);
      if (isLiveConnected) {
        void live.startSession({
          mode: nextMode,
          clump: nextMode === "bamboo" ? activeClump : null,
        });
      }
    },
    [activeClump, activeMode, isLiveConnected, isLiveConnecting, live]
  );

  const handleInspectClumpLive = useCallback(
    (clump: ClumpRecord) => {
      setActiveClump(clump);
      setScannedClump(clump);
      setActiveTab("scanner");
      setActiveMode("bamboo");
      setLastLiveMode("bamboo");
      setMobileSheetOpen(false);
      void live.startSession({ mode: "bamboo", clump });
    },
    [live]
  );

  const handleLoadClumpPhotoIntoLive = useCallback(
    (photoUrl: string, clump: ClumpRecord) => {
      setActiveClump(clump);
      setScannedClump(clump);
      setActiveTab("scanner");
      setActiveMode("bamboo");
      setLastLiveMode("bamboo");
      setMobileSheetOpen(false);
      live.selectPhotoFeed(photoUrl);
      void live.startSession({ mode: "bamboo", clump });
    },
    [live]
  );

  const handlePrimaryLiveButton = useCallback(() => {
    if (activeMode === "qr") {
      setActiveTab("scanner");
      setQrModalOpen(true);
      return;
    }
    if (isLiveConnected || isLiveConnecting) {
      live.stopSession();
    } else {
      setActiveTab("scanner");
      void live.startSession({
        mode: activeMode,
        clump: activeMode === "bamboo" ? activeClump : null,
      });
    }
  }, [activeClump, activeMode, isLiveConnected, isLiveConnecting, live]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        live.selectPhotoFeed(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveCurrentDiagnosis = useCallback(
    async (plotLabel?: string) => {
      if (!live.latestDiagnosis) return;
      const entry: PlantDiagnosis = {
        ...live.latestDiagnosis,
        clumpId: activeClump?.clumpId || live.latestDiagnosis.clumpId,
        plotLabel: plotLabel || activeClump?.farmLocation || live.latestDiagnosis.plotLabel,
        snapshotDataUrl: live.latestDiagnosis.snapshotDataUrl || live.captureCurrentSnapshot(),
      };

      setFieldLog((prev) => [entry, ...prev]);
      setSavedDiagnosisIds((prev) => ({ ...prev, [entry.id]: true }));
      onSaveEntry?.(entry);

      if (entry.clumpId) {
        const updatedClump = await repository.recordInspection(entry.clumpId, entry);
        if (updatedClump) {
          setActiveClump(updatedClump);
          setScannedClump(updatedClump);
          void refreshClumps();
        }
      }
    },
    [activeClump, live, onSaveEntry, refreshClumps, repository]
  );

  const handleToggleLogAction = useCallback((entryId: string, actionId: string) => {
    setFieldLog((prev) =>
      prev.map((entry) =>
        entry.id !== entryId
          ? entry
          : {
              ...entry,
              recommendedActions: entry.recommendedActions.map((a) =>
                a.id === actionId ? { ...a, completed: !a.completed } : a
              ),
            }
      )
    );
  }, []);

  const handleDeleteLogEntry = useCallback((entryId: string) => {
    setFieldLog((prev) => prev.filter((e) => e.id !== entryId));
  }, []);

  const handleManualCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCodeInput.trim()) return;
    void handleLookupQrCode(manualCodeInput);
    setManualCodeInput("");
  };

  const latestIsSaved = Boolean(
    live.latestDiagnosis && savedDiagnosisIds[live.latestDiagnosis.id]
  );

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bst-bg)] text-[var(--bst-ink)]">
      {/* Hidden photo upload input for Camera Roll / desktop testing */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* Top Navigation Bar — clean brand title + desktop nav + compact language toggle */}
      <header className="sticky top-0 z-30 pt-safe bg-[var(--bst-surface)]/95 backdrop-blur-md border-b border-[var(--bst-border)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-[54px] lg:h-[60px] flex items-center justify-between gap-3 lg:gap-8">
          {/* Zone 1: Small BST SVG logo mark + Single-line brand title */}
          <button
            type="button"
            onClick={() => setActiveTab("scanner")}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer min-w-0"
          >
            <BstLogoMark size={22} className="text-[var(--bst-accent)] shrink-0" />
            <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-[var(--bst-ink)] truncate">
              {brandName}
            </span>
          </button>

          {/* Zone 2: Clean single-line text navigation links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                ["scanner", t.navScanner],
                ["clumps", t.navClumps],
                ["log", t.navFieldLog],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === tabId
                    ? "border-[var(--bst-accent)] text-[var(--bst-ink)] font-semibold"
                    : "border-transparent text-[var(--bst-ink-muted)] hover:text-[var(--bst-ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Language Switcher (EN | FIL) */}
          <div className="flex items-center shrink-0">
            <div
              role="group"
              aria-label={t.languageLabel}
              className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bst-surface-muted)] border border-[var(--bst-border)]"
            >
              <Globe
                aria-hidden="true"
                className="w-3.5 h-3.5 text-[var(--bst-ink-muted)] ml-2 mr-1 hidden sm:block shrink-0"
              />
              {(
                [
                  ["en", "EN"],
                  ["fil", "FIL"],
                ] as const
              ).map(([code, shortLabel]) => {
                const selected = language === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleLanguageSwitch(code)}
                    aria-pressed={selected}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? "bg-[var(--bst-accent)] text-[var(--bst-accent-fg)] shadow-xs"
                        : "text-[var(--bst-ink-muted)] hover:text-[var(--bst-ink)]"
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {activeTab === "scanner" && (
          <div className="h-[calc(100dvh-54px-56px-env(safe-area-inset-bottom))] lg:h-auto flex flex-col lg:max-w-7xl lg:w-full lg:mx-auto lg:px-6 lg:py-5 overflow-hidden lg:overflow-visible">
            {/* Desktop Inline Error Recovery Banner */}
            {live.errorMessage && (
              <div className="hidden lg:flex mb-4 px-4 py-3 rounded-xl border border-[var(--bst-critical)]/30 bg-rose-50 text-rose-900 items-start justify-between gap-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--bst-critical)]" />
                  <span>{live.errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={live.clearError}
                  aria-label="Dismiss error"
                  className="p-1 hover:bg-rose-100 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
              {/* LEFT / PRIMARY STAGE: Live Optical Camera Viewfinder */}
              <section className="flex-1 min-h-0 flex flex-col lg:col-span-7">
                <div className="relative flex-1 min-h-0 lg:flex-none lg:aspect-[4/3] w-full bg-[var(--bst-viewfinder)] lg:rounded-2xl overflow-hidden">
                  {/* Live Video Element (absolute inset-0 ensures edge-to-edge fill on iOS Safari) */}
                  <video
                    ref={live.videoRef}
                    playsInline
                    muted
                    autoPlay
                    className={`absolute inset-0 w-full h-full object-cover ${
                      live.videoSource === "photo" ? "hidden" : "block"
                    }`}
                  />

                  {/* Uploaded / Sample Photo Feed */}
                  {live.videoSource === "photo" && live.uploadedPhotoUrl && (
                    <img
                      ref={live.photoImgRef}
                      src={live.uploadedPhotoUrl}
                      alt="Active field specimen photo"
                      referrerPolicy="no-referrer"
                      crossOrigin="anonymous"
                      className="absolute inset-0 w-full h-full object-contain bg-[var(--bst-viewfinder)]"
                    />
                  )}

                  {/* Mobile Floating Error Banner (over viewfinder so controls stay visible) */}
                  {live.errorMessage && (
                    <div className="lg:hidden absolute top-14 inset-x-3 z-20 px-3 py-2.5 rounded-xl border border-rose-300/60 bg-rose-950/90 backdrop-blur-md text-rose-50 flex items-start justify-between gap-2.5 text-xs shadow-lg">
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                        <span className="leading-snug">{live.errorMessage}</span>
                      </div>
                      <button
                        type="button"
                        onClick={live.clearError}
                        aria-label="Dismiss error"
                        className="p-1 hover:bg-white/15 rounded-lg shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Camera Unavailable Fallback */}
                  {live.videoSource === "camera" && !live.cameraReady && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center text-white/85 space-y-3 bg-[var(--bst-viewfinder)]">
                      <Camera className="w-9 h-9 text-white/60" />
                      <p className="font-display text-lg font-medium">
                        {live.cameraError ? t.cameraAccessNeeded : t.initializingCamera}
                      </p>
                      <p className="text-xs sm:text-sm text-white/65 max-w-xs leading-relaxed">
                        {live.cameraError || t.cameraFallbackBody}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void live.startCameraPreview()}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--bst-accent)] text-white text-xs font-semibold cursor-pointer"
                        >
                          {t.enableCamera}
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                        >
                          {t.uploadFieldPhoto}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Top Measured Contrast Scrim: Live telemetry + camera tools */}
                  <div className="absolute top-0 inset-x-0 p-3 sm:p-4 bg-gradient-to-b from-black/75 via-black/35 to-transparent flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      {activeMode === "qr" ? (
                        <div className="text-xs font-medium text-white flex items-center gap-2">
                          <ScanLine className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                          <span>{t.modeBannerQr}</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-white/90">
                          {isLiveConnected ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full bg-emerald-400"
                              />
                              {t.statusLive}
                            </span>
                          ) : (
                            <span className="text-white/75 font-medium">{t.statusStandby}</span>
                          )}
                          <span aria-hidden="true" className="text-white/35">
                            ·
                          </span>
                          <span className="font-medium">
                            {activeMode === "bamboo" ? t.modeBannerBamboo : t.modeBannerPlants}
                          </span>
                          {isLiveConnected && (
                            <>
                              <span aria-hidden="true" className="text-white/35">
                                ·
                              </span>
                              <span className="font-mono-tabular text-white/80">
                                {formatTimer(live.elapsedSeconds)}
                              </span>
                            </>
                          )}
                        </div>
                      )}

                      {/* Active Clump Context Ribbon (when launched from QR plate) */}
                      {activeMode === "bamboo" && activeClump && (
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md text-xs text-white max-w-full">
                          <span className="font-mono-tabular font-semibold text-emerald-300 shrink-0">
                            {activeClump.clumpId}
                          </span>
                          <span className="truncate text-white/85">
                            {activeClump.speciesCommon}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveClump(null)}
                            aria-label="Unlink clump"
                            className="p-0.5 hover:bg-white/15 rounded cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {/* Hands-Free Auto-React Vision Watcher Status */}
                      {activeMode !== "qr" && isLiveConnected && live.autoReactStatus && (
                        <div className="text-[11px] text-white/85">{live.autoReactStatus}</div>
                      )}
                    </div>

                    {/* Right Camera Utility Buttons (>= 44px touch targets) */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {live.torchSupported && live.videoSource === "camera" && (
                        <button
                          type="button"
                          onClick={() => void live.toggleTorch()}
                          aria-label={live.torchEnabled ? "Turn off flashlight" : "Turn on flashlight"}
                          className={`min-h-[44px] min-w-[44px] rounded-xl backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                            live.torchEnabled
                              ? "bg-amber-400 text-slate-950"
                              : "bg-black/45 hover:bg-black/65 text-white"
                          }`}
                        >
                          {live.torchEnabled ? (
                            <Flashlight className="w-4 h-4" />
                          ) : (
                            <FlashlightOff className="w-4 h-4" />
                          )}
                        </button>
                      )}

                      {live.videoSource === "camera" ? (
                        <button
                          type="button"
                          onClick={() => void live.flipCamera()}
                          aria-label="Switch front or rear camera"
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void live.startCameraPreview()}
                          aria-label="Return to live camera"
                          className="min-h-[44px] px-3 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                          <span>{t.cameraButton}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Upload photo from device"
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void live.startScreenShare()}
                        aria-label="Share screen"
                        className="hidden sm:flex min-h-[44px] min-w-[44px] rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-white items-center justify-center transition-colors cursor-pointer"
                      >
                        <Monitor className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Center Optical Reticle for QR Plate Mode */}
                  {activeMode === "qr" && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8">
                      <div className="relative w-56 h-56 sm:w-64 sm:h-64">
                        <span className="absolute top-0 left-0 w-9 h-9 border-t-3 border-l-3 border-emerald-400 rounded-tl-xl" />
                        <span className="absolute top-0 right-0 w-9 h-9 border-t-3 border-r-3 border-emerald-400 rounded-tr-xl" />
                        <span className="absolute bottom-0 left-0 w-9 h-9 border-b-3 border-l-3 border-emerald-400 rounded-bl-xl" />
                        <span className="absolute bottom-0 right-0 w-9 h-9 border-b-3 border-r-3 border-emerald-400 rounded-br-xl" />
                      </div>
                      <p className="mt-4 px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm text-xs text-white/90 text-center">
                        {t.qrAlignPrompt}
                      </p>
                    </div>
                  )}

                  {/* Bottom Measured Contrast Scrim Overlay inside Viewfinder */}
                  <div className="absolute bottom-0 inset-x-0 px-3 sm:px-4 pt-10 pb-3.5 bg-gradient-to-t from-black/85 via-black/50 to-transparent space-y-2.5">
                    {/* Live Voice Waveform + Speaking status + 1-tap interrupt */}
                    {activeMode !== "qr" && isLiveConnected && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-xs text-white/90 min-w-0">
                          <VoiceWaveform
                            micAnalyser={live.micAnalyserRef.current}
                            outputAnalyser={live.getOutputAnalyser()}
                            active={isLiveConnected}
                            isAiSpeaking={live.isAiSpeaking}
                          />
                          <span className="font-medium truncate">
                            {live.isAiSpeaking
                              ? t.speakingLabel
                              : live.isInspecting || live.isAiThinking
                                ? t.analyzingLabel
                                : live.isMicMuted
                                  ? t.micMutedLabel
                                  : t.listeningLiveLabel}
                          </span>
                        </div>
                        {live.isAiSpeaking && (
                          <button
                            type="button"
                            onClick={live.stopAiSpeech}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {t.stopTalking}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Mobile Compact Result Banner (taps open slide-up sheet) */}
                    {activeMode !== "qr" && live.latestDiagnosis && (
                      <button
                        type="button"
                        onClick={() => setMobileSheetOpen(true)}
                        className="lg:hidden w-full px-3.5 py-2.5 rounded-xl bg-[var(--bst-surface)]/95 backdrop-blur-md text-left flex items-center justify-between gap-3 shadow-lg cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className={`font-semibold whitespace-nowrap ${
                                getHealthStatusMeta(live.latestDiagnosis.healthStatus, language)
                                  .colorClass
                              }`}
                            >
                              {getHealthStatusMeta(live.latestDiagnosis.healthStatus, language).label}
                            </span>
                            {live.latestDiagnosis.problems.length > 0 && (
                              <span className="text-[var(--bst-ink-muted)] font-mono-tabular">
                                · {live.latestDiagnosis.problems.length}{" "}
                                {live.latestDiagnosis.problems.length > 1
                                  ? t.issuePlural
                                  : t.issueSingular}
                              </span>
                            )}
                          </div>
                          <div className="font-display text-sm font-semibold text-[var(--bst-ink)] truncate">
                            {live.latestDiagnosis.commonName}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--bst-accent)] whitespace-nowrap shrink-0">
                          {t.details}
                          <ChevronUp className="w-4 h-4" />
                        </span>
                      </button>
                    )}

                    {/* Mobile Compact QR Matched Banner */}
                    {activeMode === "qr" && scannedClump && (
                      <button
                        type="button"
                        onClick={() => setMobileSheetOpen(true)}
                        className="lg:hidden w-full px-3.5 py-2.5 rounded-xl bg-[var(--bst-surface)]/95 backdrop-blur-md text-left flex items-center justify-between gap-3 shadow-lg cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-mono-tabular text-xs font-semibold text-[var(--bst-accent)]">
                            {scannedClump.clumpId} · {scannedClump.outgrowerPartner}
                          </div>
                          <div className="font-display text-sm font-semibold text-[var(--bst-ink)] truncate">
                            {scannedClump.speciesCommon}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--bst-accent)] whitespace-nowrap shrink-0">
                          {t.openDossier}
                          <ChevronUp className="w-4 h-4" />
                        </span>
                      </button>
                    )}

                    {/* 3-Mode Thumb-Zone Switcher: Plants | Bamboo | QR Plate */}
                    <div
                      role="tablist"
                      aria-label="Field inspection mode"
                      className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/55 backdrop-blur-md border border-white/12"
                    >
                      {(
                        [
                          { id: "plants", label: t.modePlants, icon: Leaf },
                          { id: "bamboo", label: t.modeBamboo, icon: Sprout },
                          { id: "qr", label: t.modeQrPlate, icon: QrCode },
                        ] as const
                      ).map(({ id, label, icon: Icon }) => {
                        const active = activeMode === id;
                        const shouldPulse = active && (id === "plants" || id === "bamboo");
                        return (
                          <button
                            key={id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => handleModeSwitch(id)}
                            className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? `bg-white text-[var(--bst-ink)] shadow-sm ${
                                    shouldPulse ? "bst-mode-active-pulse" : ""
                                  }`
                                : "text-white/80 hover:text-white"
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active && shouldPulse ? "text-[var(--bst-accent)]" : ""
                              }`}
                            />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Docked Field Control Bar beneath Viewfinder (fits cleanly on 360px+ iPhones with zero overflow) */}
                <div className="relative px-3 lg:px-0 py-2.5 lg:py-3 shrink-0 space-y-2.5 bg-[var(--bst-bg)]">
                  {activeMode === "qr" ? (
                    <form onSubmit={handleManualCodeSubmit} className="w-full flex items-center gap-1.5 sm:gap-2">
                      <input
                        type="text"
                        value={manualCodeInput}
                        onChange={(e) => setManualCodeInput(e.target.value)}
                        placeholder={t.manualQrPlaceholder}
                        className="flex-1 min-w-0 min-h-[46px] px-3 py-2 text-sm rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] text-[var(--bst-ink)] placeholder:text-[var(--bst-ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--bst-accent)]"
                      />
                      <button
                        type="submit"
                        className="shrink-0 min-h-[46px] px-3.5 py-2 rounded-xl bg-[var(--bst-accent)] hover:bg-[var(--bst-accent-hover)] text-[var(--bst-accent-fg)] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {t.lookUp}
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrModalOpen(true)}
                        aria-label="Open printable test QR plates"
                        className="shrink-0 min-h-[46px] w-[44px] sm:w-[46px] rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] hover:bg-[var(--bst-surface-muted)] text-[var(--bst-ink)] flex items-center justify-center cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </form>
                  ) : (
                    <div className="w-full max-w-full flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={handlePrimaryLiveButton}
                        className={`flex-1 min-w-0 min-h-[46px] px-2.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                          isLiveConnected || isLiveConnecting
                            ? "bg-[var(--bst-critical)] hover:opacity-95 text-white"
                            : "bg-[var(--bst-accent)] hover:bg-[var(--bst-accent-hover)] text-[var(--bst-accent-fg)]"
                        }`}
                      >
                        {isLiveConnected ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                            <span className="truncate">{t.endScan}</span>
                          </>
                        ) : isLiveConnecting ? (
                          <span className="truncate">{t.connecting}</span>
                        ) : (
                          <>
                            <Video className="w-4 h-4 shrink-0" />
                            <span className="truncate">{t.startScan}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={live.toggleMicMute}
                        disabled={!isLiveConnected}
                        aria-label={live.isMicMuted ? "Unmute microphone" : "Mute microphone"}
                        className={`shrink-0 min-h-[46px] w-[44px] sm:w-[48px] rounded-xl border flex items-center justify-center transition-colors disabled:opacity-45 cursor-pointer ${
                          live.isMicMuted
                            ? "border-[var(--bst-critical)] bg-rose-50 text-[var(--bst-critical)]"
                            : "border-[var(--bst-border)] bg-[var(--bst-surface)] text-[var(--bst-ink)] hover:bg-[var(--bst-surface-muted)]"
                        }`}
                      >
                        {live.isMicMuted ? (
                          <MicOff className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : (
                          <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={live.triggerManualInspect}
                        disabled={!isLiveConnected || live.isInspecting}
                        className="shrink-0 min-h-[46px] px-2.5 sm:px-3.5 rounded-xl border border-[var(--bst-border)] bg-[var(--bst-surface)] hover:bg-[var(--bst-surface-muted)] disabled:opacity-45 text-xs sm:text-sm font-semibold text-[var(--bst-ink)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        {live.isInspecting ? (
                          <Loader2 className="w-4 h-4 text-[var(--bst-accent)] animate-spin shrink-0" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-[var(--bst-accent)] shrink-0" />
                        )}
                        <span>{live.isInspecting ? t.inspecting : t.inspectNow}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSettingsOpen((o) => !o)}
                        aria-label={t.settingsTitle}
                        aria-expanded={settingsOpen}
                        className={`shrink-0 min-h-[46px] w-[44px] sm:w-[48px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                          settingsOpen
                            ? "border-[var(--bst-accent)] bg-[var(--bst-surface-muted)] text-[var(--bst-accent)]"
                            : "border-[var(--bst-border)] bg-[var(--bst-surface)] text-[var(--bst-ink)] hover:bg-[var(--bst-surface-muted)]"
                        }`}
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Floating Settings Popover on Mobile (never crushes viewfinder) / Inline Card on Desktop */}
                  {settingsOpen && activeMode !== "qr" && (
                    <div className="absolute bottom-full inset-x-3 mb-2 z-30 lg:static lg:inset-auto lg:mb-0 p-4 rounded-2xl border border-[var(--bst-border)] bg-[var(--bst-surface)] space-y-3.5 text-xs shadow-xl lg:shadow-sm max-h-[56dvh] overflow-y-auto">
                      <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--bst-border)] lg:hidden">
                        <span className="font-semibold text-sm text-[var(--bst-ink)]">
                          {t.settingsTitle}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSettingsOpen(false)}
                          aria-label="Close settings"
                          className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-[var(--bst-surface-muted)] flex items-center justify-center text-[var(--bst-ink)] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--bst-ink)]">
                          {t.reasoningModelLabel}
                        </span>
                        <div className="inline-flex p-1 rounded-xl bg-[var(--bst-surface-muted)]">
                          <button
                            type="button"
                            onClick={() => {
                              if (modelMode === "fast") return;
                              setModelMode("fast");
                              if (isLiveConnected) {
                                void live.startSession({
                                  mode: activeMode,
                                  clump: activeMode === "bamboo" ? activeClump : null,
                                  modelMode: "fast",
                                  language,
                                });
                              }
                            }}
                            className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              modelMode === "fast"
                                ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                                : "text-[var(--bst-ink-muted)]"
                            }`}
                          >
                            {t.fastLive}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (modelMode === "extended") return;
                              setModelMode("extended");
                              if (isLiveConnected) {
                                void live.startSession({
                                  mode: activeMode,
                                  clump: activeMode === "bamboo" ? activeClump : null,
                                  modelMode: "extended",
                                  language,
                                });
                              }
                            }}
                            className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              modelMode === "extended"
                                ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                                : "text-[var(--bst-ink-muted)]"
                            }`}
                          >
                            {t.extendedThinking}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--bst-border)]">
                        <div>
                          <div className="font-semibold text-[var(--bst-ink)]">
                            {t.languageSettingLabel}
                          </div>
                          <div className="text-[var(--bst-ink-muted)]">{t.languageSettingHint}</div>
                        </div>
                        <div className="inline-flex p-1 rounded-xl bg-[var(--bst-surface-muted)]">
                          <button
                            type="button"
                            onClick={() => handleLanguageSwitch("en")}
                            className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              language === "en"
                                ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                                : "text-[var(--bst-ink-muted)]"
                            }`}
                          >
                            {t.languageEnglish}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLanguageSwitch("fil")}
                            className={`min-h-[34px] px-3 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              language === "fil"
                                ? "bg-[var(--bst-surface)] text-[var(--bst-ink)] shadow-xs"
                                : "text-[var(--bst-ink-muted)]"
                            }`}
                          >
                            {t.languageFilipino}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--bst-border)]">
                        <div>
                          <div className="font-semibold text-[var(--bst-ink)]">
                            {activeMode === "bamboo"
                              ? t.autoReactBambooTitle
                              : t.autoReactPlantsTitle}
                          </div>
                          <div className="text-[var(--bst-ink-muted)]">
                            {activeMode === "bamboo"
                              ? t.autoReactBambooHint
                              : t.autoReactPlantsHint}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={autoReactEnabled}
                          onClick={() => {
                            const next = !autoReactEnabled;
                            setAutoReactEnabled(next);
                            if (isLiveConnected) {
                              void live.startSession({
                                mode: activeMode,
                                clump: activeMode === "bamboo" ? activeClump : null,
                                language,
                                modelMode,
                                autoReactEnabled: next,
                              });
                            }
                          }}
                          className={`min-h-[36px] px-3 rounded-xl font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            autoReactEnabled
                              ? "bg-[var(--bst-accent)] text-white"
                              : "bg-[var(--bst-surface-muted)] text-[var(--bst-ink-muted)]"
                          }`}
                        >
                          {autoReactEnabled ? t.toggleOn : t.toggleOff}
                        </button>
                      </div>

                      {isLiveConnected && (
                        <p className="text-[11px] text-[var(--bst-ink-muted)]">
                          {t.settingsReconnectNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* RIGHT PANEL (Desktop Persistent Inspector) */}
              <aside className="hidden lg:flex lg:col-span-5 flex-col rounded-2xl border border-[var(--bst-border)] bg-[var(--bst-surface)] p-5 min-h-[600px] max-h-[calc(100vh-116px)] overflow-hidden">
                {activeMode === "qr" ? (
                  <div className="flex-1 overflow-y-auto">
                    {scannedClump ? (
                      <ClumpDossierCard
                        clump={scannedClump}
                        language={language}
                        onInspectLive={handleInspectClumpLive}
                        onLoadPhotoIntoScanner={handleLoadClumpPhotoIntoLive}
                      />
                    ) : unmatchedQrCode ? (
                      <div className="py-10 text-center space-y-3">
                        <AlertTriangle className="w-8 h-8 mx-auto text-[var(--bst-warn)]" />
                        <h2 className="font-display text-lg font-semibold text-[var(--bst-ink)]">
                          {t.unregisteredPlate}
                        </h2>
                        <p className="text-sm text-[var(--bst-ink-muted)]">
                          {t.decodedIdPrefix}{" "}
                          <span className="font-mono-tabular font-semibold text-[var(--bst-ink)]">
                            {unmatchedQrCode}
                          </span>{" "}
                          {t.notFoundInRegistry}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveClump(null);
                              handleModeSwitch("bamboo");
                            }}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--bst-accent)] text-white text-sm font-semibold cursor-pointer"
                          >
                            {t.runUnlinkedBambooCheck}
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrModalOpen(true)}
                            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--bst-border)] text-sm font-semibold text-[var(--bst-ink)] cursor-pointer"
                          >
                            {t.viewTestQrCodes}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="py-8 space-y-5">
                        <div className="space-y-2 text-center">
                          <QrCode className="w-8 h-8 mx-auto text-[var(--bst-accent)]" />
                          <h2 className="font-display text-xl font-semibold text-[var(--bst-ink)]">
                            {t.scanOutgrowerPlateTitle}
                          </h2>
                          <p className="text-sm text-[var(--bst-ink-muted)] max-w-sm mx-auto leading-relaxed">
                            {t.scanOutgrowerPlateBody}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-[var(--bst-border)] space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[var(--bst-ink)]">
                              {t.quickTestPlates} ({clumps.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => setQrModalOpen(true)}
                              className="font-semibold text-[var(--bst-accent)] hover:underline cursor-pointer"
                            >
                              {t.printAllPlates}
                            </button>
                          </div>
                          <div className="divide-y divide-[var(--bst-border)]">
                            {clumps.map((c) => (
                              <button
                                key={c.clumpId}
                                type="button"
                                onClick={() => void handleLookupQrCode(c.clumpId)}
                                className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--bst-bg)] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="font-mono-tabular text-xs font-semibold text-[var(--bst-ink)]">
                                    {c.clumpId}
                                  </div>
                                  <div className="text-xs text-[var(--bst-ink-muted)] truncate">
                                    {c.speciesCommon} · {c.outgrowerPartner}
                                  </div>
                                </div>
                                <span className="text-xs font-medium text-[var(--bst-accent)] shrink-0">
                                  {t.openAction}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <DiagnosisPanel
                    diagnosis={live.latestDiagnosis}
                    transcript={live.transcript}
                    liveMode={activeMode}
                    language={language}
                    isConnected={isLiveConnected}
                    isAiThinking={live.isAiThinking}
                    isSaved={latestIsSaved}
                    activeClumpId={activeClump?.clumpId}
                    onToggleAction={live.toggleLatestAction}
                    onSaveDiagnosis={(note) => void handleSaveCurrentDiagnosis(note)}
                    onSendFollowUp={(txt) => live.sendTextCue(txt, true)}
                  />
                )}
              </aside>
            </div>
          </div>
        )}

        {activeTab === "clumps" && (
          <ClumpsDirectoryView
            clumps={clumps}
            loading={clumpsLoading}
            language={language}
            onInspectLive={handleInspectClumpLive}
            onLoadPhotoIntoScanner={handleLoadClumpPhotoIntoLive}
            onOpenPrintModal={() => setQrModalOpen(true)}
          />
        )}

        {activeTab === "log" && (
          <FieldLogView
            entries={fieldLog}
            language={language}
            onToggleEntryAction={handleToggleLogAction}
            onDeleteEntry={handleDeleteLogEntry}
          />
        )}
      </main>

      {/* Mobile Slide-Up Bottom Sheet (Diagnosis or Scanned Clump Dossier) */}
      {mobileSheetOpen && activeTab === "scanner" && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-h-[86dvh] bg-[var(--bst-surface)] rounded-t-3xl border-t border-[var(--bst-border)] flex flex-col overflow-hidden pb-safe">
            <div className="pt-3 pb-2 px-5 flex items-center justify-between border-b border-[var(--bst-border)]">
              <div className="w-10" />
              <div className="w-10 h-1.5 rounded-full bg-[var(--bst-border)]" />
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close panel"
                className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-[var(--bst-surface-muted)] flex items-center justify-center text-[var(--bst-ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {activeMode === "qr" ? (
                scannedClump ? (
                  <ClumpDossierCard
                    clump={scannedClump}
                    language={language}
                    onInspectLive={handleInspectClumpLive}
                    onLoadPhotoIntoScanner={handleLoadClumpPhotoIntoLive}
                  />
                ) : unmatchedQrCode ? (
                  <div className="py-6 text-center space-y-3">
                    <AlertTriangle className="w-8 h-8 mx-auto text-[var(--bst-warn)]" />
                    <h2 className="font-display text-lg font-semibold text-[var(--bst-ink)]">
                      {unmatchedQrCode} · {t.plateNotFoundTitle}
                    </h2>
                    <p className="text-sm text-[var(--bst-ink-muted)]">{t.plateNotFoundBody}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSheetOpen(false);
                        setActiveClump(null);
                        handleModeSwitch("bamboo");
                      }}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--bst-accent)] text-white text-sm font-semibold cursor-pointer"
                    >
                      {t.inspectInBambooMode}
                    </button>
                  </div>
                ) : null
              ) : (
                <DiagnosisPanel
                  diagnosis={live.latestDiagnosis}
                  transcript={live.transcript}
                  liveMode={activeMode}
                  language={language}
                  isConnected={isLiveConnected}
                  isAiThinking={live.isAiThinking}
                  isSaved={latestIsSaved}
                  activeClumpId={activeClump?.clumpId}
                  onToggleAction={live.toggleLatestAction}
                  onSaveDiagnosis={(note) => void handleSaveCurrentDiagnosis(note)}
                  onSendFollowUp={(txt) => live.sendTextCue(txt, true)}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Tab Bar (Thumb-Zone Navigation Anchor) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bst-surface)]/95 backdrop-blur-md border-t border-[var(--bst-border)] pb-safe"
      >
        <div className="grid grid-cols-3 h-[56px] items-center">
          {(
            [
              { id: "scanner", label: t.navScanner, icon: Camera },
              { id: "clumps", label: t.navClumps, icon: QrCode },
              { id: "log", label: t.navFieldLog, icon: BookOpen },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? "text-[var(--bst-accent)]" : "text-[var(--bst-ink-muted)]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Printable Test QR Plates Modal */}
      <TestQrPlatesModal
        open={qrModalOpen}
        clumps={clumps}
        language={language}
        onClose={() => setQrModalOpen(false)}
        onSimulateScan={(clumpId) => {
          setActiveTab("scanner");
          setActiveMode("qr");
          void handleLookupQrCode(clumpId);
        }}
      />
    </div>
  );
};
