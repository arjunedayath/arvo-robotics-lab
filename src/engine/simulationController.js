/**
 * ARVO Simulation Controller
 * Bridges CircuitGraph + PhysicsWorld + ArduinoVM into a coherent real-time simulation loop.
 */

import { LED_TYPES, getComponentDef } from '../components/catalog.js';
import { analyzeCircuit } from './circuitGraph.js';
import { ArduinoVM, compileSketch, normalizeAnalogPin, normalizePin } from './arduinoVM.js';
import { createDefaultPhysics, distanceToEchoMicros, stepPhysics } from './physicsWorld.js';
import { OledFramebuffer } from './oledCanvas.js';

export class SimulationController {
  constructor() {
    this.components = [];
    this.wires = [];
    this.componentStates = {};
    this.code = '';
    this.physics = createDefaultPhysics();

    this.running = false;
    this.compiled = null;
    this.compileError = null;
    this.vm = null;
    this.circuit = null;

    // MCU pin electrical state
    this.pinModes = {}; // pinId -> 0(INPUT), 1(OUTPUT), 2(INPUT_PULLUP)
    this.pinPwm = {}; // pinId -> 0..255
    this.servoTargets = {}; // pinId -> angle 0..180
    this.buzzerTones = {}; // pinId -> freq Hz
    this.buzzerTimers = {}; // pinId -> remaining ms (optional duration)

    // Serial buffer
    this.serialLines = [];
    this.serialCurrentLine = '';
    this.serialRxQueue = [];

    // Display buffers
    this.lcd = {
      initialized: false,
      backlight: true,
      rows: ['                ', '                '],
      cursorCol: 0,
      cursorRow: 0,
    };
    this.oled = new OledFramebuffer();

    // Live visual actuator states (keyed by compId)
    this.actuatorVisuals = {};
    this.telemetryHistory = [];
    this._lastSampleMs = -1000;
  }

  loadCircuit({ components, wires, code, physics, componentStates }) {
    this.stop();
    this.components = structuredClone(components || []);
    this.wires = structuredClone(wires || []);
    this.code = code || '';
    this.componentStates = structuredClone(componentStates || {});
    this.physics = {
      ...createDefaultPhysics(),
      ...(physics ? structuredClone(physics) : {}),
    };
    this.resetRuntimeState();
    this.reanalyzeCircuit();
  }

  reanalyzeCircuit() {
    this.circuit = analyzeCircuit(this.components, this.wires, this.componentStates, this.physics);
    this._evaluateActuators(0);
    return this.circuit;
  }

  resetRuntimeState() {
    this.pinModes = {};
    this.pinPwm = {};
    this.servoTargets = {};
    this.buzzerTones = {};
    this.buzzerTimers = {};
    this.serialLines = [];
    this.serialCurrentLine = '';
    this.serialRxQueue = [];
    this.lcd = {
      initialized: false,
      backlight: false,
      rows: ['                ', '                '],
      cursorCol: 0,
      cursorRow: 0,
    };
    if (this.oled?.reset) this.oled.reset();
    else this.oled = new OledFramebuffer();
    this.actuatorVisuals = {};
    this.telemetryHistory = [];
    this._lastSampleMs = -1000;
    this.vm = null;
    this.compileError = null;
  }

  compileCurrentCode() {
    try {
      this.compiled = compileSketch(this.code);
      this.compileError = null;
      return { ok: true };
    } catch (err) {
      this.compiled = null;
      this.compileError = err.message;
      return { ok: false, error: err.message };
    }
  }

  start() {
    this.reanalyzeCircuit();
    if (!this.circuit?.mcu) {
      this.running = false;
      this.compileError = 'Add a microcontroller (Arduino Uno R3 or ESP32) from Parts to run simulation.';
      return { ok: false, error: this.compileError };
    }
    if (this.circuit?.shortCircuit) {
      this.running = false;
      this.compileError = 'Cannot start: Short circuit detected between VCC and GND.';
      return { ok: false, error: this.compileError };
    }
    const res = this.compileCurrentCode();
    if (!res.ok) {
      this.running = false;
      return res;
    }

    this.resetRuntimeState();
    const bridge = this._createHardwareBridge();
    this.vm = new ArduinoVM(this.compiled, bridge);
    this.running = true;
    // Execute setup() + first loop slice immediately so LCD/Serial populate crisply
    this.step(50);
    return { ok: true };
  }

  stop() {
    this.running = false;
  }

  reset() {
    this.stop();
    this.resetRuntimeState();
    if (this.physics.roverMode) {
      this.physics.rover.x = 65;
      this.physics.rover.y = 100;
      this.physics.rover.headingDeg = 0;
      this.physics.rover.leftPwm = 0;
      this.physics.rover.rightPwm = 0;
      this.physics.rover.servoNeckDeg = 90;
      this.physics.rover.collisionCount = 0;
      this.physics.rover.trail = [{ x: 65, y: 100 }];
    }
    this.reanalyzeCircuit();
  }

  sendSerialCommand(text) {
    const trimmed = String(text ?? '').trim();
    if (!trimmed) return;
    this.serialLines.push(`> ${trimmed}`);
    if (this.serialLines.length > 120) this.serialLines.shift();
    this.serialRxQueue.push(trimmed);
  }

  _mcuType() {
    return this.circuit?.mcu?.type || 'arduino_uno';
  }

  _createHardwareBridge() {
    const mcuType = () => this._mcuType();

    return {
      pinMode: (pin, mode) => {
        const id = normalizePin(pin, mcuType());
        this.pinModes[id] = Number(mode) || 0;
      },
      digitalWrite: (pin, val) => {
        const id = normalizePin(pin, mcuType());
        this.pinPwm[id] = val ? 255 : 0;
      },
      analogWrite: (pin, val) => {
        const id = normalizePin(pin, mcuType());
        const v = Math.max(0, Math.min(255, Math.round(Number(val) || 0)));
        this.pinPwm[id] = v;
      },
      digitalRead: (pin) => {
        const id = normalizePin(pin, mcuType());
        const attached = this.circuit.getComponentsOnMcuPin(id);
        for (const item of attached) {
          if (item.comp.type === 'ir_sensor' && item.pinId === 'OUT' && this.circuit.isCompPowered(item.comp)) {
            return this.physics.irObstacle ? 0 : 1; // Active-LOW IR obstacle module
          }
          if (item.comp.type === 'push_button') {
            const pressed = Boolean(this.componentStates[item.comp.id]?.pressed);
            const otherPin = item.pinId === 'P1' ? 'P2' : 'P1';
            if (this.circuit.isNetConnectedToGnd(item.comp.id, otherPin)) {
              // Button wired to GND (INPUT_PULLUP or external pullup resistor)
              if (pressed) return 0;
              return (this.pinModes[id] === 2 || this.circuit.hasPullResistorToPower(item.comp.id, item.pinId)) ? 1 : 0;
            }
            if (this.circuit.isNetConnectedToPowerRail(item.comp.id, otherPin)) {
              // Button wired to 5V or 3.3V rail
              return pressed ? 1 : 0;
            }
          }
          if (item.comp.type === 'slide_switch') {
            const st = this.componentStates[item.comp.id]?.position === 'R' ? 'R' : 'L';
            if (this.circuit.isNetConnectedTo5V(item.comp.id, st)) return 1;
            if (this.circuit.isNetConnectedToGnd(item.comp.id, st)) return 0;
          }
        }
        return (this.pinPwm[id] ?? 0) >= 128 ? 1 : 0;
      },
      analogRead: (pin) => {
        const id = normalizeAnalogPin(pin, mcuType());
        const volts = this.circuit.readAnalogVoltage(id);
        const maxAdc = mcuType() === 'esp32' ? 4095 : 1023;
        return Math.round((volts / this.circuit.mcuVref) * maxAdc);
      },
      pulseIn: (pin) => {
        const id = normalizePin(pin, mcuType());
        const attached = this.circuit.getComponentsOnMcuPin(id);
        for (const item of attached) {
          if (item.comp.type === 'ultrasonic' && item.pinId === 'ECHO' && this.circuit.isCompPowered(item.comp)) {
            const trigMcuPin = this.circuit.getMcuPinForComponentPin(item.comp.id, 'TRIG');
            if (trigMcuPin) {
              return distanceToEchoMicros(
                this.physics.obstacleDistCm,
                this.physics.ambientTempC,
                this.physics.sensorNoiseEnabled
              );
            }
          }
        }
        return 0;
      },
      dhtReadTemperature: (pin) => {
        const id = normalizePin(pin, mcuType());
        const attached = this.circuit.getComponentsOnMcuPin(id);
        for (const item of attached) {
          if (item.comp.type === 'dht11' && item.pinId === 'DATA' && this.circuit.isCompPowered(item.comp)) {
            const jitter = this.physics.sensorNoiseEnabled ? (Math.random() - 0.5) * 0.2 : 0;
            return Number((this.physics.ambientTempC + jitter).toFixed(1));
          }
        }
        return NaN;
      },
      dhtReadHumidity: (pin) => {
        const id = normalizePin(pin, mcuType());
        const attached = this.circuit.getComponentsOnMcuPin(id);
        for (const item of attached) {
          if (item.comp.type === 'dht11' && item.pinId === 'DATA' && this.circuit.isCompPowered(item.comp)) {
            const jitter = this.physics.sensorNoiseEnabled ? (Math.random() - 0.5) * 0.6 : 0;
            return Math.round(this.physics.humidityPct + jitter);
          }
        }
        return NaN;
      },
      servoAttach: (pin) => {
        const id = normalizePin(pin, mcuType());
        if (this.servoTargets[id] === undefined) this.servoTargets[id] = 90;
      },
      servoWrite: (pin, angle) => {
        const id = normalizePin(pin, mcuType());
        this.servoTargets[id] = angle;
      },
      tone: (pin, freq, durMs) => {
        const id = normalizePin(pin, mcuType());
        this.buzzerTones[id] = Number(freq) || 1000;
        if (durMs !== undefined && Number(durMs) > 0) {
          this.buzzerTimers[id] = Number(durMs);
        } else {
          delete this.buzzerTimers[id];
        }
      },
      noTone: (pin) => {
        const id = normalizePin(pin, mcuType());
        this.buzzerTones[id] = 0;
        delete this.buzzerTimers[id];
      },
      serialPrint: (text, newline) => {
        this.serialCurrentLine += text;
        if (newline) {
          this.serialLines.push(this.serialCurrentLine);
          this.serialCurrentLine = '';
          if (this.serialLines.length > 120) this.serialLines.shift();
        }
      },
      serialAvailable: () => this.serialRxQueue.length,
      serialReadString: () => (this.serialRxQueue.length ? this.serialRxQueue.shift() : ''),

      lcdInit: () => {
        if (this._hasReadyI2C('lcd_16x2')) {
          this.lcd.initialized = true;
        }
      },
      lcdBacklight: (on) => {
        if (this._hasReadyI2C('lcd_16x2')) {
          this.lcd.backlight = Boolean(on);
        }
      },
      lcdClear: () => {
        if (!this._hasReadyI2C('lcd_16x2')) return;
        this.lcd.rows = ['                ', '                '];
        this.lcd.cursorCol = 0;
        this.lcd.cursorRow = 0;
      },
      lcdSetCursor: (col, row) => {
        this.lcd.cursorCol = Math.max(0, Math.min(15, col));
        this.lcd.cursorRow = Math.max(0, Math.min(1, row));
      },
      lcdPrint: (str) => {
        if (!this._hasReadyI2C('lcd_16x2')) return;
        const rowArr = this.lcd.rows[this.lcd.cursorRow].split('');
        for (let i = 0; i < str.length && this.lcd.cursorCol + i < 16; i++) {
          rowArr[this.lcd.cursorCol + i] = str[i];
        }
        this.lcd.rows[this.lcd.cursorRow] = rowArr.join('');
        this.lcd.cursorCol = Math.min(16, this.lcd.cursorCol + str.length);
      },

      oledInit: () => {
        if (this._hasReadyI2C('oled_096')) {
          this.oled.initialized = true;
          return 1;
        }
        return 0;
      },
      oledClear: () => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.clearDisplay();
      },
      oledDisplay: () => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.display();
      },
      oledSetCursor: (x, y) => {
        this.oled.cursorX = Math.trunc(Number(x) || 0);
        this.oled.cursorY = Math.trunc(Number(y) || 0);
      },
      oledSetTextSize: (s) => {
        this.oled.textSize = Math.max(1, Math.min(4, Math.trunc(Number(s) || 1)));
      },
      oledSetTextColor: (fg, bg) => {
        this.oled.textColor = fg === 0 ? 0 : 1;
        this.oled.textBg = bg === undefined ? this.oled.textColor : (bg === 0 ? 0 : 1);
      },
      oledSetTextWrap: (w) => {
        this.oled.textWrap = Boolean(w);
      },
      oledInvertDisplay: (inv) => {
        this.oled.inverted = Boolean(inv);
      },
      oledPrint: (str, newline) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.print(str, newline);
      },
      oledDrawPixel: (x, y, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawPixel(x, y, c ?? 1);
      },
      oledDrawLine: (x0, y0, x1, y1, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawLine(x0, y0, x1, y1, c ?? 1);
      },
      oledDrawFastHLine: (x, y, w, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawFastHLine(x, y, w, c ?? 1);
      },
      oledDrawFastVLine: (x, y, h, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawFastVLine(x, y, h, c ?? 1);
      },
      oledDrawRect: (x, y, w, h, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawRect(x, y, w, h, c ?? 1);
      },
      oledFillRect: (x, y, w, h, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.fillRect(x, y, w, h, c ?? 1);
      },
      oledDrawRoundRect: (x, y, w, h, r, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawRoundRect(x, y, w, h, r, c ?? 1);
      },
      oledFillRoundRect: (x, y, w, h, r, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.fillRoundRect(x, y, w, h, r, c ?? 1);
      },
      oledDrawCircle: (x, y, r, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawCircle(x, y, r, c ?? 1);
      },
      oledFillCircle: (x, y, r, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.fillCircle(x, y, r, c ?? 1);
      },
      oledDrawTriangle: (x0, y0, x1, y1, x2, y2, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawTriangle(x0, y0, x1, y1, x2, y2, c ?? 1);
      },
      oledFillTriangle: (x0, y0, x1, y1, x2, y2, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.fillTriangle(x0, y0, x1, y1, x2, y2, c ?? 1);
      },
      oledDrawBitmap: (x, y, bmp, w, h, c) => {
        if (!this._hasReadyI2C('oled_096')) return;
        this.oled.drawBitmap(x, y, bmp, w, h, c ?? 1);
      },
    };
  }

  _hasReadyI2C(type) {
    for (const comp of this.components) {
      if (comp.type === type && this.circuit?.i2cDevices.get(comp.id)?.ready) {
        return true;
      }
    }
    return false;
  }

  step(dtMs) {
    if (!this.running || !this.vm) return;

    this.reanalyzeCircuit();
    if (this.circuit?.shortCircuit) {
      this.running = false;
      this.compileError = 'SHORT CIRCUIT: Simulation halted to protect circuit!';
      return;
    }

    this.vm.step(dtMs);
    if (this.vm.error) {
      this.compileError = `Runtime Error: ${this.vm.error}`;
      this.running = false;
      return;
    }

    // Expire timed tone(pin, freq, duration) outputs accurately in virtual time
    for (const [pinId, rem] of Object.entries(this.buzzerTimers)) {
      const nextRem = rem - dtMs;
      if (nextRem <= 0) {
        this.buzzerTones[pinId] = 0;
        delete this.buzzerTimers[pinId];
      } else {
        this.buzzerTimers[pinId] = nextRem;
      }
    }

    const actuatorOutputs = this._evaluateActuators(dtMs / 1000);
    stepPhysics(this.physics, dtMs / 1000, actuatorOutputs);

    // Record telemetry point every 250ms of virtual time
    if (this.vm.simMillis - this._lastSampleMs >= 250) {
      this._lastSampleMs = this.vm.simMillis;
      this.telemetryHistory.push({
        t: this.vm.simMillis,
        temp: this.physics.ambientTempC,
        humidity: this.physics.humidityPct,
        distance: this.physics.obstacleDistCm,
        lux: this.physics.ambientLux,
        moisture: this.physics.soilMoisturePct,
      });
      if (this.telemetryHistory.length > 48) this.telemetryHistory.shift();
    }
  }

  _evaluateActuators(dtSec) {
    const outputs = {
      leftMotorPwm: 0,
      rightMotorPwm: 0,
      fanActive: false,
      pumpActive: false,
      servoNeckDeg: 90,
    };

    if (!this.circuit) return outputs;
    const isRunning = this.running;
    const l298nMotors = new Set();

    // LEDs (Red, Green, Blue, Yellow, White)
    for (const comp of this.components) {
      if (LED_TYPES.has(comp.type)) {
        const topo = this.circuit.ledTopologies.get(comp.id);
        const vf = getComponentDef(comp.type)?.vf ?? 2.0;
        let brightness = 0;
        if (isRunning && topo?.valid) {
          if (topo.mcuPin) {
            brightness = (this.pinPwm[topo.mcuPin] ?? 0) / 255;
          } else if (topo.railVolts) {
            brightness = topo.railVolts >= vf ? 1 : 0;
          }
        }
        this.actuatorVisuals[comp.id] = {
          brightness,
          overcurrent: Boolean(topo?.overcurrent && brightness > 0),
        };
      }

      if (comp.type === 'rgb_led') {
        const gndOk = this.circuit.isNetConnectedToGnd(comp.id, 'K');
        const rPin = this.circuit.getMcuPinForComponentPin(comp.id, 'R');
        const gPin = this.circuit.getMcuPinForComponentPin(comp.id, 'G');
        const bPin = this.circuit.getMcuPinForComponentPin(comp.id, 'B');
        this.actuatorVisuals[comp.id] = {
          r: isRunning && gndOk && rPin ? (this.pinPwm[rPin] ?? 0) : 0,
          g: isRunning && gndOk && gPin ? (this.pinPwm[gPin] ?? 0) : 0,
          b: isRunning && gndOk && bPin ? (this.pinPwm[bPin] ?? 0) : 0,
        };
      }

      if (comp.type === 'servo_sg90') {
        const powered = this.circuit.isCompPowered(comp);
        const sigPin = this.circuit.getMcuPinForComponentPin(comp.id, 'SIG');
        const prev = this.actuatorVisuals[comp.id]?.angle ?? 90;
        let target = prev;
        if (isRunning && powered && sigPin && this.servoTargets[sigPin] !== undefined) {
          target = this.servoTargets[sigPin];
        }
        const maxStep = 450 * Math.max(dtSec, 0.016);
        const diff = target - prev;
        const angle = Math.abs(diff) <= maxStep ? target : prev + Math.sign(diff) * maxStep;
        this.actuatorVisuals[comp.id] = { angle: Math.round(angle), target, powered };
        outputs.servoNeckDeg = angle;
      }

      if (comp.type === 'relay_module') {
        const powered = this.circuit.isCompPowered(comp);
        const inPin = this.circuit.getMcuPinForComponentPin(comp.id, 'IN');
        const active = Boolean(isRunning && powered && inPin && (this.pinPwm[inPin] ?? 0) >= 128);
        this.actuatorVisuals[comp.id] = { active, powered };
        if (active) outputs.pumpActive = true;
      }

      if (comp.type === 'buzzer') {
        const gndOk = this.circuit.isNetConnectedToGnd(comp.id, 'NEG');
        const posPin = this.circuit.getMcuPinForComponentPin(comp.id, 'POS');
        const freq = posPin ? (this.buzzerTones[posPin] || ((this.pinPwm[posPin] ?? 0) >= 128 ? 1200 : 0)) : 0;
        const active = Boolean(isRunning && gndOk && freq > 0);
        this.actuatorVisuals[comp.id] = { active, freq };
      }

      if (comp.type === 'l298n') {
        const powered = this.circuit.isCompPowered(comp);
        let chAPwm = 0;
        let chBPwm = 0;

        if (isRunning && powered) {
          const readPinHigh = (pinId) => {
            const mp = this.circuit.getMcuPinForComponentPin(comp.id, pinId);
            if (mp) return (this.pinPwm[mp] ?? 0) >= 128;
            return this.circuit.isNetConnectedTo5V(comp.id, pinId);
          };
          const readEnablePwm = (pinId) => {
            const mp = this.circuit.getMcuPinForComponentPin(comp.id, pinId);
            if (mp) return this.pinPwm[mp] ?? 0;
            return this.circuit.isNetConnectedTo5V(comp.id, pinId) ? 255 : 255; // ENA/ENB jumper default
          };

          const in1 = readPinHigh('IN1');
          const in2 = readPinHigh('IN2');
          const ena = readEnablePwm('ENA');
          if (in1 && !in2) chAPwm = ena;
          else if (!in1 && in2) chAPwm = -ena;

          const in3 = readPinHigh('IN3');
          const in4 = readPinHigh('IN4');
          const enb = readEnablePwm('ENB');
          if (in3 && !in4) chBPwm = enb;
          else if (!in3 && in4) chBPwm = -enb;
        }

        this.actuatorVisuals[comp.id] = { chAPwm, chBPwm, powered };

        // Propagate to connected DC Motors
        const out1Motors = this.circuit.getConnectedCompPins(comp.id, 'OUT1').filter((x) => x.comp.type === 'dc_motor');
        for (const m of out1Motors) {
          l298nMotors.add(m.comp.id);
          const sign = m.pinId === 'M_POS' ? 1 : -1;
          const motorPwm = chAPwm * sign;
          this.actuatorVisuals[m.comp.id] = { pwm: motorPwm, rpm: Math.round((motorPwm / 255) * 240) };
          outputs.leftMotorPwm = motorPwm;
          if (Math.abs(motorPwm) > 20) outputs.fanActive = true;
        }
        const out3Motors = this.circuit.getConnectedCompPins(comp.id, 'OUT3').filter((x) => x.comp.type === 'dc_motor');
        for (const m of out3Motors) {
          l298nMotors.add(m.comp.id);
          const sign = m.pinId === 'M_POS' ? 1 : -1;
          const motorPwm = chBPwm * sign;
          this.actuatorVisuals[m.comp.id] = { pwm: motorPwm, rpm: Math.round((motorPwm / 255) * 240) };
          outputs.rightMotorPwm = motorPwm;
        }
      }
    }

    // Direct DC motors wired straight to MCU/Relay (e.g. Cooling Fan in Greenhouse)
    for (const comp of this.components) {
      if (comp.type !== 'dc_motor' || l298nMotors.has(comp.id)) continue;
      const gndOk = this.circuit.isNetConnectedToGnd(comp.id, 'M_NEG');
      const posPin = this.circuit.getMcuPinForComponentPin(comp.id, 'M_POS');
      const pwm = isRunning && gndOk && posPin ? (this.pinPwm[posPin] ?? 0) : 0;
      this.actuatorVisuals[comp.id] = { pwm, rpm: Math.round((pwm / 255) * 240) };
      if (pwm > 20) outputs.fanActive = true;
    }

    return outputs;
  }
}
