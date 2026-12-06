import { useCallback, useEffect, useRef, useState } from "react";
import {
  captureFrameJpeg,
  downsampleFloat32,
  float32ToPcm16Base64,
  PcmAudioPlayer,
} from "./audioVideo";
import { buildClumpPromptContext } from "./clumpRepository";
import { getStrings } from "./i18n";
import {
  ActionPriority,
  AppLanguage,
  ClumpRecord,
  ConnectionStatus,
  DetectedProblem,
  HealthStatus,
  LiveMode,
  LiveModelMode,
  PlantDiagnosis,
  RecommendedAction,
  SeverityLevel,
  TranscriptEntry,
  VideoSource,
} from "./types";

interface UseLiveDiagnosticOptions {
  serverWsUrl?: string;
  liveMode: LiveMode;
  modelMode: LiveModelMode;
  language: AppLanguage;
  autoReactEnabled: boolean;
  activeClump: ClumpRecord | null;
  onDiagnosis?: (diagnosis: PlantDiagnosis) => void;
}

function resolveWebSocketUrl(explicitUrl?: string): string {
  const configured =
    explicitUrl?.trim() ||
    (import.meta.env.VITE_BST_LIVE_WS_URL as string | undefined)?.trim();
  if (configured) return configured;
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/live`;
}

function normalizeHealthStatus(raw: unknown): HealthStatus {
  const val = String(raw || "").toLowerCase();
  if (val.includes("crit") || val.includes("severe") || val.includes("disease")) {
    return "critical";
  }
  if (val.includes("att") || val.includes("warn") || val.includes("stress") || val.includes("mild")) {
    return "needs_attention";
  }
  return "healthy";
}

function normalizeSeverity(raw: unknown): SeverityLevel {
  const val = String(raw || "").toLowerCase();
  if (val === "high" || val === "critical" || val === "severe") return "high";
  if (val === "moderate" || val === "medium") return "moderate";
  return "low";
}

function normalizePriority(raw: unknown): ActionPriority {
  const val = String(raw || "").toLowerCase();
  if (val.includes("imm") || val.includes("urgent") || val.includes("now")) {
    return "Immediate";
  }
  if (val.includes("week") || val.includes("soon")) {
    return "This Week";
  }
  return "Ongoing";
}

export function useLiveDiagnostic(options: UseLiveDiagnosticOptions) {
  const {
    serverWsUrl,
    liveMode,
    modelMode,
    language,
    autoReactEnabled,
    activeClump,
    onDiagnosis,
  } = options;

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [videoSource, setVideoSource] = useState<VideoSource>("camera");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [latestDiagnosis, setLatestDiagnosis] = useState<PlantDiagnosis | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [autoReactStatus, setAutoReactStatus] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const photoImgRef = useRef<HTMLImageElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tinyCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const videoIntervalRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);

  // Refs to avoid stale closures inside audio/video callbacks
  const isMicMutedRef = useRef(isMicMuted);
  isMicMutedRef.current = isMicMuted;
  const videoSourceRef = useRef(videoSource);
  videoSourceRef.current = videoSource;
  const liveModeRef = useRef(liveMode);
  liveModeRef.current = liveMode;
  const languageRef = useRef(language);
  languageRef.current = language;
  const autoReactEnabledRef = useRef(autoReactEnabled);
  autoReactEnabledRef.current = autoReactEnabled;
  const isAiSpeakingRef = useRef(isAiSpeaking);
  isAiSpeakingRef.current = isAiSpeaking;
  const isAiThinkingRef = useRef(isAiThinking);
  isAiThinkingRef.current = isAiThinking;
  const inspectTimeoutRef = useRef<number | null>(null);
  const activeClumpRef = useRef(activeClump);
  activeClumpRef.current = activeClump;
  const onDiagnosisRef = useRef(onDiagnosis);
  onDiagnosisRef.current = onDiagnosis;

  // Proactive auto-react watcher & echo-gate refs
  const lastCheckedFingerprintRef = useRef<Uint8ClampedArray | null>(null);
  const prevFrameFingerprintRef = useRef<Uint8ClampedArray | null>(null);
  const stableFrameCountRef = useRef(0);
  const hasMovedSinceLastCheckRef = useRef(true);
  const lastCheckSentAtRef = useRef(0);
  const lastSpottedAtRef = useRef(0);
  const isCheckingSubjectRef = useRef(false);
  const initialAutoCheckSentRef = useRef(false);
  const aiSpeakingEndedAtRef = useRef(0);

  const appendTranscript = useCallback(
    (role: TranscriptEntry["role"], chunk: string, mergeWithPrevious = false) => {
      const clean = chunk;
      if (!clean.trim()) return;
      setTranscript((prev) => {
        if (mergeWithPrevious && prev.length > 0 && prev[prev.length - 1].role === role) {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          const needsSpace =
            last.text.length > 0 &&
            !/[\s-]$/.test(last.text) &&
            !/^[\s.,!?;:']/.test(clean);
          updated[updated.length - 1] = {
            ...last,
            text: `${last.text}${needsSpace ? " " : ""}${clean}`,
          };
          return updated.slice(-40);
        }
        return [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            role,
            text: clean.trim(),
            timestamp: new Date().toISOString(),
          },
        ].slice(-40);
      });
    },
    []
  );

  const captureCurrentSnapshot = useCallback((): string | undefined => {
    if (!captureCanvasRef.current) {
      captureCanvasRef.current = document.createElement("canvas");
    }
    const sourceEl =
      videoSourceRef.current === "photo" ? photoImgRef.current : videoRef.current;
    if (!sourceEl) return undefined;
    const frame = captureFrameJpeg(sourceEl, captureCanvasRef.current, 768, 0.8);
    return frame?.dataUrl;
  }, []);

  const stopVideoTracks = useCallback(() => {
    if (videoStreamRef.current) {
      for (const track of videoStreamRef.current.getTracks()) {
        track.stop();
      }
      videoStreamRef.current = null;
    }
    setTorchSupported(false);
    setTorchEnabled(false);
  }, []);

  const startCameraPreview = useCallback(
    async (requestedFacing: "environment" | "user" = facingMode) => {
      setCameraError(null);
      stopVideoTracks();
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera access is not supported in this browser. Upload a field photo instead.");
        setCameraReady(false);
        return false;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        videoStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {
            // iOS Safari may play after user gesture
          });
        }
        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === "function") {
          const caps = track.getCapabilities() as MediaTrackCapabilities & {
            torch?: boolean;
          };
          setTorchSupported(Boolean(caps?.torch));
        }
        setVideoSource("camera");
        setCameraReady(true);
        return true;
      } catch (err) {
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission denied. Allow camera access in Safari settings or upload a photo."
            : "Could not access camera. You can upload a field photo or share your screen instead.";
        setCameraError(msg);
        setCameraReady(false);
        return false;
      }
    },
    [facingMode, stopVideoTracks]
  );

  const startScreenShare = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setCameraError("Screen sharing is not available on this device. Use camera or photo upload.");
      return false;
    }
    try {
      stopVideoTracks();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      videoStreamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          void startCameraPreview(facingMode);
        };
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setVideoSource("screen");
      setCameraReady(true);
      return true;
    } catch {
      return false;
    }
  }, [facingMode, startCameraPreview, stopVideoTracks]);

  const selectPhotoFeed = useCallback(
    (dataUrl: string) => {
      stopVideoTracks();
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setUploadedPhotoUrl(dataUrl);
      setVideoSource("photo");
      setCameraError(null);
      setCameraReady(true);
      lastCheckedFingerprintRef.current = null;
      hasMovedSinceLastCheckRef.current = true;
      initialAutoCheckSentRef.current = false;
    },
    [stopVideoTracks]
  );

  const flipCamera = useCallback(async () => {
    const nextFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextFacing);
    await startCameraPreview(nextFacing);
  }, [facingMode, startCameraPreview]);

  const toggleTorch = useCallback(async () => {
    const track = videoStreamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchEnabled;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchEnabled(next);
    } catch {
      setTorchSupported(false);
    }
  }, [torchEnabled, torchSupported]);

  const stopSession = useCallback(() => {
    if (videoIntervalRef.current !== null) {
      window.clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        track.stop();
      }
      micStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    micAnalyserRef.current = null;

    if (playerRef.current) {
      playerRef.current.flush();
      playerRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      void outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      wsRef.current.onmessage = null;
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    if (inspectTimeoutRef.current !== null) {
      window.clearTimeout(inspectTimeoutRef.current);
      inspectTimeoutRef.current = null;
    }
    setConnectionStatus("idle");
    setIsAiSpeaking(false);
    setIsAiThinking(false);
    setIsInspecting(false);
    setElapsedSeconds(0);
    setAutoReactStatus(null);
    lastCheckedFingerprintRef.current = null;
    prevFrameFingerprintRef.current = null;
    stableFrameCountRef.current = 0;
    hasMovedSinceLastCheckRef.current = true;
    lastCheckSentAtRef.current = 0;
    lastSpottedAtRef.current = 0;
    isCheckingSubjectRef.current = false;
    initialAutoCheckSentRef.current = false;
    aiSpeakingEndedAtRef.current = 0;
  }, []);

  const stopAiSpeech = useCallback(() => {
    playerRef.current?.flush();
    setIsAiSpeaking(false);
    aiSpeakingEndedAtRef.current = Date.now();
  }, []);

  const sendTextCue = useCallback(
    (text: string, addToTranscript = true) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN || !text.trim()) return;
      playerRef.current?.flush();
      setIsAiSpeaking(false);
      ws.send(JSON.stringify({ type: "text", text: text.trim() }));
      if (addToTranscript) {
        appendTranscript("user", text.trim(), false);
      }
    },
    [appendTranscript]
  );

  const triggerManualInspect = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;

    // Stop any current playback so the requested inspection starts cleanly
    playerRef.current?.flush();
    setIsAiSpeaking(false);
    setIsInspecting(true);
    if (inspectTimeoutRef.current !== null) {
      window.clearTimeout(inspectTimeoutRef.current);
    }
    inspectTimeoutRef.current = window.setTimeout(() => {
      setIsInspecting(false);
      inspectTimeoutRef.current = null;
    }, 10000);

    // Immediately capture a fresh frame from camera or uploaded photo
    if (!captureCanvasRef.current) {
      captureCanvasRef.current = document.createElement("canvas");
    }
    const sourceEl =
      videoSourceRef.current === "photo" ? photoImgRef.current : videoRef.current;
    let frameBase64 = "";
    if (sourceEl) {
      const frame = captureFrameJpeg(sourceEl, captureCanvasRef.current, 768, 0.8);
      if (frame) {
        frameBase64 = frame.base64;
      }
    }

    const lang = languageRef.current;
    const t = getStrings(lang);
    const prompt =
      lang === "fil"
        ? liveModeRef.current === "bamboo"
          ? "Suriin mo ngayon ang nakikita sa kamera. Kung may kawayan, kilalanin ang uri nito, suriin ang kalusugan ng mga buko, tangkay, at dahon, magbigay ng malinaw na rekomendasyon sa Filipino, at tawagin ang recordPlantDiagnosis. Kung walang kawayan sa kuha, sabihin nang maikli at magalang sa Filipino kung ano ang nakikita mo at hilingin na itutok sa kawayan."
          : "Suriin mo ngayon ang nakikita sa kamera. Kung may halaman, kilalanin ang pangalan nito, sabihin kung malusog o may problema, magbigay ng praktikal na payo sa pangangalaga sa Filipino, at tawagin ang recordPlantDiagnosis. Kung walang halaman sa kuha, sabihin nang maikli sa Filipino at hilingin na itutok sa halaman."
        : liveModeRef.current === "bamboo"
          ? "Inspect what is in the camera view right now. If bamboo is visible, identify its species and growth habit, evaluate culms and foliage for any health problems or pests, speak your concise field recommendations out loud, and call recordPlantDiagnosis. If no bamboo is visible, briefly say what you see and invite me to point the camera at a bamboo clump."
          : "Inspect what is in the camera view right now. If a living plant is visible, identify it (common + Latin name), report its health status, speak practical care recommendations out loud, and call recordPlantDiagnosis. If no plant is visible, briefly tell me and invite me to point the camera at a plant.";

    ws.send(JSON.stringify({ type: "inspect", data: frameBase64, text: prompt }));
    appendTranscript(
      "system",
      liveModeRef.current === "bamboo"
        ? t.systemInspectRequestedBamboo
        : t.systemInspectRequestedPlants,
      false
    );
  }, [appendTranscript]);

  const startSession = useCallback(
    async (override?: {
      mode?: LiveMode;
      clump?: ClumpRecord | null;
      language?: AppLanguage;
      modelMode?: LiveModelMode;
      autoReactEnabled?: boolean;
    }) => {
      const targetMode = override?.mode ?? liveModeRef.current;
      const targetClump =
        override && "clump" in override ? override.clump : activeClumpRef.current;
      const targetLanguage = override?.language ?? languageRef.current;
      const targetModelMode = override?.modelMode ?? modelMode;
      const targetAutoReact =
        override?.autoReactEnabled !== undefined
          ? override.autoReactEnabled
          : autoReactEnabledRef.current;

      stopSession();
      setErrorMessage(null);
      setConnectionStatus("connecting");

      // 1. Unlock AudioContexts directly inside user tap gesture (iOS Safari critical)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      let inputCtx: AudioContext;
      let outputCtx: AudioContext;
      try {
        inputCtx = new AudioCtx({ sampleRate: 16000 });
      } catch {
        inputCtx = new AudioCtx();
      }
      try {
        outputCtx = new AudioCtx({ sampleRate: 24000 });
      } catch {
        outputCtx = new AudioCtx();
      }

      await inputCtx.resume().catch(() => {});
      await outputCtx.resume().catch(() => {});
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      playerRef.current = new PcmAudioPlayer(outputCtx, (speaking) => {
        if (!speaking && isAiSpeakingRef.current) {
          aiSpeakingEndedAtRef.current = Date.now();
        }
        isAiSpeakingRef.current = speaking;
        setIsAiSpeaking(speaking);
      });

      // 2. Ensure video source is active (prefer existing camera/photo; open camera if none)
      if (videoSourceRef.current === "camera" && !videoStreamRef.current) {
        await startCameraPreview(facingMode);
      }

      // 3. Request microphone audio
      let micStream: MediaStream | null = null;
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
          video: false,
        });
        micStreamRef.current = micStream;
      } catch {
        setErrorMessage(
          "Microphone access was blocked. You can still use visual inspection and text prompts, or enable microphone access for live voice."
        );
      }

      // 4. Open WebSocket to server Gemini Live relay
      const wsUrl = resolveWebSocketUrl(serverWsUrl);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "init",
            mode: targetMode,
            modelMode: targetModelMode,
            language: targetLanguage,
            autoReactEnabled: targetAutoReact,
            clumpContext:
              targetMode === "bamboo" && targetClump
                ? buildClumpPromptContext(targetClump)
                : null,
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data as string);
        } catch {
          return;
        }

        if (msg.type === "ready") {
          setConnectionStatus("connected");
          setErrorMessage(null);
          setElapsedSeconds(0);

          // Start session elapsed timer
          timerIntervalRef.current = window.setInterval(() => {
            setElapsedSeconds((s) => s + 1);
          }, 1000);

          // Start mic PCM 16kHz streaming if mic stream is available
          if (micStream && inputAudioCtxRef.current) {
            const source = inputAudioCtxRef.current.createMediaStreamSource(micStream);
            const analyser = inputAudioCtxRef.current.createAnalyser();
            analyser.fftSize = 256;
            const processor = inputAudioCtxRef.current.createScriptProcessor(4096, 1, 1);
            source.connect(analyser);
            analyser.connect(processor);
            // Connect through muted gain so script processor runs without local echo
            const muteGain = inputAudioCtxRef.current.createGain();
            muteGain.gain.value = 0;
            processor.connect(muteGain);
            muteGain.connect(inputAudioCtxRef.current.destination);
            micAnalyserRef.current = analyser;
            processorRef.current = processor;

            const nativeRate = inputAudioCtxRef.current.sampleRate;
            processor.onaudioprocess = (e) => {
              if (
                isMicMutedRef.current ||
                !wsRef.current ||
                wsRef.current.readyState !== WebSocket.OPEN
              ) {
                return;
              }
              // Echo guard for iPhone speakerphone: suppress mic transmission while AI is
              // playing audio (+650ms room reverberation tail) so Gemini never hears its own voice
              if (
                isAiSpeakingRef.current ||
                Date.now() - aiSpeakingEndedAtRef.current < 650
              ) {
                return;
              }
              const rawChannel = e.inputBuffer.getChannelData(0);
              const pcm16k = downsampleFloat32(rawChannel, nativeRate, 16000);
              const base64 = float32ToPcm16Base64(pcm16k);
              wsRef.current.send(JSON.stringify({ type: "audio", data: base64 }));
            };
          }

          // Start 1 FPS JPEG video streaming (Gemini 4 Live handles Proactive Video natively)
          if (!captureCanvasRef.current) {
            captureCanvasRef.current = document.createElement("canvas");
          }

          const tReady = getStrings(targetLanguage);
          if (targetAutoReact) {
            setAutoReactStatus(
              targetMode === "bamboo" ? tReady.watchingBamboo : tReady.watchingPlants
            );
          } else {
            setAutoReactStatus("");
          }

          videoIntervalRef.current = window.setInterval(() => {
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
            if (videoSourceRef.current === "off") return;

            const sourceEl =
              videoSourceRef.current === "photo" ? photoImgRef.current : videoRef.current;
            if (!sourceEl || !captureCanvasRef.current) return;

            const frame = captureFrameJpeg(sourceEl, captureCanvasRef.current, 768, 0.75);
            if (!frame) return;

            wsRef.current.send(JSON.stringify({ type: "video", data: frame.base64 }));
          }, 1000);

          if (targetMode === "bamboo" && targetClump) {
            appendTranscript(
              "system",
              tReady.systemConnectedClump(targetClump.clumpId, targetClump.speciesCommon),
              false
            );
          } else {
            appendTranscript(
              "system",
              targetAutoReact
                ? targetMode === "bamboo"
                  ? tReady.systemConnectedProactiveBamboo
                  : tReady.systemConnectedProactivePlants
                : tReady.systemConnectedManual,
              false
            );
          }
          return;
        }

        if (msg.type === "watchStatus") {
          isCheckingSubjectRef.current = false;
          return;
        }

        if (msg.type === "audio" && typeof msg.data === "string") {
          setIsInspecting(false);
          if (inspectTimeoutRef.current !== null) {
            window.clearTimeout(inspectTimeoutRef.current);
            inspectTimeoutRef.current = null;
          }
          playerRef.current?.enqueue(msg.data);
          return;
        }

        if (msg.type === "interrupted") {
          playerRef.current?.flush();
          setIsAiSpeaking(false);
          setIsInspecting(false);
          return;
        }

        if (msg.type === "interactionStatus") {
          setIsAiThinking(msg.status === "in_progress");
          return;
        }

        if (msg.type === "turnComplete") {
          setIsAiThinking(false);
          setIsInspecting(false);
          return;
        }

        if (msg.type === "inputTranscript" && typeof msg.text === "string") {
          appendTranscript("user", msg.text, true);
          return;
        }

        if (msg.type === "outputTranscript" && typeof msg.text === "string") {
          appendTranscript("assistant", msg.text, true);
          return;
        }

        if (msg.type === "diagnosis" && msg.data && typeof msg.data === "object") {
          const raw = msg.data as Record<string, unknown>;
          const rawProblems = Array.isArray(raw.problems) ? raw.problems : [];
          const problems: DetectedProblem[] = rawProblems
            .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
            .map((p) => ({
              title: String(p.title || "Observed issue"),
              severity: normalizeSeverity(p.severity),
              visualEvidence: String(p.visualEvidence || ""),
            }));

          const rawActions = Array.isArray(raw.recommendedActions)
            ? raw.recommendedActions
            : [];
          const recommendedActions: RecommendedAction[] = rawActions
            .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
            .map((a, idx) => ({
              id: `act-${Date.now()}-${idx}`,
              priority: normalizePriority(a.priority),
              action: String(a.action || ""),
              completed: false,
            }))
            .filter((a) => a.action.trim().length > 0);

          const diagnosis: PlantDiagnosis = {
            id: `diag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            mode: liveModeRef.current,
            clumpId: activeClumpRef.current?.clumpId,
            plotLabel: activeClumpRef.current?.farmLocation,
            capturedAt: new Date().toISOString(),
            snapshotDataUrl: captureCurrentSnapshot(),
            commonName: String(raw.commonName || "Unidentified Specimen"),
            scientificName: String(raw.scientificName || ""),
            family: raw.family ? String(raw.family) : undefined,
            confidence:
              raw.confidence === "High" ||
              raw.confidence === "Moderate" ||
              raw.confidence === "Uncertain"
                ? raw.confidence
                : "Moderate",
            healthStatus: normalizeHealthStatus(raw.healthStatus),
            healthSummary: String(raw.healthSummary || ""),
            growthHabit:
              raw.growthHabit === "Clumping" ||
              raw.growthHabit === "Running" ||
              raw.growthHabit === "Not Applicable" ||
              raw.growthHabit === "Unknown"
                ? raw.growthHabit
                : undefined,
            inspectedParts: Array.isArray(raw.inspectedParts)
              ? raw.inspectedParts.map(String)
              : undefined,
            seasonalNote: raw.seasonalNote ? String(raw.seasonalNote) : undefined,
            problems,
            recommendedActions,
            careOverview: {
              watering: raw.watering ? String(raw.watering) : undefined,
              light: raw.light ? String(raw.light) : undefined,
              soilAndNutrients: raw.soilAndNutrients
                ? String(raw.soilAndNutrients)
                : undefined,
            },
          };

          setLatestDiagnosis(diagnosis);
          setIsInspecting(false);
          if (autoReactEnabledRef.current) {
            const tDiag = getStrings(languageRef.current);
            setAutoReactStatus(`${tDiag.spottedPrefix} ${diagnosis.commonName}`);
          }
          onDiagnosisRef.current?.(diagnosis);
          return;
        }

        if (msg.type === "error" && typeof msg.message === "string") {
          setErrorMessage(msg.message);
          setConnectionStatus("error");
          setIsInspecting(false);
          return;
        }

        if (msg.type === "closed") {
          const reason = typeof msg.reason === "string" && msg.reason ? ` (${msg.reason})` : "";
          setConnectionStatus("idle");
          setIsInspecting(false);
          if (reason) {
            appendTranscript("system", `Live session closed${reason}.`, false);
          }
        }
      };

      ws.onerror = () => {
        setErrorMessage(
          "Could not reach the Gemini Live server relay. Verify the server is running and try again."
        );
        setConnectionStatus("error");
        setIsInspecting(false);
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          setConnectionStatus((prev) => (prev === "error" ? "error" : "idle"));
          setIsInspecting(false);
        }
      };
    },
    [
      appendTranscript,
      captureCurrentSnapshot,
      facingMode,
      modelMode,
      serverWsUrl,
      startCameraPreview,
      stopSession,
    ]
  );

  useEffect(() => {
    return () => {
      stopSession();
      stopVideoTracks();
    };
  }, [stopSession, stopVideoTracks]);

  const toggleLatestAction = useCallback((actionId: string) => {
    setLatestDiagnosis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        recommendedActions: prev.recommendedActions.map((a) =>
          a.id === actionId ? { ...a, completed: !a.completed } : a
        ),
      };
    });
  }, []);

  return {
    videoRef,
    photoImgRef,
    micAnalyserRef,
    getOutputAnalyser: () => playerRef.current?.getAnalyser() || null,
    connectionStatus,
    errorMessage,
    clearError: () => setErrorMessage(null),
    isAiSpeaking,
    isAiThinking,
    isInspecting,
    isMicMuted,
    toggleMicMute: () => setIsMicMuted((m) => !m),
    videoSource,
    facingMode,
    torchSupported,
    torchEnabled,
    cameraReady,
    cameraError,
    uploadedPhotoUrl,
    elapsedSeconds,
    latestDiagnosis,
    setLatestDiagnosis,
    toggleLatestAction,
    transcript,
    clearTranscript: () => setTranscript([]),
    autoReactStatus,
    startCameraPreview,
    startScreenShare,
    selectPhotoFeed,
    flipCamera,
    toggleTorch,
    startSession,
    stopSession,
    stopAiSpeech,
    sendTextCue,
    triggerManualInspect,
    captureCurrentSnapshot,
  };
}
