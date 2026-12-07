/**
 * ARVO Electrical Circuit Graph & Netlist Solver
 *
 * Models:
 * - Conductive nets (wires, breadboard rails/columns, closed switches/buttons)
 * - Short-circuit detection (5V/3V3 directly shorted to GND)
 * - Component power & ground verification
 * - Series-resistor LED current calculation & overcurrent detection
 * - Voltage-divider solver for LDR & pull-up/pull-down buttons
 * - I2C bus (SDA/SCL) & MCU pin mapping
 */

import { COMPONENT_DEFS, LED_TYPES } from '../components/catalog.js';
import {
  BREADBOARD_PLUGGABLE_TYPES,
  findNearestBreadboardHole,
  getBreadboardHole,
} from '../components/breadboard.js';

class UnionFind {
  constructor() {
    this.parent = new Map();
  }
  find(x) {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      return x;
    }
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root);
    }
    let cur = x;
    while (cur !== root) {
      const next = this.parent.get(cur);
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

export function nodeKey(compId, pinId) {
  return `${compId}::${pinId}`;
}

/**
 * Compute LDR resistance (Ohms) from ambient light in Lux.
 * Realistic CdS photoresistor curve: ~100kΩ in dark (1 lux), ~10kΩ at 50 lux, ~1.2kΩ at 500 lux, ~500Ω at 1000 lux.
 */
export function ldrResistanceOhms(lux) {
  const safeLux = Math.max(0.5, Number(lux) || 0.5);
  return Math.round(120000 * Math.pow(safeLux, -0.78));
}

export function analyzeCircuit(components, wires, componentStates = {}, physics = {}) {
  const uf = new UnionFind();
  const compMap = new Map(components.map((c) => [c.id, c]));

  // Register every pin of every component
  for (const comp of components) {
    const def = COMPONENT_DEFS[comp.type];
    if (!def) continue;
    for (const pin of def.pins) {
      uf.find(nodeKey(comp.id, pin.id));
    }
    // Internal MCU ground & duplicate bus pins tied together on PCB
    if (comp.type === 'arduino_uno' || comp.type === 'esp32') {
      const gndPins = def.pins.filter((p) => p.role === 'gnd').map((p) => nodeKey(comp.id, p.id));
      for (let i = 1; i < gndPins.length; i++) {
        uf.union(gndPins[0], gndPins[i]);
      }
      if (comp.type === 'arduino_uno') {
        // Real Uno R3 ties top SDA/SCL pins internally to A4/A5
        uf.union(nodeKey(comp.id, 'SDA'), nodeKey(comp.id, 'A4'));
        uf.union(nodeKey(comp.id, 'SCL'), nodeKey(comp.id, 'A5'));
      }
    }
  }

  // Merge conductive wires (including breadboard tie-point holes -> internal buses)
  const linkBreadboardHole = (holeId) => {
    const hole = getBreadboardHole(holeId);
    if (hole) {
      uf.union(nodeKey('breadboard', holeId), nodeKey('breadboard', hole.busId));
    }
  };

  for (const w of wires) {
    if (!w?.from || !w?.to) continue;
    const fromOk = w.from.compId === 'breadboard' ? Boolean(getBreadboardHole(w.from.pinId)) : compMap.has(w.from.compId);
    const toOk = w.to.compId === 'breadboard' ? Boolean(getBreadboardHole(w.to.pinId)) : compMap.has(w.to.compId);
    if (!fromOk || !toOk) continue;

    if (w.from.compId === 'breadboard') linkBreadboardHole(w.from.pinId);
    if (w.to.compId === 'breadboard') linkBreadboardHole(w.to.pinId);

    uf.union(nodeKey(w.from.compId, w.from.pinId), nodeKey(w.to.compId, w.to.pinId));
  }

  // Merge pins of components plugged directly into breadboard holes
  for (const comp of components) {
    if (!comp.mountedOnBreadboard || !BREADBOARD_PLUGGABLE_TYPES.has(comp.type)) continue;
    const def = COMPONENT_DEFS[comp.type];
    if (!def) continue;
    for (const pin of def.pins) {
      const hole = findNearestBreadboardHole(comp.x + pin.x, comp.y + pin.y, 4.5);
      if (hole) {
        linkBreadboardHole(hole.id);
        uf.union(nodeKey(comp.id, pin.id), nodeKey('breadboard', hole.busId));
      }
    }
  }

  // Merge closed switches & buttons
  for (const comp of components) {
    const st = componentStates[comp.id] || {};
    if (comp.type === 'push_button' && st.pressed) {
      uf.union(nodeKey(comp.id, 'P1'), nodeKey(comp.id, 'P2'));
    } else if (comp.type === 'slide_switch') {
      const side = st.position === 'R' ? 'R' : 'L';
      uf.union(nodeKey(comp.id, 'COM'), nodeKey(comp.id, side));
    }
  }

  // Identify primary MCU
  const mcu = components.find((c) => c.type === 'arduino_uno' || c.type === 'esp32') || null;
  const mcuVref = mcu?.type === 'esp32' ? 3.3 : 5.0;

  // Power nets
  const net5V = mcu ? uf.find(nodeKey(mcu.id, '5V')) : null;
  const net3V3 = mcu ? uf.find(nodeKey(mcu.id, '3V3')) : null;
  const netGND = mcu ? uf.find(nodeKey(mcu.id, 'GND1')) : null;

  const warnings = [];
  let shortCircuit = false;

  if (mcu && netGND) {
    if (net5V && net5V === netGND) {
      shortCircuit = true;
      warnings.push({
        severity: 'error',
        code: 'SHORT_5V_GND',
        message: 'SHORT CIRCUIT: 5V power rail is directly shorted to GND! Check wiring.',
      });
    }
    if (net3V3 && net3V3 === netGND) {
      shortCircuit = true;
      warnings.push({
        severity: 'error',
        code: 'SHORT_3V3_GND',
        message: 'SHORT CIRCUIT: 3.3V power rail is directly shorted to GND! Check wiring.',
      });
    }
    if (net5V && net3V3 && net5V === net3V3) {
      shortCircuit = true;
      warnings.push({
        severity: 'error',
        code: 'SHORT_5V_3V3',
        message: 'SHORT CIRCUIT: 5V and 3.3V rails are shorted together!',
      });
    }
  }

  // Map MCU GPIO pins -> conductive net root
  const mcuPinNets = new Map();
  const netToMcuPins = new Map();
  if (mcu) {
    const def = COMPONENT_DEFS[mcu.type];
    for (const pin of def.pins) {
      if (['digital', 'pwm', 'analog', 'i2c_sda', 'i2c_scl'].includes(pin.role)) {
        const root = uf.find(nodeKey(mcu.id, pin.id));
        mcuPinNets.set(pin.id, root);
        if (!netToMcuPins.has(root)) netToMcuPins.set(root, []);
        netToMcuPins.get(root).push(pin.id);
      }
    }
  }

  // Build resistive edges between nets (resistors + LDR)
  const resistiveEdges = [];
  for (const comp of components) {
    if (comp.type === 'resistor_220' || comp.type === 'resistor_10k') {
      const def = COMPONENT_DEFS[comp.type];
      const n1 = uf.find(nodeKey(comp.id, 'P1'));
      const n2 = uf.find(nodeKey(comp.id, 'P2'));
      resistiveEdges.push({ compId: comp.id, type: comp.type, ohms: def.resistanceOhms, n1, n2 });
    } else if (comp.type === 'ldr') {
      const n1 = uf.find(nodeKey(comp.id, 'P1'));
      const n2 = uf.find(nodeKey(comp.id, 'P2'));
      resistiveEdges.push({
        compId: comp.id,
        type: 'ldr',
        ohms: ldrResistanceOhms(physics.ambientLux ?? 450),
        n1,
        n2,
      });
    }
  }

  function netVoltageRail(netRoot) {
    if (!netRoot) return null;
    if (net5V && netRoot === net5V) return 5.0;
    if (net3V3 && netRoot === net3V3) return 3.3;
    if (netGND && netRoot === netGND) return 0.0;
    return null;
  }

  function isCompPowered(comp) {
    if (!mcu || shortCircuit) return false;
    const def = COMPONENT_DEFS[comp.type];
    if (!def) return false;

    const vccPin = def.pins.find((p) => p.role.startsWith('vcc'));
    const gndPin = def.pins.find((p) => p.role === 'gnd');
    if (!vccPin && !gndPin) return true;

    let vccOk = !vccPin;
    if (vccPin) {
      const vNet = uf.find(nodeKey(comp.id, vccPin.id));
      if (vccPin.role === 'vcc_5v') {
        vccOk = vNet === net5V;
      } else {
        vccOk = vNet === net5V || vNet === net3V3;
      }
    }

    let gndOk = !gndPin;
    if (gndPin) {
      const gNet = uf.find(nodeKey(comp.id, gndPin.id));
      gndOk = gNet === netGND;
    }

    return vccOk && gndOk;
  }

  /**
   * Trace from a net through up to 1 resistive element to find matching MCU pin(s) + series resistance.
   */
  function findSignalSource(startNet) {
    const directPins = netToMcuPins.get(startNet);
    if (directPins && directPins.length > 0) {
      return { mcuPin: directPins[0], seriesOhms: 0, railVolts: null };
    }
    const directRail = netVoltageRail(startNet);
    if (directRail !== null) {
      return { mcuPin: null, seriesOhms: 0, railVolts: directRail };
    }
    // Check 1-hop across resistive edges
    for (const edge of resistiveEdges) {
      const other = edge.n1 === startNet ? edge.n2 : edge.n2 === startNet ? edge.n1 : null;
      if (!other || other === startNet) continue;
      const pins = netToMcuPins.get(other);
      if (pins && pins.length > 0) {
        return { mcuPin: pins[0], seriesOhms: edge.ohms, railVolts: null };
      }
      const rail = netVoltageRail(other);
      if (rail !== null) {
        return { mcuPin: null, seriesOhms: edge.ohms, railVolts: rail };
      }
    }
    return null;
  }

  function findGroundPath(startNet) {
    if (netGND && startNet === netGND) {
      return { connected: true, seriesOhms: 0 };
    }
    for (const edge of resistiveEdges) {
      const other = edge.n1 === startNet ? edge.n2 : edge.n2 === startNet ? edge.n1 : null;
      if (other && netGND && other === netGND) {
        return { connected: true, seriesOhms: edge.ohms };
      }
    }
    return { connected: false, seriesOhms: 0 };
  }

  // Analyze component power & specific topologies
  const powerStatus = new Map();
  const ledTopologies = new Map();
  const i2cDevices = new Map();

  for (const comp of components) {
    if (comp.id === mcu?.id) {
      powerStatus.set(comp.id, { powered: !shortCircuit, reason: shortCircuit ? 'Short circuit' : 'USB 5V' });
      continue;
    }
    const def = COMPONENT_DEFS[comp.type];
    if (!def) continue;

    // Power check for active modules
    const hasPowerPins = def.pins.some((p) => p.role.startsWith('vcc') || p.role === 'gnd');
    if (hasPowerPins && !LED_TYPES.has(comp.type) && !['rgb_led', 'buzzer'].includes(comp.type)) {
      const ok = isCompPowered(comp);
      let reason = 'OK';
      if (!ok) {
        const vccPin = def.pins.find((p) => p.role.startsWith('vcc'));
        const gndPin = def.pins.find((p) => p.role === 'gnd');
        const vOk = !vccPin || uf.find(nodeKey(comp.id, vccPin.id)) === net5V || (vccPin.role !== 'vcc_5v' && uf.find(nodeKey(comp.id, vccPin.id)) === net3V3);
        const gOk = !gndPin || uf.find(nodeKey(comp.id, gndPin.id)) === netGND;
        if (!vOk && !gOk) reason = 'Missing VCC & GND';
        else if (!vOk) reason = vccPin?.role === 'vcc_5v' ? 'VCC must be connected to 5V' : 'Missing VCC (5V/3.3V)';
        else reason = 'Missing GND connection';
        warnings.push({
          severity: 'warning',
          code: 'UNPOWERED_COMPONENT',
          compId: comp.id,
          message: `${def.name}: ${reason}.`,
        });
      }
      powerStatus.set(comp.id, { powered: ok, reason });
    }

    // LED topology check (all 5 LED color variants)
    if (LED_TYPES.has(comp.type)) {
      const aNet = uf.find(nodeKey(comp.id, 'A'));
      const kNet = uf.find(nodeKey(comp.id, 'K'));
      const src = findSignalSource(aNet);
      const gnd = findGroundPath(kNet);
      const totalOhms = (src?.seriesOhms || 0) + (gnd?.seriesOhms || 0);
      const valid = Boolean(src && gnd.connected);
      const overcurrent = valid && totalOhms < 47;
      if (overcurrent) {
        warnings.push({
          severity: 'warning',
          code: 'LED_NO_RESISTOR',
          compId: comp.id,
          message: `LED (${comp.id}) has no current-limiting resistor! Add a 220Ω resistor in series.`,
        });
      }
      ledTopologies.set(comp.id, {
        valid,
        mcuPin: src?.mcuPin || null,
        railVolts: src?.railVolts ?? null,
        totalOhms,
        overcurrent,
      });
    }

    // I2C device check
    if (comp.type === 'lcd_16x2' || comp.type === 'oled_096') {
      const powered = isCompPowered(comp);
      const sdaPin = mcu?.type === 'esp32' ? 'D21' : 'A4';
      const sclPin = mcu?.type === 'esp32' ? 'D22' : 'A5';
      const sdaNet = uf.find(nodeKey(comp.id, 'SDA'));
      const sclNet = uf.find(nodeKey(comp.id, 'SCL'));
      const sdaOk = mcu && sdaNet === mcuPinNets.get(sdaPin);
      const sclOk = mcu && sclNet === mcuPinNets.get(sclPin);
      if (powered && (!sdaOk || !sclOk)) {
        warnings.push({
          severity: 'warning',
          code: 'I2C_WIRING',
          compId: comp.id,
          message: `${def.name}: I2C requires SDA->${sdaPin} and SCL->${sclPin}.`,
        });
      }
      i2cDevices.set(comp.id, {
        ready: Boolean(powered && sdaOk && sclOk && !shortCircuit),
        address: comp.type === 'lcd_16x2' ? 0x27 : 0x3c,
      });
    }
  }

  /**
   * Compute analog voltage (0..Vref) on a given MCU analog pin (e.g. 'A0').
   */
  function readAnalogVoltage(mcuPinId) {
    if (!mcu || shortCircuit) return 0;
    const pinNet = mcuPinNets.get(mcuPinId);
    if (!pinNet) return 0;

    if (net5V && pinNet === net5V) return Math.min(mcuVref, 5.0);
    if (net3V3 && pinNet === net3V3) return Math.min(mcuVref, 3.3);
    if (netGND && pinNet === netGND) return 0;

    // Active analog sensor outputs directly connected to this net
    for (const comp of components) {
      if (comp.type === 'potentiometer' && isCompPowered(comp)) {
        if (uf.find(nodeKey(comp.id, 'SIG')) === pinNet) {
          const pct = Math.max(0, Math.min(100, Number(physics.potentiometerPct ?? 50))) / 100;
          const vccNet = uf.find(nodeKey(comp.id, 'VCC'));
          const vcc = vccNet === net3V3 ? 3.3 : 5.0;
          return vcc * pct;
        }
      }
      if (comp.type === 'soil_moisture' && isCompPowered(comp)) {
        if (uf.find(nodeKey(comp.id, 'AOUT')) === pinNet) {
          // Capacitive soil sensor: dry = high voltage (~0.85*Vref), wet = low voltage (~0.30*Vref)
          const moisture = Math.max(0, Math.min(100, Number(physics.soilMoisturePct ?? 45))) / 100;
          return mcuVref * (0.85 - 0.55 * moisture);
        }
      }
    }

    // Resistive voltage divider (e.g. LDR + 10k resistor between VCC and GND)
    let gTop = 0; // Conductance sum (1/R) to VCC
    let iTop = 0; // Current sum V_rail / R
    let gBot = 0; // Conductance sum (1/R) to GND
    for (const edge of resistiveEdges) {
      const other = edge.n1 === pinNet ? edge.n2 : edge.n2 === pinNet ? edge.n1 : null;
      if (!other || other === pinNet) continue;
      const r = Math.max(1, edge.ohms);
      const rail = netVoltageRail(other);
      if (rail !== null) {
        if (rail > 0) {
          gTop += 1 / r;
          iTop += rail / r;
        } else {
          gBot += 1 / r;
        }
      }
    }
    if (gTop + gBot > 0) {
      return Math.min(mcuVref, iTop / (gTop + gBot));
    }

    return 0;
  }

  /**
   * Resolve which component pin is connected to a given MCU pin (for sensors/actuators).
   */
  function getComponentsOnMcuPin(mcuPinId) {
    const net = mcuPinNets.get(mcuPinId);
    if (!net) return [];
    const matches = [];
    for (const comp of components) {
      if (comp.id === mcu?.id) continue;
      const def = COMPONENT_DEFS[comp.type];
      if (!def) continue;
      for (const pin of def.pins) {
        if (uf.find(nodeKey(comp.id, pin.id)) === net) {
          matches.push({ comp, pinId: pin.id });
        }
      }
    }
    return matches;
  }

  /**
   * Find MCU pin connected to a specific component's pin.
   */
  function getMcuPinForComponentPin(compId, pinId) {
    const net = uf.find(nodeKey(compId, pinId));
    const pins = netToMcuPins.get(net);
    return pins && pins.length > 0 ? pins[0] : null;
  }

  /**
   * Find component pin connected to another component pin (e.g., L298N OUT1/OUT2 -> DC Motor).
   */
  function getConnectedCompPins(compId, pinId) {
    const net = uf.find(nodeKey(compId, pinId));
    const result = [];
    for (const comp of components) {
      if (comp.id === compId) continue;
      const def = COMPONENT_DEFS[comp.type];
      if (!def) continue;
      for (const pin of def.pins) {
        if (uf.find(nodeKey(comp.id, pin.id)) === net) {
          result.push({ comp, pinId: pin.id });
        }
      }
    }
    return result;
  }

  function isNetConnectedToGnd(compId, pinId) {
    if (!netGND) return false;
    return uf.find(nodeKey(compId, pinId)) === netGND;
  }

  function isNetConnectedTo5V(compId, pinId) {
    if (!net5V) return false;
    return uf.find(nodeKey(compId, pinId)) === net5V;
  }

  function isNetConnectedToPowerRail(compId, pinId) {
    const net = uf.find(nodeKey(compId, pinId));
    return Boolean((net5V && net === net5V) || (net3V3 && net === net3V3));
  }

  function hasPullResistorToPower(compId, pinId) {
    const net = uf.find(nodeKey(compId, pinId));
    for (const edge of resistiveEdges) {
      const other = edge.n1 === net ? edge.n2 : edge.n2 === net ? edge.n1 : null;
      if (other && ((net5V && other === net5V) || (net3V3 && other === net3V3))) return true;
    }
    return false;
  }

  return {
    mcu,
    mcuVref,
    shortCircuit,
    warnings,
    powerStatus,
    ledTopologies,
    i2cDevices,
    isCompPowered,
    readAnalogVoltage,
    getComponentsOnMcuPin,
    getMcuPinForComponentPin,
    getConnectedCompPins,
    isNetConnectedToGnd,
    isNetConnectedTo5V,
    isNetConnectedToPowerRail,
    hasPullResistorToPower,
    findSignalSource,
    findGroundPath,
    getNetRoot: (compId, pinId) => uf.find(nodeKey(compId, pinId)),
  };
}
