"use client";

import { useEffect, useRef, useState } from "react";

export interface ImageAdjustResult {
  url: string;
  fileName: string;
  alt: string;
  width: number;
  height: number;
}

export interface ImageAdjustModalProps {
  open: boolean;
  sourceUrl: string;
  fileName: string;
  initialAlt?: string;
  onCancel: () => void;
  onApply: (result: ImageAdjustResult) => void;
}

const OUTPUT_WIDTH = 960;
const OUTPUT_HEIGHT = 1200; // Locked 4:5 portrait aspect ratio

export function ImageAdjustModal({
  open,
  sourceUrl,
  fileName,
  initialAlt = "",
  onCancel,
  onApply,
}: ImageAdjustModalProps) {
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [fitMode, setFitMode] = useState<"cover" | "contain">("cover");
  const [fillBg, setFillBg] = useState<"ivory" | "white">("ivory");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [altText, setAltText] = useState(
    initialAlt || fileName.replace(/\.[^.]+$/, "")
  );
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const draggingRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const resetAll = () => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setRotationDeg(0);
    setFlipX(false);
    setFitMode("cover");
    setFillBg("ivory");
    setBrightness(100);
    setContrast(100);
  };

  useEffect(() => {
    if (!open || !sourceUrl) return;
    let active = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!active) return;
      imageRef.current = img;
      setErrorMsg(null);
      drawToCanvas(img, canvasRef.current, {
        zoom,
        panX,
        panY,
        rotationDeg,
        flipX,
        fitMode,
        fillBg,
        brightness,
        contrast,
      });
    };
    img.onerror = () => {
      if (active) setErrorMsg("Unable to decode image for 4:5 adjustment.");
    };
    img.src = sourceUrl;
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceUrl]);

  useEffect(() => {
    if (!open || !imageRef.current) return;
    drawToCanvas(imageRef.current, canvasRef.current, {
      zoom,
      panX,
      panY,
      rotationDeg,
      flipX,
      fitMode,
      fillBg,
      brightness,
      contrast,
    });
  }, [
    brightness,
    contrast,
    fillBg,
    fitMode,
    flipX,
    open,
    panX,
    panY,
    rotationDeg,
    zoom,
  ]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onCancel, open]);

  useEffect(() => {
    if (!open) return;
    const stage = stageRef.current;
    if (!stage) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) =>
        Math.min(3, Math.max(1, Number((z - e.deltaY * 0.001).toFixed(2))))
      );
    };
    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      stage.removeEventListener("wheel", handleWheel);
    };
  }, [open]);

  if (!open) return null;

  const handleSave = () => {
    const img = imageRef.current;
    if (!img) {
      setErrorMsg("Image is still loading.");
      return;
    }
    setExporting(true);
    try {
      const offscreen = document.createElement("canvas");
      offscreen.width = OUTPUT_WIDTH;
      offscreen.height = OUTPUT_HEIGHT;
      drawToCanvas(img, offscreen, {
        zoom,
        panX,
        panY,
        rotationDeg,
        flipX,
        fitMode,
        fillBg,
        brightness,
        contrast,
      });
      let dataUrl = offscreen.toDataURL("image/webp", 0.85);
      if (!dataUrl.startsWith("data:image/webp")) {
        dataUrl = offscreen.toDataURL("image/jpeg", 0.85);
      }
      onApply({
        url: dataUrl,
        fileName: fileName.replace(/\.[^.]+$/, ".webp"),
        alt: altText.trim() || fileName.replace(/\.[^.]+$/, ""),
        width: OUTPUT_WIDTH,
        height: OUTPUT_HEIGHT,
      });
    } catch {
      setErrorMsg("Failed to export adjusted image.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-adjust-title"
      data-testid="image-adjust-modal"
      className="fixed inset-0 z-70 flex items-center justify-center bg-brand-anchor/60 p-3 backdrop-blur-xs sm:p-6"
    >
      <div className="flex max-h-screen w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border-hairline bg-surface-elevated shadow-modal">
        <div className="flex items-center justify-between gap-3 border-b border-border-hairline px-5 py-4">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
              4:5 Studio Cropper
            </p>
            <h2
              id="image-adjust-title"
              className="font-display text-xl font-semibold text-ink-heading sm:text-2xl"
            >
              Adjust &amp; Reframe Product Photo
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close adjuster"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-hairline text-ink-heading hover:bg-surface-card"
          >
            ✕
          </button>
        </div>

        <div className="grid flex-1 gap-6 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Interactive 4:5 Canvas Stage */}
          <div className="flex flex-col items-center gap-3 lg:col-span-6">
            <div
              ref={stageRef}
              onPointerDown={(e) => {
                draggingRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: panX,
                  origY: panY,
                };
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                const dx = e.clientX - draggingRef.current.startX;
                const dy = e.clientY - draggingRef.current.startY;
                setPanX(draggingRef.current.origX + dx * 2);
                setPanY(draggingRef.current.origY + dy * 2);
              }}
              onPointerUp={() => {
                draggingRef.current = null;
              }}
              onPointerLeave={() => {
                draggingRef.current = null;
              }}
              className="relative aspect-4/5 w-full max-w-xs cursor-grab overflow-hidden rounded-2xl border border-border-input bg-canvas active:cursor-grabbing"
            >
              <canvas
                ref={canvasRef}
                width={OUTPUT_WIDTH}
                height={OUTPUT_HEIGHT}
                className="h-full w-full object-cover"
              />
              {/* Rule-of-thirds overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
              >
                <div className="border-r border-b border-surface-elevated/45" />
                <div className="border-r border-b border-surface-elevated/45" />
                <div className="border-b border-surface-elevated/45" />
                <div className="border-r border-b border-surface-elevated/45" />
                <div className="border-r border-b border-surface-elevated/45" />
                <div className="border-b border-surface-elevated/45" />
                <div className="border-r border-surface-elevated/45" />
                <div className="border-r border-surface-elevated/45" />
                <div />
              </div>
            </div>
            <p className="text-xs text-ink-muted">
              Drag to pan • Scroll to zoom • Exported at 960×1200 WebP (4:5)
            </p>
            {errorMsg && (
              <p
                role="alert"
                className="rounded-xl bg-semantic-error-bg px-3 py-2 text-xs font-semibold text-semantic-error"
              >
                {errorMsg}
              </p>
            )}
          </div>

          {/* Controls */}
          <div className="space-y-4 lg:col-span-6">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFitMode("cover")}
                className={`min-h-11 flex-1 rounded-full border px-4 text-xs font-semibold transition-all ${
                  fitMode === "cover"
                    ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                    : "border-border-hairline bg-surface-card text-ink-heading"
                }`}
              >
                Cover (Fill 4:5)
              </button>
              <button
                type="button"
                onClick={() => setFitMode("contain")}
                className={`min-h-11 flex-1 rounded-full border px-4 text-xs font-semibold transition-all ${
                  fitMode === "contain"
                    ? "border-brand-anchor bg-brand-anchor text-ink-inverse"
                    : "border-border-hairline bg-surface-card text-ink-heading"
                }`}
              >
                Contain (Full Garment)
              </button>
            </div>

            {fitMode === "contain" && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-ink-heading">Margin Fill:</span>
                <button
                  type="button"
                  onClick={() => setFillBg("ivory")}
                  className={`min-h-9 rounded-full border px-3 font-semibold ${
                    fillBg === "ivory"
                      ? "border-brand-anchor bg-canvas text-brand-anchor"
                      : "border-border-hairline text-ink-muted"
                  }`}
                >
                  Ivory
                </button>
                <button
                  type="button"
                  onClick={() => setFillBg("white")}
                  className={`min-h-9 rounded-full border px-3 font-semibold ${
                    fillBg === "white"
                      ? "border-brand-anchor bg-surface-elevated text-brand-anchor"
                      : "border-border-hairline text-ink-muted"
                  }`}
                >
                  Pure White
                </button>
              </div>
            )}

            <label className="block space-y-1 text-xs font-semibold text-ink-heading">
              Zoom ({zoom.toFixed(2)}×)
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-brand-anchor"
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRotationDeg((r) => (r - 90) % 360)}
                className="min-h-11 rounded-full border border-border-hairline bg-surface-card px-4 text-xs font-semibold text-ink-heading hover:bg-surface-elevated"
              >
                ↺ Rotate 90° L
              </button>
              <button
                type="button"
                onClick={() => setRotationDeg((r) => (r + 90) % 360)}
                className="min-h-11 rounded-full border border-border-hairline bg-surface-card px-4 text-xs font-semibold text-ink-heading hover:bg-surface-elevated"
              >
                ↻ Rotate 90° R
              </button>
              <button
                type="button"
                onClick={() => setFlipX((f) => !f)}
                className="min-h-11 rounded-full border border-border-hairline bg-surface-card px-4 text-xs font-semibold text-ink-heading hover:bg-surface-elevated"
              >
                ⇆ Flip H
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs font-semibold text-ink-heading">
                Brightness ({brightness}%)
                <input
                  type="range"
                  min={80}
                  max={125}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-brand-anchor"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-ink-heading">
                Contrast ({contrast}%)
                <input
                  type="range"
                  min={80}
                  max={125}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-brand-anchor"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold text-ink-heading">
              Alt Text
              <input
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-border-input bg-surface-elevated px-3 text-xs font-normal text-ink-body"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-4">
              <button
                type="button"
                onClick={resetAll}
                className="min-h-11 rounded-full border border-border-hairline px-4 text-xs font-semibold text-ink-muted hover:text-ink-heading"
              >
                Reset Adjustments
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-11 rounded-full border border-border-input px-5 text-xs font-semibold text-ink-heading hover:bg-surface-card"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  data-testid="image-adjust-apply-btn"
                  onClick={handleSave}
                  className="min-h-11 rounded-full bg-cta-primary px-6 text-xs font-semibold text-ink-inverse transition-all duration-150 hover:bg-cta-hover active:scale-95 disabled:opacity-50"
                >
                  {exporting ? "Exporting…" : "Apply & Save 4:5"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function drawToCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement | null,
  opts: {
    zoom: number;
    panX: number;
    panY: number;
    rotationDeg: number;
    flipX: boolean;
    fitMode: "cover" | "contain";
    fillBg: "ivory" | "white";
    brightness: number;
    contrast: number;
  }
) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cw = canvas.width;
  const ch = canvas.height;
  ctx.save();
  ctx.clearRect(0, 0, cw, ch);
  const rootStyles =
    typeof window !== "undefined"
      ? window.getComputedStyle(document.documentElement)
      : null;
  const ivoryFill =
    rootStyles?.getPropertyValue("--color-canvas").trim() || "ivory";
  const whiteFill =
    rootStyles?.getPropertyValue("--color-surface-elevated").trim() || "white";
  ctx.fillStyle = opts.fillBg === "white" ? whiteFill : ivoryFill;
  ctx.fillRect(0, 0, cw, ch);

  ctx.filter = `brightness(${opts.brightness}%) contrast(${opts.contrast}%)`;
  ctx.translate(cw / 2 + opts.panX, ch / 2 + opts.panY);
  ctx.rotate((opts.rotationDeg * Math.PI) / 180);
  ctx.scale(opts.flipX ? -opts.zoom : opts.zoom, opts.zoom);

  const iw = img.naturalWidth || cw;
  const ih = img.naturalHeight || ch;
  const isRotatedQuarter = Math.abs(opts.rotationDeg % 180) === 90;
  const effW = isRotatedQuarter ? ih : iw;
  const effH = isRotatedQuarter ? iw : ih;

  const scale =
    opts.fitMode === "cover"
      ? Math.max(cw / effW, ch / effH)
      : Math.min(cw / effW, ch / effH);

  const drawW = iw * scale;
  const drawH = ih * scale;
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}
