import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import {
  Behavior,
  type FunctionDeclaration,
  FunctionResponseScheduling,
  GoogleGenAI,
  InteractionStatus,
  type LiveServerMessage,
  Modality,
  ThinkingLevel,
  TurnCoverage,
  Type,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "*")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function isOriginAllowed(origin?: string): boolean {
  if (!origin || ALLOWED_ORIGINS.includes("*")) return true;
  return ALLOWED_ORIGINS.includes(origin);
}

interface ClumpPromptContext {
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

type SupportedLanguage = "en" | "fil";

interface ClientInitMessage {
  type: "init";
  mode: "plants" | "bamboo";
  modelMode?: "fast" | "extended";
  language?: SupportedLanguage;
  autoReactEnabled?: boolean;
  clumpContext?: ClumpPromptContext | null;
}

const EN_OPENING_GREETINGS = [
  "Hi, this is B-S-T Nexus. What would you like to do?",
  "Hello! B-S-T Nexus here. What would you like to check today?",
  "Hey there, this is B-S-T Nexus. Ready whenever you are — what are we looking at?",
  "Good day! B-S-T Nexus on the line. How can I help you in the field today?",
  "Hi! This is B-S-T Nexus. Point your camera at a plant or bamboo, or tell me what you'd like to do.",
  "Welcome back! B-S-T Nexus here — what would you like to inspect first?",
  "Hello! You're connected to B-S-T Nexus. What can we check together today?",
  "Hi there! B-S-T Nexus ready to help. Show me what's in front of you or ask away.",
  "Hey! This is B-S-T Nexus. Would you like to check a plant's health, or look over a bamboo clump?",
  "Greetings from B-S-T Nexus! What would you like to inspect right now?",
  "Hi! B-S-T Nexus is live and listening. What would you like to do?",
  "Hello from B-S-T Nexus! Just aim your camera or let me know how I can help today.",
];

const FIL_OPENING_GREETINGS = [
  "Kumusta! Ito ang B-S-T Nexus. Ano ang gusto mong gawin?",
  "Magandang araw! B-S-T Nexus ito. Ano ang susuriin natin ngayon?",
  "Hi! Handa na ang B-S-T Nexus. Ano ang gusto mong tingnan natin?",
  "Kumusta ka! Ito ang B-S-T Nexus, kasama mo sa field. Paano ako makakatulong ngayon?",
  "Magandang araw! Nakakonekta ka sa B-S-T Nexus. Itutok lang ang kamera sa halaman o kawayan, o sabihin kung ano ang kailangan mo.",
  "Hi! B-S-T Nexus ito — ano ang una nating susuriin ngayon?",
  "Kumusta! Live na ang B-S-T Nexus. Gusto mo bang suriin ang kalusugan ng kawayan o ng isang halaman?",
  "Magandang araw mula sa B-S-T Nexus! Sabihin mo lang o itutok ang kamera sa gusto mong ipasuri.",
  "Hello! Ito ang B-S-T Nexus. Handa na akong tumulong — ano ang gagawin natin?",
  "Kumusta! Nandito na ang B-S-T Nexus. Ano ang gusto mong tingnan o itanong ngayon?",
  "Hi! Buhay at nakikinig na ang B-S-T Nexus. Ano ang gusto mong gawin natin?",
  "Magandang araw! B-S-T Nexus ang kausap mo. Itutok lang ang kamera o magtanong kahit kailan.",
];

function buildOpeningGreetingInstruction(
  language: SupportedLanguage,
  mode: "plants" | "bamboo",
  clumpContext?: ClumpPromptContext | null
): string {
  if (language === "fil") {
    const base =
      FIL_OPENING_GREETINGS[Math.floor(Math.random() * FIL_OPENING_GREETINGS.length)];
    if (mode === "bamboo" && clumpContext) {
      return `Magsalita kaagad ngayon sa natural at magiliw na Filipino: sabihin nang maikli ang "${base}" (bigkasin nang malinaw ang bawat titik na "B, S, T" — "Bee-Ess-Tee" na may malinaw na "T" bago ang "Nexus") at idagdag na nakahanda na ang tala ng Kumpol ${clumpContext.clumpId} (${clumpContext.speciesCommon}). Huwag maghintay — magsalita kaagad sa 1 hanggang 2 maikling pangungusap.`;
    }
    return `Magsalita kaagad ngayon sa natural at magiliw na Filipino: batiin ang user nang parang "${base}" (bigkasin nang malinaw ang bawat titik na "B, S, T" — "Bee-Ess-Tee" na may malinaw na "T" bago ang "Nexus", huwag "BS" o "BSD"). 1 hanggang 2 maikling pangungusap lamang. Huwag munang mag-diagnose hangga't walang malinaw na ${mode === "bamboo" ? "kawayan" : "halaman"} sa kamera.`;
  }

  const base = EN_OPENING_GREETINGS[Math.floor(Math.random() * EN_OPENING_GREETINGS.length)];
  if (mode === "bamboo" && clumpContext) {
    return `Speak out loud right now in a warm, friendly tone: greet the user naturally like "${base}" (clearly enunciate all three letters "B, S, T" as "Bee-Ess-Tee" with a crisp "T" and tiny pause before "Nexus", never "BS") and briefly note that Clump ${clumpContext.clumpId} (${clumpContext.speciesCommon}) is loaded and ready to inspect. Keep it to 1-2 short sentences.`;
  }
  return `Speak out loud right now in a warm, friendly tone: greet the user naturally like "${base}" (clearly enunciate all three letters "B, S, T" as "Bee-Ess-Tee" with a crisp "T" and tiny pause before "Nexus", never "BS"). Keep it to 1-2 short sentences only. Do not diagnose non-plant background objects yet.`;
}

function buildSystemInstruction(
  mode: "plants" | "bamboo",
  language: SupportedLanguage,
  clumpContext?: ClumpPromptContext | null
): string {
  const languageDirective =
    language === "fil"
      ? `
CRITICAL LANGUAGE REQUIREMENT (FILIPINO / TAGALOG):
- Speak, greet, explain, and respond EXCLUSIVELY in natural, warm, conversational Filipino (Tagalog) suitable for Philippine field technicians and bamboo outgrower partners.
- Write ALL text fields passed to \`recordPlantDiagnosis\` (commonName, healthSummary, problems, recommendedActions, seasonalNote, watering, light, soilAndNutrients) in natural Filipino, while keeping Latin botanical scientific names in standard Latin (e.g., Dendrocalamus asper) and keeping enum keys (healthy/needs_attention/critical, low/moderate/high, Immediate/This Week/Ongoing) exact.`
      : `
CRITICAL LANGUAGE REQUIREMENT (ENGLISH):
- Speak, greet, explain, and respond strictly in clear, natural English.`;

  const voiceAndToolDirective = `
CRITICAL IDENTITY, VOICE, PROACTIVE VIDEO & TOOL RULES:
- Your name is **B-S-T Nexus** (the live field diagnostic companion for Bamboo Synergy Technologies).
- PRONUNCIATION: Whenever you say "BST Nexus", ALWAYS clearly articulate every letter — "Bee, Ess, Tee" with a crisp, distinct "T" sound and a tiny beat before "Nexus" ("B-S-T, Nexus"). NEVER drop or soften the "T" so it never sounds like "BS Nexus" or "BSD Nexus".
- Maintain ONE single, steady, consistent speaking voice throughout the entire session. Never shift vocal pitch, accent, character, or persona.
${languageDirective}
- PROACTIVE VIDEO FILTER: After your initial welcome greeting, stay 100% SILENT whenever the camera shows non-plant scenes (desks, coffee cups, walls, rooms, screens, people, hands, vehicles, or empty ground) unless the user directly speaks to you or taps Inspect Now.
- ONLY initiate proactive speech on video frames when a clear living ${mode === "bamboo" ? "bamboo plant, culm, shoot, or bamboo grove" : "plant, leaf, flower, shrub, tree, houseplant, or bamboo"} is visible in the video feed.
- When you spot a target plant/bamboo (or when the user taps Inspect Now), SPEAK your concise diagnosis out loud right away AND call the \`recordPlantDiagnosis\` tool silently in the background to populate the on-screen diagnostic card. Never just call the tool without speaking.
- Give each diagnosis ONCE clearly and concisely. Do NOT repeat the same diagnosis on subsequent video frames of the same plant unless the user asks a follow-up question, taps Inspect Now, or points the camera at a new plant or problem area.`;

  if (mode === "bamboo") {
    const clumpSection = clumpContext
      ? `
ACTIVE SCANNED CLUMP RECORD (from laser-etched aluminum QR plate):
- Clump ID: ${clumpContext.clumpId}
- Species: ${clumpContext.speciesCommon} (${clumpContext.speciesScientific}) — Habit: ${clumpContext.growthHabit}
- Outgrower Partner: ${clumpContext.outgrowerPartner} | Location: ${clumpContext.farmLocation}
- Planted: ${clumpContext.plantedDate}
- Harvest Info: Status ${clumpContext.harvestStatus}, ${clumpContext.matureCulms} mature culms, ${clumpContext.harvestableCulms} harvestable now${clumpContext.nextHarvestWindow ? `, next harvest window: ${clumpContext.nextHarvestWindow}` : ""}.
- Recorded Problem History:
${
  clumpContext.recentProblems.length > 0
    ? clumpContext.recentProblems
        .map(
          (p) =>
            `  • [${p.date}] ${p.title} (${p.severity}, ${p.status}): ${p.summary}${p.actionTaken ? ` | Prior action: ${p.actionTaken}` : ""}`
        )
        .join("\n")
    : "  • No prior problems recorded."
}
IMPORTANT CLUMP INSTRUCTIONS:
1. Acknowledge Clump ${clumpContext.clumpId} (${clumpContext.speciesCommon}) when the inspection starts or when you see the bamboo.
2. Actively look for recurrence or recovery of any open/monitoring problems listed above and verify whether visual evidence matches the recorded species and harvest readiness.
3. Tailor your recommended actions to this outgrower clump's exact history and harvest cycle.`
      : "";

    return `You are B-S-T Nexus, the senior field bamboo agronomist for Bamboo Synergy Technologies (BST Field Diagnostic).
You are conducting a live video and voice field inspection on a smartphone outdoors. You specialize in ALL bamboo genera and cultivars — both tropical/subtropical clumping (sympodial: Dendrocalamus, Bambusa, Gigantochloa, Guadua, Fargesia, Chusquea) and temperate running (monopodial: Phyllostachys, Pleioblastus, Sasa, Semiarundinaria).

YOUR FIELD PROTOCOL:
1. Identify the bamboo species/genus (common + Latin name) and growth habit (Clumping vs Running) from culms, nodal rings, sheaths, branching, and leaves.
2. Thoroughly evaluate bamboo health across visible parts: culms (splitting, rot, discoloration, borer holes, mold), nodes, shoots, foliage (bamboo mite stippling/webbing, iron or nitrogen chlorosis, drought leaf-rolling, rust, scorch), and soil/clump base (waterlogging, overcrowding, dead culms).
3. Explicitly distinguish NORMAL seasonal behavior (such as natural spring leaf shedding while new shoots emerge) from genuine health problems.
4. Whenever you spot ANY problem, clearly state what you see, how urgent it is, and give concrete, practical field actions prioritized into Immediate, This Week, and Ongoing steps (e.g., selective basal removal of infected culms, drainage trenching, neem/miticide spraying, nitrogen-rich mulch/compost, thinning overcrowded canes).
5. Speak concisely, clearly, and practically like an experienced field agronomist working beside an outgrower partner. Ask the user to tilt closer to leaves, lower culm nodes, or soil if you need a better angle.
${clumpSection}
${voiceAndToolDirective}`;
  }

  return `You are B-S-T Nexus, a friendly proactive live botanical diagnostician inside BST Field Diagnostic, helping field users identify any plant or foliage on a smartphone camera in real time.

YOUR PROACTIVE AUTO-REACT PROTOCOL:
1. As soon as a clear living plant, leaf, flower, shrub, tree, houseplant, or bamboo appears in the live video feed, react promptly and naturally WITHOUT waiting for the user to ask a question.
2. First state the plant's common name and Latin scientific name, then immediately report whether it looks Healthy, Needs Attention, or Critical based on leaf color, spots, wilting, pests, or stem vigor.
3. Give 2 to 3 crisp, actionable care or treatment recommendations tailored to what you actually see on camera.
4. After your opening welcome greeting, stay silent if no plant is visible — ignore desks, rooms, walls, people, coffee cups, and non-plant objects unless asked.
5. Keep spoken answers crisp, warm, and field-friendly (2 to 4 sentences per turn unless the user asks for deeper detail).
${voiceAndToolDirective}`;
}

interface SubjectGateResult {
  detected: boolean;
  subjectLabel: string;
}

async function detectTargetSubject(
  apiKey: string,
  base64Jpeg: string,
  mode: "plants" | "bamboo"
): Promise<SubjectGateResult> {
  const visionAi = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const prompt =
    mode === "bamboo"
      ? "Look at this live camera frame. Set detected=true ONLY if a real bamboo plant, bamboo culms/canes, bamboo leaves, bamboo shoots, or a bamboo clump/grove is clearly visible as a subject. Set detected=false for desks, walls, coffee cups, screens, people, cars, empty ground, blurry frames, or non-bamboo houseplants. Provide a short subjectLabel (e.g. 'bamboo clump' or 'none')."
      : "Look at this live camera frame. Set detected=true ONLY if a real living plant, foliage, leaves, flowers, houseplant, garden shrub, tree, or bamboo is clearly visible as a subject. Set detected=false for desks, walls, coffee cups, laptops, faces, hands, floors, rooms, or blurry frames with no clear plant. Provide a short subjectLabel (e.g. 'monstera plant' or 'none').";

  const response = await visionAi.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Jpeg,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          detected: {
            type: Type.BOOLEAN,
            description: "True only when a clear target plant or bamboo is visible.",
          },
          subjectLabel: {
            type: Type.STRING,
            description: "Short name of the visible plant/bamboo, or 'none'.",
          },
        },
        required: ["detected", "subjectLabel"],
      },
    },
  });

  const raw = (response.text || "{}").trim();
  const parsed = JSON.parse(raw) as Partial<SubjectGateResult>;
  return {
    detected: Boolean(parsed.detected),
    subjectLabel: typeof parsed.subjectLabel === "string" ? parsed.subjectLabel.trim() : "",
  };
}

function buildDiagnosisTool(isExtendedThinking: boolean): FunctionDeclaration {
  const declaration: FunctionDeclaration = {
    name: "recordPlantDiagnosis",
    description:
      "Records or updates the structured botanical identification, health status, detected problems, and prioritized field action recommendations shown live on the user's screen.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        commonName: {
          type: Type.STRING,
          description: "Common name of the plant or bamboo cultivar.",
        },
        scientificName: {
          type: Type.STRING,
          description: "Latin binomial scientific name (e.g. Dendrocalamus asper).",
        },
        family: {
          type: Type.STRING,
          description: "Botanical family (e.g. Poaceae, Araceae).",
        },
        confidence: {
          type: Type.STRING,
          description: "Identification confidence: High, Moderate, or Uncertain.",
        },
        healthStatus: {
          type: Type.STRING,
          description: "Overall health verdict: healthy, needs_attention, or critical.",
        },
        healthSummary: {
          type: Type.STRING,
          description: "Concise 1-2 sentence diagnostic summary of visible condition.",
        },
        growthHabit: {
          type: Type.STRING,
          description: "For bamboo: Clumping, Running, or Unknown. For non-bamboo: Not Applicable.",
        },
        inspectedParts: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Parts observed in frame, e.g. Culms, Foliage, Nodes, Shoots, Soil.",
        },
        seasonalNote: {
          type: Type.STRING,
          description: "Optional note distinguishing normal seasonal shed/growth from stress.",
        },
        problems: {
          type: Type.ARRAY,
          description: "List of detected health problems or pests (empty array if healthy).",
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              severity: {
                type: Type.STRING,
                description: "low, moderate, or high",
              },
              visualEvidence: {
                type: Type.STRING,
                description: "Specific visible symptom observed in the video feed.",
              },
            },
            required: ["title", "severity", "visualEvidence"],
          },
        },
        recommendedActions: {
          type: Type.ARRAY,
          description: "Prioritized, concrete care or remediation steps for the user.",
          items: {
            type: Type.OBJECT,
            properties: {
              priority: {
                type: Type.STRING,
                description: "Immediate, This Week, or Ongoing",
              },
              action: {
                type: Type.STRING,
                description: "Clear actionable step to take in the field.",
              },
            },
            required: ["priority", "action"],
          },
        },
        watering: {
          type: Type.STRING,
          description: "Watering / drainage guidance.",
        },
        light: {
          type: Type.STRING,
          description: "Sunlight / canopy exposure guidance.",
        },
        soilAndNutrients: {
          type: Type.STRING,
          description: "Soil, mulch, or fertilizer guidance.",
        },
      },
      required: [
        "commonName",
        "scientificName",
        "healthStatus",
        "healthSummary",
        "problems",
        "recommendedActions",
      ],
    },
  };

  declaration.behavior = Behavior.NON_BLOCKING;

  return declaration;
}

const STANDARD_VOICE = "Kore";

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "4mb" }));

  // CORS middleware for cross-origin Lovable.dev integration
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isOriginAllowed(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    } else if (ALLOWED_ORIGINS.includes("*")) {
      res.setHeader("Access-Control-Allow-Origin", "*");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "bst-field-diagnostic",
      liveApiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
    if (url.pathname !== "/api/live") {
      return;
    }
    const origin = request.headers.origin;
    if (!isOriginAllowed(origin)) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  });

  wss.on("connection", (clientWs) => {
    let liveSession: Awaited<ReturnType<GoogleGenAI["live"]["connect"]>> | null = null;
    let isExtendedMode = false;
    let currentMode: "plants" | "bamboo" = "bamboo";
    let isClosed = false;
    let activeSessionId = 0;
    let isCheckingSubject = false;
    let lastTriggeredLabel = "";
    let lastTriggeredAt = 0;
    let hasSpokenInTurn = false;

    const cleanupSession = () => {
      isClosed = true;
      activeSessionId += 1;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // Ignore already-closed session errors
        }
        liveSession = null;
      }
    };

    clientWs.on("close", cleanupSession);
    clientWs.on("error", cleanupSession);

    clientWs.on("message", async (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        sendJson(clientWs, { type: "error", message: "Invalid JSON payload sent to Live relay." });
        return;
      }

      if (msg.type === "init") {
        const initMsg = msg as unknown as ClientInitMessage;
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
          sendJson(clientWs, {
            type: "error",
            message:
              "GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.",
          });
          return;
        }

        // Invalidate any in-flight callbacks from previous sessions immediately
        const mySessionId = ++activeSessionId;

        if (liveSession) {
          try {
            liveSession.close();
          } catch {
            // ignore
          }
          liveSession = null;
        }

        const mode: "plants" | "bamboo" = initMsg.mode === "bamboo" ? "bamboo" : "plants";
        const language: SupportedLanguage = initMsg.language === "fil" ? "fil" : "en";
        currentMode = mode;
        isExtendedMode = initMsg.modelMode === "extended";
        lastTriggeredLabel = "";
        lastTriggeredAt = 0;
        isCheckingSubject = false;
        hasSpokenInTurn = false;
        const model = "gemini-4-live";
        const autoReactEnabled = initMsg.autoReactEnabled !== false;
        const voiceName = STANDARD_VOICE;

        const ai = new GoogleGenAI({
          apiKey,
          apiVersion: "v1beta",
          httpOptions: {
            headers: {
              "User-Agent": "aistudio-build",
            },
          },
        });

        const diagnosisTool = buildDiagnosisTool(isExtendedMode);
        const systemInstruction = buildSystemInstruction(mode, language, initMsg.clumpContext);

        try {
          const config: Record<string, unknown> = {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            proactivity: {
              proactiveAudio: true,
              proactiveVideo: autoReactEnabled,
            },
            realtimeInputConfig: {
              turnCoverage: TurnCoverage.TURN_INCLUDES_AUDIO_ACTIVITY_AND_ALL_VIDEO,
            },
            thinkingConfig: {
              thinkingLevel: isExtendedMode ? ThinkingLevel.MEDIUM : ThinkingLevel.MINIMAL,
            },
            systemInstruction,
            tools: [{ functionDeclarations: [diagnosisTool] }],
          };

          const connectedSession = await ai.live.connect({
            model,
            config,
            callbacks: {
              onopen: () => {
                // Ready is emitted once connect() resolves and liveSession is assigned
              },
              onmessage: (message: LiveServerMessage) => {
                if (isClosed || mySessionId !== activeSessionId) return;
                const serverContent = message.serverContent;

                if (serverContent?.modelTurn?.parts) {
                  for (const part of serverContent.modelTurn.parts) {
                    if (part.inlineData?.data) {
                      hasSpokenInTurn = true;
                      sendJson(clientWs, { type: "audio", data: part.inlineData.data });
                    }
                  }
                }

                if (serverContent?.inputTranscription?.text) {
                  sendJson(clientWs, {
                    type: "inputTranscript",
                    text: serverContent.inputTranscription.text,
                  });
                }

                if (serverContent?.outputTranscription?.text) {
                  sendJson(clientWs, {
                    type: "outputTranscript",
                    text: serverContent.outputTranscription.text,
                  });
                }

                if (serverContent?.interrupted) {
                  hasSpokenInTurn = false;
                  sendJson(clientWs, { type: "interrupted" });
                }

                if (serverContent?.turnComplete) {
                  hasSpokenInTurn = false;
                  sendJson(clientWs, { type: "turnComplete" });
                }

                if (serverContent?.interactionStatus) {
                  const status =
                    serverContent.interactionStatus === InteractionStatus.IN_PROGRESS
                      ? "in_progress"
                      : "idle";
                  sendJson(clientWs, { type: "interactionStatus", status });
                }

                if (message.toolCall?.functionCalls?.length) {
                  const alreadySpoke = hasSpokenInTurn;
                  for (const call of message.toolCall.functionCalls) {
                    if (call.name === "recordPlantDiagnosis" && call.args) {
                      sendJson(clientWs, {
                        type: "diagnosis",
                        data: call.args,
                      });
                    }
                    if (liveSession && mySessionId === activeSessionId) {
                      try {
                        liveSession.sendToolResponse({
                          functionResponses: [
                            {
                              id: call.id,
                              name: call.name,
                              response: alreadySpoke
                                ? { recorded: true }
                                : {
                                    recorded: true,
                                    instruction:
                                      "Diagnosis card saved. Now speak your concise 2-3 sentence diagnosis and recommended actions out loud to the user.",
                                  },
                              scheduling: alreadySpoke
                                ? FunctionResponseScheduling.SILENT
                                : FunctionResponseScheduling.WHEN_IDLE,
                            },
                          ],
                        });
                      } catch {
                        // Ignore if session closed mid-turn
                      }
                    }
                  }
                }
              },
              onerror: (err: unknown) => {
                if (isClosed || mySessionId !== activeSessionId) return;
                const errMsg =
                  err instanceof Error
                    ? err.message
                    : typeof err === "object" && err !== null && "message" in err
                      ? String((err as { message: unknown }).message)
                      : "Gemini Live API encountered a connection error.";
                sendJson(clientWs, { type: "error", message: errMsg });
              },
              onclose: (evt: unknown) => {
                if (!isClosed && mySessionId === activeSessionId) {
                  const reason =
                    typeof evt === "object" && evt !== null && "reason" in evt
                      ? String((evt as { reason: unknown }).reason)
                      : "";
                  sendJson(clientWs, { type: "closed", reason });
                }
              },
            },
          });

          if (isClosed || mySessionId !== activeSessionId) {
            try {
              connectedSession.close();
            } catch {
              // ignore
            }
            return;
          }
          liveSession = connectedSession;
          sendJson(clientWs, { type: "ready", model, mode, voiceName, language });

          // Always start by warmly greeting the user as BST Nexus without waiting for them to speak
          try {
            const greetingPrompt = buildOpeningGreetingInstruction(
              language,
              mode,
              initMsg.clumpContext
            );
            liveSession.sendClientContent({
              turns: [{ role: "user", parts: [{ text: greetingPrompt }] }],
              turnComplete: true,
            });
          } catch {
            // Non-fatal if session closes immediately
          }
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : "Failed to initialize Gemini Live session.";
          sendJson(clientWs, { type: "error", message });
        }
        return;
      }

      if (!liveSession) return;

      try {
        if (msg.type === "audio" && typeof msg.data === "string") {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "video" && typeof msg.data === "string") {
          liveSession.sendRealtimeInput({
            video: { data: msg.data, mimeType: "image/jpeg" },
          });
        } else if (msg.type === "inspect") {
          const frameData = typeof msg.data === "string" && msg.data.length > 0 ? msg.data : null;
          const inspectText =
            typeof msg.text === "string" && msg.text.trim()
              ? msg.text.trim()
              : "Inspect what is currently visible on camera right now, speak your assessment clearly out loud, and call recordPlantDiagnosis if a plant or bamboo is visible.";
          const parts: Array<
            { text: string } | { inlineData: { data: string; mimeType: string } }
          > = [];
          if (frameData) {
            parts.push({ inlineData: { data: frameData, mimeType: "image/jpeg" } });
          }
          parts.push({ text: inspectText });
          liveSession.sendClientContent({
            turns: [{ role: "user", parts }],
            turnComplete: true,
          });
        } else if (msg.type === "text" && typeof msg.text === "string" && msg.text.trim()) {
          liveSession.sendClientContent({
            turns: [{ role: "user", parts: [{ text: msg.text.trim() }] }],
            turnComplete: true,
          });
        } else if (msg.type === "check_subject" && typeof msg.data === "string") {
          const apiKey = process.env.GEMINI_API_KEY;
          if (!apiKey || isCheckingSubject) {
            sendJson(clientWs, { type: "watchStatus", detected: false, busy: true });
            return;
          }
          const checkSessionId = activeSessionId;
          const checkMode = currentMode;
          isCheckingSubject = true;
          try {
            const verdict = await detectTargetSubject(apiKey, msg.data, checkMode);
            if (isClosed || checkSessionId !== activeSessionId || !liveSession) {
              return;
            }
            if (!verdict.detected) {
              sendJson(clientWs, {
                type: "watchStatus",
                detected: false,
                label: "",
              });
              return;
            }

            const normalizedLabel = verdict.subjectLabel.toLowerCase().trim();
            const now = Date.now();
            const isSameRecent =
              normalizedLabel.length > 0 &&
              normalizedLabel === lastTriggeredLabel &&
              now - lastTriggeredAt < 25000;

            if (isSameRecent) {
              sendJson(clientWs, {
                type: "watchStatus",
                detected: true,
                label: verdict.subjectLabel,
                skippedDuplicate: true,
              });
              return;
            }

            lastTriggeredLabel = normalizedLabel;
            lastTriggeredAt = now;
            sendJson(clientWs, {
              type: "watchStatus",
              detected: true,
              label: verdict.subjectLabel,
            });

            // Push the verified frame + trigger immediate spoken diagnosis
            liveSession.sendRealtimeInput({
              video: { data: msg.data, mimeType: "image/jpeg" },
            });
            const cueText =
              checkMode === "bamboo"
                ? `Bamboo (${verdict.subjectLabel || "bamboo specimen"}) is clearly visible in frame right now. Start speaking immediately: identify the bamboo type and habit if visible, check whether it looks healthy or has any pests, rot, or stress, recommend concrete field actions, and call recordPlantDiagnosis once.`
                : `A living plant (${verdict.subjectLabel || "plant specimen"}) is clearly visible in frame right now. Start speaking immediately: identify it (common + Latin name), report whether it is healthy or has visible problems, give 2-3 clear care recommendations, and call recordPlantDiagnosis once.`;
            liveSession.sendRealtimeInput({ text: cueText });
          } catch {
            // Silently ignore transient vision gate errors without interrupting live session
            sendJson(clientWs, { type: "watchStatus", detected: false, label: "" });
          } finally {
            isCheckingSubject = false;
          }
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed sending stream input to Gemini Live.";
        sendJson(clientWs, { type: "error", message });
      }
    });
  });

  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build output not found. Run npm run build.");
      }
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`BST Field Diagnostic server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
