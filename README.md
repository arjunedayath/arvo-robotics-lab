# ARVO — Virtual Robotics, IoT & Electronics Lab

A mobile-friendly and desktop-ready virtual robotics, IoT, and microcontroller circuit simulator powered by a real electrical netlist solver, temperature-compensated physics engine, and resumable Arduino C++ virtual machine.

## Features

- **Mobile-First & Desktop Responsive UI**:
  - Desktop 4-column studio (Component Categories, Searchable Palette, Interactive Breadboard Canvas + Telemetry, Arduino Code Editor + Real-World Environment Controls).
  - Mobile phone workflow with segmented tabs (`Canvas`, `Real-World`, `Code`, `Live Data`, `Parts`), touch-friendly pan/drag/pin-tap wiring, and fixed bottom navigation.
- **Authentic Microcontroller Hardware & Per-Pin Silkscreen**:
  - **Arduino Uno R3**: Accurate two-block top/bottom headers (`SCL`, `SDA`, `AREF`, `GND`, `13..8` | `7..RX0` and `IOREF`, `RST`, `3.3V`, `5V`, `GND`, `GND`, `VIN` | `A0..A5`) with internal `SDA/A4`, `SCL/A5`, and `GND` ties.
  - **ESP32 Dev Module (38-pin ESP-WROOM-32)**: Full left/right 19-pin columns with per-pin silkscreen labels and ADC pin support (`34`, `35`, `32`, `33`, `VP`, `VN`).
  - **Per-Pin Labels on All Components**: Every sensor, display, actuator, driver, passive, and IC includes silkscreen pin labels and Dupont wire connections rendered cleanly on top of headers.
- **Real-World Physics & Electrical Diagnostics**:
  - Short-circuit detection (`5V`/`3.3V` to `GND`), missing power/ground detection (`DHT` returns `NaN`), LED series-resistor current check, and LDR resistive voltage divider solver.
  - Interactive physical environment sliders (Temperature, Humidity, Ultrasonic Distance with speed-of-sound compensation, Ambient Light Lux, Soil Moisture, Potentiometer, IR Obstacle).
  - **5 Real-World Scenarios**:
    1. Smart Climate & Proximity Station (Arduino Uno + DHT11 + HC-SR04 + LCD 16×2 I2C + LED + SG90 Servo)
    2. Autonomous Obstacle-Avoiding Rover (2D Rover Arena + L298N H-Bridge + Dual DC Motors + Ultrasonic Scanner + Buzzer)
    3. Smart Night Streetlight & Security (LDR Voltage Divider + IR Sensor + PWM LED + Relay + Buzzer)
    4. ESP32 Smart Greenhouse Automation (Closed-loop Fan & Relay Pump + Soil Moisture + DHT22 + OLED 0.96")
    5. Interactive Servo Gate & RGB Status (Potentiometer + Push Button Override + SG90 + LCD 16×2 + RGB LED)

## Running Locally

```bash
npm start
```

Open `http://127.0.0.1:4173` in your desktop or mobile browser.

## Running Tests

```bash
npm test
```
