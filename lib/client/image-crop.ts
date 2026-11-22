export function squareCropPlacement(
  width: number,
  height: number,
  size: number,
  position: { x: number; y: number },
  zoom: number,
) {
  const scale = Math.max(size / width, size / height);
  const scaledWidth = width * scale * zoom;
  const scaledHeight = height * scale * zoom;
  return {
    x: ((size - scaledWidth) * position.x) / 100 + 0,
    y: ((size - scaledHeight) * position.y) / 100 + 0,
    width: scaledWidth,
    height: scaledHeight,
  };
}
