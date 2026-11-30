/**
 * Compact Pure-JS QR Code Canvas Renderer (Offline-Ready)
 * Generates scannable QR codes (Versions 1-6, Error Correction Level L)
 */
(function () {
  // GF(256) math for Reed-Solomon
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x = (x << 1) ^ (x & 128 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = new Uint8Array([1]);
    for (let i = 0; i < degree; i++) {
      const next = new Uint8Array(poly.length + 1);
      const root = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], root);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecLen - 1] = 0;
      for (let j = 0; j < ecLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return res;
  }

  // Version table (Level L): [totalDataCodewords, ecCodewordsPerBlock, numBlocks, alignPatternCenter]
  const VERSIONS = [
    null,
    { dataBytes: 19, ecBytes: 7, align: [] },
    { dataBytes: 34, ecBytes: 10, align: [6, 18] },
    { dataBytes: 55, ecBytes: 15, align: [6, 22] },
    { dataBytes: 80, ecBytes: 20, align: [6, 26] },
    { dataBytes: 108, ecBytes: 26, align: [6, 30] },
    { dataBytes: 136, ecBytes: 18, blocks: 2, align: [6, 34] }
  ];

  function encodeQRMatrix(text) {
    const utf8 = new TextEncoder().encode(text);
    let ver = 1;
    while (ver <= 6 && utf8.length + 3 > VERSIONS[ver].dataBytes) ver++;
    if (ver > 6) ver = 6;
    const vInfo = VERSIONS[ver];
    const size = 17 + ver * 4;

    // Bit buffer
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits( Math.min(utf8.length, vInfo.dataBytes - 3), 8);
    for (let i = 0; i < Math.min(utf8.length, vInfo.dataBytes - 3); i++) {
      pushBits(utf8[i], 8);
    }
    pushBits(0, Math.min(4, vInfo.dataBytes * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = new Uint8Array(vInfo.dataBytes);
    for (let i = 0; i < bits.length / 8; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      dataCodewords[i] = b;
    }
    let padIdx = 0;
    for (let i = bits.length / 8; i < vInfo.dataBytes; i++) {
      dataCodewords[i] = padIdx++ % 2 === 0 ? 0xec : 0x11;
    }

    // Error correction
    let finalCodewords = [];
    if (vInfo.blocks === 2) {
      const half = vInfo.dataBytes / 2;
      const b1 = dataCodewords.slice(0, half);
      const b2 = dataCodewords.slice(half);
      const ec1 = rsEncode(b1, vInfo.ecBytes);
      const ec2 = rsEncode(b2, vInfo.ecBytes);
      for (let i = 0; i < half; i++) finalCodewords.push(b1[i], b2[i]);
      for (let i = 0; i < vInfo.ecBytes; i++) finalCodewords.push(ec1[i], ec2[i]);
    } else {
      const ec = rsEncode(dataCodewords, vInfo.ecBytes);
      finalCodewords = [...dataCodewords, ...ec];
    }

    const matrix = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setModule = (r, c, val, func = true) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        matrix[r][c] = val ? 1 : 0;
        if (func) isFunc[r][c] = 1;
      }
    };

    const drawFinder = (r, c) => {
      for (let dy = -1; dy <= 7; dy++) {
        for (let dx = -1; dx <= 7; dx++) {
          const inOuter = dy >= 0 && dy <= 6 && dx >= 0 && dx <= 6;
          const onBorder = dy === 0 || dy === 6 || dx === 0 || dx === 6;
          const inInner = dy >= 2 && dy <= 4 && dx >= 2 && dx <= 4;
          setModule(r + dy, c + dx, inOuter && (onBorder || inInner), true);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setModule(6, i, i % 2 === 0, true);
      setModule(i, 6, i % 2 === 0, true);
    }

    // Alignment patterns
    const align = vInfo.align;
    for (let r of align) {
      for (let c of align) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            setModule(r + dy, c + dx, Math.max(Math.abs(dx), Math.abs(dy)) !== 1, true);
          }
        }
      }
    }

    // Reserve format areas
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setModule(8, i, 0, true);
      if (!isFunc[i][8]) setModule(i, 8, 0, true);
    }
    for (let i = 0; i < 8; i++) {
      setModule(8, size - 1 - i, 0, true);
      setModule(size - 1 - i, 8, 0, true);
    }
    setModule(size - 8, 8, 1, true);

    // Place data bits
    let bitIdx = 0;
    const totalBits = finalCodewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const upward = ((right + 1) & 2) === 0;
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!isFunc[r][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (finalCodewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            // Mask 0: (r + c) % 2 === 0
            if ((r + c) % 2 === 0) bit ^= 1;
            matrix[r][c] = bit;
          }
        }
      }
    }

    // Format string for Level L (01), Mask 0 (000) -> 0x77c4
    const fmt = 0x77c4;
    const fmtBits = [];
    for (let i = 0; i < 15; i++) fmtBits.push((fmt >> i) & 1);

    for (let i = 0; i <= 5; i++) matrix[8][i] = fmtBits[14 - i];
    matrix[8][7] = fmtBits[8];
    matrix[8][8] = fmtBits[7];
    matrix[7][8] = fmtBits[6];
    for (let i = 9; i < 15; i++) matrix[14 - i][8] = fmtBits[14 - i];

    for (let i = 0; i < 8; i++) matrix[8][size - 1 - i] = fmtBits[i];
    for (let i = 8; i < 15; i++) matrix[size - 15 + i][8] = fmtBits[i];

    return matrix;
  }

  window.renderQRCodeToCanvas = function (canvas, text, pixelSize = 180) {
    if (!canvas) return;
    const matrix = encodeQRMatrix(text || 'http://localhost:3030');
    const count = matrix.length;
    const margin = 3;
    const totalModules = count + margin * 2;
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pixelSize, pixelSize);

    const cell = pixelSize / totalModules;
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (matrix[r][c]) {
          ctx.fillRect(
            Math.floor((c + margin) * cell),
            Math.floor((r + margin) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
  };
})();

