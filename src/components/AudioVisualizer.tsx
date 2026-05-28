/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  isActive: boolean;
  mode: 'playing' | 'recording' | 'idle';
  speed?: number;
}

export default function AudioVisualizer({ isActive, mode, speed = 1 }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameId = useRef<number | null>(null);
  const phaseRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle resizing
    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    // Colors & Settings based on mode
    const getColors = () => {
      if (mode === 'playing') {
        // Vibrant Indigo/Violet/Cyan frequencies
        return [
          { color: 'rgba(99, 102, 241, 0.7)', amplitude: 24, frequency: 0.015, speed: 0.08 * speed },
          { color: 'rgba(168, 85, 247, 0.5)', amplitude: 18, frequency: 0.025, speed: -0.06 * speed },
          { color: 'rgba(6, 182, 212, 0.3)', amplitude: 12, frequency: 0.04, speed: 0.1 * speed },
        ];
      } else if (mode === 'recording') {
        // Emerald/Teal radar-like waves
        return [
          { color: 'rgba(16, 185, 129, 0.7)', amplitude: 22, frequency: 0.02, speed: 0.09 },
          { color: 'rgba(20, 184, 166, 0.5)', amplitude: 15, frequency: 0.035, speed: -0.07 },
          { color: 'rgba(52, 211, 153, 0.3)', amplitude: 10, frequency: 0.05, speed: 0.12 },
        ];
      } else {
        // Idle - quiet steady breathing flatlines
        return [
          { color: 'rgba(156, 163, 175, 0.25)', amplitude: 2, frequency: 0.01, speed: 0.01 },
          { color: 'rgba(209, 213, 219, 0.15)', amplitude: 1, frequency: 0.02, speed: -0.01 },
        ];
      }
    };

    const draw = () => {
      const width = canvas.width / window.devicePixelRatio;
      const height = canvas.height / window.devicePixelRatio;
      
      ctx.clearRect(0, 0, width, height);

      const waves = getColors();

      // Render multiple layers of fluid sine waves
      waves.forEach((wave) => {
        ctx.beginPath();
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = mode !== 'idle' ? 2 : 1.5;
        ctx.lineCap = 'round';

        for (let x = 0; x < width; x++) {
          // Flatten wave near left and right edges for clean fade
          const edgeLimiter = Math.sin((x / width) * Math.PI);
          
          // Compute complex wave equation
          const y =
            height / 2 +
            Math.sin(x * wave.frequency + phaseRef.current * wave.speed) *
              wave.amplitude *
              edgeLimiter *
              (isActive ? 1.0 : 0.05); // dampen almost fully block inactive non-idle values

          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      });

      // Update Phase animation
      phaseRef.current += 0.5;
      animationFrameId.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      resizeObserver.disconnect();
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, [isActive, mode, speed]);

  return (
    <div className="relative w-full h-24 overflow-hidden rounded-xl bg-slate-950/80 border border-slate-800/80 p-1 flex items-center justify-center">
      <canvas
        id="sound-wave-canvas"
        ref={canvasRef}
        className="w-full h-full block"
      />
      {mode === 'recording' && isActive && (
        <span className="absolute top-2 right-3 flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
      )}
    </div>
  );
}
