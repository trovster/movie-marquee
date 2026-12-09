export const SCENE = { width: 1400, height: 850, x: 142, y: 354, widthBoard: 1116, rowHeight: 90 };
export const FAN_ANGLES = [-78, -52, -26, 0, 26, 52, 78];

const positions: { x: number; y: number; small: boolean }[] = [];
for (let x = 120; x <= 1280; x += 32.22) {
  positions.push({ x, y: 325, small: false }, { x, y: 653, small: false });
}
for (let y = 361; y <= 617; y += 36.57) {
  positions.push({ x: 118, y, small: false }, { x: 1282, y, small: false });
}
for (const angle of FAN_ANGLES) {
  const radians = angle * Math.PI / 180;
  for (const distance of [184, 151, 116, 80]) {
    positions.push({ x: 700 + Math.sin(radians) * distance, y: 304 - Math.cos(radians) * distance, small: true });
  }
}
positions.push({ x: 700, y: 292, small: true });
export const BULBS = positions;
