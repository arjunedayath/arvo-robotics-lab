/**
 * ARVO Real-World Robotics & IoT Scenarios, Challenges, and Tutorials
 */

export const SCENARIOS = [
  {
    id: 'climate_proximity',
    title: 'Smart Climate & Proximity Station',
    badge: 'IoT + Robotics',
    difficulty: 'Beginner',
    description:
      'Reads real-time room temperature and humidity (DHT11) plus obstacle distance (HC-SR04), displays telemetry on a 16×2 I2C LCD, and actuates an alert LED & SG90 servo gate when an object is close or temperature rises.',
    roverMode: false,
    physics: {
      ambientTempC: 28.5,
      humidityPct: 62,
      obstacleDistCm: 15.2,
      ambientLux: 450,
      roverMode: false,
    },
    components: [
      { id: 'uno1', type: 'arduino_uno', x: 130, y: 170 },
      { id: 'dht1', type: 'dht11', x: 205, y: 36 },
      { id: 'us1', type: 'ultrasonic', x: 325, y: 34 },
      { id: 'lcd1', type: 'lcd_16x2', x: 435, y: 172 },
      { id: 'res1', type: 'resistor_220', x: 390, y: 350 },
      { id: 'led1', type: 'led_red', x: 485, y: 295 },
      { id: 'srv1', type: 'servo_sg90', x: 550, y: 288 },
    ],
    wires: [
      // DHT11 -> Arduino Uno (5V, D2, top GND0)
      { id: 'w1', from: { compId: 'dht1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w2', from: { compId: 'dht1', pinId: 'DATA' }, to: { compId: 'uno1', pinId: 'D2' }, color: '#22c55e' },
      { id: 'w3', from: { compId: 'dht1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND0' }, color: '#1e293b' },
      // Ultrasonic HC-SR04 -> Arduino Uno (5V, D7, D8, top GND0)
      { id: 'w4', from: { compId: 'us1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w5', from: { compId: 'us1', pinId: 'TRIG' }, to: { compId: 'uno1', pinId: 'D7' }, color: '#eab308' },
      { id: 'w6', from: { compId: 'us1', pinId: 'ECHO' }, to: { compId: 'uno1', pinId: 'D8' }, color: '#f97316' },
      { id: 'w7', from: { compId: 'us1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND0' }, color: '#1e293b' },
      // LCD 16x2 I2C -> Arduino Uno (GND, 5V, A4, A5)
      { id: 'w8', from: { compId: 'lcd1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
      { id: 'w9', from: { compId: 'lcd1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w10', from: { compId: 'lcd1', pinId: 'SDA' }, to: { compId: 'uno1', pinId: 'A4' }, color: '#3b82f6' },
      { id: 'w11', from: { compId: 'lcd1', pinId: 'SCL' }, to: { compId: 'uno1', pinId: 'A5' }, color: '#8b5cf6' },
      // Alert LED through 220 ohm resistor -> D6 & GND
      { id: 'w12', from: { compId: 'uno1', pinId: 'D6' }, to: { compId: 'res1', pinId: 'P1' }, color: '#f59e0b' },
      { id: 'w13', from: { compId: 'res1', pinId: 'P2' }, to: { compId: 'led1', pinId: 'A' }, color: '#f59e0b' },
      { id: 'w14', from: { compId: 'led1', pinId: 'K' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
      // Servo SG90 -> D9, 5V, GND
      { id: 'w15', from: { compId: 'srv1', pinId: 'SIG' }, to: { compId: 'uno1', pinId: 'D9' }, color: '#06b6d4' },
      { id: 'w16', from: { compId: 'srv1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w17', from: { compId: 'srv1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
    ],
    code: `#include <LiquidCrystal_I2C.h>
#include <DHT.h>
#include <Servo.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
#define DHTPIN 2
#define DHTTYPE DHT11
#define TRIG_PIN 7
#define ECHO_PIN 8
#define LED_PIN 6
#define SERVO_PIN 9

DHT dht(DHTPIN, DHTTYPE);
Servo gateServo;
bool forceOpen = false;

void setup() {
  Serial.begin(9600);
  lcd.init();
  lcd.backlight();
  dht.begin();
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(LED_PIN, OUTPUT);
  gateServo.attach(SERVO_PIN);
  gateServo.write(0);
}

void loop() {
  if (Serial.available() > 0) {
    String cmd = Serial.readString();
    cmd.trim();
    cmd.toUpperCase();
    if (cmd == "OPEN") forceOpen = true;
    if (cmd == "CLOSE" || cmd == "AUTO") forceOpen = false;
  }

  float t = dht.readTemperature();
  float h = dht.readHumidity();

  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH);
  float distCm = duration * 0.0343 / 2.0;

  lcd.setCursor(0, 0);
  lcd.print("Temp: ");
  lcd.print(t, 1);
  lcd.print(" C   ");

  lcd.setCursor(0, 1);
  lcd.print("Hum : ");
  lcd.print(h, 0);
  lcd.print(" %    ");

  Serial.print("Temperature: ");
  Serial.print(t, 1);
  Serial.println(" C");
  Serial.print("Humidity: ");
  Serial.print(h, 0);
  Serial.println(" %");
  Serial.print("Distance: ");
  Serial.print(distCm, 1);
  Serial.println(" cm");

  if (forceOpen || distCm < 20.0 || t > 32.0) {
    digitalWrite(LED_PIN, HIGH);
    gateServo.write(90);
  } else {
    digitalWrite(LED_PIN, LOW);
    gateServo.write(0);
  }

  delay(800);
}`,
  },

  {
    id: 'autonomous_rover',
    title: 'Autonomous Obstacle-Avoiding Rover',
    badge: '2D Robotics Arena',
    difficulty: 'Intermediate',
    description:
      'Differential-drive robot with L298N H-bridge motor driver, dual DC motors, servo-mounted HC-SR04 ultrasonic scanner, and warning buzzer. Drives inside a live 2D room with obstacles and avoids collisions autonomously.',
    roverMode: true,
    physics: {
      ambientTempC: 24.0,
      humidityPct: 50,
      obstacleDistCm: 63.0,
      ambientLux: 500,
      roverMode: true,
    },
    components: [
      { id: 'uno1', type: 'arduino_uno', x: 130, y: 175 },
      { id: 'drv1', type: 'l298n', x: 420, y: 175 },
      { id: 'motL', type: 'dc_motor', x: 410, y: 42 },
      { id: 'motR', type: 'dc_motor', x: 525, y: 42 },
      { id: 'us1', type: 'ultrasonic', x: 185, y: 46 },
      { id: 'srv1', type: 'servo_sg90', x: 55, y: 180 },
      { id: 'buz1', type: 'buzzer', x: 565, y: 215 },
    ],
    wires: [
      // L298N power & control
      { id: 'w1', from: { compId: 'drv1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w2', from: { compId: 'drv1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w3', from: { compId: 'drv1', pinId: 'ENA' }, to: { compId: 'uno1', pinId: 'D5' }, color: '#f59e0b' },
      { id: 'w4', from: { compId: 'drv1', pinId: 'IN1' }, to: { compId: 'uno1', pinId: 'D2' }, color: '#3b82f6' },
      { id: 'w5', from: { compId: 'drv1', pinId: 'IN2' }, to: { compId: 'uno1', pinId: 'D3' }, color: '#6366f1' },
      { id: 'w6', from: { compId: 'drv1', pinId: 'IN3' }, to: { compId: 'uno1', pinId: 'D4' }, color: '#22c55e' },
      { id: 'w7', from: { compId: 'drv1', pinId: 'IN4' }, to: { compId: 'uno1', pinId: 'D7' }, color: '#14b8a6' },
      { id: 'w8', from: { compId: 'drv1', pinId: 'ENB' }, to: { compId: 'uno1', pinId: 'D6' }, color: '#f97316' },
      // Motors -> L298N outputs
      { id: 'w9', from: { compId: 'drv1', pinId: 'OUT1' }, to: { compId: 'motL', pinId: 'M_POS' }, color: '#ef4444' },
      { id: 'w10', from: { compId: 'drv1', pinId: 'OUT2' }, to: { compId: 'motL', pinId: 'M_NEG' }, color: '#1e293b' },
      { id: 'w11', from: { compId: 'drv1', pinId: 'OUT3' }, to: { compId: 'motR', pinId: 'M_POS' }, color: '#ef4444' },
      { id: 'w12', from: { compId: 'drv1', pinId: 'OUT4' }, to: { compId: 'motR', pinId: 'M_NEG' }, color: '#1e293b' },
      // Ultrasonic -> D11, D12
      { id: 'w13', from: { compId: 'us1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w14', from: { compId: 'us1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w15', from: { compId: 'us1', pinId: 'TRIG' }, to: { compId: 'uno1', pinId: 'D11' }, color: '#eab308' },
      { id: 'w16', from: { compId: 'us1', pinId: 'ECHO' }, to: { compId: 'uno1', pinId: 'D12' }, color: '#f97316' },
      // Servo neck -> D9
      { id: 'w17', from: { compId: 'srv1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w18', from: { compId: 'srv1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
      { id: 'w19', from: { compId: 'srv1', pinId: 'SIG' }, to: { compId: 'uno1', pinId: 'D9' }, color: '#06b6d4' },
      // Buzzer -> D10
      { id: 'w20', from: { compId: 'buz1', pinId: 'POS' }, to: { compId: 'uno1', pinId: 'D10' }, color: '#ec4899' },
      { id: 'w21', from: { compId: 'buz1', pinId: 'NEG' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
    ],
    code: `#include <Servo.h>

#define ENA 5
#define IN1 2
#define IN2 3
#define IN3 4
#define IN4 7
#define ENB 6
#define TRIG_PIN 11
#define ECHO_PIN 12
#define BUZZER_PIN 10

Servo neckServo;

float readDistance() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long dur = pulseIn(ECHO_PIN, HIGH);
  return dur * 0.0343 / 2.0;
}

void moveForward(int spd) {
  analogWrite(ENA, spd);
  analogWrite(ENB, spd);
  digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH); digitalWrite(IN4, LOW);
}

void turnLeft(int spd) {
  analogWrite(ENA, spd);
  analogWrite(ENB, spd);
  digitalWrite(IN1, LOW);  digitalWrite(IN2, HIGH);
  digitalWrite(IN3, HIGH); digitalWrite(IN4, LOW);
}

void turnRight(int spd) {
  analogWrite(ENA, spd);
  analogWrite(ENB, spd);
  digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);  digitalWrite(IN4, HIGH);
}

void stopRover() {
  analogWrite(ENA, 0);
  analogWrite(ENB, 0);
  digitalWrite(IN1, LOW); digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW); digitalWrite(IN4, LOW);
}

void setup() {
  Serial.begin(9600);
  pinMode(ENA, OUTPUT); pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT);
  pinMode(ENB, OUTPUT); pinMode(IN3, OUTPUT); pinMode(IN4, OUTPUT);
  pinMode(TRIG_PIN, OUTPUT); pinMode(ECHO_PIN, INPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  neckServo.attach(9);
  neckServo.write(90);
  Serial.println("ARVO Rover Online");
}

void loop() {
  float frontDist = readDistance();
  Serial.print("Front Distance: ");
  Serial.print(frontDist, 1);
  Serial.println(" cm");

  if (frontDist < 30.0) {
    stopRover();
    tone(BUZZER_PIN, 1400);
    delay(150);
    noTone(BUZZER_PIN);

    neckServo.write(35);
    delay(250);
    float leftDist = readDistance();

    neckServo.write(145);
    delay(250);
    float rightDist = readDistance();

    neckServo.write(90);
    delay(150);

    if (leftDist > rightDist) {
      Serial.println("Obstacle ahead -> Turning LEFT");
      turnLeft(190);
      delay(420);
    } else {
      Serial.println("Obstacle ahead -> Turning RIGHT");
      turnRight(190);
      delay(420);
    }
    stopRover();
  } else {
    moveForward(185);
    delay(120);
  }
}`,
  },

  {
    id: 'smart_streetlight',
    title: 'Smart Night Streetlight & Security',
    badge: 'Smart City',
    difficulty: 'Beginner',
    description:
      'Uses an LDR + 10kΩ voltage divider to measure ambient lux and an IR presence sensor to trigger high-brightness PWM lighting, a power relay, and a security alert buzzer only at night.',
    roverMode: false,
    physics: {
      ambientTempC: 21.0,
      humidityPct: 55,
      obstacleDistCm: 50,
      ambientLux: 15,
      irObstacle: false,
      roverMode: false,
    },
    components: [
      { id: 'uno1', type: 'arduino_uno', x: 130, y: 170 },
      { id: 'ldr1', type: 'ldr', x: 160, y: 46 },
      { id: 'r10k', type: 'resistor_10k', x: 265, y: 68 },
      { id: 'ir1', type: 'ir_sensor', x: 375, y: 55 },
      { id: 'r220', type: 'resistor_220', x: 405, y: 205 },
      { id: 'led1', type: 'led_red', x: 505, y: 175 },
      { id: 'rel1', type: 'relay_module', x: 420, y: 280 },
      { id: 'buz1', type: 'buzzer', x: 540, y: 280 },
    ],
    wires: [
      // LDR + 10k voltage divider: 5V -> LDR -> A0 -> 10k -> GND
      { id: 'w1', from: { compId: 'ldr1', pinId: 'P1' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w2', from: { compId: 'ldr1', pinId: 'P2' }, to: { compId: 'uno1', pinId: 'A0' }, color: '#eab308' },
      { id: 'w3', from: { compId: 'r10k', pinId: 'P1' }, to: { compId: 'uno1', pinId: 'A0' }, color: '#eab308' },
      { id: 'w4', from: { compId: 'r10k', pinId: 'P2' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      // IR sensor -> D4
      { id: 'w5', from: { compId: 'ir1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w6', from: { compId: 'ir1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w7', from: { compId: 'ir1', pinId: 'OUT' }, to: { compId: 'uno1', pinId: 'D4' }, color: '#3b82f6' },
      // PWM Streetlight LED -> D9 via 220R
      { id: 'w8', from: { compId: 'uno1', pinId: 'D9' }, to: { compId: 'r220', pinId: 'P1' }, color: '#f59e0b' },
      { id: 'w9', from: { compId: 'r220', pinId: 'P2' }, to: { compId: 'led1', pinId: 'A' }, color: '#f59e0b' },
      { id: 'w10', from: { compId: 'led1', pinId: 'K' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
      // Relay -> D7, Buzzer -> D8
      { id: 'w11', from: { compId: 'rel1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w12', from: { compId: 'rel1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
      { id: 'w13', from: { compId: 'rel1', pinId: 'IN' }, to: { compId: 'uno1', pinId: 'D7' }, color: '#22c55e' },
      { id: 'w14', from: { compId: 'buz1', pinId: 'POS' }, to: { compId: 'uno1', pinId: 'D8' }, color: '#ec4899' },
      { id: 'w15', from: { compId: 'buz1', pinId: 'NEG' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
    ],
    code: `#define LDR_PIN A0
#define IR_PIN 4
#define LIGHT_PWM 9
#define RELAY_PIN 7
#define BUZZER_PIN 8

void setup() {
  Serial.begin(9600);
  pinMode(IR_PIN, INPUT);
  pinMode(LIGHT_PWM, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
}

void loop() {
  int adcVal = analogRead(LDR_PIN);
  int motion = (digitalRead(IR_PIN) == LOW);

  Serial.print("LDR ADC: ");
  Serial.print(adcVal);
  Serial.print(" | Motion: ");
  Serial.println(motion ? "DETECTED" : "NONE");

  if (adcVal < 480) {
    digitalWrite(RELAY_PIN, HIGH);
    if (motion) {
      analogWrite(LIGHT_PWM, 255);
      tone(BUZZER_PIN, 1200);
      Serial.println("NIGHT ALERT: Full beam ON");
    } else {
      analogWrite(LIGHT_PWM, 110);
      noTone(BUZZER_PIN);
    }
  } else {
    digitalWrite(RELAY_PIN, LOW);
    analogWrite(LIGHT_PWM, 0);
    noTone(BUZZER_PIN);
  }

  delay(500);
}`,
  },

  {
    id: 'greenhouse_esp32',
    title: 'ESP32 Smart Greenhouse Automation',
    badge: 'Closed-Loop IoT',
    difficulty: 'Intermediate',
    description:
      'Closed-loop ESP32 climate & irrigation system: monitors soil moisture and DHT temp/humidity, renders diagnostics on an OLED 0.96" screen, and automatically runs a relay water pump and cooling fan.',
    roverMode: false,
    physics: {
      ambientTempC: 33.5,
      humidityPct: 58,
      soilMoisturePct: 26,
      obstacleDistCm: 30,
      ambientLux: 650,
      closedLoopEnabled: true,
      roverMode: false,
    },
    components: [
      { id: 'esp1', type: 'esp32', x: 225, y: 112 },
      { id: 'dht1', type: 'dht11', x: 75, y: 78 },
      { id: 'soil1', type: 'soil_moisture', x: 75, y: 245 },
      { id: 'rel1', type: 'relay_module', x: 425, y: 72 },
      { id: 'fan1', type: 'dc_motor', x: 540, y: 72 },
      { id: 'oled1', type: 'oled_096', x: 435, y: 222 },
    ],
    wires: [
      { id: 'w1', from: { compId: 'dht1', pinId: 'VCC' }, to: { compId: 'esp1', pinId: '3V3' }, color: '#ef4444' },
      { id: 'w2', from: { compId: 'dht1', pinId: 'GND' }, to: { compId: 'esp1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w3', from: { compId: 'dht1', pinId: 'DATA' }, to: { compId: 'esp1', pinId: 'D4' }, color: '#22c55e' },
      { id: 'w4', from: { compId: 'soil1', pinId: 'VCC' }, to: { compId: 'esp1', pinId: '3V3' }, color: '#ef4444' },
      { id: 'w5', from: { compId: 'soil1', pinId: 'GND' }, to: { compId: 'esp1', pinId: 'GND2' }, color: '#1e293b' },
      { id: 'w6', from: { compId: 'soil1', pinId: 'AOUT' }, to: { compId: 'esp1', pinId: 'D34' }, color: '#eab308' },
      { id: 'w7', from: { compId: 'oled1', pinId: 'VCC' }, to: { compId: 'esp1', pinId: '3V3' }, color: '#ef4444' },
      { id: 'w8', from: { compId: 'oled1', pinId: 'GND' }, to: { compId: 'esp1', pinId: 'GND3' }, color: '#1e293b' },
      { id: 'w9', from: { compId: 'oled1', pinId: 'SDA' }, to: { compId: 'esp1', pinId: 'D21' }, color: '#3b82f6' },
      { id: 'w10', from: { compId: 'oled1', pinId: 'SCL' }, to: { compId: 'esp1', pinId: 'D22' }, color: '#8b5cf6' },
      { id: 'w11', from: { compId: 'rel1', pinId: 'VCC' }, to: { compId: 'esp1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w12', from: { compId: 'rel1', pinId: 'GND' }, to: { compId: 'esp1', pinId: 'GND3' }, color: '#1e293b' },
      { id: 'w13', from: { compId: 'rel1', pinId: 'IN' }, to: { compId: 'esp1', pinId: 'D18' }, color: '#06b6d4' },
      { id: 'w14', from: { compId: 'fan1', pinId: 'M_POS' }, to: { compId: 'esp1', pinId: 'D19' }, color: '#f97316' },
      { id: 'w15', from: { compId: 'fan1', pinId: 'M_NEG' }, to: { compId: 'esp1', pinId: 'GND3' }, color: '#1e293b' },
    ],
    code: `#include <DHT.h>
#include <Adafruit_SSD1306.h>

DHT dht(4, DHT22);
Adafruit_SSD1306 oled(128, 64);

#define SOIL_PIN 34
#define PUMP_RELAY 18
#define FAN_PIN 19

void setup() {
  Serial.begin(115200);
  dht.begin();
  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pinMode(PUMP_RELAY, OUTPUT);
  pinMode(FAN_PIN, OUTPUT);
}

void loop() {
  float temp = dht.readTemperature();
  int rawSoil = analogRead(SOIL_PIN);
  int moisturePct = map(rawSoil, 3480, 1220, 0, 100);
  moisturePct = constrain(moisturePct, 0, 100);

  bool pumpOn = (moisturePct < 42);
  bool fanOn = (temp > 29.0);

  digitalWrite(PUMP_RELAY, pumpOn ? HIGH : LOW);
  analogWrite(FAN_PIN, fanOn ? 220 : 0);

  oled.clearDisplay();
  oled.setCursor(0, 0);
  oled.print("Temp: "); oled.print(temp, 1); oled.println(" C");
  oled.setCursor(0, 12);
  oled.print("Soil: "); oled.print(moisturePct); oled.println(" %");
  oled.setCursor(0, 24);
  oled.print("Pump: "); oled.println(pumpOn ? "ON" : "OFF");
  oled.setCursor(0, 36);
  oled.print("Fan : "); oled.println(fanOn ? "COOLING" : "IDLE");
  oled.display();

  Serial.print("Greenhouse T=");
  Serial.print(temp, 1);
  Serial.print("C Soil=");
  Serial.print(moisturePct);
  Serial.println("%");

  delay(700);
}`,
  },

  {
    id: 'servo_gate_control',
    title: 'Interactive Servo Gate & RGB Status',
    badge: 'Mechatronics',
    difficulty: 'Beginner',
    description:
      'Dial in a precise SG90 servo angle using the rotary potentiometer, toggle Auto-Sweep / Manual mode with the tactile Push Button, and monitor live angle on the LCD 16×2 & RGB status LED.',
    roverMode: false,
    physics: {
      ambientTempC: 24.5,
      humidityPct: 50,
      potentiometerPct: 35,
      roverMode: false,
    },
    components: [
      { id: 'uno1', type: 'arduino_uno', x: 130, y: 170 },
      { id: 'pot1', type: 'potentiometer', x: 90, y: 55 },
      { id: 'btn1', type: 'push_button', x: 205, y: 65 },
      { id: 'srv1', type: 'servo_sg90', x: 325, y: 55 },
      { id: 'lcd1', type: 'lcd_16x2', x: 425, y: 175 },
      { id: 'rgb1', type: 'rgb_led', x: 465, y: 295 },
    ],
    wires: [
      { id: 'w1', from: { compId: 'pot1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w2', from: { compId: 'pot1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w3', from: { compId: 'pot1', pinId: 'SIG' }, to: { compId: 'uno1', pinId: 'A0' }, color: '#eab308' },
      { id: 'w4', from: { compId: 'btn1', pinId: 'P1' }, to: { compId: 'uno1', pinId: 'D2' }, color: '#22c55e' },
      { id: 'w5', from: { compId: 'btn1', pinId: 'P2' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w6', from: { compId: 'srv1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w7', from: { compId: 'srv1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w8', from: { compId: 'srv1', pinId: 'SIG' }, to: { compId: 'uno1', pinId: 'D9' }, color: '#06b6d4' },
      { id: 'w9', from: { compId: 'lcd1', pinId: 'VCC' }, to: { compId: 'uno1', pinId: '5V' }, color: '#ef4444' },
      { id: 'w10', from: { compId: 'lcd1', pinId: 'GND' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
      { id: 'w11', from: { compId: 'lcd1', pinId: 'SDA' }, to: { compId: 'uno1', pinId: 'A4' }, color: '#3b82f6' },
      { id: 'w12', from: { compId: 'lcd1', pinId: 'SCL' }, to: { compId: 'uno1', pinId: 'A5' }, color: '#8b5cf6' },
      { id: 'w13', from: { compId: 'rgb1', pinId: 'K' }, to: { compId: 'uno1', pinId: 'GND2' }, color: '#1e293b' },
      { id: 'w14', from: { compId: 'rgb1', pinId: 'R' }, to: { compId: 'uno1', pinId: 'D5' }, color: '#ef4444' },
      { id: 'w15', from: { compId: 'rgb1', pinId: 'G' }, to: { compId: 'uno1', pinId: 'D6' }, color: '#22c55e' },
      { id: 'w16', from: { compId: 'rgb1', pinId: 'B' }, to: { compId: 'uno1', pinId: 'D10' }, color: '#3b82f6' },
    ],
    code: `#include <LiquidCrystal_I2C.h>
#include <Servo.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo armServo;

void setup() {
  Serial.begin(9600);
  pinMode(2, INPUT_PULLUP);
  pinMode(5, OUTPUT);
  pinMode(6, OUTPUT);
  pinMode(10, OUTPUT);
  armServo.attach(9);
  lcd.init();
  lcd.backlight();
}

void loop() {
  int pot = analogRead(A0);
  int btnPressed = (digitalRead(2) == LOW);
  int angle = btnPressed ? 180 : map(pot, 0, 1023, 0, 180);

  armServo.write(angle);

  if (angle < 60) {
    analogWrite(5, 0); analogWrite(6, 220); analogWrite(10, 40);
  } else if (angle < 130) {
    analogWrite(5, 40); analogWrite(6, 120); analogWrite(10, 255);
  } else {
    analogWrite(5, 255); analogWrite(6, 30); analogWrite(10, 0);
  }

  lcd.setCursor(0, 0);
  lcd.print("Mode: ");
  lcd.print(btnPressed ? "OVERRIDE  " : "MANUAL POT");
  lcd.setCursor(0, 1);
  lcd.print("Angle: ");
  lcd.print(angle);
  lcd.print(" deg    ");

  Serial.print("Servo Angle: ");
  Serial.println(angle);
  delay(200);
}`,
  },

  {
    id: 'esp32_flappy_oled',
    title: 'ESP32 OLED Flappy Bird Game',
    badge: 'OLED Graphics',
    difficulty: 'Intermediate',
    description:
      'Interactive ESP32 mini-game rendering sprites and geometry (fillCircle, fillRect, drawLine, drawPixel) on a 128×64 SSD1306 OLED display. Tap or hold the Push Button to flap through pipes!',
    roverMode: false,
    physics: {
      ambientTempC: 25.0,
      humidityPct: 50,
      roverMode: false,
    },
    components: [
      { id: 'esp1', type: 'esp32', x: 185, y: 112 },
      { id: 'btn1', type: 'push_button', x: 78, y: 175 },
      { id: 'buz1', type: 'buzzer', x: 78, y: 265 },
      { id: 'oled1', type: 'oled_096', x: 405, y: 155 },
    ],
    wires: [
      { id: 'w1', from: { compId: 'oled1', pinId: 'VCC' }, to: { compId: 'esp1', pinId: '3V3' }, color: '#ef4444' },
      { id: 'w2', from: { compId: 'oled1', pinId: 'GND' }, to: { compId: 'esp1', pinId: 'GND3' }, color: '#1e293b' },
      { id: 'w3', from: { compId: 'oled1', pinId: 'SDA' }, to: { compId: 'esp1', pinId: 'D21' }, color: '#3b82f6' },
      { id: 'w4', from: { compId: 'oled1', pinId: 'SCL' }, to: { compId: 'esp1', pinId: 'D22' }, color: '#8b5cf6' },
      { id: 'w5', from: { compId: 'btn1', pinId: 'P1' }, to: { compId: 'esp1', pinId: 'D4' }, color: '#22c55e' },
      { id: 'w6', from: { compId: 'btn1', pinId: 'P2' }, to: { compId: 'esp1', pinId: 'GND1' }, color: '#1e293b' },
      { id: 'w7', from: { compId: 'buz1', pinId: 'POS' }, to: { compId: 'esp1', pinId: 'D18' }, color: '#f97316' },
      { id: 'w8', from: { compId: 'buz1', pinId: 'NEG' }, to: { compId: 'esp1', pinId: 'GND2' }, color: '#1e293b' },
    ],
    code: `#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define BTN_PIN 4
#define BUZ_PIN 18

Adafruit_SSD1306 display(128, 64, &Wire, -1);

float birdY = 28.0;
float birdVel = 0.0;
int pipeX[2] = {100, 168};
int gapY[2] = {26, 36};
int score = 0;
bool started = false;
bool gameOver = false;

void setup() {
  Serial.begin(115200);
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(BUZ_PIN, OUTPUT);
  Wire.begin(21, 22);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.setTextColor(SSD1306_WHITE);
}

void loop() {
  bool flap = (digitalRead(BTN_PIN) == LOW);

  if (!started) {
    display.clearDisplay();
    display.setTextSize(1);
    display.setCursor(26, 10);
    display.println("FLAPPY BIRD");
    display.fillCircle(64, 34, 5, SSD1306_WHITE);
    display.drawPixel(66, 32, SSD1306_BLACK);
    display.fillRect(102, 0, 10, 22, SSD1306_WHITE);
    display.fillRect(102, 42, 10, 22, SSD1306_WHITE);
    display.drawLine(0, 62, 127, 62, SSD1306_WHITE);
    display.setCursor(16, 50);
    display.print("PRESS BTN TO PLAY");
    display.display();

    if (flap) {
      started = true;
      birdY = 28.0;
      birdVel = -2.6;
      Serial.println("Game Started!");
    }
    delay(60);
    return;
  }

  if (gameOver) {
    display.clearDisplay();
    display.setTextSize(1);
    display.setCursor(32, 16);
    display.println("GAME OVER!");
    display.setCursor(34, 30);
    display.print("Score: ");
    display.println(score);
    display.setCursor(18, 46);
    display.print("PRESS TO RETRY");
    display.display();
    if (flap) {
      birdY = 28.0;
      birdVel = -2.4;
      pipeX[0] = 108; pipeX[1] = 176;
      score = 0;
      gameOver = false;
    }
    delay(80);
    return;
  }

  if (flap) {
    birdVel = -2.5;
    tone(BUZ_PIN, 980);
  } else {
    noTone(BUZ_PIN);
  }

  birdVel += 0.35;
  birdY += birdVel;

  display.clearDisplay();
  display.drawLine(0, 63, 127, 63, SSD1306_WHITE);

  for (int i = 0; i < 2; i++) {
    pipeX[i] -= 3;
    if (pipeX[i] < -10) {
      pipeX[i] = 128;
      gapY[i] = random(18, 44);
      score++;
      Serial.print("Score: ");
      Serial.println(score);
    }
    int topH = gapY[i] - 12;
    int botY = gapY[i] + 12;
    if (topH > 0) display.fillRect(pipeX[i], 0, 10, topH, SSD1306_WHITE);
    display.fillRect(pipeX[i], botY, 10, 63 - botY, SSD1306_WHITE);

    if (pipeX[i] < 32 && pipeX[i] + 10 > 22) {
      if (birdY - 4 < topH || birdY + 4 > botY) {
        gameOver = true;
      }
    }
  }

  if (birdY < 4 || birdY > 59) gameOver = true;

  // Bird sprite (circle + eye pixel + wing)
  display.fillCircle(26, (int)birdY, 4, SSD1306_WHITE);
  display.drawPixel(28, (int)birdY - 1, SSD1306_BLACK);
  display.drawLine(21, (int)birdY, 24, (int)birdY + 1, SSD1306_WHITE);

  display.setCursor(4, 2);
  display.print(score);
  display.display();
  delay(55);
}`,
  },
];

export const CHALLENGES = [
  {
    id: 'chal_missing_gnd',
    title: 'Debug the Broken Temperature Sensor',
    difficulty: 'Beginner',
    points: 100,
    goal: 'The DHT11 sensor is returning "nan" because its ground wire is missing. Connect DHT11 GND to Arduino GND and run the simulation.',
    scenarioId: 'climate_proximity',
    mutate: (sc) => {
      sc.wires = sc.wires.filter((w) => !(w.from.compId === 'dht1' && w.from.pinId === 'GND'));
      return sc;
    },
    verify: (sim) => {
      if (!sim.running) return { passed: false, message: 'Start the simulation after fixing the wiring.' };
      const dhtPowered = sim.circuit?.powerStatus.get('dht1')?.powered;
      if (!dhtPowered) return { passed: false, message: 'DHT11 is still unpowered — check both VCC (5V) and GND.' };
      return { passed: true, message: 'DHT11 Ground restored! Sensor now reads accurate real-world temperature.' };
    },
  },
  {
    id: 'chal_led_resistor',
    title: 'Protect the Overcurrent LED',
    difficulty: 'Beginner',
    points: 150,
    goal: 'Someone wired the Red LED directly from D6 to GND without a resistor! Remove the direct D6→LED wire and route D6 through the 220Ω resistor to LED Anode (+).',
    scenarioId: 'climate_proximity',
    mutate: (sc) => {
      sc.wires = sc.wires.filter((w) => w.id !== 'w12' && w.id !== 'w13');
      sc.wires.push({ id: 'bad_led', from: { compId: 'uno1', pinId: 'D6' }, to: { compId: 'led1', pinId: 'A' }, color: '#ef4444' });
      return sc;
    },
    verify: (sim) => {
      const topo = sim.circuit?.ledTopologies.get('led1');
      if (!topo?.valid) return { passed: false, message: 'LED is not connected in a complete circuit from D6 to GND.' };
      if (topo.overcurrent) return { passed: false, message: 'LED still has an overcurrent fault! Route it through the 220Ω resistor.' };
      return { passed: true, message: 'Safe 13.6 mA LED current achieved with the 220Ω series resistor!' };
    },
  },
  {
    id: 'chal_rover_check',
    title: 'Test Autonomous Rover Avoidance',
    difficulty: 'Intermediate',
    points: 200,
    goal: 'Run the Autonomous Rover for at least 3 seconds without colliding with any obstacle.',
    scenarioId: 'autonomous_rover',
    mutate: (sc) => sc,
    verify: (sim) => {
      if (!sim.vm || sim.vm.simMillis < 3000) {
        return { passed: false, message: 'Let the Rover run for at least 3.0 simulated seconds.' };
      }
      if ((sim.physics.rover?.collisionCount || 0) > 0) {
        return { passed: false, message: `Rover had ${sim.physics.rover.collisionCount} collision(s). Reset and tune distance threshold.` };
      }
      return { passed: true, message: 'Zero collisions over 3+ seconds of autonomous navigation!' };
    },
  },
];

export const LEARN_LESSONS = [
  {
    id: 'lesson_ohms_law',
    title: "Ohm's Law & LED Current Limiting",
    duration: '5 min',
    level: 'Fundamentals',
    summary: 'Why LEDs need a 220Ω series resistor on 5V GPIO pins: I = (5.0V - 2.0V) / 220Ω = 13.6 mA.',
    formula: 'R = (V_supply - V_f) / I_led',
    scenarioId: 'climate_proximity',
  },
  {
    id: 'lesson_ultrasonic',
    title: 'Ultrasonic Time-of-Flight Physics',
    duration: '7 min',
    level: 'Sensors',
    summary: 'How HC-SR04 measures distance using 40 kHz sound pulses and temperature-compensated speed of sound.',
    formula: 'd = (t_echo × (331.3 + 0.606 × T)) / 2',
    scenarioId: 'climate_proximity',
  },
  {
    id: 'lesson_voltage_divider',
    title: 'LDR Photoresistor Voltage Dividers',
    duration: '6 min',
    level: 'Analog',
    summary: 'Converting variable LDR resistance into a measurable 0–5V signal for Arduino analogRead(A0).',
    formula: 'V_out = V_cc × R_2 / (R_LDR + R_2)',
    scenarioId: 'smart_streetlight',
  },
  {
    id: 'lesson_hbridge',
    title: 'L298N Dual H-Bridge Motor Control',
    duration: '10 min',
    level: 'Robotics',
    summary: 'Controlling wheel direction (IN1/IN2) and speed via PWM (ENA/ENB) for differential-drive robots.',
    formula: 'ω = (v_R - v_L) / L_wheelbase',
    scenarioId: 'autonomous_rover',
  },
];
