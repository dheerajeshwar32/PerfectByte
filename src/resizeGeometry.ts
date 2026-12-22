export type ResizeMode = 'crop' | 'fit' | 'stretch';

export function validDimension(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 16000;
}

// Use the same target-space rectangle for the CSS preview and the worker.
export function imagePlacement(
  sourceWidth: number, sourceHeight: number, width: number, height: number,
  mode: ResizeMode, position = 50,
) {
  if (mode === 'stretch') return { x: 0, y: 0, width, height };
  const scale = (mode === 'fit' ? Math.min : Math.max)(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const anchor = mode === 'crop' ? Math.min(100, Math.max(0, position)) / 100 : 0.5;
  return {
    x: (width - drawWidth) * anchor,
    y: (height - drawHeight) * anchor,
    width: drawWidth,
    height: drawHeight,
  };
}
