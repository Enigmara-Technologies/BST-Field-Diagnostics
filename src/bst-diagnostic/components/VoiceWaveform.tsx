import React, { useEffect, useRef } from "react";

interface VoiceWaveformProps {
  micAnalyser: AnalyserNode | null;
  outputAnalyser: AnalyserNode | null;
  active: boolean;
  isAiSpeaking: boolean;
}

/**
 * Real-time lightweight canvas voice waveform driven by live Web Audio AnalyserNodes
 * (reflects real microphone and Gemini Live audio output levels).
 */
export const VoiceWaveform: React.FC<VoiceWaveformProps> = ({
  micAnalyser,
  outputAnalyser,
  active,
  isAiSpeaking,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const barCount = 20;
    const dataBuf = new Uint8Array(128);

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const sourceAnalyser = isAiSpeaking ? outputAnalyser : micAnalyser;
      let levels: number[] = new Array(barCount).fill(0.1);

      if (active && sourceAnalyser) {
        sourceAnalyser.getByteFrequencyData(dataBuf);
        const step = Math.max(1, Math.floor(dataBuf.length / barCount));
        levels = Array.from({ length: barCount }, (_, i) => {
          const v = dataBuf[Math.min(dataBuf.length - 1, i * step)] / 255;
          return Math.max(0.12, Math.min(1, v * 1.35));
        });
      }

      const gap = 3;
      const barWidth = (width - gap * (barCount - 1)) / barCount;
      ctx.fillStyle = isAiSpeaking ? "#5EEAD4" : active ? "#86EFAC" : "rgba(255,255,255,0.28)";

      for (let i = 0; i < barCount; i++) {
        const barHeight = Math.max(3, levels[i] * (height - 4));
        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      if (active) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, isAiSpeaking, micAnalyser, outputAnalyser]);

  return (
    <canvas
      ref={canvasRef}
      width={116}
      height={24}
      className="h-6 w-[116px] shrink-0"
      aria-hidden="true"
    />
  );
};
