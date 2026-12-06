import { AppLanguage, HealthStatus } from "./types";

export interface UIStrings {
  // Navigation & Header
  navScanner: string;
  navClumps: string;
  navFieldLog: string;
  languageLabel: string;
  languageEnglish: string;
  languageFilipino: string;

  // Modes
  modePlants: string;
  modeBamboo: string;
  modeQrPlate: string;

  // Viewfinder top scrim & camera fallback
  statusLive: string;
  statusStandby: string;
  modeBannerBamboo: string;
  modeBannerPlants: string;
  modeBannerQr: string;
  cameraAccessNeeded: string;
  initializingCamera: string;
  cameraFallbackBody: string;
  enableCamera: string;
  uploadFieldPhoto: string;
  cameraButton: string;
  qrAlignPrompt: string;

  // Live audio / speaking states
  speakingLabel: string;
  analyzingLabel: string;
  micMutedLabel: string;
  listeningLiveLabel: string;
  stopTalking: string;
  watchingBamboo: string;
  watchingPlants: string;
  spottedPrefix: string;

  // Primary Action Bar
  startScan: string;
  endScan: string;
  connecting: string;
  inspectNow: string;
  inspecting: string;
  manualQrPlaceholder: string;
  lookUp: string;

  // Compact mobile banners
  details: string;
  openDossier: string;
  issueSingular: string;
  issuePlural: string;

  // Settings Panel
  settingsTitle: string;
  reasoningModelLabel: string;
  fastLive: string;
  extendedThinking: string;
  languageSettingLabel: string;
  languageSettingHint: string;
  autoReactBambooTitle: string;
  autoReactPlantsTitle: string;
  autoReactBambooHint: string;
  autoReactPlantsHint: string;
  toggleOn: string;
  toggleOff: string;
  settingsReconnectNote: string;

  // Diagnosis Panel
  tabDiagnosis: string;
  tabTranscript: string;
  reasoningStatus: string;
  bambooFieldCheck: string;
  plantScan: string;
  confidenceSuffix: string;
  seasonalContext: string;
  inspectedPrefix: string;
  detectedProblems: string;
  foundSuffix: string;
  severityHigh: string;
  severityModerate: string;
  severityLow: string;
  recommendedActions: string;
  careGuidance: string;
  waterDrainage: string;
  lightCanopy: string;
  soilNutrients: string;
  plotNotePlaceholder: string;
  savedToFieldLog: string;
  saveToFieldLog: string;
  savedToClumpPrefix: string;
  saveInspectionToPrefix: string;
  emptyBambooTitle: string;
  emptyPlantsTitle: string;
  emptyBambooBody: string;
  emptyPlantsBody: string;
  emptyTranscript: string;
  speakerAssistant: string;
  speakerUser: string;
  followUpPlaceholderBamboo: string;
  followUpPlaceholderPlants: string;
  followUpPlaceholderIdle: string;

  // Health statuses
  healthHealthy: string;
  healthNeedsAttention: string;
  healthCritical: string;

  // QR Empty / Unmatched states
  unregisteredPlate: string;
  decodedIdPrefix: string;
  notFoundInRegistry: string;
  runUnlinkedBambooCheck: string;
  viewTestQrCodes: string;
  scanOutgrowerPlateTitle: string;
  scanOutgrowerPlateBody: string;
  quickTestPlates: string;
  printAllPlates: string;
  openAction: string;
  plateNotFoundTitle: string;
  plateNotFoundBody: string;
  inspectInBambooMode: string;

  // Clump Dossier Card
  agePrefix: string;
  plantedPrefix: string;
  inspectClumpLive: string;
  testPhotoLive: string;
  lastRecordedPhoto: string;
  harvestingOverview: string;
  matureCulms: string;
  harvestable: string;
  lastYield: string;
  lastHarvestPrefix: string;
  noneRecorded: string;
  problemHistory: string;
  activeIssuesSuffix: string;
  loggedSuffix: string;
  noHealthIssues: string;
  actionTakenPrefix: string;
  harvestReady: string;
  harvestMonitoring: string;
  harvestHold: string;
  harvestEstablishing: string;

  // Clumps Directory View
  registryTitle: string;
  registrySubtitle: string;
  printTestQrPlates: string;
  searchClumpsPlaceholder: string;
  filterAll: string;
  filterReady: string;
  filterMonitoring: string;
  filterResting: string;
  filterEstablishing: string;
  loadingClumps: string;
  noMatchingClumps: string;
  noMatchingClumpsHint: string;
  readyCulmsSuffix: string;
  selectClumpPrompt: string;
  launchLiveCheckPrefix: string;

  // Field Log View
  fieldLogTitle: string;
  fieldLogSubtitle: string;
  filterProblems: string;
  noSavedInspections: string;
  noSavedInspectionsHint: string;
  fieldActionChecklist: string;
  copyReport: string;
  reportCopied: string;

  // Test QR Plates Modal
  qrModalTitle: string;
  qrModalSubtitle: string;
  shortIdLabel: string;
  fullUrlLabel: string;
  printPlates: string;
  loadClumpDossierPrefix: string;
  loadClumpDossierSuffix: string;

  // System transcript notices
  systemConnectedClump: (clumpId: string, species: string) => string;
  systemConnectedProactiveBamboo: string;
  systemConnectedProactivePlants: string;
  systemConnectedManual: string;
  systemInspectRequestedBamboo: string;
  systemInspectRequestedPlants: string;
}

const EN_STRINGS: UIStrings = {
  navScanner: "Scanner",
  navClumps: "Clumps & QR",
  navFieldLog: "Field Log",
  languageLabel: "Language",
  languageEnglish: "English",
  languageFilipino: "Filipino",

  modePlants: "Plants",
  modeBamboo: "Bamboo",
  modeQrPlate: "QR Plate",

  statusLive: "Live",
  statusStandby: "Standby",
  modeBannerBamboo: "Bamboo Mode",
  modeBannerPlants: "Plants Mode",
  modeBannerQr: "QR Plate Scanner",
  cameraAccessNeeded: "Camera Access Needed",
  initializingCamera: "Initializing Rear Camera",
  cameraFallbackBody:
    "Allow camera access to inspect live plants, bamboo clumps, and aluminum QR plates.",
  enableCamera: "Enable Camera",
  uploadFieldPhoto: "Upload Field Photo",
  cameraButton: "Camera",
  qrAlignPrompt: "Align aluminum clump QR plate inside frame",

  speakingLabel: "BST Nexus speaking",
  analyzingLabel: "Analyzing...",
  micMutedLabel: "Mic muted",
  listeningLiveLabel: "Listening live",
  stopTalking: "Stop",
  watchingBamboo: "Watching for bamboo",
  watchingPlants: "Watching for plants",
  spottedPrefix: "Spotted:",

  startScan: "Start Scan",
  endScan: "End Scan",
  connecting: "Connecting...",
  inspectNow: "Inspect Now",
  inspecting: "Inspecting...",
  manualQrPlaceholder: "Type plate ID (e.g. BST-001)...",
  lookUp: "Look Up",

  details: "Details",
  openDossier: "Open",
  issueSingular: "issue",
  issuePlural: "issues",

  settingsTitle: "Session Settings",
  reasoningModelLabel: "Reasoning Depth",
  fastLive: "Fast Live",
  extendedThinking: "Extended Thinking",
  languageSettingLabel: "App & Voice Language",
  languageSettingHint: "Switches both on-screen text and BST Nexus spoken responses.",
  autoReactBambooTitle: "Auto-React to Bamboo",
  autoReactPlantsTitle: "Auto-React to Plants",
  autoReactBambooHint: "Speaks automatically when bamboo appears; ignores non-plant objects.",
  autoReactPlantsHint: "Speaks automatically when a plant appears; ignores non-plant objects.",
  toggleOn: "On",
  toggleOff: "Off",
  settingsReconnectNote:
    "Language and reasoning changes reconnect seamlessly while keeping your camera live.",

  tabDiagnosis: "Diagnosis & Actions",
  tabTranscript: "Live Transcript",
  reasoningStatus: "Reasoning...",
  bambooFieldCheck: "Bamboo Field Check",
  plantScan: "Plant Scan",
  confidenceSuffix: "confidence",
  seasonalContext: "Seasonal context:",
  inspectedPrefix: "Inspected:",
  detectedProblems: "Detected Problems",
  foundSuffix: "found",
  severityHigh: "✖ High",
  severityModerate: "▲ Moderate",
  severityLow: "● Low",
  recommendedActions: "Recommended Actions",
  careGuidance: "Care Guidance",
  waterDrainage: "Water & Drainage",
  lightCanopy: "Light & Canopy",
  soilNutrients: "Soil & Nutrients",
  plotNotePlaceholder: "Optional field plot or location note...",
  savedToFieldLog: "Saved to Field Log",
  saveToFieldLog: "Save to Field Log",
  savedToClumpPrefix: "Saved to",
  saveInspectionToPrefix: "Save Inspection to",
  emptyBambooTitle: "Ready for Bamboo Inspection",
  emptyPlantsTitle: "Ready to Scan Plants",
  emptyBambooBody:
    "Tap Start Scan and aim your camera at bamboo culms, nodes, shoots, or leaves. BST Nexus will greet you and share health findings and field actions.",
  emptyPlantsBody:
    "Tap Start Scan and point your camera at any plant. BST Nexus will greet you and automatically identify plants, health issues, and care steps.",
  emptyTranscript: "Live spoken captions and follow-up questions will appear here once a scan starts.",
  speakerAssistant: "BST Nexus",
  speakerUser: "You",
  followUpPlaceholderBamboo: "Ask about culms, pests, harvest...",
  followUpPlaceholderPlants: "Ask a follow-up question...",
  followUpPlaceholderIdle: "Tap Start Scan to talk or type...",

  healthHealthy: "● Healthy",
  healthNeedsAttention: "▲ Needs Attention",
  healthCritical: "✖ Problem Detected",

  unregisteredPlate: "Unregistered Aluminum Plate",
  decodedIdPrefix: "Decoded ID",
  notFoundInRegistry: "was not found in the clump registry.",
  runUnlinkedBambooCheck: "Run Unlinked Bamboo Check",
  viewTestQrCodes: "View Test QR Codes",
  scanOutgrowerPlateTitle: "Scan an Outgrower Clump Plate",
  scanOutgrowerPlateBody:
    "Point your camera at any laser-etched aluminum QR tag (short ID or full URL) to load its latest photo, harvesting readiness, and problem history.",
  quickTestPlates: "Quick Test Plates",
  printAllPlates: "Print All Plates",
  openAction: "Open",
  plateNotFoundTitle: "Plate Not Found",
  plateNotFoundBody:
    "Add this clump ID to your clump registry or start a live Bamboo inspection directly.",
  inspectInBambooMode: "Inspect in Bamboo Mode",

  agePrefix: "Age",
  plantedPrefix: "Planted",
  inspectClumpLive: "Inspect Clump Live",
  testPhotoLive: "Test Photo Live",
  lastRecordedPhoto: "Last Recorded Photo",
  harvestingOverview: "Harvesting Overview",
  matureCulms: "Mature Culms",
  harvestable: "Harvestable",
  lastYield: "Last Yield",
  lastHarvestPrefix: "Last harvest:",
  noneRecorded: "None recorded",
  problemHistory: "Problem History",
  activeIssuesSuffix: "active",
  loggedSuffix: "logged",
  noHealthIssues: "No health issues recorded for this clump.",
  actionTakenPrefix: "Action:",
  harvestReady: "● Harvest Ready",
  harvestMonitoring: "▲ Monitoring",
  harvestHold: "✖ Harvest Hold",
  harvestEstablishing: "● Establishing",

  registryTitle: "Outgrower Clump Registry",
  registrySubtitle: "Outgrower bamboo clumps, harvest status, and printable aluminum QR plates.",
  printTestQrPlates: "Print Test QR Plates",
  searchClumpsPlaceholder: "Search by clump ID, outgrower partner, species, or zone...",
  filterAll: "All",
  filterReady: "Ready",
  filterMonitoring: "Monitoring",
  filterResting: "Resting",
  filterEstablishing: "Establishing",
  loadingClumps: "Loading clump records...",
  noMatchingClumps: "No matching clumps found",
  noMatchingClumpsHint: "Try clearing your search filter or adding entries to your registry.",
  readyCulmsSuffix: "ready",
  selectClumpPrompt: "Select a clump to inspect its record.",
  launchLiveCheckPrefix: "Launch Live Check on",

  fieldLogTitle: "Field Inspection Log",
  fieldLogSubtitle: "Saved live bamboo checks and plant scans stored on this device.",
  filterProblems: "Problems",
  noSavedInspections: "No saved field inspections yet",
  noSavedInspectionsHint:
    "Run a live scan in Bamboo or Plants mode and tap Save to record snapshots, health verdicts, and action checklists here.",
  fieldActionChecklist: "Field Action Checklist",
  copyReport: "Copy Report",
  reportCopied: "Report Copied",

  qrModalTitle: "Printable Test QR Plates",
  qrModalSubtitle:
    "Error Correction Level H (30%) for outdoor aluminum etching. Print or scan directly from screen.",
  shortIdLabel: "Short ID (BST-001)",
  fullUrlLabel: "Full URL (bst.app/c/...)",
  printPlates: "Print Plates",
  loadClumpDossierPrefix: "Load",
  loadClumpDossierSuffix: "Dossier Now",

  systemConnectedClump: (clumpId, species) =>
    `Connected to BST Nexus for Clump ${clumpId} (${species}).`,
  systemConnectedProactiveBamboo:
    "BST Nexus is live in Bamboo Mode. Aim at any bamboo clump — it reacts automatically.",
  systemConnectedProactivePlants:
    "BST Nexus is live in Plants Mode. Aim at any plant — it reacts automatically.",
  systemConnectedManual: "BST Nexus is live. Aim the camera and speak or tap Inspect Now.",
  systemInspectRequestedBamboo: "Requested immediate bamboo inspection on current view.",
  systemInspectRequestedPlants: "Requested immediate plant inspection on current view.",
};

const FIL_STRINGS: UIStrings = {
  navScanner: "Iskaner",
  navClumps: "Kumpol at QR",
  navFieldLog: "Talaan",
  languageLabel: "Wika",
  languageEnglish: "English",
  languageFilipino: "Filipino",

  modePlants: "Halaman",
  modeBamboo: "Kawayan",
  modeQrPlate: "QR Plate",

  statusLive: "Live",
  statusStandby: "Nakahanda",
  modeBannerBamboo: "Mode ng Kawayan",
  modeBannerPlants: "Mode ng Halaman",
  modeBannerQr: "Iskaner ng QR Plate",
  cameraAccessNeeded: "Kailangan ang Kamera",
  initializingCamera: "Binubuksan ang Kamera",
  cameraFallbackBody:
    "Payagan ang kamera upang masuri ang mga halaman, kumpol ng kawayan, at mga aluminum QR plate.",
  enableCamera: "Buksan ang Kamera",
  uploadFieldPhoto: "Mag-upload ng Larawan",
  cameraButton: "Kamera",
  qrAlignPrompt: "Itapat ang aluminum QR plate sa loob ng frame",

  speakingLabel: "Nagsasalita ang BST Nexus",
  analyzingLabel: "Sinusuri...",
  micMutedLabel: "Naka-mute ang mikropono",
  listeningLiveLabel: "Nakikinig ngayon",
  stopTalking: "Itigil",
  watchingBamboo: "Naghahanap ng kawayan",
  watchingPlants: "Naghahanap ng halaman",
  spottedPrefix: "Nakita:",

  startScan: "Simulan",
  endScan: "Tapusin",
  connecting: "Kumokonekta...",
  inspectNow: "Suriin Ngayon",
  inspecting: "Sinusuri...",
  manualQrPlaceholder: "I-type ang plate ID (hal. BST-001)...",
  lookUp: "Hanapin",

  details: "Detalye",
  openDossier: "Buksan",
  issueSingular: "problema",
  issuePlural: "problema",

  settingsTitle: "Mga Setting ng Sesyon",
  reasoningModelLabel: "Lalim ng Pagsusuri",
  fastLive: "Mabilis",
  extendedThinking: "Masusing Pagsusuri",
  languageSettingLabel: "Wika ng App at Boses",
  languageSettingHint: "Pinapalitan ang teksto sa screen at ang wikang sinasalita ng BST Nexus.",
  autoReactBambooTitle: "Kusang Pagsusuri ng Kawayan",
  autoReactPlantsTitle: "Kusang Pagsusuri ng Halaman",
  autoReactBambooHint: "Kusang nagsasalita kapag may nakitang kawayan; hindi pinapansin ang ibang bagay.",
  autoReactPlantsHint: "Kusang nagsasalita kapag may nakitang halaman; hindi pinapansin ang ibang bagay.",
  toggleOn: "Bukas",
  toggleOff: "Sarado",
  settingsReconnectNote:
    "Kusang kokonekta muli kapag pinalitan ang wika o lalim ng pagsusuri habang bukas ang kamera.",

  tabDiagnosis: "Pagsusuri at Aksyon",
  tabTranscript: "Usapan",
  reasoningStatus: "Nag-iisip...",
  bambooFieldCheck: "Pagsusuri ng Kawayan",
  plantScan: "Pagsusuri ng Halaman",
  confidenceSuffix: "kumpiyansa",
  seasonalContext: "Panahong konteksto:",
  inspectedPrefix: "Sinuri:",
  detectedProblems: "Mga Nakitang Problema",
  foundSuffix: "nakita",
  severityHigh: "✖ Malala",
  severityModerate: "▲ Katamtaman",
  severityLow: "● Mababa",
  recommendedActions: "Mga Inirerekomendang Aksyon",
  careGuidance: "Gabay sa Pangangalaga",
  waterDrainage: "Tubig at Paagusan",
  lightCanopy: "Sikat ng Araw",
  soilNutrients: "Lupa at Sustansya",
  plotNotePlaceholder: "Opsyonal na tala ng lokasyon o lote...",
  savedToFieldLog: "Naka-save sa Talaan",
  saveToFieldLog: "I-save sa Talaan",
  savedToClumpPrefix: "Naka-save sa",
  saveInspectionToPrefix: "I-save ang Pagsusuri sa",
  emptyBambooTitle: "Handa para sa Pagsusuri ng Kawayan",
  emptyPlantsTitle: "Handa nang Magsuri ng Halaman",
  emptyBambooBody:
    "Pindutin ang Simulan at itutok ang kamera sa mga kawayan, buko, labong, o dahon. Babatiin ka ng BST Nexus at magbibigay ng rekomendasyon.",
  emptyPlantsBody:
    "Pindutin ang Simulan at itutok ang kamera sa anumang halaman. Babatiin ka ng BST Nexus at kusang kikilalanin ang halaman at kalusugan nito.",
  emptyTranscript: "Makikita rito ang mga usapan at tanong kapag nagsimula na ang scan.",
  speakerAssistant: "BST Nexus",
  speakerUser: "Ikaw",
  followUpPlaceholderBamboo: "Magtanong tungkol sa kawayan, peste, o ani...",
  followUpPlaceholderPlants: "Magtanong pa tungkol sa halaman...",
  followUpPlaceholderIdle: "Pindutin ang Simulan upang magsalita o mag-type...",

  healthHealthy: "● Malusog",
  healthNeedsAttention: "▲ Kailangan ng Pansin",
  healthCritical: "✖ May Problema",

  unregisteredPlate: "Hindi Rehistradong QR Plate",
  decodedIdPrefix: "Ang ID na",
  notFoundInRegistry: "ay hindi nakita sa talaan ng mga kumpol.",
  runUnlinkedBambooCheck: "Magsuri nang Walang Kumpol",
  viewTestQrCodes: "Tingnan ang Test QR Codes",
  scanOutgrowerPlateTitle: "Mag-scan ng QR Plate ng Kumpol",
  scanOutgrowerPlateBody:
    "Itutok ang kamera sa aluminum QR plate upang makita ang huling larawan, impormasyon sa pag-ani, at kasaysayan ng problema.",
  quickTestPlates: "Mga Test QR Plate",
  printAllPlates: "I-print Lahat",
  openAction: "Buksan",
  plateNotFoundTitle: "Hindi Nakita ang Plate",
  plateNotFoundBody:
    "Idagdag ang clump ID na ito sa iyong talaan o magsuri nang direkta sa Mode ng Kawayan.",
  inspectInBambooMode: "Suriin sa Mode ng Kawayan",

  agePrefix: "Edad",
  plantedPrefix: "Itinanim",
  inspectClumpLive: "Suriin nang Live",
  testPhotoLive: "Subukan ang Larawan",
  lastRecordedPhoto: "Huling Naitalang Larawan",
  harvestingOverview: "Impormasyon sa Pag-ani",
  matureCulms: "Magulang na Kawayan",
  harvestable: "Puwedeng Anihin",
  lastYield: "Huling Ani",
  lastHarvestPrefix: "Huling pag-ani:",
  noneRecorded: "Wala pang tala",
  problemHistory: "Kasaysayan ng Problema",
  activeIssuesSuffix: "aktibo",
  loggedSuffix: "nakatala",
  noHealthIssues: "Walang naitalang problema sa kalusugan ng kumpol na ito.",
  actionTakenPrefix: "Aksyon:",
  harvestReady: "● Handa nang Anihin",
  harvestMonitoring: "▲ Binabantayan",
  harvestHold: "✖ Pigil ang Pag-ani",
  harvestEstablishing: "● Lumalago pa",

  registryTitle: "Talaan ng mga Kumpol ng Kawayan",
  registrySubtitle: "Mga kumpol ng outgrower, status ng pag-ani, at mai-print na QR plate.",
  printTestQrPlates: "I-print ang Test QR Plates",
  searchClumpsPlaceholder: "Maghanap ng clump ID, outgrower, uri ng kawayan, o lugar...",
  filterAll: "Lahat",
  filterReady: "Handa",
  filterMonitoring: "Binabantayan",
  filterResting: "Pahinga",
  filterEstablishing: "Lumalago",
  loadingClumps: "Kinukuha ang talaan ng mga kumpol...",
  noMatchingClumps: "Walang nakitang kumpol",
  noMatchingClumpsHint: "Subukang alisin ang filter o magdagdag ng tala sa iyong database.",
  readyCulmsSuffix: "handa",
  selectClumpPrompt: "Pumili ng kumpol upang makita ang detalye.",
  launchLiveCheckPrefix: "Suriin nang Live ang",

  fieldLogTitle: "Talaan ng mga Pagsusuri",
  fieldLogSubtitle: "Mga naka-save na pagsusuri ng kawayan at halaman sa device na ito.",
  filterProblems: "May Problema",
  noSavedInspections: "Wala pang naka-save na pagsusuri",
  noSavedInspectionsHint:
    "Magsagawa ng live scan sa Mode ng Kawayan o Halaman at pindutin ang I-save upang maitala rito.",
  fieldActionChecklist: "Listahan ng mga Aksyon",
  copyReport: "Kopyahin ang Ulat",
  reportCopied: "Nakopya ang Ulat",

  qrModalTitle: "Mga Mai-print na Test QR Plate",
  qrModalSubtitle:
    "Error Correction Level H (30%) para sa aluminum plate. Maaaring i-print o i-scan mula sa screen.",
  shortIdLabel: "Maikling ID (BST-001)",
  fullUrlLabel: "Buong URL (bst.app/c/...)",
  printPlates: "I-print ang Plates",
  loadClumpDossierPrefix: "Buksan ang",
  loadClumpDossierSuffix: "Ngayon",

  systemConnectedClump: (clumpId, species) =>
    `Nakakonekta sa BST Nexus para sa Kumpol ${clumpId} (${species}).`,
  systemConnectedProactiveBamboo:
    "Aktibo na ang BST Nexus sa Mode ng Kawayan. Itutok sa kawayan para sa kusang pagsusuri.",
  systemConnectedProactivePlants:
    "Aktibo na ang BST Nexus sa Mode ng Halaman. Itutok sa halaman para sa kusang pagsusuri.",
  systemConnectedManual: "Aktibo na ang BST Nexus. Itutok ang kamera at magsalita o pindutin ang Suriin Ngayon.",
  systemInspectRequestedBamboo: "Humiling ng agarang pagsusuri ng kawayan sa kasalukuyang kuha.",
  systemInspectRequestedPlants: "Humiling ng agarang pagsusuri ng halaman sa kasalukuyang kuha.",
};

export function getStrings(language: AppLanguage): UIStrings {
  return language === "fil" ? FIL_STRINGS : EN_STRINGS;
}

export function getLocalizedHealthMeta(
  status: HealthStatus,
  language: AppLanguage
): { label: string; colorClass: string } {
  const t = getStrings(language);
  switch (status) {
    case "critical":
      return {
        label: t.healthCritical,
        colorClass: "text-[var(--bst-critical)]",
      };
    case "needs_attention":
      return {
        label: t.healthNeedsAttention,
        colorClass: "text-[var(--bst-warn)]",
      };
    default:
      return {
        label: t.healthHealthy,
        colorClass: "text-[var(--bst-healthy)]",
      };
  }
}
