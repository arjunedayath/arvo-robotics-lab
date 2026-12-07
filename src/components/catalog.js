/**
 * ARVO Component Catalog & Pin Definitions
 * Every pin has local (x, y) coordinates relative to the component's top-left corner,
 * plus electrical metadata used by the circuit netlist and physics simulation.
 */

import { getBreadboardHole } from './breadboard.js';

export const CATEGORIES = [
  { id: 'all', label: 'All Components', icon: 'grid' },
  { id: 'microcontrollers', label: 'Microcontrollers', icon: 'cpu' },
  { id: 'displays', label: 'Displays', icon: 'monitor' },
  { id: 'sensors', label: 'Sensors', icon: 'radio' },
  { id: 'actuators', label: 'Actuators', icon: 'cog' },
  { id: 'outputs', label: 'Outputs', icon: 'lightbulb' },
  { id: 'inputs', label: 'Input Devices', icon: 'toggle' },
  { id: 'power', label: 'Power & Passives', icon: 'zap' },
  { id: 'logic', label: 'Logic ICs', icon: 'chip' },
  { id: 'communication', label: 'Communication', icon: 'wifi' },
];

export const COMPONENT_DEFS = {
  arduino_uno: {
    type: 'arduino_uno',
    name: 'Arduino Uno R3',
    subtitle: 'ATmega328P • 5V Logic',
    category: 'microcontrollers',
    width: 244,
    height: 164,
    pins: [
      // Top-left/center 10-pin Digital & I2C header (left to right: SCL..D8)
      { id: 'SCL', label: 'SCL', x: 76, y: 11, role: 'i2c_scl' },
      { id: 'SDA', label: 'SDA', x: 85, y: 11, role: 'i2c_sda' },
      { id: 'AREF', label: 'AREF', x: 94, y: 11, role: 'aref' },
      { id: 'GND0', label: 'GND', x: 103, y: 11, role: 'gnd' },
      { id: 'D13', label: '13', x: 112, y: 11, role: 'digital' },
      { id: 'D12', label: '12', x: 121, y: 11, role: 'digital' },
      { id: 'D11', label: '~11', x: 130, y: 11, role: 'pwm' },
      { id: 'D10', label: '~10', x: 139, y: 11, role: 'pwm' },
      { id: 'D9', label: '~9', x: 148, y: 11, role: 'pwm' },
      { id: 'D8', label: '8', x: 157, y: 11, role: 'digital' },
      // Top-right 8-pin Digital header (left to right: D7..RX0)
      { id: 'D7', label: '7', x: 171, y: 11, role: 'digital' },
      { id: 'D6', label: '~6', x: 180, y: 11, role: 'pwm' },
      { id: 'D5', label: '~5', x: 189, y: 11, role: 'pwm' },
      { id: 'D4', label: '4', x: 198, y: 11, role: 'digital' },
      { id: 'D3', label: '~3', x: 207, y: 11, role: 'pwm' },
      { id: 'D2', label: '2', x: 216, y: 11, role: 'digital' },
      { id: 'D1', label: 'TX→1', x: 225, y: 11, role: 'digital' },
      { id: 'D0', label: 'RX←0', x: 234, y: 11, role: 'digital' },
      // Bottom-left 7-pin POWER header (left to right: IOREF..VIN)
      { id: 'IOREF', label: 'IOREF', x: 104, y: 153, role: 'power_5v' },
      { id: 'RESET', label: 'RST', x: 113, y: 153, role: 'reset' },
      { id: '3V3', label: '3.3V', x: 122, y: 153, role: 'power_3v3' },
      { id: '5V', label: '5V', x: 131, y: 153, role: 'power_5v' },
      { id: 'GND1', label: 'GND', x: 140, y: 153, role: 'gnd' },
      { id: 'GND2', label: 'GND', x: 149, y: 153, role: 'gnd' },
      { id: 'VIN', label: 'VIN', x: 158, y: 153, role: 'vin' },
      // Bottom-right 6-pin ANALOG IN header (left to right: A0..A5)
      { id: 'A0', label: 'A0', x: 176, y: 153, role: 'analog' },
      { id: 'A1', label: 'A1', x: 186, y: 153, role: 'analog' },
      { id: 'A2', label: 'A2', x: 196, y: 153, role: 'analog' },
      { id: 'A3', label: 'A3', x: 206, y: 153, role: 'analog' },
      { id: 'A4', label: 'A4/SDA', x: 216, y: 153, role: 'i2c_sda' },
      { id: 'A5', label: 'A5/SCL', x: 226, y: 153, role: 'i2c_scl' },
    ],
  },

  esp32: {
    type: 'esp32',
    name: 'ESP32 Dev Module',
    subtitle: 'ESP-WROOM-32 • 3.3V Logic',
    category: 'microcontrollers',
    width: 122,
    height: 230,
    pins: [
      // Left 19-pin column (top to bottom, matching real ESP32 DevKit photo)
      { id: 'CLK', label: 'CLK', x: 7, y: 20, role: 'digital' },
      { id: 'D0_SD', label: 'D0', x: 7, y: 30, role: 'digital' },
      { id: 'D1_SD', label: 'D1', x: 7, y: 40, role: 'digital' },
      { id: 'D15', label: '15', x: 7, y: 50, role: 'pwm' },
      { id: 'D2', label: '2', x: 7, y: 60, role: 'pwm' },
      { id: 'D0', label: '0', x: 7, y: 70, role: 'digital' },
      { id: 'D4', label: '4', x: 7, y: 80, role: 'pwm' },
      { id: 'D16', label: '16', x: 7, y: 90, role: 'digital' },
      { id: 'D17', label: '17', x: 7, y: 100, role: 'digital' },
      { id: 'D5', label: '5', x: 7, y: 110, role: 'pwm' },
      { id: 'D18', label: '18', x: 7, y: 120, role: 'pwm' },
      { id: 'D19', label: '19', x: 7, y: 130, role: 'pwm' },
      { id: 'GND1', label: 'GND', x: 7, y: 140, role: 'gnd' },
      { id: 'D21', label: '21/SDA', x: 7, y: 150, role: 'i2c_sda' },
      { id: 'RX', label: 'RX', x: 7, y: 160, role: 'digital' },
      { id: 'TX', label: 'TX', x: 7, y: 170, role: 'digital' },
      { id: 'D22', label: '22/SCL', x: 7, y: 180, role: 'i2c_scl' },
      { id: 'D23', label: '23', x: 7, y: 190, role: 'digital' },
      { id: 'GND2', label: 'GND', x: 7, y: 200, role: 'gnd' },
      // Right 19-pin column (top to bottom, matching real ESP32 DevKit photo)
      { id: '5V', label: '5V', x: 115, y: 20, role: 'power_5v' },
      { id: 'CMD', label: 'CMD', x: 115, y: 30, role: 'digital' },
      { id: 'D3_SD', label: 'D3', x: 115, y: 40, role: 'digital' },
      { id: 'D2_SD', label: 'D2', x: 115, y: 50, role: 'digital' },
      { id: 'D13', label: '13', x: 115, y: 60, role: 'pwm' },
      { id: 'GND3', label: 'GND', x: 115, y: 70, role: 'gnd' },
      { id: 'D12', label: '12', x: 115, y: 80, role: 'pwm' },
      { id: 'D14', label: '14', x: 115, y: 90, role: 'pwm' },
      { id: 'D27', label: '27', x: 115, y: 100, role: 'pwm' },
      { id: 'D26', label: '26', x: 115, y: 110, role: 'pwm' },
      { id: 'D25', label: '25', x: 115, y: 120, role: 'pwm' },
      { id: 'D33', label: '33', x: 115, y: 130, role: 'analog' },
      { id: 'D32', label: '32', x: 115, y: 140, role: 'analog' },
      { id: 'D35', label: '35', x: 115, y: 150, role: 'analog' },
      { id: 'D34', label: '34', x: 115, y: 160, role: 'analog' },
      { id: 'VN', label: 'VN', x: 115, y: 170, role: 'analog' },
      { id: 'VP', label: 'VP', x: 115, y: 180, role: 'analog' },
      { id: 'EN', label: 'EN', x: 115, y: 190, role: 'reset' },
      { id: '3V3', label: '3V3', x: 115, y: 200, role: 'power_3v3' },
    ],
  },

  lcd_16x2: {
    type: 'lcd_16x2',
    name: 'LCD 16×2 (I2C)',
    subtitle: 'Addr 0x27 • PCF8574',
    category: 'displays',
    width: 192,
    height: 92,
    pins: [
      { id: 'GND', label: 'GND', x: 8, y: 24, role: 'gnd' },
      { id: 'VCC', label: 'VCC', x: 8, y: 38, role: 'vcc_5v' },
      { id: 'SDA', label: 'SDA', x: 8, y: 52, role: 'i2c_sda' },
      { id: 'SCL', label: 'SCL', x: 8, y: 66, role: 'i2c_scl' },
    ],
  },

  oled_096: {
    type: 'oled_096',
    name: 'OLED 0.96"',
    subtitle: 'SSD1306 128×64 I2C',
    category: 'displays',
    width: 102,
    height: 102,
    pins: [
      { id: 'GND', label: 'GND', x: 21, y: 8, role: 'gnd' },
      { id: 'VCC', label: 'VCC', x: 41, y: 8, role: 'vcc_3v5v' },
      { id: 'SCL', label: 'SCL', x: 61, y: 8, role: 'i2c_scl' },
      { id: 'SDA', label: 'SDA', x: 81, y: 8, role: 'i2c_sda' },
    ],
  },

  dht11: {
    type: 'dht11',
    name: 'DHT11/DHT22',
    subtitle: 'Temp & Humidity',
    category: 'sensors',
    width: 76,
    height: 86,
    pins: [
      { id: 'VCC', label: 'VCC', x: 22, y: 78, role: 'vcc_3v5v' },
      { id: 'DATA', label: 'DAT', x: 38, y: 78, role: 'signal_io' },
      { id: 'GND', label: 'GND', x: 54, y: 78, role: 'gnd' },
    ],
  },

  ultrasonic: {
    type: 'ultrasonic',
    name: 'Ultrasonic (HC-SR04)',
    subtitle: '2–400 cm Time-of-Flight',
    category: 'sensors',
    width: 116,
    height: 74,
    pins: [
      { id: 'VCC', label: 'VCC', x: 26, y: 67, role: 'vcc_5v' },
      { id: 'TRIG', label: 'TRIG', x: 47, y: 67, role: 'signal_in' },
      { id: 'ECHO', label: 'ECHO', x: 69, y: 67, role: 'signal_out' },
      { id: 'GND', label: 'GND', x: 90, y: 67, role: 'gnd' },
    ],
  },

  ir_sensor: {
    type: 'ir_sensor',
    name: 'IR Sensor',
    subtitle: 'Obstacle / Line Detect',
    category: 'sensors',
    width: 90,
    height: 56,
    pins: [
      { id: 'OUT', label: 'OUT', x: 82, y: 15, role: 'signal_out' },
      { id: 'GND', label: 'GND', x: 82, y: 28, role: 'gnd' },
      { id: 'VCC', label: 'VCC', x: 82, y: 41, role: 'vcc_3v5v' },
    ],
  },

  ldr: {
    type: 'ldr',
    name: 'LDR Photoresistor',
    subtitle: 'Light Dependent Resistor',
    category: 'sensors',
    width: 66,
    height: 62,
    pins: [
      { id: 'P1', label: 'LDR1', x: 22, y: 54, role: 'passive' },
      { id: 'P2', label: 'LDR2', x: 44, y: 54, role: 'passive' },
    ],
  },

  soil_moisture: {
    type: 'soil_moisture',
    name: 'Soil Moisture Sensor',
    subtitle: 'Analog Capacitive Probe',
    category: 'sensors',
    width: 74,
    height: 78,
    pins: [
      { id: 'VCC', label: 'VCC', x: 20, y: 10, role: 'vcc_3v5v' },
      { id: 'GND', label: 'GND', x: 37, y: 10, role: 'gnd' },
      { id: 'AOUT', label: 'AOUT', x: 54, y: 10, role: 'analog_out' },
    ],
  },

  dc_motor: {
    type: 'dc_motor',
    name: 'DC Motor',
    subtitle: '6V–12V Geared TT Motor',
    category: 'actuators',
    width: 82,
    height: 68,
    pins: [
      { id: 'M_POS', label: 'M+', x: 14, y: 58, role: 'motor_a' },
      { id: 'M_NEG', label: 'M-', x: 32, y: 58, role: 'motor_b' },
    ],
  },

  servo_sg90: {
    type: 'servo_sg90',
    name: 'Servo Motor (SG90)',
    subtitle: '0°–180° PWM Actuator',
    category: 'actuators',
    width: 88,
    height: 72,
    pins: [
      { id: 'SIG', label: 'SIG', x: 22, y: 64, role: 'pwm_in' },
      { id: 'VCC', label: 'VCC', x: 44, y: 64, role: 'vcc_5v' },
      { id: 'GND', label: 'GND', x: 66, y: 64, role: 'gnd' },
    ],
  },

  stepper_motor: {
    type: 'stepper_motor',
    name: 'Stepper Motor',
    subtitle: '28BYJ-48 Unipolar',
    category: 'actuators',
    width: 78,
    height: 76,
    pins: [
      { id: 'IN1', label: 'IN1', x: 16, y: 68, role: 'signal_in' },
      { id: 'IN2', label: 'IN2', x: 31, y: 68, role: 'signal_in' },
      { id: 'IN3', label: 'IN3', x: 47, y: 68, role: 'signal_in' },
      { id: 'IN4', label: 'IN4', x: 62, y: 68, role: 'signal_in' },
    ],
  },

  buzzer: {
    type: 'buzzer',
    name: 'Piezo Buzzer',
    subtitle: 'Active / Tone Output',
    category: 'actuators',
    width: 60,
    height: 62,
    pins: [
      { id: 'POS', label: '+', x: 20, y: 54, role: 'signal_in' },
      { id: 'NEG', label: '-', x: 40, y: 54, role: 'gnd' },
    ],
  },

  led_red: {
    type: 'led_red',
    name: 'Red LED',
    shortName: 'Red',
    subtitle: 'Red 5mm • Vf = 2.0V',
    category: 'outputs',
    paletteGroup: 'led_picker',
    ledColor: '#ef4444',
    ledDark: '#991b1b',
    ledBase: '#dc2626',
    ledStroke: '#7f1d1d',
    glowRgb: '239,68,68',
    vf: 2.0,
    width: 46,
    height: 64,
    pins: [
      { id: 'A', label: 'A (+)', x: 15, y: 56, role: 'anode' },
      { id: 'K', label: 'K (-)', x: 31, y: 56, role: 'cathode' },
    ],
  },

  led_green: {
    type: 'led_green',
    name: 'Green LED',
    shortName: 'Green',
    subtitle: 'Green 5mm • Vf = 2.2V',
    category: 'outputs',
    paletteGroup: 'led_variant',
    ledColor: '#22c55e',
    ledDark: '#166534',
    ledBase: '#16a34a',
    ledStroke: '#14532d',
    glowRgb: '34,197,94',
    vf: 2.2,
    width: 46,
    height: 64,
    pins: [
      { id: 'A', label: 'A (+)', x: 15, y: 56, role: 'anode' },
      { id: 'K', label: 'K (-)', x: 31, y: 56, role: 'cathode' },
    ],
  },

  led_blue: {
    type: 'led_blue',
    name: 'Blue LED',
    shortName: 'Blue',
    subtitle: 'Blue 5mm • Vf = 3.2V',
    category: 'outputs',
    paletteGroup: 'led_variant',
    ledColor: '#3b82f6',
    ledDark: '#1e40af',
    ledBase: '#2563eb',
    ledStroke: '#1e3a8a',
    glowRgb: '59,130,246',
    vf: 3.2,
    width: 46,
    height: 64,
    pins: [
      { id: 'A', label: 'A (+)', x: 15, y: 56, role: 'anode' },
      { id: 'K', label: 'K (-)', x: 31, y: 56, role: 'cathode' },
    ],
  },

  led_yellow: {
    type: 'led_yellow',
    name: 'Yellow LED',
    shortName: 'Yellow',
    subtitle: 'Yellow 5mm • Vf = 2.1V',
    category: 'outputs',
    paletteGroup: 'led_variant',
    ledColor: '#facc15',
    ledDark: '#a16207',
    ledBase: '#eab308',
    ledStroke: '#854d0e',
    glowRgb: '250,204,21',
    vf: 2.1,
    width: 46,
    height: 64,
    pins: [
      { id: 'A', label: 'A (+)', x: 15, y: 56, role: 'anode' },
      { id: 'K', label: 'K (-)', x: 31, y: 56, role: 'cathode' },
    ],
  },

  led_white: {
    type: 'led_white',
    name: 'White LED',
    shortName: 'White',
    subtitle: 'White 5mm • Vf = 3.2V',
    category: 'outputs',
    paletteGroup: 'led_variant',
    ledColor: '#ffffff',
    ledDark: '#cbd5e1',
    ledBase: '#94a3b8',
    ledStroke: '#64748b',
    glowRgb: '248,250,252',
    vf: 3.2,
    width: 46,
    height: 64,
    pins: [
      { id: 'A', label: 'A (+)', x: 15, y: 56, role: 'anode' },
      { id: 'K', label: 'K (-)', x: 31, y: 56, role: 'cathode' },
    ],
  },

  rgb_led: {
    type: 'rgb_led',
    name: 'RGB LED',
    subtitle: 'Common Cathode PWM',
    category: 'outputs',
    width: 64,
    height: 68,
    pins: [
      { id: 'R', label: 'R', x: 14, y: 60, role: 'anode' },
      { id: 'K', label: 'GND', x: 27, y: 60, role: 'gnd' },
      { id: 'G', label: 'G', x: 40, y: 60, role: 'anode' },
      { id: 'B', label: 'B', x: 52, y: 60, role: 'anode' },
    ],
  },

  relay_module: {
    type: 'relay_module',
    name: 'Relay Module',
    subtitle: '1-Ch 5V Opto-Isolated',
    category: 'outputs',
    width: 88,
    height: 70,
    pins: [
      { id: 'VCC', label: 'VCC', x: 16, y: 62, role: 'vcc_5v' },
      { id: 'GND', label: 'GND', x: 36, y: 62, role: 'gnd' },
      { id: 'IN', label: 'IN', x: 56, y: 62, role: 'signal_in' },
    ],
  },

  l298n: {
    type: 'l298n',
    name: 'Motor Driver (L298N)',
    subtitle: 'Dual H-Bridge • 2A/Ch',
    category: 'outputs',
    width: 112,
    height: 92,
    pins: [
      { id: 'ENA', label: 'ENA', x: 14, y: 84, role: 'pwm_in' },
      { id: 'IN1', label: 'IN1', x: 28, y: 84, role: 'signal_in' },
      { id: 'IN2', label: 'IN2', x: 42, y: 84, role: 'signal_in' },
      { id: 'IN3', label: 'IN3', x: 56, y: 84, role: 'signal_in' },
      { id: 'IN4', label: 'IN4', x: 70, y: 84, role: 'signal_in' },
      { id: 'ENB', label: 'ENB', x: 84, y: 84, role: 'pwm_in' },
      { id: 'VCC', label: '12V/5V', x: 14, y: 10, role: 'vcc_5v' },
      { id: 'GND', label: 'GND', x: 34, y: 10, role: 'gnd' },
      { id: 'OUT1', label: 'OUT1', x: 56, y: 10, role: 'motor_out' },
      { id: 'OUT2', label: 'OUT2', x: 70, y: 10, role: 'motor_out' },
      { id: 'OUT3', label: 'OUT3', x: 84, y: 10, role: 'motor_out' },
      { id: 'OUT4', label: 'OUT4', x: 98, y: 10, role: 'motor_out' },
    ],
  },

  push_button: {
    type: 'push_button',
    name: 'Push Button',
    subtitle: 'Tactile Momentary SW',
    category: 'inputs',
    width: 56,
    height: 56,
    pins: [
      { id: 'P1', label: '1', x: 16, y: 48, role: 'passive' },
      { id: 'P2', label: '2', x: 40, y: 48, role: 'passive' },
    ],
  },

  potentiometer: {
    type: 'potentiometer',
    name: 'Potentiometer (10kΩ)',
    subtitle: 'Rotary Analog Input',
    category: 'inputs',
    width: 66,
    height: 68,
    pins: [
      { id: 'VCC', label: 'VCC', x: 16, y: 60, role: 'vcc_3v5v' },
      { id: 'SIG', label: 'WIPER', x: 33, y: 60, role: 'analog_out' },
      { id: 'GND', label: 'GND', x: 50, y: 60, role: 'gnd' },
    ],
  },

  slide_switch: {
    type: 'slide_switch',
    name: 'Slide Switch',
    subtitle: 'SPDT Latching Switch',
    category: 'inputs',
    width: 60,
    height: 50,
    pins: [
      { id: 'L', label: 'L', x: 14, y: 42, role: 'passive' },
      { id: 'COM', label: 'COM', x: 30, y: 42, role: 'passive' },
      { id: 'R', label: 'R', x: 46, y: 42, role: 'passive' },
    ],
  },

  resistor_220: {
    type: 'resistor_220',
    name: 'Resistor 220Ω',
    subtitle: 'Current Limiting (1/4W)',
    category: 'power',
    width: 77,
    height: 30,
    resistanceOhms: 220,
    pins: [
      { id: 'P1', label: '1', x: 6, y: 15, role: 'passive' },
      { id: 'P2', label: '2', x: 71, y: 15, role: 'passive' },
    ],
  },

  resistor_10k: {
    type: 'resistor_10k',
    name: 'Resistor 10kΩ',
    subtitle: 'Pull-Up / Divider',
    category: 'power',
    width: 77,
    height: 30,
    resistanceOhms: 10000,
    pins: [
      { id: 'P1', label: '1', x: 6, y: 15, role: 'passive' },
      { id: 'P2', label: '2', x: 71, y: 15, role: 'passive' },
    ],
  },

  battery_9v: {
    type: 'battery_9v',
    name: '9V Battery Pack',
    subtitle: 'External DC Supply',
    category: 'power',
    width: 64,
    height: 76,
    pins: [
      { id: 'POS', label: '+9V', x: 20, y: 10, role: 'vin' },
      { id: 'NEG', label: 'GND', x: 44, y: 10, role: 'gnd' },
    ],
  },

  logic_and_74hc08: {
    type: 'logic_and_74hc08',
    name: '74HC08 Quad AND',
    subtitle: 'TTL/CMOS Logic Gate IC',
    category: 'logic',
    width: 82,
    height: 58,
    pins: [
      { id: 'A', label: '1A', x: 16, y: 50, role: 'signal_in' },
      { id: 'B', label: '1B', x: 34, y: 50, role: 'signal_in' },
      { id: 'Y', label: '1Y', x: 52, y: 50, role: 'signal_out' },
      { id: 'GND', label: 'GND', x: 68, y: 50, role: 'gnd' },
      { id: 'VCC', label: 'VCC', x: 16, y: 8, role: 'vcc_5v' },
    ],
  },

  hc05_bluetooth: {
    type: 'hc05_bluetooth',
    name: 'HC-05 Bluetooth',
    subtitle: 'UART Wireless SPP',
    category: 'communication',
    width: 78,
    height: 68,
    pins: [
      { id: 'VCC', label: 'VCC', x: 16, y: 60, role: 'vcc_5v' },
      { id: 'GND', label: 'GND', x: 32, y: 60, role: 'gnd' },
      { id: 'TX', label: 'TXD', x: 48, y: 60, role: 'signal_out' },
      { id: 'RX', label: 'RXD', x: 64, y: 60, role: 'signal_in' },
    ],
  },
};

export const LED_TYPES = new Set(['led_red', 'led_green', 'led_blue', 'led_yellow', 'led_white']);
export const LED_VARIANTS = ['led_red', 'led_green', 'led_blue', 'led_yellow', 'led_white'].map((t) => COMPONENT_DEFS[t]);

export function getComponentDef(type) {
  return COMPONENT_DEFS[type] || null;
}

export function getPinWorldPos(comp, pinId) {
  if (comp?.id === 'breadboard' || comp?.type === 'breadboard') {
    const hole = getBreadboardHole(pinId);
    if (!hole) return null;
    return { x: hole.x, y: hole.y, pin: { id: hole.id, label: hole.label, x: hole.lx, y: hole.ly, role: 'breadboard' } };
  }
  const def = COMPONENT_DEFS[comp.type];
  if (!def) return null;
  const pin = def.pins.find((p) => p.id === pinId);
  if (!pin) return null;
  return {
    x: comp.x + pin.x,
    y: comp.y + pin.y,
    pin,
  };
}
