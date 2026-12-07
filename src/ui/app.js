/**
 * ARVO Virtual Robotics, IoT & Electronics Lab — Main Application Controller
 */

import { CATEGORIES, COMPONENT_DEFS, LED_VARIANTS } from '../components/catalog.js';
import {
  BREADBOARD_PLUGGABLE_TYPES,
  findNearestBreadboardHole,
  getBreadboardBusInfo,
  getBreadboardHole,
} from '../components/breadboard.js';
import { SimulationController } from '../engine/simulationController.js';
import { CHALLENGES, LEARN_LESSONS, SCENARIOS } from '../engine/scenarios.js';
import { renderCircuitCanvas, renderLiveChartSvg, renderRoverArenaSvg } from './canvasRenderer.js';
import { renderComponentSvg } from './svgArt.js';
import { SoundEngine } from './soundEngine.js';

const STORAGE_KEY = 'arvo_saved_builds_v1';

const sim = new SimulationController();
const sound = new SoundEngine();

const uiState = {
  activePage: 'simulator',
  activeCategory: 'all',
  searchQuery: '',
  mobileTab: 'canvas',
  dockTab: 'code',
  ledPickerOpen: false,
  toolMode: 'select', // 'select' | 'wire' | 'pan'
  zoom: 1,
  panX: 0,
  panY: 0,
  selectedCompId: null,
  selectedWireId: null,
  wireStartPin: null,
  hoveredHole: null,
  activeScenarioId: SCENARIOS[0].id,
  activeChallenge: null,
  undoStack: [],
  redoStack: [],
};

// DOM References
const el = {
  simPage: document.getElementById('page-simulator'),
  catList: document.getElementById('category-list'),
  paletteGrid: document.getElementById('palette-grid'),
  partSearch: document.getElementById('part-search'),
  scenarioSelect: document.getElementById('scenario-select'),
  circuitTitle: document.getElementById('circuit-title'),
  canvas: document.getElementById('circuit-canvas'),
  wireHint: document.getElementById('wire-hint'),
  roverOverlay: document.getElementById('rover-overlay'),
  simTime: document.getElementById('sim-time'),
  btnStart: document.getElementById('btn-start-sim'),
  btnStop: document.getElementById('btn-stop-sim'),
  btnReset: document.getElementById('btn-reset-sim'),
  serialOutput: document.getElementById('serial-output'),
  serialForm: document.getElementById('serial-form'),
  serialCmd: document.getElementById('serial-cmd'),
  statusPill: document.getElementById('sim-status-pill'),
  mTemp: document.getElementById('m-temp'),
  mHum: document.getElementById('m-hum'),
  mDist: document.getElementById('m-dist'),
  mLux: document.getElementById('m-lux'),
  liveChart: document.getElementById('live-chart'),
  codeEditor: document.getElementById('code-editor'),
  codeLines: document.getElementById('code-lines'),
  codeError: document.getElementById('code-error'),
  diagBadge: document.getElementById('diag-badge'),
  diagList: document.getElementById('diag-list'),
  diagModal: document.getElementById('diag-modal'),
  diagModalBody: document.getElementById('diag-modal-body'),
  challengeBanner: document.getElementById('challenge-banner'),
  challengeTitle: document.getElementById('challenge-title'),
  challengeGoal: document.getElementById('challenge-goal'),
  // World sliders
  ctrlTemp: document.getElementById('ctrl-temp'),
  ctrlHum: document.getElementById('ctrl-hum'),
  ctrlDist: document.getElementById('ctrl-dist'),
  ctrlLux: document.getElementById('ctrl-lux'),
  ctrlSoil: document.getElementById('ctrl-soil'),
  ctrlPot: document.getElementById('ctrl-pot'),
  ctrlIr: document.getElementById('ctrl-ir'),
  ctrlClosedLoop: document.getElementById('ctrl-closedloop'),
  ctrlNoise: document.getElementById('ctrl-noise'),
  valTemp: document.getElementById('val-temp'),
  valHum: document.getElementById('val-hum'),
  valDist: document.getElementById('val-dist'),
  valLux: document.getElementById('val-lux'),
  valSoil: document.getElementById('val-soil'),
  valPot: document.getElementById('val-pot'),
};

function pushUndoSnapshot() {
  uiState.undoStack.push({
    components: structuredClone(sim.components),
    wires: structuredClone(sim.wires),
    code: sim.code,
  });
  if (uiState.undoStack.length > 30) uiState.undoStack.shift();
  uiState.redoStack = [];
}

let lockBannerTimer = null;
let showingLockBanner = false;
let activeButtonHold = null;
let quickTapReleaseTimer = null;

function showLockBanner(msg) {
  clearTimeout(lockBannerTimer);
  showingLockBanner = true;
  el.wireHint.textContent = `🔒 ${msg}`;
  el.wireHint.classList.remove('hidden');
  lockBannerTimer = setTimeout(() => {
    showingLockBanner = false;
    if (!uiState.wireStartPin && !uiState.hoveredHole) {
      el.wireHint.classList.add('hidden');
    }
  }, 2200);
}

function updateEditingLockUI() {
  const locked = sim.running;
  const editBtns = ['btn-new-circuit', 'btn-undo', 'btn-redo', 'btn-wire-mode', 'btn-delete-selected'];
  for (const id of editBtns) {
    const b = document.getElementById(id);
    if (b) b.disabled = locked;
  }
  const palette = document.getElementById('palette-panel');
  if (palette) palette.classList.toggle('editing-locked', locked);
  if (locked) {
    uiState.wireStartPin = null;
    uiState.hoveredHole = null;
    uiState.selectedCompId = null;
    uiState.selectedWireId = null;
    if (uiState.toolMode === 'wire') {
      uiState.toolMode = 'select';
      document.getElementById('btn-wire-mode')?.classList.remove('active');
    }
  }
}

function undo() {
  if (sim.running) return showLockBanner('Stop simulation to undo circuit edits.');
  const prev = uiState.undoStack.pop();
  if (!prev) return;
  uiState.redoStack.push({
    components: structuredClone(sim.components),
    wires: structuredClone(sim.wires),
    code: sim.code,
  });
  sim.components = prev.components;
  sim.wires = prev.wires;
  sim.code = prev.code;
  el.codeEditor.value = sim.code;
  updateCodeLines();
  sim.reanalyzeCircuit();
  renderAll();
}

function redo() {
  if (sim.running) return showLockBanner('Stop simulation to redo circuit edits.');
  const next = uiState.redoStack.pop();
  if (!next) return;
  uiState.undoStack.push({
    components: structuredClone(sim.components),
    wires: structuredClone(sim.wires),
    code: sim.code,
  });
  sim.components = next.components;
  sim.wires = next.wires;
  sim.code = next.code;
  el.codeEditor.value = sim.code;
  updateCodeLines();
  sim.reanalyzeCircuit();
  renderAll();
}

function formatSimTime(ms) {
  const totalSec = Math.floor((ms || 0) / 1000);
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function fitCanvasToViewport() {
  const rect = el.canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  // Compute bounding box including breadboard (65..650) and all placed components
  let minX = 56, minY = 20, maxX = 656, maxY = 390;
  if (sim.components.length > 0) {
    for (const c of sim.components) {
      const def = COMPONENT_DEFS[c.type];
      const w = def?.width || 80;
      const h = def?.height || 80;
      minX = Math.min(minX, c.x - 20);
      minY = Math.min(minY, c.y - 22);
      maxX = Math.max(maxX, c.x + w + 25);
      maxY = Math.max(maxY, c.y + h + 30);
    }
  }
  const contentW = Math.max(280, maxX - minX);
  const contentH = Math.max(220, maxY - minY);
  const scale = Math.min(1.15, Math.max(0.42, Math.min(rect.width / contentW, rect.height / contentH) * 0.92));
  uiState.zoom = Number(scale.toFixed(2));
  uiState.panX = Math.round((rect.width - contentW * uiState.zoom) / 2 - minX * uiState.zoom);
  uiState.panY = Math.round((rect.height - contentH * uiState.zoom) / 2 - minY * uiState.zoom);
  renderCanvas();
}

function loadScenario(scenarioObj, challengeObj = null) {
  sound.reset();
  uiState.activeScenarioId = scenarioObj.id;
  uiState.activeChallenge = challengeObj;
  uiState.selectedCompId = null;
  uiState.selectedWireId = null;
  uiState.wireStartPin = null;
  uiState.undoStack = [];
  uiState.redoStack = [];

  sim.loadCircuit(scenarioObj);
  el.circuitTitle.textContent = challengeObj ? `Challenge: ${challengeObj.title}` : scenarioObj.title;
  el.scenarioSelect.value = scenarioObj.id;
  el.codeEditor.value = sim.code;
  updateCodeLines();
  syncWorldControlsFromPhysics();
  el.codeError.classList.add('hidden');

  if (challengeObj) {
    el.challengeBanner.classList.remove('hidden');
    el.challengeTitle.textContent = `🏆 ${challengeObj.title}`;
    el.challengeGoal.textContent = challengeObj.goal;
  } else {
    el.challengeBanner.classList.add('hidden');
  }

  switchPage('simulator');
  setMobileTab('canvas');
  renderAll();
  requestAnimationFrame(fitCanvasToViewport);
}

function createBlankCircuit() {
  if (sim.running) return showLockBanner('Stop simulation before creating a new project.');
  const blank = SCENARIOS.find((s) => s.id === 'new_project');
  if (blank) {
    loadScenario(blank);
    return;
  }
  pushUndoSnapshot();
  uiState.activeChallenge = null;
  el.challengeBanner.classList.add('hidden');
  sim.loadCircuit({ components: [], wires: [], code: '' });
  el.circuitTitle.textContent = 'New Project';
  el.codeEditor.value = sim.code;
  updateCodeLines();
  syncWorldControlsFromPhysics();
  renderAll();
  requestAnimationFrame(fitCanvasToViewport);
}

function syncWorldControlsFromPhysics() {
  const p = sim.physics;
  el.ctrlTemp.value = p.ambientTempC;
  el.ctrlHum.value = p.humidityPct;
  el.ctrlDist.value = p.obstacleDistCm;
  el.ctrlLux.value = p.ambientLux;
  el.ctrlSoil.value = p.soilMoisturePct;
  el.ctrlPot.value = p.potentiometerPct;
  el.ctrlIr.checked = Boolean(p.irObstacle);
  el.ctrlClosedLoop.checked = Boolean(p.closedLoopEnabled);
  el.ctrlNoise.checked = Boolean(p.sensorNoiseEnabled);
  updateWorldReadouts();
}

function updateWorldReadouts() {
  const p = sim.physics;
  el.valTemp.textContent = `${Number(p.ambientTempC).toFixed(1)} °C`;
  el.valHum.textContent = `${Math.round(p.humidityPct)} %`;
  el.valDist.textContent = `${Number(p.obstacleDistCm).toFixed(1)} cm`;
  el.valLux.textContent = `${Math.round(p.ambientLux)} lx`;
  el.valSoil.textContent = `${Math.round(p.soilMoisturePct)} %`;
  el.valPot.textContent = `${Math.round(p.potentiometerPct)} %`;

  el.mTemp.textContent = `${Number(p.ambientTempC).toFixed(1)} °C`;
  el.mHum.textContent = `${Math.round(p.humidityPct)} %`;
  el.mDist.textContent = `${Number(p.obstacleDistCm).toFixed(1)} cm`;
  el.mLux.textContent = `${Math.round(p.ambientLux)} lx`;
}

function updateCodeLines() {
  const count = el.codeEditor.value.split('\n').length;
  el.codeLines.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
}

function renderCategories() {
  el.catList.innerHTML = CATEGORIES.map(
    (cat) => `
      <button class="cat-btn ${uiState.activeCategory === cat.id ? 'active' : ''}" data-cat="${cat.id}">
        <span>${cat.label}</span>
      </button>`
  ).join('');
}

function renderPalette() {
  const prevScroll = el.paletteGrid.scrollTop;
  const q = uiState.searchQuery.trim().toLowerCase();
  const defs = Object.values(COMPONENT_DEFS).filter((d) => {
    if (d.paletteGroup === 'led_variant' && !q) return false;
    const catOk = uiState.activeCategory === 'all' || d.category === uiState.activeCategory;
    const qOk = !q || d.name.toLowerCase().includes(q) || d.subtitle.toLowerCase().includes(q);
    return catOk && qOk;
  });

  const groups = new Map();
  for (const d of defs) {
    if (!groups.has(d.category)) groups.set(d.category, []);
    groups.get(d.category).push(d);
  }

  if (groups.size === 0) {
    el.paletteGrid.innerHTML = `<div style="padding:16px;color:#64748b;font-size:0.82rem;">No matching components found.</div>`;
    return;
  }

  el.paletteGrid.innerHTML = Array.from(groups.entries())
    .map(([catId, items]) => {
      const catLabel = CATEGORIES.find((c) => c.id === catId)?.label || catId;
      const hasLedPicker = catId === 'outputs' && !q;
      return `
        <div class="palette-group-card">
          <div class="palette-group-head">${catLabel}</div>
          <div class="palette-items">
            ${items
              .map((item) => {
                if (item.paletteGroup === 'led_picker' && !q) {
                  return `
                    <button type="button" class="part-card ${uiState.ledPickerOpen ? 'picker-open' : ''}" data-led-picker="true" title="Choose from 5 LED colors">
                      <div class="part-thumb">${renderComponentSvg({ type: 'led_red' }, {})}</div>
                      <span class="part-name">LED (5 Types)</span>
                      <span class="led-dots-bar" aria-hidden="true">
                        <i style="background:#ef4444"></i><i style="background:#22c55e"></i><i style="background:#3b82f6"></i><i style="background:#facc15"></i><i style="background:#f8fafc;border:1px solid #94a3b8"></i>
                      </span>
                    </button>`;
                }
                return `
                  <button type="button" class="part-card" data-add-type="${item.type}" title="Tap to add ${item.name}">
                    <div class="part-thumb">${renderComponentSvg({ type: item.type }, {})}</div>
                    <span class="part-name">${item.name}</span>
                  </button>`;
              })
              .join('')}
          </div>
          ${
            hasLedPicker && uiState.ledPickerOpen
              ? `<div class="led-picker-tray">
                   <div class="led-tray-title">Select LED Type (5)</div>
                   <div class="led-tray-grid">
                     ${LED_VARIANTS.map(
                       (v) => `
                       <button type="button" class="led-swatch-btn" data-add-type="${v.type}" title="Add ${v.name} (${v.subtitle})">
                         <span class="led-swatch-icon">${renderComponentSvg({ type: v.type }, {})}</span>
                         <small>${v.shortName}</small>
                       </button>`
                     ).join('')}
                   </div>
                 </div>`
              : ''
          }
        </div>`;
    })
    .join('');
  el.paletteGrid.scrollTop = prevScroll;
}

function formatEndpointLabel(compId, pinId) {
  if (compId === 'breadboard') {
    const hole = getBreadboardHole(pinId);
    return hole ? `Breadboard • ${hole.label}` : `Breadboard • ${pinId}`;
  }
  const sc = sim.components.find((c) => c.id === compId);
  const def = sc ? COMPONENT_DEFS[sc.type] : null;
  const pinLbl = def?.pins.find((p) => p.id === pinId)?.label || pinId;
  return `${def?.name || sc?.id || compId} • ${pinLbl}`;
}

function renderCanvas() {
  renderCircuitCanvas(el.canvas, sim, uiState);
  if (uiState.wireStartPin && !sim.running) {
    const srcLabel = formatEndpointLabel(uiState.wireStartPin.compId, uiState.wireStartPin.pinId);
    el.wireHint.textContent = `Wiring from ${srcLabel} → Tap target pin or breadboard hole`;
    el.wireHint.classList.remove('hidden');
  } else if (uiState.hoveredHole && !sim.running) {
    const bus = getBreadboardBusInfo(uiState.hoveredHole.busId);
    el.wireHint.textContent = `Breadboard ${uiState.hoveredHole.label} • ${bus?.label || ''} (Tap to wire)`;
    el.wireHint.classList.remove('hidden');
  } else if (!showingLockBanner) {
    el.wireHint.classList.add('hidden');
  }

  if (sim.physics.roverMode) {
    el.roverOverlay.classList.remove('hidden');
    el.roverOverlay.innerHTML = renderRoverArenaSvg(sim.physics.rover, sim.running);
  } else {
    el.roverOverlay.classList.add('hidden');
  }
}

function renderTelemetry() {
  el.btnStart.disabled = sim.running;
  el.btnStop.disabled = !sim.running;
  el.simTime.textContent = formatSimTime(sim.vm?.simMillis || 0);

  el.statusPill.textContent = sim.running ? '● Simulation Running' : '● Idle';
  el.statusPill.className = `status-pill ${sim.running ? 'running' : 'idle'}`;

  const lines = sim.serialCurrentLine ? [...sim.serialLines, sim.serialCurrentLine] : sim.serialLines;
  el.serialOutput.textContent = lines.join('\n') || '// Serial Monitor ready (9600 baud)';
  el.serialOutput.scrollTop = el.serialOutput.scrollHeight;

  updateWorldReadouts();
  if (sim.physics.closedLoopEnabled && sim.running) {
    el.ctrlTemp.value = sim.physics.ambientTempC;
    el.ctrlSoil.value = sim.physics.soilMoisturePct;
    el.ctrlDist.value = sim.physics.obstacleDistCm;
  }

  el.liveChart.innerHTML = renderLiveChartSvg(sim.telemetryHistory);
  renderDiagnostics();
}

function renderDiagnostics() {
  const warnings = sim.circuit?.warnings || [];
  if (warnings.length === 0) {
    el.diagBadge.classList.add('hidden');
    const okHtml = `<div class="diag-item ok">✓ All wired components powered &amp; electrically valid.</div>`;
    el.diagList.innerHTML = okHtml;
    el.diagModalBody.innerHTML = okHtml;
  } else {
    el.diagBadge.textContent = String(warnings.length);
    el.diagBadge.classList.remove('hidden');
    const html = warnings
      .map((w) => `<div class="diag-item ${w.severity}">${w.severity === 'error' ? '⛔' : '⚠'} ${w.message}</div>`)
      .join('');
    el.diagList.innerHTML = html;
    el.diagModalBody.innerHTML = html;
  }

  if (sim.compileError) {
    el.codeError.textContent = sim.compileError;
    el.codeError.classList.remove('hidden');
  } else {
    el.codeError.classList.add('hidden');
  }
}

function renderAll() {
  updateEditingLockUI();
  renderCanvas();
  renderTelemetry();
}

function switchPage(pageId) {
  uiState.activePage = pageId;
  document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${pageId}`));
  document.querySelectorAll('.nav-pill').forEach((b) => b.classList.toggle('active', b.dataset.page === pageId));
  document.querySelectorAll('.mb-btn[data-page]').forEach((b) => b.classList.toggle('active', b.dataset.page === pageId));
  document.getElementById('mobile-subtabs').classList.toggle('hidden', pageId !== 'simulator');

  if (pageId === 'learn') renderLearnPage();
  if (pageId === 'projects') renderProjectsPage();
  if (pageId === 'challenges') renderChallengesPage();
  if (pageId === 'community') renderCommunityPage();
  if (pageId === 'simulator') requestAnimationFrame(fitCanvasToViewport);
}

function setMobileTab(tab) {
  uiState.mobileTab = tab;
  el.simPage.setAttribute('data-mtab', tab);
  document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mtab === tab));
  if (tab === 'code') setDockTab('code');
  if (tab === 'world') setDockTab('world');
  if (tab === 'canvas') requestAnimationFrame(fitCanvasToViewport);
}

function setDockTab(tab) {
  uiState.dockTab = tab;
  document.querySelectorAll('.dock-tab').forEach((b) => b.classList.toggle('active', b.dataset.dtab === tab));
  document.getElementById('dock-code').classList.toggle('active', tab === 'code');
  document.getElementById('dock-world').classList.toggle('active', tab === 'world');
}

function addComponentToCanvas(type) {
  if (sim.running) return showLockBanner('Stop simulation to add components.');
  const def = COMPONENT_DEFS[type];
  if (!def) return;
  pushUndoSnapshot();
  const offset = (sim.components.length % 6) * 24;
  const newComp = {
    id: `${type.slice(0, 4)}_${Date.now().toString(36).slice(-4)}`,
    type,
    x: 110 + offset,
    y: 120 + offset,
  };
  sim.components.push(newComp);
  uiState.selectedCompId = newComp.id;
  sim.reanalyzeCircuit();
  setMobileTab('canvas');
  renderAll();
}

function inferWireColor(compIdA, pinIdA, compIdB, pinIdB) {
  const checkOne = (cid, pid) => {
    if (cid === 'breadboard') {
      if (pid.startsWith('TOP_POS') || pid.startsWith('BOT_POS')) return '#ef4444';
      if (pid.startsWith('TOP_NEG') || pid.startsWith('BOT_NEG')) return '#1e293b';
      return null;
    }
    const comp = sim.components.find((c) => c.id === cid);
    const role = COMPONENT_DEFS[comp?.type]?.pins.find((p) => p.id === pid)?.role || '';
    if (role.includes('gnd') || role === 'cathode') return '#1e293b';
    if (role.includes('vcc') || role.includes('power') || role === 'vin') return '#ef4444';
    if (role.includes('i2c')) return '#3b82f6';
    return null;
  };
  return checkOne(compIdA, pinIdA) || checkOne(compIdB, pinIdB) || '#22c55e';
}

function handlePinTap(compId, pinId) {
  if (sim.running) {
    showLockBanner('Circuit wiring is locked while running. Click Stop to edit wires.');
    return;
  }
  if (!uiState.wireStartPin) {
    uiState.wireStartPin = { compId, pinId };
    renderCanvas();
    return;
  }
  const start = uiState.wireStartPin;
  if (start.compId === compId && start.pinId === pinId) {
    uiState.wireStartPin = null;
    renderCanvas();
    return;
  }

  pushUndoSnapshot();
  const color = inferWireColor(start.compId, start.pinId, compId, pinId);
  sim.wires.push({
    id: `w_${Date.now().toString(36)}`,
    from: { compId: start.compId, pinId: start.pinId },
    to: { compId, pinId },
    color,
  });
  uiState.wireStartPin = null;
  uiState.hoveredHole = null;
  sim.reanalyzeCircuit();
  renderAll();
}

function deleteSelected() {
  if (sim.running) return showLockBanner('Stop simulation to delete wires or components.');
  if (uiState.selectedWireId) {
    pushUndoSnapshot();
    sim.wires = sim.wires.filter((w) => w.id !== uiState.selectedWireId);
    uiState.selectedWireId = null;
    sim.reanalyzeCircuit();
    renderAll();
    return;
  }
  if (uiState.selectedCompId) {
    pushUndoSnapshot();
    const cid = uiState.selectedCompId;
    sim.components = sim.components.filter((c) => c.id !== cid);
    sim.wires = sim.wires.filter((w) => w.from.compId !== cid && w.to.compId !== cid);
    uiState.selectedCompId = null;
    sim.reanalyzeCircuit();
    renderAll();
  }
}

// Secondary pages renderers
function renderLearnPage() {
  document.getElementById('learn-grid').innerHTML = LEARN_LESSONS.map(
    (l) => `
      <div class="info-card">
        <div>
          <span class="card-badge">${l.level} • ${l.duration}</span>
          <h3>${l.title}</h3>
          <p>${l.summary}</p>
          <div class="formula-box">${l.formula}</div>
        </div>
        <button class="btn-apply" data-load-scenario="${l.scenarioId}">Open Live Circuit ▶</button>
      </div>`
  ).join('');
}

function renderProjectsPage() {
  document.getElementById('projects-grid').innerHTML = SCENARIOS.map(
    (s) => `
      <div class="info-card">
        <div>
          <span class="card-badge">${s.badge} • ${s.difficulty}</span>
          <h3>${s.title}</h3>
          <p>${s.description}</p>
        </div>
        <button class="btn-start" data-load-scenario="${s.id}">Load Scenario ▶</button>
      </div>`
  ).join('');
}

function renderChallengesPage() {
  document.getElementById('challenges-grid').innerHTML = CHALLENGES.map(
    (c) => `
      <div class="info-card">
        <div>
          <span class="card-badge">${c.difficulty} • ${c.points} XP</span>
          <h3>${c.title}</h3>
          <p>${c.goal}</p>
        </div>
        <button class="btn-apply" data-start-challenge="${c.id}">Start Challenge ▶</button>
      </div>`
  ).join('');
}

function getSavedBuilds() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function renderCommunityPage() {
  const saved = getSavedBuilds();
  const cards = [
    ...saved.map(
      (b, idx) => `
      <div class="info-card">
        <div>
          <span class="card-badge">Saved Local Build</span>
          <h3>${b.title}</h3>
          <p>${b.components.length} components • ${b.wires.length} wires</p>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn-start" data-load-saved="${idx}">Load ▶</button>
          <button class="btn-reset" data-del-saved="${idx}">Delete</button>
        </div>
      </div>`
    ),
    ...SCENARIOS.slice(0, 3).map(
      (s) => `
      <div class="info-card">
        <div>
          <span class="card-badge">ARVO Featured Blueprint</span>
          <h3>${s.title}</h3>
          <p>${s.description}</p>
        </div>
        <button class="btn-apply" data-load-scenario="${s.id}">Remix in Simulator ▶</button>
      </div>`
    ),
  ];
  document.getElementById('community-grid').innerHTML = cards.join('');
}

// Canvas Pointer Dragging, Panning & Real Breadboard Hole Interaction
let dragState = null;

function screenToWorld(clientX, clientY) {
  const rect = el.canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left - uiState.panX) / uiState.zoom,
    y: (clientY - rect.top - uiState.panY) / uiState.zoom,
  };
}

function setupCanvasInteractions() {
  el.canvas.addEventListener('pointerdown', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-btn]');
    if (toggleBtn) {
      e.stopPropagation();
      const cid = toggleBtn.dataset.toggleBtn;
      clearTimeout(quickTapReleaseTimer);
      const cur = Boolean(sim.componentStates[cid]?.pressed);
      sim.componentStates[cid] = { ...sim.componentStates[cid], pressed: !cur };
      sim.reanalyzeCircuit();
      renderCanvas();
      return;
    }

    const toggleSw = e.target.closest('[data-toggle-sw]');
    if (toggleSw) {
      e.stopPropagation();
      const cid = toggleSw.dataset.toggleSw;
      const cur = sim.componentStates[cid]?.position === 'R' ? 'L' : 'R';
      sim.componentStates[cid] = { ...sim.componentStates[cid], position: cur };
      sim.reanalyzeCircuit();
      renderCanvas();
      return;
    }

    const toggleIr = e.target.closest('[data-toggle-ir]');
    if (toggleIr) {
      e.stopPropagation();
      sim.physics.irObstacle = !sim.physics.irObstacle;
      el.ctrlIr.checked = sim.physics.irObstacle;
      renderCanvas();
      return;
    }

    const cycleLdr = e.target.closest('[data-cycle-ldr]');
    if (cycleLdr) {
      e.stopPropagation();
      const cur = sim.physics.ambientLux;
      sim.physics.ambientLux = cur < 50 ? 250 : cur < 500 ? 850 : 10;
      el.ctrlLux.value = sim.physics.ambientLux;
      updateWorldReadouts();
      renderCanvas();
      return;
    }

    const pinBtn = e.target.closest('.pin-dot');
    if (pinBtn) {
      e.stopPropagation();
      if (sim.running) {
        showLockBanner('Circuit wiring is locked during simulation. Click Stop to edit.');
        return;
      }
      handlePinTap(pinBtn.dataset.compId, pinBtn.dataset.pinId);
      return;
    }

    const wireGrp = e.target.closest('.wire-group');
    if (wireGrp) {
      e.stopPropagation();
      if (sim.running) {
        showLockBanner('Wire editing is locked during simulation. Click Stop to edit.');
        return;
      }
      uiState.selectedWireId = wireGrp.dataset.wireId;
      uiState.selectedCompId = null;
      renderCanvas();
      return;
    }

    const compEl = e.target.closest('.canvas-comp');
    if (compEl && uiState.toolMode !== 'pan') {
      e.stopPropagation();
      const cid = compEl.dataset.compId;
      const comp = sim.components.find((c) => c.id === cid);
      if (!comp) return;

      // When simulation is RUNNING: lock layout/wiring editing, and make input components directly interactive!
      if (sim.running) {
        if (comp.type === 'push_button') {
          clearTimeout(quickTapReleaseTimer);
          sim.componentStates[cid] = { ...sim.componentStates[cid], pressed: true };
          activeButtonHold = { compId: cid, startMs: Date.now() };
          sim.reanalyzeCircuit();
          renderCanvas();
          return;
        }
        if (comp.type === 'slide_switch') {
          const nextPos = sim.componentStates[cid]?.position === 'R' ? 'L' : 'R';
          sim.componentStates[cid] = { ...sim.componentStates[cid], position: nextPos };
          sim.reanalyzeCircuit();
          renderCanvas();
          return;
        }
        if (comp.type === 'potentiometer') {
          dragState = {
            kind: 'pot',
            startX: e.clientX,
            origPct: sim.physics.potentiometerPct,
            moved: false,
          };
          return;
        }
        if (comp.type === 'ir_sensor') {
          sim.physics.irObstacle = !sim.physics.irObstacle;
          el.ctrlIr.checked = sim.physics.irObstacle;
          renderCanvas();
          return;
        }
        if (comp.type === 'ldr') {
          const cur = sim.physics.ambientLux;
          sim.physics.ambientLux = cur < 50 ? 250 : cur < 500 ? 850 : 10;
          el.ctrlLux.value = sim.physics.ambientLux;
          updateWorldReadouts();
          renderCanvas();
          return;
        }
        if (comp.type === 'arduino_uno') {
          const world = screenToWorld(e.clientX, e.clientY);
          const lx = world.x - comp.x;
          const ly = world.y - comp.y;
          if (lx >= 16 && lx <= 42 && ly >= 4 && ly <= 24) {
            sim.stop();
            sim.start();
            renderAll();
            return;
          }
        }
        showLockBanner('Circuit editing locked while simulation is running. Click Stop to move/wire.');
        return;
      }

      // Stopped: full drag & selection editing
      uiState.selectedCompId = cid;
      uiState.selectedWireId = null;
      dragState = {
        kind: 'comp',
        compId: cid,
        startX: e.clientX,
        startY: e.clientY,
        origX: comp.x,
        origY: comp.y,
        pushedUndo: false,
      };
      renderCanvas();
      return;
    }

    // Check if user tapped an exposed breadboard hole (only editable when simulation is stopped)
    if (uiState.toolMode !== 'pan') {
      const world = screenToWorld(e.clientX, e.clientY);
      const hole = findNearestBreadboardHole(world.x, world.y, 7.5);
      if (hole) {
        e.stopPropagation();
        if (sim.running) {
          showLockBanner('Breadboard wiring locked during simulation. Click Stop to edit.');
          return;
        }
        uiState.hoveredHole = hole;
        handlePinTap('breadboard', hole.id);
        return;
      }
    }

    // Empty canvas drag -> Pan (works both when stopped and running)
    uiState.selectedCompId = null;
    uiState.selectedWireId = null;
    dragState = {
      kind: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origPanX: uiState.panX,
      origPanY: uiState.panY,
    };
    renderCanvas();
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragState) {
      if (!sim.running && e.target && el.canvas.contains(e.target) && !e.target.closest('.canvas-comp, .pin-dot')) {
        const world = screenToWorld(e.clientX, e.clientY);
        const hole = findNearestBreadboardHole(world.x, world.y, 7.5);
        if ((hole?.id || null) !== (uiState.hoveredHole?.id || null)) {
          uiState.hoveredHole = hole;
          renderCanvas();
        }
      } else if (uiState.hoveredHole) {
        uiState.hoveredHole = null;
        renderCanvas();
      }
      return;
    }

    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    if (dragState.kind === 'pan') {
      uiState.panX = dragState.origPanX + dx;
      uiState.panY = dragState.origPanY + dy;
      renderCanvas();
    } else if (dragState.kind === 'pot') {
      if (Math.abs(dx) >= 4) dragState.moved = true;
      const nextPct = Math.max(0, Math.min(100, Math.round(dragState.origPct + dx * 0.7)));
      sim.physics.potentiometerPct = nextPct;
      el.ctrlPot.value = nextPct;
      updateWorldReadouts();
      renderCanvas();
    } else if (dragState.kind === 'comp') {
      const comp = sim.components.find((c) => c.id === dragState.compId);
      if (!comp) return;
      if (!dragState.pushedUndo && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        pushUndoSnapshot();
        dragState.pushedUndo = true;
      }
      let nextX = Math.round((dragState.origX + dx / uiState.zoom) / 4) * 4;
      let nextY = Math.round((dragState.origY + dy / uiState.zoom) / 4) * 4;

      // Snap pluggable component leads cleanly onto breadboard sockets
      if (BREADBOARD_PLUGGABLE_TYPES.has(comp.type)) {
        const def = COMPONENT_DEFS[comp.type];
        const pin0 = def?.pins[0];
        if (pin0) {
          const snapHole = findNearestBreadboardHole(nextX + pin0.x, nextY + pin0.y, 8);
          if (snapHole) {
            nextX = Math.round((snapHole.x - pin0.x) * 10) / 10;
            nextY = Math.round((snapHole.y - pin0.y) * 10) / 10;
            comp.mountedOnBreadboard = true;
            uiState.hoveredHole = snapHole;
          } else {
            comp.mountedOnBreadboard = false;
            uiState.hoveredHole = null;
          }
        }
      }

      comp.x = nextX;
      comp.y = nextY;
      renderCanvas();
    }
  });

  window.addEventListener('pointerup', () => {
    if (activeButtonHold) {
      const { compId, startMs } = activeButtonHold;
      activeButtonHold = null;
      const elapsed = Date.now() - startMs;
      if (elapsed < 160) {
        // Guarantee a clean 160ms pulse so fast game loops catch quick taps reliably
        quickTapReleaseTimer = setTimeout(() => {
          sim.componentStates[compId] = { ...sim.componentStates[compId], pressed: false };
          sim.reanalyzeCircuit();
          renderCanvas();
        }, Math.max(60, 160 - elapsed));
      } else {
        sim.componentStates[compId] = { ...sim.componentStates[compId], pressed: false };
        sim.reanalyzeCircuit();
        renderCanvas();
      }
    }
    if (dragState?.kind === 'pot' && !dragState.moved) {
      const cur = sim.physics.potentiometerPct;
      const nextPct = cur >= 100 ? 0 : Math.min(100, Math.round((cur + 25) / 25) * 25);
      sim.physics.potentiometerPct = nextPct;
      el.ctrlPot.value = nextPct;
      updateWorldReadouts();
      renderCanvas();
    }
    if (dragState?.kind === 'comp') {
      uiState.hoveredHole = null;
      sim.reanalyzeCircuit();
      renderAll();
    }
    dragState = null;
  });
}

function bindEvents() {
  // Top & Bottom page navigation
  document.addEventListener('click', (e) => {
    const pageBtn = e.target.closest('[data-page]');
    if (pageBtn) {
      switchPage(pageBtn.dataset.page);
      return;
    }

    const mJump = e.target.closest('[data-mtab-jump]');
    if (mJump) {
      switchPage('simulator');
      setMobileTab(mJump.dataset.mtabJump);
      return;
    }

    const segBtn = e.target.closest('.seg-btn');
    if (segBtn) {
      setMobileTab(segBtn.dataset.mtab);
      return;
    }

    const dockBtn = e.target.closest('.dock-tab');
    if (dockBtn) {
      setDockTab(dockBtn.dataset.dtab);
      return;
    }

    const catBtn = e.target.closest('.cat-btn');
    if (catBtn) {
      uiState.activeCategory = catBtn.dataset.cat;
      renderCategories();
      renderPalette();
      return;
    }

    const ledPickerBtn = e.target.closest('[data-led-picker]');
    if (ledPickerBtn) {
      uiState.ledPickerOpen = !uiState.ledPickerOpen;
      renderPalette();
      return;
    }

    const partCard = e.target.closest('[data-add-type]');
    if (partCard) {
      uiState.ledPickerOpen = false;
      renderPalette();
      addComponentToCanvas(partCard.dataset.addType);
      return;
    }

    const loadSc = e.target.closest('[data-load-scenario]');
    if (loadSc) {
      const sc = SCENARIOS.find((s) => s.id === loadSc.dataset.loadScenario);
      if (sc) loadScenario(sc);
      return;
    }

    const startChal = e.target.closest('[data-start-challenge]');
    if (startChal) {
      const chal = CHALLENGES.find((c) => c.id === startChal.dataset.startChallenge);
      const base = SCENARIOS.find((s) => s.id === chal?.scenarioId);
      if (chal && base) {
        const mutated = chal.mutate(structuredClone(base));
        loadScenario(mutated, chal);
      }
      return;
    }

    const loadSaved = e.target.closest('[data-load-saved]');
    if (loadSaved) {
      const saved = getSavedBuilds();
      const b = saved[Number(loadSaved.dataset.loadSaved)];
      if (b) loadScenario(b);
      return;
    }

    const delSaved = e.target.closest('[data-del-saved]');
    if (delSaved) {
      const saved = getSavedBuilds();
      saved.splice(Number(delSaved.dataset.delSaved), 1);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      renderCommunityPage();
    }
  });

  el.scenarioSelect.addEventListener('change', (e) => {
    const sc = SCENARIOS.find((s) => s.id === e.target.value);
    if (sc) loadScenario(sc);
  });

  el.partSearch.addEventListener('input', (e) => {
    uiState.searchQuery = e.target.value;
    renderPalette();
  });

  document.getElementById('btn-new-circuit').addEventListener('click', createBlankCircuit);
  document.getElementById('btn-undo').addEventListener('click', undo);
  document.getElementById('btn-redo').addEventListener('click', redo);
  document.getElementById('btn-delete-selected').addEventListener('click', deleteSelected);

  document.getElementById('btn-wire-mode').addEventListener('click', (e) => {
    uiState.toolMode = uiState.toolMode === 'wire' ? 'select' : 'wire';
    uiState.wireStartPin = null;
    e.currentTarget.classList.toggle('active', uiState.toolMode === 'wire');
    document.getElementById('btn-pan-mode').classList.remove('active');
    renderCanvas();
  });

  document.getElementById('btn-pan-mode').addEventListener('click', (e) => {
    uiState.toolMode = uiState.toolMode === 'pan' ? 'select' : 'pan';
    e.currentTarget.classList.toggle('active', uiState.toolMode === 'pan');
    document.getElementById('btn-wire-mode').classList.remove('active');
  });

  document.getElementById('btn-toggle-code').addEventListener('click', () => setDockTab('code'));
  document.getElementById('btn-toggle-world').addEventListener('click', () => setDockTab('world'));

  document.getElementById('btn-mobile-drawer').addEventListener('click', () => {
    switchPage('simulator');
    setMobileTab(uiState.mobileTab === 'parts' ? 'canvas' : 'parts');
  });

  // Simulation controls
  el.btnStart.addEventListener('click', () => {
    sound.unlock();
    sim.code = el.codeEditor.value;
    const res = sim.start();
    if (!res.ok) {
      renderDiagnostics();
    }
    sound.sync(sim);
    renderAll();
  });

  el.btnStop.addEventListener('click', () => {
    sim.stop();
    sound.reset();
    renderAll();
  });

  el.btnReset.addEventListener('click', () => {
    sim.reset();
    sound.reset();
    syncWorldControlsFromPhysics();
    renderAll();
  });

  document.getElementById('btn-apply-code').addEventListener('click', () => {
    sound.unlock();
    sim.code = el.codeEditor.value;
    const res = sim.start();
    if (!res.ok) renderDiagnostics();
    sound.sync(sim);
    renderAll();
    if (window.innerWidth <= 1080) setMobileTab('canvas');
  });

  document.getElementById('btn-sound-toggle').addEventListener('click', (e) => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    e.currentTarget.textContent = sound.muted ? '🔇' : '🔊';
    e.currentTarget.title = sound.muted ? 'Sound Muted (Click to Unmute)' : 'Sound On (Click to Mute)';
  });

  document.getElementById('btn-zoom-in').addEventListener('click', () => {
    uiState.zoom = Math.min(2, Number((uiState.zoom + 0.12).toFixed(2)));
    renderCanvas();
  });
  document.getElementById('btn-zoom-out').addEventListener('click', () => {
    uiState.zoom = Math.max(0.35, Number((uiState.zoom - 0.12).toFixed(2)));
    renderCanvas();
  });
  document.getElementById('btn-zoom-fit').addEventListener('click', fitCanvasToViewport);

  // Serial monitor
  document.getElementById('btn-clear-serial').addEventListener('click', () => {
    sim.serialLines = [];
    sim.serialCurrentLine = '';
    renderTelemetry();
  });

  el.serialForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sim.sendSerialCommand(el.serialCmd.value);
    el.serialCmd.value = '';
    renderTelemetry();
  });

  // Code line numbers sync
  el.codeEditor.addEventListener('input', updateCodeLines);
  el.codeEditor.addEventListener('scroll', () => {
    el.codeLines.scrollTop = el.codeEditor.scrollTop;
  });

  // Real-World sliders
  el.ctrlTemp.addEventListener('input', (e) => {
    sim.physics.ambientTempC = parseFloat(e.target.value);
    updateWorldReadouts();
  });
  el.ctrlHum.addEventListener('input', (e) => {
    sim.physics.humidityPct = parseFloat(e.target.value);
    updateWorldReadouts();
  });
  el.ctrlDist.addEventListener('input', (e) => {
    sim.physics.obstacleDistCm = parseFloat(e.target.value);
    updateWorldReadouts();
  });
  el.ctrlLux.addEventListener('input', (e) => {
    sim.physics.ambientLux = parseFloat(e.target.value);
    updateWorldReadouts();
  });
  el.ctrlSoil.addEventListener('input', (e) => {
    sim.physics.soilMoisturePct = parseFloat(e.target.value);
    updateWorldReadouts();
  });
  el.ctrlPot.addEventListener('input', (e) => {
    sim.physics.potentiometerPct = parseFloat(e.target.value);
    updateWorldReadouts();
    if (!sim.running) renderCanvas();
  });
  el.ctrlIr.addEventListener('change', (e) => {
    sim.physics.irObstacle = e.target.checked;
    if (!sim.running) renderCanvas();
  });
  el.ctrlClosedLoop.addEventListener('change', (e) => {
    sim.physics.closedLoopEnabled = e.target.checked;
  });
  el.ctrlNoise.addEventListener('change', (e) => {
    sim.physics.sensorNoiseEnabled = e.target.checked;
  });

  // Diagnostics modal
  document.getElementById('btn-diagnostics').addEventListener('click', () => {
    el.diagModal.classList.remove('hidden');
  });
  document.getElementById('btn-close-diag').addEventListener('click', () => {
    el.diagModal.classList.add('hidden');
  });
  el.diagModal.addEventListener('click', (e) => {
    if (e.target === el.diagModal) el.diagModal.classList.add('hidden');
  });

  // Challenge verify
  document.getElementById('btn-verify-challenge').addEventListener('click', () => {
    if (!uiState.activeChallenge) return;
    const result = uiState.activeChallenge.verify(sim);
    el.diagModalBody.innerHTML = `<div class="diag-item ${result.passed ? 'ok' : 'warning'}"><strong>${result.passed ? '🎉 Challenge Passed!' : 'Not Quite Yet'}</strong><br/>${result.message}</div>`;
    el.diagModal.classList.remove('hidden');
  });

  document.getElementById('btn-exit-challenge').addEventListener('click', () => {
    uiState.activeChallenge = null;
    el.challengeBanner.classList.add('hidden');
    loadScenario(SCENARIOS.find((s) => s.id === 'climate_proximity') || SCENARIOS[0]);
  });

  // Save / Export community builds
  document.getElementById('btn-save-build').addEventListener('click', () => {
    const saved = getSavedBuilds();
    saved.unshift({
      id: `custom_${Date.now()}`,
      title: `${el.circuitTitle.textContent} (Saved)`,
      components: structuredClone(sim.components),
      wires: structuredClone(sim.wires),
      code: el.codeEditor.value,
      physics: structuredClone(sim.physics),
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved.slice(0, 12)));
    renderCommunityPage();
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const payload = JSON.stringify(
      {
        app: 'ARVO Robotics Lab',
        title: el.circuitTitle.textContent,
        components: sim.components,
        wires: sim.wires,
        code: el.codeEditor.value,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'arvo-circuit.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && uiState.wireStartPin) {
      uiState.wireStartPin = null;
      renderCanvas();
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'INPUT') {
      deleteSelected();
    }
  });

  window.addEventListener('resize', fitCanvasToViewport);
}

// Animation Loop (throttled DOM refresh for smooth mobile touch & text selection)
let lastTs = performance.now();
let lastRenderTs = 0;
let lastSerialKey = '';

function loop(ts) {
  const dt = Math.min(50, ts - lastTs);
  lastTs = ts;
  if (sim.running) {
    sim.step(dt);
    sound.sync(sim);
    if (!dragState && ts - lastRenderTs >= 65) {
      lastRenderTs = ts;
      renderCanvas();
      renderTelemetrySmart();
    }
  }
  requestAnimationFrame(loop);
}

function renderTelemetrySmart() {
  el.btnStart.disabled = sim.running;
  el.btnStop.disabled = !sim.running;
  el.simTime.textContent = formatSimTime(sim.vm?.simMillis || 0);

  el.statusPill.textContent = sim.running ? '● Simulation Running' : '● Idle';
  el.statusPill.className = `status-pill ${sim.running ? 'running' : 'idle'}`;

  const lines = sim.serialCurrentLine ? [...sim.serialLines, sim.serialCurrentLine] : sim.serialLines;
  const serialKey = `${lines.length}:${sim.serialCurrentLine}`;
  if (serialKey !== lastSerialKey) {
    lastSerialKey = serialKey;
    el.serialOutput.textContent = lines.join('\n') || '// Serial Monitor ready (9600 baud)';
    el.serialOutput.scrollTop = el.serialOutput.scrollHeight;
  }

  updateWorldReadouts();
  if (sim.physics.closedLoopEnabled && sim.running) {
    el.ctrlTemp.value = sim.physics.ambientTempC;
    el.ctrlSoil.value = sim.physics.soilMoisturePct;
    el.ctrlDist.value = sim.physics.obstacleDistCm;
  }

  el.liveChart.innerHTML = renderLiveChartSvg(sim.telemetryHistory);
  renderDiagnostics();
}

function init() {
  el.scenarioSelect.innerHTML = SCENARIOS.map((s) =>
    `<option value="${s.id}">${s.id === 'new_project' ? '+ New Project' : s.title}</option>`
  ).join('');
  renderCategories();
  renderPalette();
  setupCanvasInteractions();
  bindEvents();
  setMobileTab('canvas');
  const defaultScenario = SCENARIOS.find((s) => s.id === 'climate_proximity') || SCENARIOS[0];
  loadScenario(defaultScenario);
  requestAnimationFrame(loop);
}

init();
