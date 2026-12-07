/**
 * ARVO Realistic SVG Component Artwork (with Per-Pin Silkscreen Labels on All Components)
 */

import { COMPONENT_DEFS } from '../components/catalog.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderComponentSvg(comp, ctx = {}) {
  const type = comp.type;
  const visual = ctx.visual || {};
  const compState = ctx.compState || {};
  const running = Boolean(ctx.running);

  switch (type) {
    case 'arduino_uno': {
      const topLeftPins = [
        { x: 76, t: 'SCL' }, { x: 85, t: 'SDA' }, { x: 94, t: 'AREF' }, { x: 103, t: 'GND' },
        { x: 112, t: '13' }, { x: 121, t: '12' }, { x: 130, t: '~11' }, { x: 139, t: '~10' },
        { x: 148, t: '~9' }, { x: 157, t: '8' },
      ];
      const topRightPins = [
        { x: 171, t: '7' }, { x: 180, t: '~6' }, { x: 189, t: '~5' }, { x: 198, t: '4' },
        { x: 207, t: '~3' }, { x: 216, t: '2' }, { x: 225, t: 'TX1' }, { x: 234, t: 'RX0' },
      ];
      const botPowerPins = [
        { x: 104, t: 'IOREF' }, { x: 113, t: 'RST' }, { x: 122, t: '3.3V' },
        { x: 131, t: '5V' }, { x: 140, t: 'GND' }, { x: 149, t: 'GND' }, { x: 158, t: 'VIN' },
      ];
      const botAnalogPins = [
        { x: 176, t: 'A0' }, { x: 186, t: 'A1' }, { x: 196, t: 'A2' },
        { x: 206, t: 'A3' }, { x: 216, t: 'A4' }, { x: 226, t: 'A5' },
      ];

      const renderTopPinLabels = (arr) =>
        arr
          .map(
            (p) => `
            <circle cx="${p.x}" cy="11" r="2.2" fill="#e2e8f0" stroke="#475569" stroke-width="0.6"/>
            <text transform="translate(${p.x + 2}, 19) rotate(-90)" text-anchor="end" fill="#ffffff" font-size="5.3" font-weight="700" font-family="monospace">${p.t}</text>`
          )
          .join('');

      const renderBotPinLabels = (arr) =>
        arr
          .map(
            (p) => `
            <circle cx="${p.x}" cy="153" r="2.2" fill="#e2e8f0" stroke="#475569" stroke-width="0.6"/>
            <text transform="translate(${p.x + 2}, 145) rotate(-90)" text-anchor="start" fill="#ffffff" font-size="5.3" font-weight="700" font-family="monospace">${p.t}</text>`
          )
          .join('');

      return `
        <svg viewBox="0 0 244 164" width="244" height="164" class="comp-svg">
          <rect x="16" y="4" width="224" height="156" rx="4" fill="#0d4fd1" stroke="#072c75" stroke-width="1.8"/>
          <circle cx="63" cy="11" r="3.4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <circle cx="233" cy="59" r="3.4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <circle cx="233" cy="138" r="3.4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <circle cx="62" cy="151" r="3.4" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
          <rect x="20" y="6" width="16" height="14" rx="2" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/>
          <circle cx="28" cy="13" r="4.2" fill="#ef4444" stroke="#991b1b" stroke-width="0.8"/>
          <rect x="0" y="25" width="38" height="34" rx="2" fill="#e2e8f0" stroke="#64748b" stroke-width="1.5"/>
          <rect x="3" y="29" width="30" height="26" rx="1" fill="#cbd5e1"/>
          <rect x="52" y="25" width="20" height="8" rx="4" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>
          <rect x="44" y="44" width="26" height="13" rx="1.5" fill="#1e293b" stroke="#475569"/>
          <circle cx="101" cy="40" r="2.2" fill="${running ? '#22c55e' : '#14532d'}"/>
          <text x="106" y="42" fill="#dbeafe" font-size="4.8" font-weight="700" font-family="monospace">ON</text>
          <circle cx="101" cy="51" r="2.2" fill="${running ? '#f59e0b' : '#451a03'}"/>
          <text x="106" y="53" fill="#dbeafe" font-size="4.8" font-weight="700" font-family="monospace">TX</text>
          <circle cx="101" cy="61" r="2.2" fill="${running ? '#eab308' : '#422006'}"/>
          <text x="106" y="63" fill="#dbeafe" font-size="4.8" font-weight="700" font-family="monospace">RX</text>
          <circle cx="101" cy="71" r="2.2" fill="#f97316"/>
          <text x="106" y="73" fill="#dbeafe" font-size="4.8" font-weight="700" font-family="monospace">L</text>
          <rect x="26" y="86" width="14" height="18" rx="1.5" fill="#1e293b" stroke="#475569"/>
          <rect x="1" y="114" width="38" height="32" rx="2" fill="#1e293b" stroke="#0f172a" stroke-width="1.5"/>
          <circle cx="10" cy="130" r="5" fill="#475569"/>
          <circle cx="56" cy="127" r="9" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
          <path d="M47 127 A9 9 0 0 1 65 127 Z" fill="#1e293b" opacity="0.7"/>
          <circle cx="77" cy="127" r="9" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
          <path d="M68 127 A9 9 0 0 1 86 127 Z" fill="#1e293b" opacity="0.7"/>
          <g transform="translate(154, 79)">
            <rect x="-13" y="-13" width="26" height="26" rx="1.5" fill="#1e293b" stroke="#94a3b8" stroke-width="1"/>
            <text x="0" y="2" text-anchor="middle" fill="#cbd5e1" font-size="4.5" font-family="monospace">328P</text>
          </g>
          <text x="155" y="48" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="800" font-family="system-ui" letter-spacing="0.8">ARVO UNO</text>
          <text x="155" y="57" text-anchor="middle" fill="#bfdbfe" font-size="5.6" font-weight="700" font-family="monospace">DIGITAL PWM (~)</text>
          <rect x="219" y="70" width="14" height="22" rx="1.5" fill="#0f172a"/>
          <text x="226" y="67" text-anchor="middle" fill="#dbeafe" font-size="4.8" font-weight="700">ICSP</text>
          <circle cx="223" cy="75" r="1.4" fill="#eab308"/><circle cx="229" cy="75" r="1.4" fill="#eab308"/>
          <circle cx="223" cy="81" r="1.4" fill="#eab308"/><circle cx="229" cy="81" r="1.4" fill="#eab308"/>
          <circle cx="223" cy="87" r="1.4" fill="#eab308"/><circle cx="229" cy="87" r="1.4" fill="#eab308"/>
          <rect x="70" y="5" width="93" height="12" rx="1.5" fill="#0f172a"/>
          <rect x="165" y="5" width="74" height="12" rx="1.5" fill="#0f172a"/>
          ${renderTopPinLabels(topLeftPins)}
          ${renderTopPinLabels(topRightPins)}
          <rect x="98" y="147" width="66" height="12" rx="1.5" fill="#0f172a"/>
          <rect x="170" y="147" width="62" height="12" rx="1.5" fill="#0f172a"/>
          <text x="131" y="121" text-anchor="middle" fill="#dbeafe" font-size="5.5" font-weight="700" font-family="monospace">POWER</text>
          <line x1="100" y1="123" x2="162" y2="123" stroke="#93c5fd" stroke-width="0.6"/>
          <text x="201" y="121" text-anchor="middle" fill="#dbeafe" font-size="5.5" font-weight="700" font-family="monospace">ANALOG IN</text>
          <line x1="172" y1="123" x2="230" y2="123" stroke="#93c5fd" stroke-width="0.6"/>
          ${renderBotPinLabels(botPowerPins)}
          ${renderBotPinLabels(botAnalogPins)}
        </svg>`;
    }

    case 'esp32': {
      const leftPins = [
        'CLK', 'D0', 'D1', '15', '2', '0', '4', '16', '17', '5',
        '18', '19', 'GND', '21', 'RX', 'TX', '22', '23', 'GND',
      ];
      const rightPins = [
        '5V', 'CMD', 'D3', 'D2', '13', 'GND', '12', '14', '27', '26',
        '25', '33', '32', '35', '34', 'VN', 'VP', 'EN', '3V3',
      ];
      const leftSvg = leftPins
        .map((lbl, i) => {
          const y = 20 + i * 10;
          return `
            <circle cx="7" cy="${y}" r="2.4" fill="#d4af37" stroke="#78350f" stroke-width="0.6"/>
            <circle cx="7" cy="${y}" r="1.2" fill="#0f172a"/>
            <text x="13" y="${y + 1.8}" fill="#f8fafc" font-size="5.2" font-weight="700" font-family="monospace">${lbl}</text>`;
        })
        .join('');
      const rightSvg = rightPins
        .map((lbl, i) => {
          const y = 20 + i * 10;
          return `
            <circle cx="115" cy="${y}" r="2.4" fill="#d4af37" stroke="#78350f" stroke-width="0.6"/>
            <circle cx="115" cy="${y}" r="1.2" fill="#0f172a"/>
            <text x="109" y="${y + 1.8}" text-anchor="end" fill="#f8fafc" font-size="5.2" font-weight="700" font-family="monospace">${lbl}</text>`;
        })
        .join('');

      return `
        <svg viewBox="0 0 122 230" width="122" height="230" class="comp-svg">
          <!-- DevKit matte-black PCB -->
          <rect x="2" y="10" width="118" height="198" rx="5" fill="#181a1f" stroke="#0b0d10" stroke-width="1.6"/>
          <!-- Micro-USB Port at top -->
          <rect x="46" y="0" width="30" height="20" rx="2" fill="#cbd5e1" stroke="#64748b" stroke-width="1.2"/>
          <rect x="51" y="14" width="20" height="7" fill="#475569"/>
          <!-- BOOT & EN Tactile Buttons -->
          <rect x="24" y="15" width="14" height="14" rx="2" fill="#cbd5e1" stroke="#64748b"/>
          <circle cx="31" cy="22" r="4" fill="#334155"/>
          <text x="31" y="36" text-anchor="middle" fill="#cbd5e1" font-size="4.8" font-weight="700">BOOT</text>
          <rect x="84" y="15" width="14" height="14" rx="2" fill="#cbd5e1" stroke="#64748b"/>
          <circle cx="91" cy="22" r="4" fill="#334155"/>
          <text x="91" y="36" text-anchor="middle" fill="#cbd5e1" font-size="4.8" font-weight="700">EN</text>
          <!-- CP2102 USB-UART IC & AMS1117 Regulator + Power LED -->
          <rect x="49" y="42" width="24" height="20" rx="1.5" fill="#0f172a" stroke="#334155"/>
          <rect x="48" y="72" width="26" height="18" rx="1.5" fill="#0f172a" stroke="#475569"/>
          <rect x="40" y="76" width="8" height="10" fill="#cbd5e1"/>
          <rect x="82" y="64" width="6" height="10" rx="1" fill="${running ? '#ef4444' : '#7f1d1d'}"/>
          <!-- ESP-WROOM-32 Metallic RF Shield & Bottom Meander Antenna -->
          <rect x="27" y="114" width="68" height="114" rx="2" fill="#20242c" stroke="#475569" stroke-width="1"/>
          <rect x="30" y="116" width="62" height="84" rx="2" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1"/>
          <text x="61" y="150" text-anchor="middle" fill="#1e293b" font-size="6.4" font-weight="800" font-family="system-ui">ESPRESSIF</text>
          <text x="61" y="162" text-anchor="middle" fill="#334155" font-size="5.6" font-weight="700" font-family="monospace">ESP-WROOM-32</text>
          <rect x="36" y="122" width="14" height="14" fill="#334155" opacity="0.25"/>
          <!-- PCB Meander Antenna at bottom -->
          <path d="M35 224 V206 H45 V218 H56 V206 H67 V218 H78 V206 H87 V224" fill="none" stroke="#b45309" stroke-width="2.2"/>
          ${leftSvg}
          ${rightSvg}
        </svg>`;
    }

    case 'lcd_16x2': {
      const lcd = ctx.lcd || { backlight: false, rows: ['                ', '                '] };
      const lit = running && lcd.backlight;
      const r0 = escapeHtml(lcd.rows?.[0] || '                ');
      const r1 = escapeHtml(lcd.rows?.[1] || '                ');
      const pins = [
        { y: 24, t: 'GND' },
        { y: 38, t: 'VCC' },
        { y: 52, t: 'SDA' },
        { y: 66, t: 'SCL' },
      ];
      return `
        <svg viewBox="0 0 192 92" width="192" height="92" class="comp-svg">
          <rect x="4" y="4" width="184" height="84" rx="5" fill="#16a34a" stroke="#14532d" stroke-width="2"/>
          <circle cx="14" cy="12" r="3" fill="#fde047"/><circle cx="178" cy="12" r="3" fill="#fde047"/>
          <circle cx="14" cy="80" r="3" fill="#fde047"/><circle cx="178" cy="80" r="3" fill="#fde047"/>
          <rect x="3" y="16" width="11" height="58" rx="2" fill="#0f172a"/>
          ${pins
            .map(
              (p) => `
              <circle cx="8" cy="${p.y}" r="2.2" fill="#e2e8f0"/>
              <text x="16" y="${p.y + 2}" fill="#ffffff" font-size="6.2" font-weight="700" font-family="monospace">${p.t}</text>`
            )
            .join('')}
          <rect x="34" y="14" width="146" height="64" rx="3" fill="#0f172a"/>
          <rect x="40" y="20" width="134" height="52" rx="2" fill="${lit ? '#1d4ed8' : '#1e293b'}"/>
          <text x="45" y="42" fill="${lit ? '#ffffff' : '#64748b'}" font-size="9.8" font-family="monospace" xml:space="preserve">${r0}</text>
          <text x="45" y="60" fill="${lit ? '#ffffff' : '#64748b'}" font-size="9.8" font-family="monospace" xml:space="preserve">${r1}</text>
        </svg>`;
    }

    case 'oled_096': {
      const oled = ctx.oled;
      const lit = running && oled?.initialized;
      const pixelPath = lit && typeof oled.toSvgPath === 'function' ? oled.toSvgPath() : '';
      const pins = [
        { x: 21, t: 'GND' },
        { x: 41, t: 'VCC' },
        { x: 61, t: 'SCL' },
        { x: 81, t: 'SDA' },
      ];
      return `
        <svg viewBox="0 0 102 102" width="102" height="102" class="comp-svg">
          <rect x="4" y="4" width="94" height="94" rx="5" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/>
          <rect x="13" y="4" width="76" height="10" rx="2" fill="#0f172a"/>
          ${pins
            .map(
              (p) => `
              <circle cx="${p.x}" cy="8" r="2.2" fill="#e2e8f0"/>
              <text x="${p.x}" y="22" text-anchor="middle" fill="#ffffff" font-size="5.6" font-weight="700" font-family="monospace">${p.t}</text>`
            )
            .join('')}
          <rect x="7" y="27" width="88" height="58" rx="3" fill="#020617" stroke="#334155"/>
          ${
            lit
              ? `<svg x="9" y="34" width="84" height="42" viewBox="0 0 128 64">
                   <rect x="0" y="0" width="128" height="64" fill="#020617"/>
                   ${pixelPath ? `<path d="${pixelPath}" fill="#38bdf8" shape-rendering="crispEdges"/>` : ''}
                 </svg>`
              : `<text x="51" y="59" text-anchor="middle" fill="#475569" font-size="7.5" font-family="monospace">OLED 0.96"</text>`
          }
        </svg>`;
    }

    case 'dht11':
      return `
        <svg viewBox="0 0 76 86" width="76" height="86" class="comp-svg">
          <rect x="8" y="4" width="60" height="64" rx="4" fill="#0284c7" stroke="#0369a1" stroke-width="2"/>
          <rect x="18" y="10" width="40" height="32" rx="2" fill="#0369a1"/>
          <g fill="#e0f2fe" opacity="0.85">
            <rect x="22" y="14" width="7" height="6" rx="1"/><rect x="34" y="14" width="7" height="6" rx="1"/><rect x="46" y="14" width="7" height="6" rx="1"/>
            <rect x="22" y="23" width="7" height="6" rx="1"/><rect x="34" y="23" width="7" height="6" rx="1"/><rect x="46" y="23" width="7" height="6" rx="1"/>
            <rect x="22" y="32" width="7" height="6" rx="1"/><rect x="34" y="32" width="7" height="6" rx="1"/><rect x="46" y="32" width="7" height="6" rx="1"/>
          </g>
          <text x="38" y="51" text-anchor="middle" fill="#fff" font-size="7" font-weight="700">DHT11</text>
          <text x="18" y="63" text-anchor="middle" fill="#e0f2fe" font-size="5.6" font-weight="700" font-family="monospace">VCC</text>
          <text x="38" y="63" text-anchor="middle" fill="#e0f2fe" font-size="5.6" font-weight="700" font-family="monospace">DAT</text>
          <text x="58" y="63" text-anchor="middle" fill="#e0f2fe" font-size="5.6" font-weight="700" font-family="monospace">GND</text>
          <rect x="16" y="68" width="4" height="12" fill="#94a3b8"/>
          <rect x="36" y="68" width="4" height="12" fill="#94a3b8"/>
          <rect x="56" y="68" width="4" height="12" fill="#94a3b8"/>
        </svg>`;

    case 'ultrasonic': {
      const dist = ctx.physics?.obstacleDistCm ?? 20;
      return `
        <svg viewBox="0 0 116 74" width="116" height="74" class="comp-svg">
          <rect x="4" y="8" width="108" height="53" rx="5" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/>
          <circle cx="30" cy="29" r="16" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>
          <circle cx="30" cy="29" r="10" fill="#334155"/>
          <circle cx="86" cy="29" r="16" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>
          <circle cx="86" cy="29" r="10" fill="#334155"/>
          <rect x="51" y="13" width="14" height="8" rx="3" fill="#cbd5e1"/>
          <text x="58" y="45" text-anchor="middle" fill="#dbeafe" font-size="6.4" font-weight="700">HC-SR04</text>
          <text x="26" y="57" text-anchor="middle" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">VCC</text>
          <text x="47" y="57" text-anchor="middle" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">TRIG</text>
          <text x="69" y="57" text-anchor="middle" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">ECHO</text>
          <text x="90" y="57" text-anchor="middle" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">GND</text>
          <rect x="24" y="61" width="4" height="8" fill="#94a3b8"/>
          <rect x="45" y="61" width="4" height="8" fill="#94a3b8"/>
          <rect x="67" y="61" width="4" height="8" fill="#94a3b8"/>
          <rect x="88" y="61" width="4" height="8" fill="#94a3b8"/>
          ${running ? `<text x="58" y="7" text-anchor="middle" fill="#0284c7" font-size="7.5" font-weight="700">${Number(dist).toFixed(1)}cm</text>` : ''}
        </svg>`;
    }

    case 'ir_sensor': {
      const detected = Boolean(ctx.physics?.irObstacle);
      return `
        <svg viewBox="0 0 90 56" width="90" height="56" class="comp-svg">
          <rect x="14" y="6" width="70" height="44" rx="4" fill="#0f766e" stroke="${detected && running ? '#22c55e' : '#115e59'}" stroke-width="2"/>
          <circle cx="10" cy="18" r="6" fill="#1e293b"/>
          <circle cx="10" cy="36" r="6" fill="#e2e8f0" stroke="#64748b"/>
          <rect x="26" y="18" width="14" height="14" rx="2" fill="#2563eb"/>
          <circle cx="48" cy="15" r="3.5" fill="${detected ? '#22c55e' : '#14532d'}"/>
          <text x="35" y="43" text-anchor="middle" fill="#ccfbf1" font-size="6" font-weight="700">${detected ? 'IR:OBS' : 'IR:CLR'}</text>
          <text x="76" y="17" text-anchor="end" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">OUT</text>
          <text x="76" y="30" text-anchor="end" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">GND</text>
          <text x="76" y="43" text-anchor="end" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">VCC</text>
        </svg>`;
    }

    case 'ldr': {
      const lux = Math.round(ctx.physics?.ambientLux ?? 450);
      return `
        <svg viewBox="0 0 66 62" width="66" height="62" class="comp-svg">
          <ellipse cx="33" cy="22" rx="18" ry="14" fill="#d97706" stroke="#92400e" stroke-width="2"/>
          <path d="M21 18 Q27 12 33 18 T45 18 M21 25 Q27 19 33 25 T45 25" fill="none" stroke="#fef3c7" stroke-width="2"/>
          <line x1="22" y1="36" x2="22" y2="54" stroke="#94a3b8" stroke-width="2.5"/>
          <line x1="44" y1="36" x2="44" y2="54" stroke="#94a3b8" stroke-width="2.5"/>
          <text x="33" y="47" text-anchor="middle" fill="#92400e" font-size="5.5" font-weight="800" font-family="monospace">${lux}lx</text>
          <text x="15" y="52" text-anchor="end" fill="#334155" font-size="6" font-weight="700" font-family="monospace">P1</text>
          <text x="51" y="52" text-anchor="start" fill="#334155" font-size="6" font-weight="700" font-family="monospace">P2</text>
        </svg>`;
    }

    case 'soil_moisture':
      return `
        <svg viewBox="0 0 74 78" width="74" height="78" class="comp-svg">
          <rect x="8" y="6" width="58" height="26" rx="3" fill="#1e293b" stroke="#0f172a"/>
          <text x="20" y="18" text-anchor="middle" fill="#f8fafc" font-size="5.3" font-weight="700" font-family="monospace">VCC</text>
          <text x="37" y="18" text-anchor="middle" fill="#f8fafc" font-size="5.3" font-weight="700" font-family="monospace">GND</text>
          <text x="54" y="18" text-anchor="middle" fill="#f8fafc" font-size="5.3" font-weight="700" font-family="monospace">AO</text>
          <path d="M18 32 L18 70 L28 74 L30 32 Z" fill="#b45309" stroke="#78350f"/>
          <path d="M44 32 L44 74 L54 70 L56 32 Z" fill="#b45309" stroke="#78350f"/>
          <text x="37" y="29" text-anchor="middle" fill="#93c5fd" font-size="6" font-weight="700">SOIL</text>
        </svg>`;

    case 'dc_motor': {
      const pwm = visual.pwm || 0;
      const spinning = running && Math.abs(pwm) > 10;
      return `
        <svg viewBox="0 0 82 68" width="82" height="68" class="comp-svg">
          <rect x="20" y="10" width="44" height="36" rx="5" fill="#94a3b8" stroke="#475569" stroke-width="2"/>
          <rect x="4" y="22" width="16" height="12" rx="2" fill="#e2e8f0" stroke="#64748b"/>
          <g class="${spinning ? (pwm > 0 ? 'spin-cw' : 'spin-ccw') : ''}" style="transform-origin: 10px 28px;">
            <rect x="6" y="15" width="4" height="26" rx="2" fill="#f59e0b" stroke="#b45309"/>
          </g>
          <rect x="64" y="14" width="12" height="28" rx="2" fill="#eab308"/>
          <text x="42" y="31" text-anchor="middle" fill="#0f172a" font-size="7" font-weight="700">${spinning ? `${visual.rpm} RPM` : 'DC MOTOR'}</text>
          <line x1="14" y1="46" x2="14" y2="58" stroke="#ef4444" stroke-width="2.2"/>
          <line x1="32" y1="46" x2="32" y2="58" stroke="#1e293b" stroke-width="2.2"/>
          <text x="9" y="56" text-anchor="end" fill="#dc2626" font-size="6" font-weight="800" font-family="monospace">M+</text>
          <text x="37" y="56" text-anchor="start" fill="#1e293b" font-size="6" font-weight="800" font-family="monospace">M-</text>
        </svg>`;
    }

    case 'servo_sg90': {
      const angle = visual.angle ?? 90;
      const rot = angle - 90;
      return `
        <svg viewBox="0 0 88 72" width="88" height="72" class="comp-svg">
          <rect x="12" y="18" width="64" height="40" rx="4" fill="#2563eb" stroke="#1e40af" stroke-width="2"/>
          <rect x="4" y="25" width="80" height="8" rx="2" fill="#3b82f6"/>
          <circle cx="54" cy="26" r="11" fill="#1d4ed8" stroke="#93c5fd"/>
          <g transform="translate(54, 26) rotate(${rot})">
            <rect x="-4" y="-22" width="8" height="26" rx="4" fill="#f8fafc" stroke="#64748b" stroke-width="1.5"/>
            <circle cx="0" cy="0" r="3.5" fill="#94a3b8"/>
          </g>
          <text x="28" y="46" fill="#dbeafe" font-size="6.8" font-weight="700">SG90 ${angle}°</text>
          <text x="22" y="56" text-anchor="middle" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">SIG</text>
          <text x="44" y="56" text-anchor="middle" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">VCC</text>
          <text x="66" y="56" text-anchor="middle" fill="#ffffff" font-size="5.5" font-weight="700" font-family="monospace">GND</text>
          <line x1="22" y1="58" x2="22" y2="65" stroke="#f97316" stroke-width="2.5"/>
          <line x1="44" y1="58" x2="44" y2="65" stroke="#ef4444" stroke-width="2.5"/>
          <line x1="66" y1="58" x2="66" y2="65" stroke="#78350f" stroke-width="2.5"/>
        </svg>`;
    }

    case 'stepper_motor':
      return `
        <svg viewBox="0 0 78 76" width="78" height="76" class="comp-svg">
          <circle cx="39" cy="30" r="22" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <circle cx="39" cy="30" r="7" fill="#f59e0b" stroke="#b45309"/>
          <rect x="10" y="52" width="58" height="16" rx="2" fill="#1e293b"/>
          <text x="16" y="62" text-anchor="middle" fill="#f8fafc" font-size="5.2" font-weight="700" font-family="monospace">IN1</text>
          <text x="31" y="62" text-anchor="middle" fill="#f8fafc" font-size="5.2" font-weight="700" font-family="monospace">IN2</text>
          <text x="47" y="62" text-anchor="middle" fill="#f8fafc" font-size="5.2" font-weight="700" font-family="monospace">IN3</text>
          <text x="62" y="62" text-anchor="middle" fill="#f8fafc" font-size="5.2" font-weight="700" font-family="monospace">IN4</text>
        </svg>`;

    case 'buzzer': {
      const active = Boolean(visual.active);
      return `
        <svg viewBox="0 0 60 62" width="60" height="62" class="comp-svg">
          <circle cx="30" cy="26" r="19" fill="#1e293b" stroke="${active ? '#f59e0b' : '#0f172a'}" stroke-width="2.5"/>
          <circle cx="30" cy="26" r="6" fill="#475569"/>
          ${active ? `<circle cx="30" cy="26" r="24" fill="none" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="4 3"/>` : ''}
          <line x1="20" y1="45" x2="20" y2="54" stroke="#ef4444" stroke-width="2"/>
          <line x1="40" y1="45" x2="40" y2="54" stroke="#475569" stroke-width="2"/>
          <text x="14" y="54" text-anchor="end" font-size="8" fill="#ef4444" font-weight="800">+</text>
          <text x="46" y="54" text-anchor="start" font-size="8" fill="#334155" font-weight="800">-</text>
        </svg>`;
    }

    case 'led_red':
    case 'led_green':
    case 'led_blue':
    case 'led_yellow':
    case 'led_white': {
      const def = COMPONENT_DEFS[type] || COMPONENT_DEFS.led_red;
      const b = visual.brightness || 0;
      const lit = b > 0.05;
      const oc = Boolean(visual.overcurrent);
      const domeFill = lit ? def.ledColor : def.ledDark;
      const glowRgba = oc ? 'rgba(239,68,68,0.5)' : `rgba(${def.glowRgb},${0.18 + b * 0.45})`;
      return `
        <svg viewBox="0 0 46 64" width="46" height="64" class="comp-svg">
          ${lit ? `<circle cx="23" cy="22" r="20" fill="${glowRgba}"/>` : ''}
          <path d="M13 34 L13 20 A10 10 0 0 1 33 20 L33 34 Z" fill="${domeFill}" stroke="${def.ledStroke}" stroke-width="1.5"/>
          <rect x="11" y="33" width="24" height="5" rx="1" fill="${def.ledBase}"/>
          <line x1="15" y1="38" x2="15" y2="56" stroke="#94a3b8" stroke-width="2.5"/>
          <line x1="31" y1="38" x2="31" y2="56" stroke="#64748b" stroke-width="2.5"/>
          <text x="10" y="52" text-anchor="end" fill="#dc2626" font-size="6.5" font-weight="800" font-family="monospace">A</text>
          <text x="36" y="52" text-anchor="start" fill="#334155" font-size="6.5" font-weight="800" font-family="monospace">K</text>
          ${oc ? `<text x="23" y="10" text-anchor="middle" fill="#dc2626" font-size="8" font-weight="800">⚠ OC</text>` : ''}
        </svg>`;
    }

    case 'rgb_led': {
      const r = visual.r || 0;
      const g = visual.g || 0;
      const bl = visual.b || 0;
      const lit = r + g + bl > 15;
      const fill = lit ? `rgb(${r},${g},${bl})` : '#cbd5e1';
      return `
        <svg viewBox="0 0 64 68" width="64" height="68" class="comp-svg">
          ${lit ? `<circle cx="32" cy="24" r="20" fill="rgba(${r},${g},${bl},0.35)"/>` : ''}
          <path d="M20 38 L20 22 A12 12 0 0 1 44 22 L44 38 Z" fill="${fill}" stroke="#475569" stroke-width="1.5"/>
          <line x1="14" y1="38" x2="14" y2="60" stroke="#ef4444" stroke-width="2"/>
          <line x1="27" y1="38" x2="27" y2="60" stroke="#64748b" stroke-width="2"/>
          <line x1="40" y1="38" x2="40" y2="60" stroke="#22c55e" stroke-width="2"/>
          <line x1="52" y1="38" x2="52" y2="60" stroke="#3b82f6" stroke-width="2"/>
          <text x="14" y="51" text-anchor="middle" fill="#dc2626" font-size="6" font-weight="800" font-family="monospace">R</text>
          <text x="27" y="51" text-anchor="middle" fill="#334155" font-size="5.5" font-weight="800" font-family="monospace">GND</text>
          <text x="40" y="51" text-anchor="middle" fill="#16a34a" font-size="6" font-weight="800" font-family="monospace">G</text>
          <text x="52" y="51" text-anchor="middle" fill="#2563eb" font-size="6" font-weight="800" font-family="monospace">B</text>
        </svg>`;
    }

    case 'relay_module': {
      const active = Boolean(visual.active);
      return `
        <svg viewBox="0 0 88 70" width="88" height="70" class="comp-svg">
          <rect x="4" y="6" width="80" height="58" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
          <rect x="26" y="11" width="48" height="32" rx="3" fill="#0284c7" stroke="#0369a1"/>
          <text x="50" y="29" text-anchor="middle" fill="#fff" font-size="7.2" font-weight="700">RELAY 5V</text>
          <circle cx="15" cy="22" r="4" fill="${active ? '#22c55e' : '#334155'}"/>
          <text x="15" y="34" text-anchor="middle" fill="#94a3b8" font-size="6">${active ? 'ON' : 'OFF'}</text>
          <text x="16" y="56" text-anchor="middle" fill="#f8fafc" font-size="5.5" font-weight="700" font-family="monospace">VCC</text>
          <text x="36" y="56" text-anchor="middle" fill="#f8fafc" font-size="5.5" font-weight="700" font-family="monospace">GND</text>
          <text x="56" y="56" text-anchor="middle" fill="#f8fafc" font-size="5.5" font-weight="700" font-family="monospace">IN</text>
        </svg>`;
    }

    case 'l298n': {
      const a = visual.chAPwm || 0;
      const b = visual.chBPwm || 0;
      const topLabels = [
        { x: 14, t: '12V' }, { x: 34, t: 'GND' },
        { x: 56, t: 'O1' }, { x: 70, t: 'O2' }, { x: 84, t: 'O3' }, { x: 98, t: 'O4' },
      ];
      const botLabels = [
        { x: 14, t: 'ENA' }, { x: 28, t: 'IN1' }, { x: 42, t: 'IN2' },
        { x: 56, t: 'IN3' }, { x: 70, t: 'IN4' }, { x: 84, t: 'ENB' },
      ];
      return `
        <svg viewBox="0 0 112 92" width="112" height="92" class="comp-svg">
          <rect x="4" y="6" width="104" height="80" rx="5" fill="#dc2626" stroke="#991b1b" stroke-width="2"/>
          <rect x="34" y="22" width="44" height="28" rx="2" fill="#1e293b"/>
          <rect x="38" y="25" width="8" height="22" fill="#334155"/>
          <rect x="50" y="25" width="8" height="22" fill="#334155"/>
          <rect x="62" y="25" width="8" height="22" fill="#334155"/>
          <text x="56" y="61" text-anchor="middle" fill="#fee2e2" font-size="7.8" font-weight="800">L298N</text>
          <text x="56" y="70" text-anchor="middle" fill="#fecaca" font-size="6" font-family="monospace">A:${a} B:${b}</text>
          ${topLabels
            .map((p) => `<text x="${p.x}" y="18" text-anchor="middle" fill="#ffffff" font-size="5" font-weight="700" font-family="monospace">${p.t}</text>`)
            .join('')}
          ${botLabels
            .map((p) => `<text x="${p.x}" y="80" text-anchor="middle" fill="#ffffff" font-size="4.8" font-weight="700" font-family="monospace">${p.t}</text>`)
            .join('')}
        </svg>`;
    }

    case 'push_button': {
      const pressed = Boolean(compState.pressed);
      return `
        <svg viewBox="0 0 56 56" width="56" height="56" class="comp-svg">
          <rect x="8" y="8" width="40" height="36" rx="5" fill="#cbd5e1" stroke="${pressed ? '#2563eb' : '#475569'}" stroke-width="2"/>
          <circle cx="28" cy="26" r="${pressed ? 10 : 12}" fill="${pressed ? '#2563eb' : '#1e293b'}" stroke="#0f172a" stroke-width="2"/>
          <text x="28" y="28.5" text-anchor="middle" fill="#fff" font-size="6.2" font-weight="800">${pressed ? 'ON' : 'PUSH'}</text>
          <line x1="16" y1="44" x2="16" y2="50" stroke="#64748b" stroke-width="2.5"/>
          <line x1="40" y1="44" x2="40" y2="50" stroke="#64748b" stroke-width="2.5"/>
          <text x="11" y="51" text-anchor="end" fill="#334155" font-size="6" font-weight="700" font-family="monospace">1</text>
          <text x="45" y="51" text-anchor="start" fill="#334155" font-size="6" font-weight="700" font-family="monospace">2</text>
        </svg>`;
    }

    case 'potentiometer': {
      const pct = ctx.physics?.potentiometerPct ?? 50;
      const deg = -135 + (pct / 100) * 270;
      return `
        <svg viewBox="0 0 66 68" width="66" height="68" class="comp-svg">
          <circle cx="33" cy="25" r="19" fill="#2563eb" stroke="#1e40af" stroke-width="2"/>
          <circle cx="33" cy="25" r="12" fill="#e2e8f0" stroke="#64748b"/>
          <g transform="translate(33,25) rotate(${deg})">
            <line x1="0" y1="0" x2="0" y2="-10" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
          </g>
          <text x="33" y="49" text-anchor="middle" fill="#1e293b" font-size="6" font-weight="700">${Math.round(pct)}%</text>
          <text x="15" y="57" text-anchor="middle" fill="#dc2626" font-size="5.2" font-weight="700" font-family="monospace">VCC</text>
          <text x="33" y="57" text-anchor="middle" fill="#0f172a" font-size="5.2" font-weight="700" font-family="monospace">SIG</text>
          <text x="51" y="57" text-anchor="middle" fill="#334155" font-size="5.2" font-weight="700" font-family="monospace">GND</text>
        </svg>`;
    }

    case 'slide_switch': {
      const right = compState.position === 'R';
      return `
        <svg viewBox="0 0 60 50" width="60" height="50" class="comp-svg">
          <rect x="8" y="12" width="44" height="22" rx="4" fill="#334155" stroke="#0f172a"/>
          <rect x="${right ? 32 : 12}" y="15" width="16" height="16" rx="2" fill="#e2e8f0"/>
          <text x="30" y="10" text-anchor="middle" fill="#475569" font-size="6.5" font-weight="700">SW (${right ? 'R' : 'L'})</text>
          <text x="14" y="40" text-anchor="middle" fill="#334155" font-size="5.5" font-weight="700" font-family="monospace">L</text>
          <text x="30" y="40" text-anchor="middle" fill="#334155" font-size="5.5" font-weight="700" font-family="monospace">COM</text>
          <text x="46" y="40" text-anchor="middle" fill="#334155" font-size="5.5" font-weight="700" font-family="monospace">R</text>
        </svg>`;
    }

    case 'resistor_220':
    case 'resistor_10k': {
      const is220 = type === 'resistor_220';
      const b1 = is220 ? '#ef4444' : '#78350f';
      const b2 = is220 ? '#ef4444' : '#0f172a';
      const b3 = is220 ? '#78350f' : '#f97316';
      return `
        <svg viewBox="0 0 77 30" width="77" height="30" class="comp-svg">
          <line x1="6" y1="15" x2="71" y2="15" stroke="#94a3b8" stroke-width="3"/>
          <rect x="20" y="7" width="37" height="16" rx="6" fill="#fde68a" stroke="#b45309" stroke-width="1.5"/>
          <rect x="25" y="7" width="4" height="16" fill="${b1}"/>
          <rect x="32" y="7" width="4" height="16" fill="${b2}"/>
          <rect x="39" y="7" width="4" height="16" fill="${b3}"/>
          <rect x="48" y="7" width="3" height="16" fill="#eab308"/>
          <text x="11" y="10" text-anchor="middle" fill="#475569" font-size="5.5" font-weight="700" font-family="monospace">1</text>
          <text x="66" y="10" text-anchor="middle" fill="#475569" font-size="5.5" font-weight="700" font-family="monospace">2</text>
        </svg>`;
    }

    case 'battery_9v':
      return `
        <svg viewBox="0 0 64 76" width="64" height="76" class="comp-svg">
          <rect x="10" y="14" width="44" height="58" rx="5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
          <rect x="10" y="14" width="44" height="18" rx="3" fill="#eab308"/>
          <text x="20" y="25" text-anchor="middle" fill="#0f172a" font-size="6" font-weight="800" font-family="monospace">+9V</text>
          <text x="44" y="25" text-anchor="middle" fill="#0f172a" font-size="6" font-weight="800" font-family="monospace">GND</text>
          <text x="32" y="52" text-anchor="middle" fill="#fff" font-size="11" font-weight="800">9V</text>
        </svg>`;

    case 'logic_and_74hc08':
      return `
        <svg viewBox="0 0 82 58" width="82" height="58" class="comp-svg">
          <rect x="8" y="6" width="66" height="46" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
          <text x="16" y="16" text-anchor="middle" fill="#fca5a5" font-size="5.5" font-weight="700" font-family="monospace">VCC</text>
          <text x="41" y="32" text-anchor="middle" fill="#cbd5e1" font-size="8.2" font-weight="700" font-family="monospace">74HC08</text>
          <text x="16" y="46" text-anchor="middle" fill="#f8fafc" font-size="5.5" font-weight="700" font-family="monospace">1A</text>
          <text x="34" y="46" text-anchor="middle" fill="#f8fafc" font-size="5.5" font-weight="700" font-family="monospace">1B</text>
          <text x="52" y="46" text-anchor="middle" fill="#f8fafc" font-size="5.5" font-weight="700" font-family="monospace">1Y</text>
          <text x="68" y="46" text-anchor="middle" fill="#f8fafc" font-size="5.5" font-weight="700" font-family="monospace">GND</text>
        </svg>`;

    case 'hc05_bluetooth':
      return `
        <svg viewBox="0 0 78 68" width="78" height="68" class="comp-svg">
          <rect x="6" y="6" width="66" height="56" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2"/>
          <rect x="14" y="11" width="50" height="28" rx="2" fill="#0f766e"/>
          <text x="39" y="28" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="700">HC-05 BT</text>
          <text x="16" y="54" text-anchor="middle" fill="#ffffff" font-size="5.2" font-weight="700" font-family="monospace">VCC</text>
          <text x="32" y="54" text-anchor="middle" fill="#ffffff" font-size="5.2" font-weight="700" font-family="monospace">GND</text>
          <text x="48" y="54" text-anchor="middle" fill="#ffffff" font-size="5.2" font-weight="700" font-family="monospace">TXD</text>
          <text x="64" y="54" text-anchor="middle" fill="#ffffff" font-size="5.2" font-weight="700" font-family="monospace">RXD</text>
        </svg>`;

    default:
      return `<svg viewBox="0 0 60 60" width="60" height="60"><rect x="4" y="4" width="52" height="52" rx="6" fill="#64748b"/></svg>`;
  }
}
