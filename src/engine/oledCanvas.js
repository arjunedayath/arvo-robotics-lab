/**
 * ARVO 128x64 Adafruit GFX / SSD1306 OLED Pixel Framebuffer
 *
 * Implements double-buffered 128x64 monochrome display memory with standard
 * Adafruit_GFX primitives (drawPixel, drawLine, drawRect, fillRect, drawCircle,
 * fillCircle, drawTriangle, fillTriangle, drawRoundRect, fillRoundRect,
 * drawBitmap, setTextSize, setTextColor, print/println) and single-path SVG export.
 */

export const OLED_W = 128;
export const OLED_H = 64;

// Compact 5x7 ASCII bitmap font (ASCII 32..95, columns packed MSB-top 7 bits)
// Lowercase a-z reuse uppercase with slight baseline or dedicated glyphs below.
const FONT5X7 = {
  32: [0x00, 0x00, 0x00, 0x00, 0x00], // ' '
  33: [0x00, 0x00, 0x5f, 0x00, 0x00], // '!'
  34: [0x00, 0x07, 0x00, 0x07, 0x00], // '"'
  35: [0x14, 0x7f, 0x14, 0x7f, 0x14], // '#'
  36: [0x24, 0x2a, 0x7f, 0x2a, 0x12], // '$'
  37: [0x23, 0x13, 0x08, 0x64, 0x62], // '%'
  38: [0x36, 0x49, 0x55, 0x22, 0x50], // '&'
  39: [0x00, 0x05, 0x03, 0x00, 0x00], // '''
  40: [0x00, 0x1c, 0x22, 0x41, 0x00], // '('
  41: [0x00, 0x41, 0x22, 0x1c, 0x00], // ')'
  42: [0x14, 0x08, 0x3e, 0x08, 0x14], // '*'
  43: [0x08, 0x08, 0x3e, 0x08, 0x08], // '+'
  44: [0x00, 0x50, 0x30, 0x00, 0x00], // ','
  45: [0x08, 0x08, 0x08, 0x08, 0x08], // '-'
  46: [0x00, 0x60, 0x60, 0x00, 0x00], // '.'
  47: [0x20, 0x10, 0x08, 0x04, 0x02], // '/'
  48: [0x3e, 0x51, 0x49, 0x45, 0x3e], // '0'
  49: [0x00, 0x42, 0x7f, 0x40, 0x00], // '1'
  50: [0x42, 0x61, 0x51, 0x49, 0x46], // '2'
  51: [0x21, 0x41, 0x45, 0x4b, 0x31], // '3'
  52: [0x18, 0x14, 0x12, 0x7f, 0x10], // '4'
  53: [0x27, 0x45, 0x45, 0x45, 0x39], // '5'
  54: [0x3c, 0x4a, 0x49, 0x49, 0x30], // '6'
  55: [0x01, 0x71, 0x09, 0x05, 0x03], // '7'
  56: [0x36, 0x49, 0x49, 0x49, 0x36], // '8'
  57: [0x06, 0x49, 0x49, 0x29, 0x1e], // '9'
  58: [0x00, 0x36, 0x36, 0x00, 0x00], // ':'
  59: [0x00, 0x56, 0x36, 0x00, 0x00], // ';'
  60: [0x08, 0x14, 0x22, 0x41, 0x00], // '<'
  61: [0x14, 0x14, 0x14, 0x14, 0x14], // '='
  62: [0x00, 0x41, 0x22, 0x14, 0x08], // '>'
  63: [0x02, 0x01, 0x51, 0x09, 0x06], // '?'
  64: [0x32, 0x49, 0x79, 0x41, 0x3e], // '@'
  65: [0x7e, 0x11, 0x11, 0x11, 0x7e], // 'A'
  66: [0x7f, 0x49, 0x49, 0x49, 0x36], // 'B'
  67: [0x3e, 0x41, 0x41, 0x41, 0x22], // 'C'
  68: [0x7f, 0x41, 0x41, 0x22, 0x1c], // 'D'
  69: [0x7f, 0x49, 0x49, 0x49, 0x41], // 'E'
  70: [0x7f, 0x09, 0x09, 0x09, 0x01], // 'F'
  71: [0x3e, 0x41, 0x49, 0x49, 0x7a], // 'G'
  72: [0x7f, 0x08, 0x08, 0x08, 0x7f], // 'H'
  73: [0x00, 0x41, 0x7f, 0x41, 0x00], // 'I'
  74: [0x20, 0x40, 0x41, 0x3f, 0x01], // 'J'
  75: [0x7f, 0x08, 0x14, 0x22, 0x41], // 'K'
  76: [0x7f, 0x40, 0x40, 0x40, 0x40], // 'L'
  77: [0x7f, 0x02, 0x0c, 0x02, 0x7f], // 'M'
  78: [0x7f, 0x04, 0x08, 0x10, 0x7f], // 'N'
  79: [0x3e, 0x41, 0x41, 0x41, 0x3e], // 'O'
  80: [0x7f, 0x09, 0x09, 0x09, 0x06], // 'P'
  81: [0x3e, 0x41, 0x51, 0x21, 0x5e], // 'Q'
  82: [0x7f, 0x09, 0x19, 0x29, 0x46], // 'R'
  83: [0x46, 0x49, 0x49, 0x49, 0x31], // 'S'
  84: [0x01, 0x01, 0x7f, 0x01, 0x01], // 'T'
  85: [0x3f, 0x40, 0x40, 0x40, 0x3f], // 'U'
  86: [0x1f, 0x20, 0x40, 0x20, 0x1f], // 'V'
  87: [0x3f, 0x40, 0x38, 0x40, 0x3f], // 'W'
  88: [0x63, 0x14, 0x08, 0x14, 0x63], // 'X'
  89: [0x07, 0x08, 0x70, 0x08, 0x07], // 'Y'
  90: [0x61, 0x51, 0x49, 0x45, 0x43], // 'Z'
  91: [0x00, 0x7f, 0x41, 0x41, 0x00], // '['
  93: [0x00, 0x41, 0x41, 0x7f, 0x00], // ']'
  95: [0x40, 0x40, 0x40, 0x40, 0x40], // '_'
  97: [0x20, 0x54, 0x54, 0x54, 0x78], // 'a'
  98: [0x7f, 0x48, 0x44, 0x44, 0x38], // 'b'
  99: [0x38, 0x44, 0x44, 0x44, 0x20], // 'c'
  100: [0x38, 0x44, 0x44, 0x48, 0x7f], // 'd'
  101: [0x38, 0x54, 0x54, 0x54, 0x18], // 'e'
  102: [0x08, 0x7e, 0x09, 0x01, 0x02], // 'f'
  103: [0x0c, 0x52, 0x52, 0x52, 0x3e], // 'g'
  104: [0x7f, 0x08, 0x04, 0x04, 0x78], // 'h'
  105: [0x00, 0x44, 0x7d, 0x40, 0x00], // 'i'
  106: [0x20, 0x40, 0x44, 0x3d, 0x00], // 'j'
  107: [0x7f, 0x10, 0x28, 0x44, 0x00], // 'k'
  108: [0x00, 0x41, 0x7f, 0x40, 0x00], // 'l'
  109: [0x7c, 0x04, 0x18, 0x04, 0x78], // 'm'
  110: [0x7c, 0x08, 0x04, 0x04, 0x78], // 'n'
  111: [0x38, 0x44, 0x44, 0x44, 0x38], // 'o'
  112: [0x7c, 0x14, 0x14, 0x14, 0x08], // 'p'
  113: [0x08, 0x14, 0x14, 0x18, 0x7c], // 'q'
  114: [0x7c, 0x08, 0x04, 0x04, 0x08], // 'r'
  115: [0x48, 0x54, 0x54, 0x54, 0x20], // 's'
  116: [0x04, 0x3f, 0x44, 0x40, 0x20], // 't'
  117: [0x3c, 0x40, 0x40, 0x20, 0x7c], // 'u'
  118: [0x1c, 0x20, 0x40, 0x20, 0x1c], // 'v'
  119: [0x3c, 0x40, 0x30, 0x40, 0x3c], // 'w'
  120: [0x44, 0x28, 0x10, 0x28, 0x44], // 'x'
  121: [0x0c, 0x50, 0x50, 0x50, 0x3c], // 'y'
  122: [0x44, 0x64, 0x54, 0x4c, 0x44], // 'z'
  124: [0x00, 0x00, 0x7f, 0x00, 0x00], // '|'
};

export class OledFramebuffer {
  constructor() {
    this.reset();
  }

  reset() {
    this.initialized = false;
    this.inverted = false;
    this.work = new Uint8Array(OLED_W * OLED_H);
    this.front = new Uint8Array(OLED_W * OLED_H);
    this.lines = [];
    this.cursorX = 0;
    this.cursorY = 0;
    this.textSize = 1;
    this.textColor = 1;
    this.textBg = 1; // bg == fg means transparent background in Adafruit GFX
    this.textWrap = true;
  }

  clearDisplay() {
    this.work.fill(0);
    this.lines = [];
  }

  display() {
    this.front.set(this.work);
  }

  drawPixel(x, y, color = 1) {
    const ix = Math.trunc(x);
    const iy = Math.trunc(y);
    if (ix < 0 || ix >= OLED_W || iy < 0 || iy >= OLED_H) return;
    const idx = iy * OLED_W + ix;
    if (color === 2) {
      this.work[idx] = this.work[idx] ? 0 : 1;
    } else {
      this.work[idx] = color ? 1 : 0;
    }
  }

  drawFastHLine(x, y, w, color = 1) {
    const start = Math.trunc(x);
    const len = Math.trunc(w);
    const iy = Math.trunc(y);
    for (let i = 0; i < len; i++) {
      this.drawPixel(start + i, iy, color);
    }
  }

  drawFastVLine(x, y, h, color = 1) {
    const ix = Math.trunc(x);
    const start = Math.trunc(y);
    const len = Math.trunc(h);
    for (let i = 0; i < len; i++) {
      this.drawPixel(ix, start + i, color);
    }
  }

  drawLine(x0, y0, x1, y1, color = 1) {
    let ix0 = Math.trunc(x0);
    let iy0 = Math.trunc(y0);
    const ix1 = Math.trunc(x1);
    const iy1 = Math.trunc(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.drawPixel(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  drawRect(x, y, w, h, color = 1) {
    if (w <= 0 || h <= 0) return;
    this.drawFastHLine(x, y, w, color);
    this.drawFastHLine(x, y + h - 1, w, color);
    this.drawFastVLine(x, y, h, color);
    this.drawFastVLine(x + w - 1, y, h, color);
  }

  fillRect(x, y, w, h, color = 1) {
    const ix = Math.trunc(x);
    const iy = Math.trunc(y);
    const iw = Math.trunc(w);
    const ih = Math.trunc(h);
    for (let dy = 0; dy < ih; dy++) {
      for (let dx = 0; dx < iw; dx++) {
        this.drawPixel(ix + dx, iy + dy, color);
      }
    }
  }

  drawCircle(x0, y0, r, color = 1) {
    const cx = Math.trunc(x0);
    const cy = Math.trunc(y0);
    const rad = Math.trunc(r);
    if (rad <= 0) {
      this.drawPixel(cx, cy, color);
      return;
    }
    let f = 1 - rad;
    let ddFx = 1;
    let ddFy = -2 * rad;
    let x = 0;
    let y = rad;

    this.drawPixel(cx, cy + rad, color);
    this.drawPixel(cx, cy - rad, color);
    this.drawPixel(cx + rad, cy, color);
    this.drawPixel(cx - rad, cy, color);

    while (x < y) {
      if (f >= 0) {
        y--;
        ddFy += 2;
        f += ddFy;
      }
      x++;
      ddFx += 2;
      f += ddFx;
      this.drawPixel(cx + x, cy + y, color);
      this.drawPixel(cx - x, cy + y, color);
      this.drawPixel(cx + x, cy - y, color);
      this.drawPixel(cx - x, cy - y, color);
      this.drawPixel(cx + y, cy + x, color);
      this.drawPixel(cx - y, cy + x, color);
      this.drawPixel(cx + y, cy - x, color);
      this.drawPixel(cx - y, cy - x, color);
    }
  }

  fillCircle(x0, y0, r, color = 1) {
    const cx = Math.trunc(x0);
    const cy = Math.trunc(y0);
    const rad = Math.trunc(r);
    if (rad <= 0) {
      this.drawPixel(cx, cy, color);
      return;
    }
    this.drawFastVLine(cx, cy - rad, 2 * rad + 1, color);
    let f = 1 - rad;
    let ddFx = 1;
    let ddFy = -2 * rad;
    let x = 0;
    let y = rad;

    while (x < y) {
      if (f >= 0) {
        y--;
        ddFy += 2;
        f += ddFy;
      }
      x++;
      ddFx += 2;
      f += ddFx;
      this.drawFastVLine(cx + x, cy - y, 2 * y + 1, color);
      this.drawFastVLine(cx - x, cy - y, 2 * y + 1, color);
      this.drawFastVLine(cx + y, cy - x, 2 * x + 1, color);
      this.drawFastVLine(cx - y, cy - x, 2 * x + 1, color);
    }
  }

  drawRoundRect(x, y, w, h, r, color = 1) {
    if (r <= 0) return this.drawRect(x, y, w, h, color);
    const rad = Math.min(Math.trunc(r), Math.floor(Math.min(w, h) / 2));
    this.drawFastHLine(x + rad, y, w - 2 * rad, color);
    this.drawFastHLine(x + rad, y + h - 1, w - 2 * rad, color);
    this.drawFastVLine(x, y + rad, h - 2 * rad, color);
    this.drawFastVLine(x + w - 1, y + rad, h - 2 * rad, color);
    this.drawCircle(x + rad, y + rad, rad, color);
  }

  fillRoundRect(x, y, w, h, r, color = 1) {
    if (r <= 0) return this.fillRect(x, y, w, h, color);
    const rad = Math.min(Math.trunc(r), Math.floor(Math.min(w, h) / 2));
    this.fillRect(x + rad, y, w - 2 * rad, h, color);
    this.fillRect(x, y + rad, rad, h - 2 * rad, color);
    this.fillRect(x + w - rad, y + rad, rad, h - 2 * rad, color);
    this.fillCircle(x + rad, y + rad, rad, color);
    this.fillCircle(x + w - rad - 1, y + rad, rad, color);
    this.fillCircle(x + rad, y + h - rad - 1, rad, color);
    this.fillCircle(x + w - rad - 1, y + h - rad - 1, rad, color);
  }

  drawTriangle(x0, y0, x1, y1, x2, y2, color = 1) {
    this.drawLine(x0, y0, x1, y1, color);
    this.drawLine(x1, y1, x2, y2, color);
    this.drawLine(x2, y2, x0, y0, color);
  }

  fillTriangle(x0, y0, x1, y1, x2, y2, color = 1) {
    const pts = [
      { x: Math.trunc(x0), y: Math.trunc(y0) },
      { x: Math.trunc(x1), y: Math.trunc(y1) },
      { x: Math.trunc(x2), y: Math.trunc(y2) },
    ].sort((a, b) => a.y - b.y);
    const [p0, p1, p2] = pts;
    const interp = (ya, yb, xa, xb, y) => (yb === ya ? xa : xa + ((xb - xa) * (y - ya)) / (yb - ya));
    for (let y = p0.y; y <= p2.y; y++) {
      const xa = interp(p0.y, p2.y, p0.x, p2.x, y);
      const xb = y < p1.y ? interp(p0.y, p1.y, p0.x, p1.x, y) : interp(p1.y, p2.y, p1.x, p2.x, y);
      const minX = Math.round(Math.min(xa, xb));
      const maxX = Math.round(Math.max(xa, xb));
      this.drawFastHLine(minX, y, maxX - minX + 1, color);
    }
  }

  drawBitmap(x, y, bitmap, w, h, color = 1) {
    if (!Array.isArray(bitmap)) return;
    const byteWidth = Math.ceil(w / 8);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const byteIdx = j * byteWidth + Math.floor(i / 8);
        const b = Number(bitmap[byteIdx] || 0);
        if (b & (128 >> (i & 7))) {
          this.drawPixel(x + i, y + j, color);
        }
      }
    }
  }

  drawChar(x, y, ch, color = 1, bg = 1, size = 1) {
    const code = ch.charCodeAt(0);
    const glyph = FONT5X7[code] || FONT5X7[code >= 97 && code <= 122 ? code - 32 : 32] || FONT5X7[32];
    for (let i = 0; i < 5; i++) {
      const colBits = glyph[i] || 0;
      for (let j = 0; j < 8; j++) {
        const on = (colBits >> j) & 1;
        if (on) {
          if (size === 1) this.drawPixel(x + i, y + j, color);
          else this.fillRect(x + i * size, y + j * size, size, size, color);
        } else if (bg !== color) {
          if (size === 1) this.drawPixel(x + i, y + j, bg);
          else this.fillRect(x + i * size, y + j * size, size, size, bg);
        }
      }
    }
    if (bg !== color) {
      if (size === 1) this.drawFastVLine(x + 5, y, 8, bg);
      else this.fillRect(x + 5 * size, y, size, 8 * size, bg);
    }
  }

  print(str, newline = false) {
    const s = String(str ?? '') + (newline ? '\n' : '');
    const lineIdx = Math.max(0, Math.min(7, Math.floor(this.cursorY / (8 * this.textSize))));
    while (this.lines.length <= lineIdx) this.lines.push('');
    this.lines[lineIdx] = (this.lines[lineIdx] || '') + String(str ?? '');

    for (let k = 0; k < s.length; k++) {
      const ch = s[k];
      if (ch === '\n') {
        this.cursorX = 0;
        this.cursorY += this.textSize * 8;
        continue;
      }
      if (ch === '\r') continue;
      if (this.textWrap && this.cursorX + this.textSize * 6 > OLED_W) {
        this.cursorX = 0;
        this.cursorY += this.textSize * 8;
      }
      this.drawChar(this.cursorX, this.cursorY, ch, this.textColor, this.textBg, this.textSize);
      this.cursorX += this.textSize * 6;
    }
  }

  /**
   * Export committed 128x64 front buffer as a merged crisp SVG path (run-length encoded rows).
   */
  toSvgPath() {
    let d = '';
    for (let y = 0; y < OLED_H; y++) {
      const rowOffset = y * OLED_W;
      let x = 0;
      while (x < OLED_W) {
        const px = this.front[rowOffset + x];
        const on = this.inverted ? !px : Boolean(px);
        if (!on) {
          x++;
          continue;
        }
        const startX = x;
        while (x < OLED_W && (this.inverted ? !this.front[rowOffset + x] : Boolean(this.front[rowOffset + x]))) {
          x++;
        }
        d += `M${startX} ${y}h${x - startX}v1h-${x - startX}Z`;
      }
    }
    return d;
  }
}
