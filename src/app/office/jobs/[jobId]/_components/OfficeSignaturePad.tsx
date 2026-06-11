"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

const PEN_COLOR = "#0f172a";
const PEN_WIDTH = 2;

export type OfficeSignaturePadHandle = {
  clear: () => void;
  isEmpty: () => boolean;
  toPngBlob: () => Promise<Blob | null>;
};

type Props = {
  label: string;
  disabled?: boolean;
};

function setupCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported.");
  const rect = canvas.getBoundingClientRect();
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.strokeStyle = PEN_COLOR;
  ctx.lineWidth = PEN_WIDTH;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  return ctx;
}

export const OfficeSignaturePad = forwardRef<OfficeSignaturePadHandle, Props>(
  function OfficeSignaturePad({ label, disabled = false }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const drawingRef = useRef(false);
    const hasInkRef = useRef(false);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

    const syncContext = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        ctxRef.current = setupCanvas(canvas);
        ctxRef.current.fillStyle = "#ffffff";
        ctxRef.current.fillRect(
          0,
          0,
          canvas.getBoundingClientRect().width,
          canvas.getBoundingClientRect().height
        );
      } catch {
        ctxRef.current = null;
      }
    }, []);

    useEffect(() => {
      syncContext();
      const ro =
        typeof ResizeObserver !== "undefined" && canvasRef.current
          ? new ResizeObserver(() => {
              // Layout shift (e.g. handoff confirm hides pads off-screen) must not
              // wipe ink — hasInkRef alone is kept true but bitmap would be lost.
              if (hasInkRef.current) return;
              syncContext();
            })
          : null;
      if (ro && canvasRef.current) ro.observe(canvasRef.current);
      return () => ro?.disconnect();
    }, [syncContext]);

    const pos = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }, []);

    useImperativeHandle(ref, () => ({
      clear: () => {
        hasInkRef.current = false;
        syncContext();
      },
      isEmpty: () => !hasInkRef.current,
      toPngBlob: () =>
        new Promise((resolve) => {
          const canvas = canvasRef.current;
          if (!canvas) {
            resolve(null);
            return;
          }
          canvas.toBlob((blob) => resolve(blob), "image/png");
        }),
    }));

    function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const ctx = ctxRef.current;
      if (!ctx) syncContext();
      const c = ctxRef.current;
      if (!c) return;
      drawingRef.current = true;
      const { x, y } = pos(e);
      c.beginPath();
      c.moveTo(x, y);
    }

    function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
      if (disabled || !drawingRef.current) return;
      const c = ctxRef.current;
      if (!c) return;
      const { x, y } = pos(e);
      c.lineTo(x, y);
      c.stroke();
      hasInkRef.current = true;
    }

    function endStroke() {
      drawingRef.current = false;
    }

    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">{label}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              hasInkRef.current = false;
              syncContext();
            }}
            className="text-xs font-medium text-[#0070ba] hover:underline disabled:opacity-50"
          >
            Clear
          </button>
        </div>
        <canvas
          ref={canvasRef}
          className="h-40 w-full touch-none rounded-lg border-2 border-slate-300 bg-white"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerLeave={endStroke}
          aria-label={label}
        />
      </div>
    );
  }
);
