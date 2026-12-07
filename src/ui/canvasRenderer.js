/**
 * ARVO Canvas, Breadboard, Per-Port Wires, Rover Arena & Live Telemetry Renderers
 */

import { COMPONENT_DEFS, getPinWorldPos } from '../components/catalog.js';
import {
  BREADBOARD,
  BREADBOARD_PLUGGABLE_TYPES,
  findNearestBreadboardHole,
  getBreadboardBusInfo,
  getBreadboardHole,
} from '../components/breadboard.js';
import { renderComponentSvg } from './svgArt.js';

/**
 * Determine outward exit direction for a pin relative to its component bounding box.
 */
function getPinExitDir(comp, pin, otherPos = null) {
  if (!comp || comp.id === 'breadboard') {
    if (otherPos && pin) {
      return { dx: 0, dy: otherPos.y < BREADBOARD.y + pin.y ? -1 : 1 };
    }
    return { dx: 0, dy: -1 };
  }
  const def = COMPONENT_DEFS[comp.type];
  if (!def) return { dx: 0, dy: -1 };
  const distTop = pin.y;
  const distBot = def.height - pin.y;
  const distLeft = pin.x;
  const distRight = def.width - pin.x;
  const minD = Math.min(distTop, distBot, distLeft, distRight);
  if (minD === distTop) return { dx: 0, dy: -1 };
  if (minD === distBot) return { dx: 0, dy: 1 };
  if (minD === distLeft) return { dx: -1, dy: 0 };
  return { dx: 1, dy: 0 };
}

/**
 * Check whether an axis-aligned segment intersects a component's interior body.
 */
function segHitsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  return maxX > rx && minX < rx + rw && maxY > ry && minY < ry + rh;
}

/**
 * Build a clean per-port jumper wire SVG path that:
 * 1) Exits straight out of each pin header socket (just like physical Dupont pins)
 * 2) Routes cleanly around microcontroller bodies instead of cutting across silkscreen
 */
export function buildWirePath(p1, p2, idx = 0, c1 = null, c2 = null, components = []) {
  const lane = ((idx % 7) - 3) * 4;
  const dir1 = getPinExitDir(c1, p1.pin, p2);
  const dir2 = getPinExitDir(c2, p2.pin, p1);

  const stub = 14 + (idx % 4) * 3;
  const e1 = { x: p1.x + dir1.dx * stub, y: p1.y + dir1.dy * stub };
  const e2 = { x: p2.x + dir2.dx * stub, y: p2.y + dir2.dy * stub };

  // Compute default orthogonal elbow points between e1 and e2
  const elbowPts = [e1];
  if (Math.abs(dir1.dy) === 1 && Math.abs(dir2.dy) === 1) {
    const midY = (e1.y + e2.y) / 2 + lane;
    elbowPts.push({ x: e1.x, y: midY }, { x: e2.x, y: midY });
  } else if (Math.abs(dir1.dx) === 1 && Math.abs(dir2.dx) === 1) {
    const midX = (e1.x + e2.x) / 2 + lane;
    elbowPts.push({ x: midX, y: e1.y }, { x: midX, y: e2.y });
  } else if (Math.abs(dir1.dy) === 1) {
    elbowPts.push({ x: e1.x, y: e2.y });
  } else {
    elbowPts.push({ x: e2.x, y: e1.y });
  }
  elbowPts.push(e2);

  // Check if ANY actual segment crosses the MCU interior body; if so, route cleanly around its left or right edge
  const mcu = components.find((c) => c.type === 'arduino_uno' || c.type === 'esp32');
  let finalMiddle = elbowPts;
  if (mcu) {
    const mDef = COMPONENT_DEFS[mcu.type];
    const isVert = mDef.height > mDef.width;
    const rx = mcu.x + (isVert ? 16 : 12);
    const ry = mcu.y + (isVert ? 12 : 16);
    const rw = mDef.width - (isVert ? 32 : 20);
    const rh = mDef.height - (isVert ? 24 : 32);

    let hitsMcu = false;
    for (let i = 0; i < elbowPts.length - 1; i++) {
      if (segHitsRect(elbowPts[i].x, elbowPts[i].y, elbowPts[i + 1].x, elbowPts[i + 1].y, rx, ry, rw, rh)) {
        hitsMcu = true;
        break;
      }
    }

    if (hitsMcu) {
      if (mDef.height > mDef.width) {
        // Tall vertical board (ESP32): route cleanly around top or bottom edge
        const padY = 12 + (idx % 5) * 4;
        const topEdge = mcu.y - padY;
        const botEdge = mcu.y + mDef.height + padY;
        const distTop = Math.abs(e1.y - topEdge) + Math.abs(e2.y - topEdge);
        const distBot = Math.abs(e1.y - botEdge) + Math.abs(e2.y - botEdge);
        const edgeY = distTop < distBot ? topEdge : botEdge;
        finalMiddle = [e1, { x: e1.x, y: edgeY }, { x: e2.x, y: edgeY }, e2];
      } else {
        // Horizontal board (Arduino Uno): route cleanly around left or right edge
        const padX = 12 + (idx % 5) * 4;
        const leftEdge = mcu.x - padX;
        const rightEdge = mcu.x + mDef.width + padX;
        const distLeft = Math.abs(e1.x - leftEdge) + Math.abs(e2.x - leftEdge);
        const distRight = Math.abs(e1.x - rightEdge) + Math.abs(e2.x - rightEdge);
        const sideX = distLeft < distRight ? leftEdge : rightEdge;
        finalMiddle = [e1, { x: sideX, y: e1.y }, { x: sideX, y: e2.y }, e2];
      }
    }
  }

  const pts = [{ x: p1.x, y: p1.y }, ...finalMiddle, { x: p2.x, y: p2.y }];

  // Deduplicate consecutive identical points & format smooth rounded polyline
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 0.5) {
      clean.push(pts[i]);
    }
  }

  if (clean.length <= 2) {
    return clean.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  }

  let d = `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)}`;
  const r = 6;
  for (let i = 1; i < clean.length - 1; i++) {
    const a = clean[i - 1];
    const b = clean[i];
    const c = clean[i + 1];
    const len1 = Math.hypot(b.x - a.x, b.y - a.y);
    const len2 = Math.hypot(c.x - b.x, c.y - b.y);
    const cr = Math.min(r, len1 / 2, len2 / 2);
    if (cr < 1) {
      d += ` L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      continue;
    }
    const pStart = {
      x: b.x - ((b.x - a.x) / len1) * cr,
      y: b.y - ((b.y - a.y) / len1) * cr,
    };
    const pEnd = {
      x: b.x + ((c.x - b.x) / len2) * cr,
      y: b.y + ((c.y - b.y) / len2) * cr,
    };
    d += ` L ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} Q ${b.x.toFixed(1)} ${b.y.toFixed(1)} ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Render a realistic 400-point solderless breadboard (30 columns a-e / f-j,
 * 5x5 grouped +/- power rails with red/blue lines and +/- polarity marks at both ends).
 * Uses merged SVG <path> geometry for all 400 square sockets for fast mobile rendering.
 */
function renderRealBreadboardSvg() {
  const termRowsTop = ['a', 'b', 'c', 'd', 'e'];
  const termRowsBot = ['f', 'g', 'h', 'i', 'j'];
  const colStart = 53;
  const colStep = 16.2;

  let socketPath = '';
  let colLabels = '';

  // 30 terminal columns (1..30) x (a..e and f..j)
  for (let c = 0; c < 30; c++) {
    const cx = colStart + c * colStep;
    const xStr = (cx - 1.8).toFixed(1);
    colLabels += `<text x="${cx.toFixed(1)}" y="54" text-anchor="middle" fill="#475569" font-size="5.6" font-weight="700" font-family="monospace">${c + 1}</text>`;
    colLabels += `<text x="${cx.toFixed(1)}" y="198" text-anchor="middle" fill="#475569" font-size="5.6" font-weight="700" font-family="monospace">${c + 1}</text>`;
    for (let r = 0; r < 5; r++) {
      const yTop = (61 + r * 10.6 - 1.8).toFixed(1);
      const yBot = (139 + r * 10.6 - 1.8).toFixed(1);
      socketPath += `M${xStr} ${yTop}h3.6v3.6h-3.6Z`;
      socketPath += `M${xStr} ${yBot}h3.6v3.6h-3.6Z`;
    }
  }

  // Row letters (a..e and f..j) on both left & right edges
  let rowLabels = '';
  for (let r = 0; r < 5; r++) {
    const yt = (61 + r * 10.6 + 2).toFixed(1);
    const yb = (139 + r * 10.6 + 2).toFixed(1);
    rowLabels += `<text x="37" y="${yt}" text-anchor="middle" fill="#475569" font-size="6.4" font-weight="700" font-family="monospace">${termRowsTop[r]}</text>`;
    rowLabels += `<text x="541" y="${yt}" text-anchor="middle" fill="#475569" font-size="6.4" font-weight="700" font-family="monospace">${termRowsTop[r]}</text>`;
    rowLabels += `<text x="37" y="${yb}" text-anchor="middle" fill="#475569" font-size="6.4" font-weight="700" font-family="monospace">${termRowsBot[r]}</text>`;
    rowLabels += `<text x="541" y="${yb}" text-anchor="middle" fill="#475569" font-size="6.4" font-weight="700" font-family="monospace">${termRowsBot[r]}</text>`;
  }

  // Top & Bottom +/- power rails: 5 clusters of 5 holes (matching real breadboard)
  let railPath = '';
  for (let g = 0; g < 5; g++) {
    const gx = 72 + g * 92;
    for (let k = 0; k < 5; k++) {
      const rx = (gx + k * 16 - 1.8).toFixed(1);
      // Top + and - rows
      railPath += `M${rx} 14.5h3.6v3.6h-3.6Z`;
      railPath += `M${rx} 26.5h3.6v3.6h-3.6Z`;
      // Bottom + and - rows
      railPath += `M${rx} 216.5h3.6v3.6h-3.6Z`;
      railPath += `M${rx} 228.5h3.6v3.6h-3.6Z`;
    }
  }

  return `
    <g class="breadboard-backdrop" transform="translate(65, 118)">
      <!-- Interlocking breadboard edge tabs (top, bottom, right) -->
      <rect x="44" y="-5" width="16" height="6" rx="2" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="282" y="-5" width="16" height="6" rx="2" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="520" y="-5" width="16" height="6" rx="2" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="579" y="54" width="6" height="16" rx="2" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="579" y="178" width="6" height="16" rx="2" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/>

      <!-- Main ABS breadboard body -->
      <rect x="0" y="0" width="580" height="248" rx="8" fill="#fbfbfa" stroke="#cbd5e1" stroke-width="1.8"/>

      <!-- Rail section dividers (grooves like physical modular breadboard) -->
      <line x1="6" y1="43" x2="574" y2="43" stroke="#e2e8f0" stroke-width="1.6"/>
      <line x1="6" y1="205" x2="574" y2="205" stroke="#e2e8f0" stroke-width="1.6"/>

      <!-- Top Power Rail (+ red line & - blue line with +/- symbols at both ends) -->
      <line x1="58" y1="8.5" x2="522" y2="8.5" stroke="#ef4444" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="58" y1="36.5" x2="522" y2="36.5" stroke="#3b82f6" stroke-width="1.7" stroke-linecap="round"/>
      <text x="41" y="12.5" text-anchor="middle" fill="#ef4444" font-size="11" font-weight="800" font-family="monospace">+</text>
      <text x="539" y="12.5" text-anchor="middle" fill="#ef4444" font-size="11" font-weight="800" font-family="monospace">+</text>
      <text x="41" y="39.5" text-anchor="middle" fill="#3b82f6" font-size="12" font-weight="800" font-family="monospace">-</text>
      <text x="539" y="39.5" text-anchor="middle" fill="#3b82f6" font-size="12" font-weight="800" font-family="monospace">-</text>

      <!-- Bottom Power Rail (+ red line & - blue line with +/- symbols at both ends) -->
      <line x1="58" y1="211.5" x2="522" y2="211.5" stroke="#ef4444" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="58" y1="239.5" x2="522" y2="239.5" stroke="#3b82f6" stroke-width="1.7" stroke-linecap="round"/>
      <text x="41" y="215.5" text-anchor="middle" fill="#ef4444" font-size="11" font-weight="800" font-family="monospace">+</text>
      <text x="539" y="215.5" text-anchor="middle" fill="#ef4444" font-size="11" font-weight="800" font-family="monospace">+</text>
      <text x="41" y="242.5" text-anchor="middle" fill="#3b82f6" font-size="12" font-weight="800" font-family="monospace">-</text>
      <text x="539" y="242.5" text-anchor="middle" fill="#3b82f6" font-size="12" font-weight="800" font-family="monospace">-</text>

      <!-- Center Recessed DIP Ravine / Trough -->
      <rect x="22" y="117" width="536" height="14" rx="2.5" fill="#eceff3" stroke="#d5dce5" stroke-width="1"/>
      <line x1="24" y1="119" x2="556" y2="119" stroke="#cbd5e1" stroke-width="1"/>

      <!-- Column Numbers (1..30) & Row Letters (a..e / f..j) -->
      ${colLabels}
      ${rowLabels}

      <!-- 400 Square Tie-Point Sockets -->
      <path d="${socketPath}" fill="#1e293b" stroke="#cbd5e1" stroke-width="0.45"/>
      <path d="${railPath}" fill="#1e293b" stroke="#cbd5e1" stroke-width="0.45"/>
    </g>`;
}

export function renderCircuitCanvas(container, sim, uiState) {
  const { components, wires, componentStates, actuatorVisuals, lcd, oled, physics, running } = sim;
  const { zoom, panX, panY, selectedCompId, selectedWireId, wireStartPin, hoveredHole, toolMode } = uiState;

  // Determine active breadboard bus highlight (hovered hole or wire-start breadboard hole)
  let bbHighlightHtml = '';
  const activeHole = hoveredHole || (wireStartPin?.compId === 'breadboard' ? getBreadboardHole(wireStartPin.pinId) : null);
  if (activeHole) {
    const bus = getBreadboardBusInfo(activeHole.busId);
    if (bus) {
      bbHighlightHtml = `
        <g class="bb-bus-highlight" pointer-events="none">
          <rect x="${bus.x.toFixed(1)}" y="${bus.y.toFixed(1)}" width="${bus.w.toFixed(1)}" height="${bus.h.toFixed(1)}" rx="4" fill="${bus.color}" fill-opacity="0.18" stroke="${bus.color}" stroke-width="1.3" stroke-dasharray="3 2"/>
          <circle cx="${activeHole.x.toFixed(1)}" cy="${activeHole.y.toFixed(1)}" r="4.8" fill="none" stroke="${bus.color}" stroke-width="1.8"/>
        </g>`;
    }
  }

  // Layer 1: Realistic Breadboard backdrop + active bus highlight
  const breadboardHtml = renderRealBreadboardSvg() + bbHighlightHtml;

  // Layer 2: Components (PCBs & Modules)
  const compsHtml = components
    .map((comp) => {
      const def = COMPONENT_DEFS[comp.type];
      if (!def) return '';
      const isSelected = selectedCompId === comp.id;
      const svg = renderComponentSvg(comp, {
        visual: actuatorVisuals[comp.id],
        compState: componentStates[comp.id],
        lcd,
        oled,
        physics,
        running,
      });

      const captionClass =
        comp.type === 'arduino_uno' || comp.type === 'esp32'
          ? 'comp-caption mcu-caption'
          : comp.type === 'dht11' || comp.type === 'ultrasonic'
          ? 'comp-caption top-caption'
          : 'comp-caption';

      const interactiveInputTypes = new Set(['push_button', 'slide_switch', 'potentiometer', 'ir_sensor', 'ldr']);
      const isInteractiveInput = running && interactiveInputTypes.has(comp.type);

      return `
        <div
          class="canvas-comp ${isSelected ? 'selected' : ''} ${comp.mountedOnBreadboard ? 'bb-mounted' : ''} ${isInteractiveInput ? 'sim-input-comp' : ''}"
          data-comp-id="${comp.id}"
          data-comp-type="${comp.type}"
          style="left:${comp.x}px; top:${comp.y}px; width:${def.width}px; height:${def.height}px;"
        >
          ${svg}
          <div class="${captionClass}">${def.name}</div>
        </div>`;
    })
    .join('');

  // Layer 3: Wires rendered ON TOP of components (supports both component pins and breadboard holes)
  const bbProxy = { id: 'breadboard', type: 'breadboard' };
  const wiresSvg = wires
    .map((w, idx) => {
      const c1 = w.from.compId === 'breadboard' ? bbProxy : components.find((c) => c.id === w.from.compId);
      const c2 = w.to.compId === 'breadboard' ? bbProxy : components.find((c) => c.id === w.to.compId);
      if (!c1 || !c2) return '';
      const p1 = getPinWorldPos(c1, w.from.pinId);
      const p2 = getPinWorldPos(c2, w.to.pinId);
      if (!p1 || !p2) return '';
      const d = buildWirePath(p1, p2, idx, c1, c2, components);
      const isSelected = selectedWireId === w.id;
      const col = isSelected ? '#2563eb' : w.color || '#3b82f6';
      return `
        <g class="wire-group ${isSelected ? 'selected' : ''}" data-wire-id="${w.id}">
          <path class="wire-hit" d="${d}" fill="none" stroke="transparent" stroke-width="14" stroke-linecap="round"/>
          <path d="${d}" fill="none" stroke="rgba(15,23,42,0.22)" stroke-width="${isSelected ? 5.6 : 4.2}" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${d}" fill="none" stroke="${col}" stroke-width="${isSelected ? 3.8 : 2.6}" stroke-linecap="round" stroke-linejoin="round"/>
          <!-- Dupont pin plug caps seated directly into header or breadboard holes -->
          <circle cx="${p1.x}" cy="${p1.y}" r="3.4" fill="#0f172a" stroke="${col}" stroke-width="1.5"/>
          <circle cx="${p2.x}" cy="${p2.y}" r="3.4" fill="#0f172a" stroke="${col}" stroke-width="1.5"/>
        </g>`;
    })
    .join('');

  // Layer 4: Touch-friendly Pin Targets & Breadboard-Mounted Socket Rings
  const pinsOverlayHtml = components
    .map((comp) => {
      const def = COMPONENT_DEFS[comp.type];
      if (!def) return '';
      const canPlug = comp.mountedOnBreadboard && BREADBOARD_PLUGGABLE_TYPES.has(comp.type);
      const pinsHtml = def.pins
        .map((pin) => {
          const isWireOrigin = wireStartPin && wireStartPin.compId === comp.id && wireStartPin.pinId === pin.id;
          const isPlugged = canPlug && Boolean(findNearestBreadboardHole(comp.x + pin.x, comp.y + pin.y, 4.5));
          return `
            <button
              type="button"
              class="pin-dot ${isWireOrigin ? 'pin-active' : ''} ${isPlugged ? 'pin-plugged' : ''} ${toolMode === 'wire' ? 'pin-wire-mode' : ''}"
              data-comp-id="${comp.id}"
              data-pin-id="${pin.id}"
              title="${def.name} • ${pin.label}${isPlugged ? ' (Plugged into breadboard)' : ''}"
              aria-label="${def.name} pin ${pin.label}"
              style="left:${comp.x + pin.x}px; top:${comp.y + pin.y}px;"
            ></button>`;
        })
        .join('');

      let interactiveTag = '';
      if (comp.type === 'push_button') {
        const pressed = Boolean(componentStates[comp.id]?.pressed);
        interactiveTag = `<button type="button" class="comp-action-pill ${pressed ? 'active' : ''}" style="left:${comp.x + def.width / 2}px; top:${comp.y - 16}px;" data-toggle-btn="${comp.id}">${pressed ? 'ON (Tap)' : 'Hold / Tap'}</button>`;
      } else if (comp.type === 'slide_switch') {
        const pos = componentStates[comp.id]?.position === 'R' ? 'R' : 'L';
        interactiveTag = `<button type="button" class="comp-action-pill" style="left:${comp.x + def.width / 2}px; top:${comp.y - 16}px;" data-toggle-sw="${comp.id}">SW: ${pos}</button>`;
      } else if (running && comp.type === 'ir_sensor') {
        const obs = Boolean(physics?.irObstacle);
        interactiveTag = `<button type="button" class="comp-action-pill ${obs ? 'active' : ''}" style="left:${comp.x + def.width / 2}px; top:${comp.y - 16}px;" data-toggle-ir="${comp.id}">${obs ? 'Obstacle' : 'Clear'}</button>`;
      } else if (running && comp.type === 'ldr') {
        const lux = Math.round(physics?.ambientLux ?? 450);
        interactiveTag = `<button type="button" class="comp-action-pill" style="left:${comp.x + def.width / 2}px; top:${comp.y - 16}px;" data-cycle-ldr="${comp.id}">☀ ${lux} lx</button>`;
      }
      return pinsHtml + interactiveTag;
    })
    .join('');

  container.innerHTML = `
    <div class="canvas-stage ${running ? 'sim-running' : ''}" style="transform: translate(${panX}px, ${panY}px) scale(${zoom}); transform-origin: 0 0;">
      <svg class="canvas-bg-layer" width="900" height="540" viewBox="0 0 900 540">
        ${breadboardHtml}
      </svg>
      <div class="canvas-comps-layer">${compsHtml}</div>
      <svg class="canvas-wires-layer" width="900" height="540" viewBox="0 0 900 540">
        ${wiresSvg}
      </svg>
      <div class="canvas-pins-layer">${pinsOverlayHtml}</div>
    </div>`;
}

export function renderRoverArenaSvg(rover, running) {
  if (!rover) return '';
  const { arenaWidth, arenaHeight, obstacles, x, y, headingDeg, servoNeckDeg, trail, collisionCount } = rover;
  const rayAngleRad = ((headingDeg + ((servoNeckDeg ?? 90) - 90)) * Math.PI) / 180;
  const hRad = (headingDeg * Math.PI) / 180;
  const ox = x + Math.cos(hRad) * 12;
  const oy = y + Math.sin(hRad) * 12;
  const rayEndX = ox + Math.cos(rayAngleRad) * 85;
  const rayEndY = oy + Math.sin(rayAngleRad) * 85;

  const trailPoints = (trail || []).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return `
    <div class="rover-arena-card">
      <div class="rover-arena-header">
        <span>🤖 2D Autonomous Rover Arena (300×200 cm)</span>
        <span class="rover-stats">Collisions: <strong>${collisionCount}</strong> • Heading: <strong>${Math.round(headingDeg)}°</strong></span>
      </div>
      <svg viewBox="0 0 ${arenaWidth} ${arenaHeight}" class="rover-arena-svg">
        <rect x="0" y="0" width="${arenaWidth}" height="${arenaHeight}" fill="#0f172a" stroke="#334155" stroke-width="3"/>
        <g stroke="#1e293b" stroke-width="1">
          <line x1="60" y1="0" x2="60" y2="${arenaHeight}"/><line x1="120" y1="0" x2="120" y2="${arenaHeight}"/>
          <line x1="180" y1="0" x2="180" y2="${arenaHeight}"/><line x1="240" y1="0" x2="240" y2="${arenaHeight}"/>
          <line x1="0" y1="50" x2="${arenaWidth}" y2="50"/><line x1="0" y1="100" x2="${arenaWidth}" y2="100"/>
          <line x1="0" y1="150" x2="${arenaWidth}" y2="150"/>
        </g>
        ${obstacles
          .map(
            (o) => `
          <rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="3" fill="#b45309" stroke="#f59e0b" stroke-width="1.5"/>
          <text x="${o.x + o.w / 2}" y="${o.y + o.h / 2 + 3}" text-anchor="middle" fill="#fef3c7" font-size="8" font-weight="700">${o.label}</text>`
          )
          .join('')}
        ${trailPoints ? `<polyline points="${trailPoints}" fill="none" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.7"/>` : ''}
        <line x1="${ox}" y1="${oy}" x2="${rayEndX}" y2="${rayEndY}" stroke="${running ? '#22c55e' : '#64748b'}" stroke-width="2" stroke-dasharray="4 3"/>
        <g transform="translate(${x}, ${y}) rotate(${headingDeg})">
          <rect x="-13" y="-10" width="26" height="20" rx="4" fill="#2563eb" stroke="#93c5fd" stroke-width="1.5"/>
          <rect x="-9" y="-13" width="10" height="3" fill="#1e293b" stroke="#94a3b8"/>
          <rect x="-9" y="10" width="10" height="3" fill="#1e293b" stroke="#94a3b8"/>
          <polygon points="10,-5 16,0 10,5" fill="#22c55e"/>
        </g>
      </svg>
    </div>`;
}

export function renderLiveChartSvg(history) {
  if (!history || history.length < 2) {
    return `<svg viewBox="0 0 240 68" class="live-chart-svg"><text x="120" y="38" text-anchor="middle" fill="#94a3b8" font-size="10">Start simulation to stream live telemetry</text></svg>`;
  }

  const w = 240;
  const h = 68;
  const pad = 6;
  const mapLine = (vals, min, max) =>
    vals
      .map((v, i) => {
        const px = pad + (i / (vals.length - 1)) * (w - pad * 2);
        const norm = Math.max(0, Math.min(1, (v - min) / (max - min || 1)));
        const py = h - pad - norm * (h - pad * 2);
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ');

  const tempPts = mapLine(history.map((d) => d.temp), -10, 60);
  const distPts = mapLine(history.map((d) => Math.min(100, d.distance)), 0, 100);
  const humPts = mapLine(history.map((d) => d.humidity), 0, 100);

  return `
    <svg viewBox="0 0 ${w} ${h}" class="live-chart-svg">
      <line x1="0" y1="18" x2="${w}" y2="18" stroke="#e2e8f0" stroke-dasharray="3 3"/>
      <line x1="0" y1="36" x2="${w}" y2="36" stroke="#e2e8f0" stroke-dasharray="3 3"/>
      <line x1="0" y1="54" x2="${w}" y2="54" stroke="#e2e8f0" stroke-dasharray="3 3"/>
      <polyline points="${tempPts}" fill="none" stroke="#ef4444" stroke-width="2" stroke-linejoin="round"/>
      <polyline points="${humPts}" fill="none" stroke="#3b82f6" stroke-width="1.8" stroke-linejoin="round" opacity="0.8"/>
      <polyline points="${distPts}" fill="none" stroke="#16a34a" stroke-width="2" stroke-linejoin="round"/>
    </svg>`;
}
