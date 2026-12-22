export function packHeights(heights: number[], available: number, gap: number) {
  const room = Math.max(0, available);
  const pages: number[][] = [];
  let current: number[] = [];
  let used = 0;
  heights.forEach((height, index) => {
    const next = current.length ? used + gap + height : height;
    if (current.length && next > room + 0.5) {
      pages.push(current);
      current = [index];
      used = height;
      return;
    }
    current.push(index);
    used = current.length === 1 ? height : next;
  });
  if (current.length || !pages.length) pages.push(current);
  return pages;
}
