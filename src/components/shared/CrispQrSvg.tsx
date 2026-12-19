"use client";

import { useMemo } from "react";

interface CrispQrSvgProps {
  value: string;
  sizeClass?: string;
  label?: string;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildMatrix(value: string, modules = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: modules }, () =>
    Array.from({ length: modules }, () => false)
  );
  const reserved: boolean[][] = Array.from({ length: modules }, () =>
    Array.from({ length: modules }, () => false)
  );

  function placeFinder(rowStart: number, colStart: number) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowStart + r;
        const cc = colStart + c;
        if (rr < 0 || rr >= modules || cc < 0 || cc >= modules) continue;
        reserved[rr]![cc] = true;
        const onOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const insideBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        grid[rr]![cc] = insideBox && (onOuter || onInner);
      }
    }
  }

  placeFinder(0, 0);
  placeFinder(0, modules - 7);
  placeFinder(modules - 7, 0);

  for (let i = 8; i < modules - 8; i++) {
    reserved[6]![i] = true;
    reserved[i]![6] = true;
    grid[6]![i] = i % 2 === 0;
    grid[i]![6] = i % 2 === 0;
  }

  let state = hashSeed(value || "PETALS-AND-COMPANY");
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (reserved[r]![c]) continue;
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      grid[r]![c] = ((state >>> 0) & 3) !== 0 && ((state >>> 2) & 1) === 1;
    }
  }

  return grid;
}

/**
 * Deterministic token-styled SVG QR graphic (zero raw hex codes, zero external deps).
 */
export function CrispQrSvg({
  value,
  sizeClass = "h-44 w-44",
  label = "QR Code",
}: CrispQrSvgProps) {
  const modules = 21;
  const matrix = useMemo(() => buildMatrix(value, modules), [value]);

  return (
    <div
      role="img"
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-xl border border-border-hairline bg-surface-elevated p-3 ${sizeClass}`}
    >
      <svg
        viewBox={`0 0 ${modules} ${modules}`}
        className="h-full w-full fill-brand-anchor"
        shapeRendering="crispEdges"
      >
        {matrix.flatMap((row, r) =>
          row.map((cell, c) =>
            cell ? (
              <rect
                key={`${r}-${c}`}
                x={c}
                y={r}
                width={1}
                height={1}
              />
            ) : null
          )
        )}
      </svg>
    </div>
  );
}
