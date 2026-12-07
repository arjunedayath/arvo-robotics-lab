/**
 * ARVO 400-Point Solderless Breadboard Electrical & Geometry Model
 *
 * Single source of truth for:
 * - All 400 tie-point hole coordinates (relative & world)
 * - Internal bus connectivity (4x 25-hole +/- rails, 30x top a-e, 30x bottom f-j)
 * - O(1) touch/pointer hole lookup and bus highlight rectangles
 */

export const BREADBOARD = {
  id: 'breadboard',
  x: 65,
  y: 118,
  width: 580,
  height: 248,
  colStart: 53,
  colStep: 16.2,
  topRows: ['a', 'b', 'c', 'd', 'e'],
  botRows: ['f', 'g', 'h', 'i', 'j'],
  topRowY0: 61,
  botRowY0: 139,
  rowStep: 10.6,
  railClusterX0: 72,
  railClusterStep: 92,
  railHoleStep: 16,
  railY: {
    TOP_POS: 16.3,
    TOP_NEG: 28.3,
    BOT_POS: 218.3,
    BOT_NEG: 230.3,
  },
};

const HOLE_MAP = new Map();
const ALL_HOLES = [];
const BUS_RECTS = new Map();

function initBreadboardModel() {
  if (ALL_HOLES.length > 0) return;

  // Terminal columns 1..30 (a..e and f..j)
  for (let c = 0; c < 30; c++) {
    const colNum = c + 1;
    const lx = BREADBOARD.colStart + c * BREADBOARD.colStep;

    const topBusId = `BB_TOP_COL_${colNum}`;
    BUS_RECTS.set(topBusId, {
      busId: topBusId,
      label: `Column ${colNum} (a–e connected)`,
      color: '#22c55e',
      x: BREADBOARD.x + lx - 5.5,
      y: BREADBOARD.y + BREADBOARD.topRowY0 - 5.5,
      w: 11,
      h: 4 * BREADBOARD.rowStep + 11,
    });

    const botBusId = `BB_BOT_COL_${colNum}`;
    BUS_RECTS.set(botBusId, {
      busId: botBusId,
      label: `Column ${colNum} (f–j connected)`,
      color: '#22c55e',
      x: BREADBOARD.x + lx - 5.5,
      y: BREADBOARD.y + BREADBOARD.botRowY0 - 5.5,
      w: 11,
      h: 4 * BREADBOARD.rowStep + 11,
    });

    for (let r = 0; r < 5; r++) {
      const topRow = BREADBOARD.topRows[r];
      const lyTop = BREADBOARD.topRowY0 + r * BREADBOARD.rowStep;
      const topHole = {
        id: `T_${colNum}_${topRow}`,
        label: `${colNum}${topRow}`,
        busId: topBusId,
        lx,
        ly: lyTop,
        x: BREADBOARD.x + lx,
        y: BREADBOARD.y + lyTop,
      };
      HOLE_MAP.set(topHole.id, topHole);
      ALL_HOLES.push(topHole);

      const botRow = BREADBOARD.botRows[r];
      const lyBot = BREADBOARD.botRowY0 + r * BREADBOARD.rowStep;
      const botHole = {
        id: `B_${colNum}_${botRow}`,
        label: `${colNum}${botRow}`,
        busId: botBusId,
        lx,
        ly: lyBot,
        x: BREADBOARD.x + lx,
        y: BREADBOARD.y + lyBot,
      };
      HOLE_MAP.set(botHole.id, botHole);
      ALL_HOLES.push(botHole);
    }
  }

  // 4 Power Rails: 5 clusters of 5 holes = 25 holes each
  const railConfigs = [
    { key: 'TOP_POS', busId: 'BB_TOP_POS', label: 'Top + Rail', busLabel: 'Top + Rail (25 holes connected)', color: '#ef4444' },
    { key: 'TOP_NEG', busId: 'BB_TOP_NEG', label: 'Top − Rail', busLabel: 'Top − Rail (25 holes connected)', color: '#3b82f6' },
    { key: 'BOT_POS', busId: 'BB_BOT_POS', label: 'Bottom + Rail', busLabel: 'Bottom + Rail (25 holes connected)', color: '#ef4444' },
    { key: 'BOT_NEG', busId: 'BB_BOT_NEG', label: 'Bottom − Rail', busLabel: 'Bottom − Rail (25 holes connected)', color: '#3b82f6' },
  ];

  for (const rc of railConfigs) {
    const ly = BREADBOARD.railY[rc.key];
    BUS_RECTS.set(rc.busId, {
      busId: rc.busId,
      label: rc.busLabel,
      color: rc.color,
      x: BREADBOARD.x + BREADBOARD.railClusterX0 - 6,
      y: BREADBOARD.y + ly - 5.5,
      w: 4 * BREADBOARD.railClusterStep + 4 * BREADBOARD.railHoleStep + 12,
      h: 11,
    });

    let idx = 1;
    for (let g = 0; g < 5; g++) {
      const gx = BREADBOARD.railClusterX0 + g * BREADBOARD.railClusterStep;
      for (let k = 0; k < 5; k++) {
        const lx = gx + k * BREADBOARD.railHoleStep;
        const hole = {
          id: `${rc.key}_${idx}`,
          label: `${rc.label} #${idx}`,
          busId: rc.busId,
          lx,
          ly,
          x: BREADBOARD.x + lx,
          y: BREADBOARD.y + ly,
        };
        HOLE_MAP.set(hole.id, hole);
        ALL_HOLES.push(hole);
        idx++;
      }
    }
  }
}

initBreadboardModel();

export function getAllBreadboardHoles() {
  return ALL_HOLES;
}

export function getBreadboardHole(holeId) {
  return HOLE_MAP.get(holeId) || null;
}

export function getBreadboardBusInfo(busId) {
  return BUS_RECTS.get(busId) || null;
}

export function findNearestBreadboardHole(worldX, worldY, maxDist = 7.5) {
  if (
    worldX < BREADBOARD.x ||
    worldX > BREADBOARD.x + BREADBOARD.width ||
    worldY < BREADBOARD.y ||
    worldY > BREADBOARD.y + BREADBOARD.height
  ) {
    return null;
  }

  let best = null;
  let bestDist = maxDist;
  for (const h of ALL_HOLES) {
    const d = Math.hypot(h.x - worldX, h.y - worldY);
    if (d <= bestDist) {
      bestDist = d;
      best = h;
    }
  }
  return best;
}

export const BREADBOARD_PLUGGABLE_TYPES = new Set([
  'led_red',
  'led_green',
  'led_blue',
  'led_yellow',
  'led_white',
  'rgb_led',
  'resistor_220',
  'resistor_10k',
  'push_button',
  'potentiometer',
  'slide_switch',
  'ldr',
  'buzzer',
  'dht11',
  'ultrasonic',
  'logic_and_74hc08',
  'hc05_bluetooth',
]);
