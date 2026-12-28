// Button & Broom — shared constants for the sheet, stones and match format.
// World units are roughly feet scaled down: x runs hack -> house, y is across the sheet.
export const SHEET = {
  length: 100,          // playable x: 0 .. 100
  halfWidth: 8,         // playable y: -8 .. 8 (side lines)
  hackX: 8,             // delivery point
  nearHogX: 24,
  farHogX: 68,
  houseX: 84,           // button (tee) x
  houseY: 0,
  backX: 92,            // back line: stones fully past it are removed
  rings: [6, 4, 2, 0.75], // 12ft, 8ft, 4ft, button radii
};
export const STONE_R = 0.58;
export const STONES_PER_END = 6;   // per team
export const ENDS = 4;
export const TEAMS = [
  { id: 'red', name: 'RED', handle: '#d7263d', dark: '#8f1626', light: '#ff6b7a' },
  { id: 'yellow', name: 'YELLOW', handle: '#f2b705', dark: '#a87c00', light: '#ffd94d' },
];
// Throw tuning: power 0..1 maps to launch speed. Draw weight ~0.67 stops on the button,
// guard weight ~0.4 stops in front of the house, takeout weight 0.85+ arrives hitting.
export const THROW = { minSpeed: 8, maxSpeed: 30, friction: 3.4, curl: 0.78 };
export const VIEW = { w: 1280, h: 720 };
