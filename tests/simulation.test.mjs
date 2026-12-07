import test from 'node:test';
import assert from 'node:assert/strict';

import { SimulationController } from '../src/engine/simulationController.js';
import { SCENARIOS, CHALLENGES } from '../src/engine/scenarios.js';
import { ldrResistanceOhms } from '../src/engine/circuitGraph.js';
import { distanceToEchoMicros } from '../src/engine/physicsWorld.js';
import { getBreadboardHole } from '../src/components/breadboard.js';

test('Scenario 1: Smart Climate & Proximity Station computes real sensor & actuator states', () => {
  const sc = SCENARIOS.find((s) => s.id === 'climate_proximity');
  const sim = new SimulationController();
  sim.loadCircuit(sc);

  const startRes = sim.start();
  assert.equal(startRes.ok, true, startRes.error);
  assert.equal(sim.circuit.shortCircuit, false);
  assert.equal(sim.circuit.warnings.length, 0, `Unexpected warnings: ${JSON.stringify(sim.circuit.warnings)}`);

  // Step 1 second so loop runs completely
  sim.step(1000);

  // LCD should show 28.5 C and 62 %
  assert.match(sim.lcd.rows[0], /28\.5/);
  assert.match(sim.lcd.rows[1], /62/);

  // Distance is 15.2cm (< 20cm), so Alert LED should be ON and Servo target should be 90
  assert.equal(sim.actuatorVisuals['led1'].brightness, 1);
  assert.equal(sim.actuatorVisuals['led1'].overcurrent, false);
  assert.equal(sim.actuatorVisuals['srv1'].target, 90);

  // Move obstacle far away (60 cm) and keep temp 28.5 (< 32) -> LED OFF, Servo 0
  sim.physics.obstacleDistCm = 60;
  sim.step(1000);
  assert.equal(sim.actuatorVisuals['led1'].brightness, 0);
  assert.equal(sim.actuatorVisuals['srv1'].target, 0);

  // Raise ambient temp > 32 C -> Alert triggers again even when obstacle is far!
  sim.physics.ambientTempC = 35.4;
  sim.step(1000);
  assert.equal(sim.actuatorVisuals['led1'].brightness, 1);
  assert.equal(sim.actuatorVisuals['srv1'].target, 90);
  assert.match(sim.lcd.rows[0], /35\.4/);
});

test('New Project loads an empty breadboard and requires an MCU before starting simulation', () => {
  const sc = SCENARIOS.find((s) => s.id === 'new_project');
  assert.ok(sc, 'new_project should exist in SCENARIOS');
  assert.equal(SCENARIOS[0].id, 'new_project', 'New Project should be first in SCENARIOS');
  assert.equal(SCENARIOS.some((s) => s.id === 'autonomous_rover'), false, 'Autonomous Rover should be removed');

  const sim = new SimulationController();
  sim.loadCircuit(sc);
  assert.equal(sim.components.length, 0);
  assert.equal(sim.wires.length, 0);

  const res = sim.start();
  assert.equal(res.ok, false);
  assert.match(res.error, /microcontroller/i);
});

test('Scenario 3: Smart Night Streetlight voltage divider responds accurately to lux and IR motion', () => {
  const sc = SCENARIOS.find((s) => s.id === 'smart_streetlight');
  const sim = new SimulationController();
  sim.loadCircuit(sc);
  assert.equal(sim.start().ok, true);

  // Night (15 lux), no motion -> dim streetlight (PWM 110), relay ON, buzzer OFF
  sim.step(600);
  assert.equal(sim.actuatorVisuals['rel1'].active, true);
  assert.ok(sim.actuatorVisuals['led1'].brightness > 0.3 && sim.actuatorVisuals['led1'].brightness < 0.6);
  assert.equal(sim.actuatorVisuals['buz1'].active, false);

  // Night + IR obstacle -> full brightness (1.0) + buzzer active
  sim.physics.irObstacle = true;
  sim.step(600);
  assert.equal(sim.actuatorVisuals['led1'].brightness, 1);
  assert.equal(sim.actuatorVisuals['buz1'].active, true);

  // Daylight (800 lux) -> streetlight OFF, relay OFF, buzzer OFF
  sim.physics.ambientLux = 800;
  sim.step(600);
  assert.equal(sim.actuatorVisuals['rel1'].active, false);
  assert.equal(sim.actuatorVisuals['led1'].brightness, 0);
  assert.equal(sim.actuatorVisuals['buz1'].active, false);
});

test('Scenario 4: ESP32 Smart Greenhouse drives closed-loop pump & fan and updates OLED', () => {
  const sc = SCENARIOS.find((s) => s.id === 'greenhouse_esp32');
  const sim = new SimulationController();
  sim.loadCircuit(sc);
  assert.equal(sim.start().ok, true);

  const initialMoisture = sim.physics.soilMoisturePct;
  const initialTemp = sim.physics.ambientTempC;

  for (let i = 0; i < 40; i++) sim.step(100);

  assert.ok(sim.oled.lines.some((l) => l.includes('Temp:')), 'OLED should render Temp');
  assert.ok(sim.physics.soilMoisturePct > initialMoisture, 'Pump should raise soil moisture');
  assert.ok(sim.physics.ambientTempC < initialTemp, 'Cooling fan should lower ambient temp');
});

test('Scenario 5: Servo Gate responds to potentiometer & push button override', () => {
  const sc = SCENARIOS.find((s) => s.id === 'servo_gate_control');
  const sim = new SimulationController();
  sim.loadCircuit(sc);
  assert.equal(sim.start().ok, true);

  sim.physics.potentiometerPct = 50;
  sim.step(300);
  assert.ok(Math.abs(sim.actuatorVisuals['srv1'].target - 90) <= 2);

  // Press push button -> overrides servo to 180 deg
  sim.componentStates['btn1'] = { pressed: true };
  sim.step(300);
  assert.equal(sim.actuatorVisuals['srv1'].target, 180);
  assert.match(sim.lcd.rows[0], /OVERRIDE/);
});

test('Fault detection: Short circuit, missing ground, and LED overcurrent are detected accurately', () => {
  const climateSc = SCENARIOS.find((s) => s.id === 'climate_proximity');
  const sc = structuredClone(climateSc);
  const sim = new SimulationController();

  // 1. LED overcurrent challenge
  const ledChal = CHALLENGES.find((c) => c.id === 'chal_led_resistor');
  const brokenLedSc = ledChal.mutate(structuredClone(sc));
  sim.loadCircuit(brokenLedSc);
  sim.start();
  assert.equal(sim.circuit.ledTopologies.get('led1').overcurrent, true);
  assert.equal(ledChal.verify(sim).passed, false);

  // 2. Missing GND challenge -> DHT returns NaN
  const gndChal = CHALLENGES.find((c) => c.id === 'chal_missing_gnd');
  const brokenGndSc = gndChal.mutate(structuredClone(sc));
  sim.loadCircuit(brokenGndSc);
  sim.start();
  sim.step(900);
  assert.match(sim.lcd.rows[0], /nan/i);
  assert.equal(gndChal.verify(sim).passed, false);

  // 3. Direct 5V->GND short circuit halts start
  const shortedSc = structuredClone(sc);
  shortedSc.wires.push({ id: 'short', from: { compId: 'uno1', pinId: '5V' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#000' });
  sim.loadCircuit(shortedSc);
  const res = sim.start();
  assert.equal(res.ok, false);
  assert.equal(sim.circuit.shortCircuit, true);

  // 4. Real Uno R3 top SDA/SCL/GND0 pins work identically to A4/A5/GND1
  const topI2cSc = structuredClone(climateSc);
  topI2cSc.wires = topI2cSc.wires.map((w) => {
    if (w.to.compId === 'uno1' && w.to.pinId === 'A4') return { ...w, to: { compId: 'uno1', pinId: 'SDA' } };
    if (w.to.compId === 'uno1' && w.to.pinId === 'A5') return { ...w, to: { compId: 'uno1', pinId: 'SCL' } };
    if (w.to.compId === 'uno1' && w.to.pinId === 'GND1') return { ...w, to: { compId: 'uno1', pinId: 'GND0' } };
    return w;
  });
  sim.loadCircuit(topI2cSc);
  assert.equal(sim.start().ok, true);
  sim.step(900);
  assert.match(sim.lcd.rows[0], /28\.5/);
});

test('Physics helpers: LDR curve and temperature-compensated ultrasonic pulse width', () => {
  assert.ok(ldrResistanceOhms(5) > ldrResistanceOhms(500));
  const us20 = distanceToEchoMicros(20, 20, false);
  // At 20C, speed = 343.42 m/s -> 2*20 / 0.034342 = 1165 us
  assert.ok(us20 >= 1150 && us20 <= 1180, `Expected ~1165us, got ${us20}`);
});

test('Breadboard electrical connectivity: power rails, vertical columns, center trough isolation, and mounted LED/resistor', () => {
  const sim = new SimulationController();
  const hole20f = getBreadboardHole('B_20_f');
  const hole24f = getBreadboardHole('B_24_f');
  const ledX = hole24f.x - 15; // LED A at col 24, K at col 25
  const ledY = hole24f.y - 56;
  const resX = hole20f.x - 6; // Resistor P1 at col 20, P2 at col 24
  const resY = hole20f.y - 15;

  sim.loadCircuit({
    components: [
      { id: 'uno1', type: 'arduino_uno', x: 80, y: 150 },
      { id: 'dht1', type: 'dht11', x: 200, y: 30 },
      { id: 'res1', type: 'resistor_220', x: resX, y: resY, mountedOnBreadboard: true },
      { id: 'led1', type: 'led_red', x: ledX, y: ledY, mountedOnBreadboard: true },
    ],
    wires: [
      // Power breadboard top +/- rails from Uno
      { id: 'w1', from: { compId: 'uno1', pinId: '5V' }, to: { compId: 'breadboard', pinId: 'TOP_POS_1' }, color: '#ef4444' },
      { id: 'w2', from: { compId: 'uno1', pinId: 'GND0' }, to: { compId: 'breadboard', pinId: 'TOP_NEG_1' }, color: '#1e293b' },
      // Connect DHT11 through different holes on the breadboard rails + column 10 (a..e)
      { id: 'w3', from: { compId: 'breadboard', pinId: 'TOP_POS_14' }, to: { compId: 'dht1', pinId: 'VCC' }, color: '#ef4444' },
      { id: 'w4', from: { compId: 'breadboard', pinId: 'TOP_NEG_18' }, to: { compId: 'dht1', pinId: 'GND' }, color: '#1e293b' },
      { id: 'w5', from: { compId: 'uno1', pinId: 'D2' }, to: { compId: 'breadboard', pinId: 'T_10_a' }, color: '#22c55e' },
      { id: 'w6', from: { compId: 'breadboard', pinId: 'T_10_e' }, to: { compId: 'dht1', pinId: 'DATA' }, color: '#22c55e' },
      // Connect D6 to col 20 (B_20_j) -> Resistor (20f..24f) -> LED (24f..25f) -> GND via col 25 (B_25_j -> BOT_NEG_1) -> Uno GND
      { id: 'w7', from: { compId: 'uno1', pinId: 'D6' }, to: { compId: 'breadboard', pinId: 'B_20_j' }, color: '#f59e0b' },
      { id: 'w8', from: { compId: 'breadboard', pinId: 'B_25_j' }, to: { compId: 'breadboard', pinId: 'BOT_NEG_2' }, color: '#1e293b' },
      { id: 'w9', from: { compId: 'breadboard', pinId: 'BOT_NEG_24' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
    ],
    code: `#include <DHT.h>
DHT dht(2, DHT11);
void setup() {
  Serial.begin(9600);
  dht.begin();
  pinMode(6, OUTPUT);
  digitalWrite(6, HIGH);
}
void loop() {
  Serial.print("T=");
  Serial.println(dht.readTemperature(), 1);
  delay(500);
}`,
  });

  assert.equal(sim.start().ok, true);
  sim.step(600);
  // DHT11 should read 28.5 through breadboard rails and column 10
  assert.ok(sim.serialLines.some((l) => l.includes('T=28.5')), `Expected T=28.5 in ${JSON.stringify(sim.serialLines)}`);
  // Mounted LED through mounted Resistor should be ON with NO overcurrent warning
  assert.equal(sim.actuatorVisuals['led1'].brightness, 1);
  assert.equal(sim.actuatorVisuals['led1'].overcurrent, false);
  // Center trough isolation check: T_10_a must NOT equal B_10_f
  assert.notEqual(
    sim.circuit.getNetRoot('breadboard', 'T_10_a'),
    sim.circuit.getNetRoot('breadboard', 'B_10_f')
  );
});

test('Scenario 6: ESP32 OLED Flappy Bird renders graphics primitives (fillRect, fillCircle, drawPixel, drawLine) and responds to push button', () => {
  const sc = SCENARIOS.find((s) => s.id === 'esp32_flappy_oled');
  assert.ok(sc, 'esp32_flappy_oled scenario should exist');
  const sim = new SimulationController();
  sim.loadCircuit(sc);
  assert.equal(sim.start().ok, true, sim.compileError);
  sim.step(100);

  // Title screen renders "FLAPPY BIRD" text AND graphics (circle, pipe fillRect, ground drawLine)
  assert.equal(sim.oled.initialized, true);
  assert.ok(sim.oled.lines.some((l) => l.includes('FLAPPY BIRD')));
  const pathTitle = sim.oled.toSvgPath();
  assert.ok(pathTitle.length > 100, 'Expected non-empty OLED pixel path');
  // Check pipe pixels at x=105, y=5 (inside fillRect(102, 0, 10, 22)) and ground at y=62
  assert.equal(sim.oled.front[5 * 128 + 105], 1, 'Expected top pipe fillRect pixel ON');
  assert.equal(sim.oled.front[62 * 128 + 50], 1, 'Expected ground drawLine pixel ON');
  // Check eye pixel cleared inside fillCircle at (66, 32)
  assert.equal(sim.oled.front[32 * 128 + 66], 0, 'Expected bird eye drawPixel(..., BLACK) OFF');

  // Buzzer is silent on title screen before pressing button
  assert.equal(sim.actuatorVisuals['buz1'].active, false);

  // Press ESP32 push button on D4 -> game starts, logs "Game Started!", and flaps with buzzer
  sim.componentStates['btn1'] = { pressed: true };
  sim.step(120);
  assert.ok(sim.serialLines.some((l) => l.includes('Game Started!')), 'Push button should start Flappy Bird');
  assert.equal(sim.actuatorVisuals['buz1'].active, true, 'Flapping should sound buzzer');
});

test('Timed tone(pin, freq, duration) automatically turns buzzer off after duration expires', () => {
  const sim = new SimulationController();
  sim.loadCircuit({
    components: [
      { id: 'uno1', type: 'arduino_uno', x: 100, y: 100 },
      { id: 'buz1', type: 'buzzer', x: 380, y: 100 },
    ],
    wires: [
      { id: 'w1', from: { compId: 'buz1', pinId: 'POS' }, to: { compId: 'uno1', pinId: 'D8' }, color: '#f97316' },
      { id: 'w2', from: { compId: 'buz1', pinId: 'NEG' }, to: { compId: 'uno1', pinId: 'GND0' }, color: '#1e293b' },
    ],
    code: `void setup() {
  pinMode(8, OUTPUT);
  tone(8, 1480, 100);
}
void loop() {
  delay(500);
}`,
  });
  assert.equal(sim.start().ok, true);
  // Start() runs 50ms -> tone(8, 1480, 100) is active with 50ms remaining
  assert.equal(sim.actuatorVisuals['buz1'].active, true);
  assert.equal(sim.actuatorVisuals['buz1'].freq, 1480);
  // Advance 120ms -> 100ms tone duration expires cleanly
  sim.step(120);
  assert.equal(sim.actuatorVisuals['buz1'].active, false);
});

test('All 5 LED variants (Red, Green, Blue, Yellow, White) validate resistors and light up accurately', () => {
  const ledTypes = ['led_red', 'led_green', 'led_blue', 'led_yellow', 'led_white'];
  for (const type of ledTypes) {
    const sim = new SimulationController();
    sim.loadCircuit({
      components: [
        { id: 'uno1', type: 'arduino_uno', x: 100, y: 100 },
        { id: 'res1', type: 'resistor_220', x: 380, y: 100 },
        { id: 'led1', type, x: 460, y: 100 },
      ],
      wires: [
        { id: 'w1', from: { compId: 'uno1', pinId: 'D6' }, to: { compId: 'res1', pinId: 'P1' }, color: '#f59e0b' },
        { id: 'w2', from: { compId: 'res1', pinId: 'P2' }, to: { compId: 'led1', pinId: 'A' }, color: '#f59e0b' },
        { id: 'w3', from: { compId: 'led1', pinId: 'K' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      ],
      code: `void setup() { pinMode(6, OUTPUT); digitalWrite(6, HIGH); } void loop() { delay(200); }`,
    });
    assert.equal(sim.start().ok, true);
    assert.equal(sim.actuatorVisuals['led1'].brightness, 1, `${type} should light at full brightness`);
    assert.equal(sim.actuatorVisuals['led1'].overcurrent, false, `${type} with 220R should have no overcurrent`);
  }
});
