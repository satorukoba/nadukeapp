/**
 * Minimal Canvas2D shim so d3-cloud can run in React Native
 * (no DOM canvas). Text is approximated as solid glyph boxes for collision.
 */

type Matrix = { a: number; b: number; c: number; d: number; e: number; f: number };

function identity(): Matrix {
  return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
}

function multiply(m: Matrix, n: Matrix): Matrix {
  return {
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  };
}

function transformPoint(m: Matrix, x: number, y: number) {
  return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
}

function parseFontSize(font: string): number {
  const match = /(\d+(?:\.\d+)?)px/.exec(font);
  return match ? Number(match[1]) : 16;
}

/** Approximate advance width for Japanese + Latin mix */
export function measureTextWidth(text: string, fontSize: number): number {
  let w = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0x7f) {
      w += fontSize * 0.55;
    } else if (code >= 0xff61 && code <= 0xff9f) {
      w += fontSize * 0.55;
    } else {
      w += fontSize * 1.0;
    }
  }
  return Math.max(w, fontSize * 0.5);
}

type TextAlign = 'start' | 'end' | 'left' | 'right' | 'center';

class ShimContext2D {
  fillStyle = '#000';
  strokeStyle = '#000';
  font = '16px sans-serif';
  textAlign: TextAlign = 'start';
  lineWidth = 1;

  private buffer: Uint8ClampedArray;
  private stack: Matrix[] = [];
  private matrix = identity();

  constructor(
    private canvas: ShimCanvas,
    private width: number,
    private height: number,
  ) {
    this.buffer = new Uint8ClampedArray(width * height * 4);
  }

  get data() {
    return this.buffer;
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.buffer = new Uint8ClampedArray(width * height * 4);
    this.matrix = identity();
    this.stack = [];
  }

  save() {
    this.stack.push({ ...this.matrix });
  }

  restore() {
    const prev = this.stack.pop();
    if (prev) this.matrix = prev;
  }

  translate(x: number, y: number) {
    this.matrix = multiply(this.matrix, { a: 1, b: 0, c: 0, d: 1, e: x, f: y });
  }

  rotate(angle: number) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.matrix = multiply(this.matrix, { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 });
  }

  clearRect(x: number, y: number, w: number, h: number) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.ceil(x + w));
    const y1 = Math.min(this.height, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      const row = py * this.width * 4;
      for (let px = x0; px < x1; px++) {
        const i = row + px * 4;
        this.buffer[i] = 0;
        this.buffer[i + 1] = 0;
        this.buffer[i + 2] = 0;
        this.buffer[i + 3] = 0;
      }
    }
  }

  fillRect(x: number, y: number, w: number, h: number) {
    this.paintBox(x, y, w, h, true);
  }

  measureText(text: string) {
    const fontSize = parseFontSize(this.font);
    return { width: measureTextWidth(text, fontSize) };
  }

  fillText(text: string, x: number, y: number) {
    this.drawTextApprox(text, x, y, false);
  }

  strokeText(text: string, x: number, y: number) {
    this.drawTextApprox(text, x, y, true);
  }

  getImageData(sx: number, sy: number, sw: number, sh: number) {
    const x0 = Math.max(0, Math.floor(sx));
    const y0 = Math.max(0, Math.floor(sy));
    const width = Math.max(0, Math.floor(sw));
    const height = Math.max(0, Math.floor(sh));
    const data = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y++) {
      const srcY = y0 + y;
      if (srcY < 0 || srcY >= this.height) continue;
      for (let x = 0; x < width; x++) {
        const srcX = x0 + x;
        if (srcX < 0 || srcX >= this.width) continue;
        const src = (srcY * this.width + srcX) * 4;
        const dst = (y * width + x) * 4;
        data[dst] = this.buffer[src];
        data[dst + 1] = this.buffer[src + 1];
        data[dst + 2] = this.buffer[src + 2];
        data[dst + 3] = this.buffer[src + 3];
      }
    }

    return { data, width, height };
  }

  private drawTextApprox(text: string, x: number, y: number, stroke: boolean) {
    const fontSize = parseFontSize(this.font);
    const width = measureTextWidth(text, fontSize);
    const height = fontSize * 1.15;
    const pad = stroke ? Math.max(this.lineWidth, 1) : 0;
    // canvas text baseline ≈ alphabetic; d3-cloud uses y=0 as baseline mid-ish via translate
    const left = x;
    const top = y - fontSize * 0.8;
    this.paintBox(left - pad, top - pad, width + pad * 2, height + pad * 2, true);
  }

  private paintBox(x: number, y: number, w: number, h: number, filled: boolean) {
    if (!filled || w <= 0 || h <= 0) return;

    const corners = [
      transformPoint(this.matrix, x, y),
      transformPoint(this.matrix, x + w, y),
      transformPoint(this.matrix, x + w, y + h),
      transformPoint(this.matrix, x, y + h),
    ];

    const minX = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.x))));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(...corners.map((p) => p.x))));
    const minY = Math.max(0, Math.floor(Math.min(...corners.map((p) => p.y))));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(...corners.map((p) => p.y))));

    // Inverse of current transform for point-in-box test
    const det = this.matrix.a * this.matrix.d - this.matrix.b * this.matrix.c;
    if (Math.abs(det) < 1e-8) return;
    const inv = {
      a: this.matrix.d / det,
      b: -this.matrix.b / det,
      c: -this.matrix.c / det,
      d: this.matrix.a / det,
      e: (this.matrix.c * this.matrix.f - this.matrix.d * this.matrix.e) / det,
      f: (this.matrix.b * this.matrix.e - this.matrix.a * this.matrix.f) / det,
    };

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const local = transformPoint(inv, px + 0.5, py + 0.5);
        if (local.x >= x && local.x <= x + w && local.y >= y && local.y <= y + h) {
          const i = (py * this.width + px) * 4;
          this.buffer[i] = 255;
          this.buffer[i + 1] = 0;
          this.buffer[i + 2] = 0;
          this.buffer[i + 3] = 255;
        }
      }
    }
  }
}

class ShimCanvas {
  private _width = 1;
  private _height = 1;
  private ctx: ShimContext2D;

  constructor() {
    this.ctx = new ShimContext2D(this, 1, 1);
  }

  get width() {
    return this._width;
  }

  set width(value: number) {
    const next = Math.max(1, Math.floor(value) || 1);
    if (next !== this._width) {
      this._width = next;
      this.ctx.resize(this._width, this._height);
    }
  }

  get height() {
    return this._height;
  }

  set height(value: number) {
    const next = Math.max(1, Math.floor(value) || 1);
    if (next !== this._height) {
      this._height = next;
      this.ctx.resize(this._width, this._height);
    }
  }

  getContext(_type: '2d', _attrs?: { willReadFrequently?: boolean }) {
    return this.ctx;
  }
}

export function createWordCloudCanvas(): HTMLCanvasElement {
  return new ShimCanvas() as unknown as HTMLCanvasElement;
}
