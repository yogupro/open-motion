// Supersampled proportional glyph atlas (1024x1024 power-of-two for WebGL1 mipmaps).
// Dynamically packs all unique glyphs from the quote text plus the 0/1/X/Y decode glyphs,
// supporting crisp CJK Hanzi and Latin characters with exact optical centering and tracking.

const ATLAS_W = 1024;
const ATLAS_H = 1024;
const COLS = 8;
const ROWS = 8;
const CELL_W = ATLAS_W / COLS; // 128
const CELL_H = ATLAS_H / ROWS; // 128
const FONT_PX = 82;

const SCRAMBLE_CHARS = ['0', '1', 'X', 'Y'];
const CJK_PUNCT = new Set(['，', '；', '。', '、', '！', '？', '：']);

function isCjk(ch) {
  const code = ch.charCodeAt(0);
  return (code >= 0x4e00 && code <= 0x9fff) || CJK_PUNCT.has(ch);
}

export function createGlyphAtlas(text) {
  const uniqueChars = [];
  const seen = new Set();

  for (const ch of SCRAMBLE_CHARS) {
    if (!seen.has(ch)) {
      seen.add(ch);
      uniqueChars.push(ch);
    }
  }
  for (const ch of text) {
    if (ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t') continue;
    if (!seen.has(ch)) {
      seen.add(ch);
      uniqueChars.push(ch);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.clearRect(0, 0, ATLAS_W, ATLAS_H);

  const cjkFont = `600 ${FONT_PX}px "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", -apple-system, sans-serif`;
  const latinFont = `600 ${Math.round(FONT_PX * 0.94)}px "Helvetica Neue", "Inter", "SF Pro Display", -apple-system, Arial, sans-serif`;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';

  // Optical vertical box measured from a solid full-body CJK character ('国').
  ctx.font = cjkFont;
  const refM = ctx.measureText('国');
  const refAsc = refM.actualBoundingBoxAscent || FONT_PX * 0.80;
  const refDesc = refM.actualBoundingBoxDescent || FONT_PX * 0.12;
  const bodyHeightPx = refAsc + refDesc;
  const cjkBaselineOffset = (refAsc - refDesc) * 0.5;

  ctx.font = latinFont;
  const hM = ctx.measureText('H');
  const hAsc = hM.actualBoundingBoxAscent || FONT_PX * 0.68;
  const hDesc = hM.actualBoundingBoxDescent || 0;
  const latinBaselineOffset = (hAsc - hDesc) * 0.5;

  const charToIndex = new Map();
  const glyphs = new Array(uniqueChars.length);

  for (let i = 0; i < uniqueChars.length && i < COLS * ROWS; i++) {
    const ch = uniqueChars[i];
    charToIndex.set(ch, i);
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const cx = col * CELL_W + CELL_W * 0.5;
    const cy = row * CELL_H + CELL_H * 0.5;

    const cjk = isCjk(ch);
    ctx.font = cjk ? cjkFont : latinFont;

    // Subtle optical trim for CJK punctuation (，；。) so it sits cleanly after preceding Hanzi.
    const punctShiftX = CJK_PUNCT.has(ch) ? -FONT_PX * 0.04 : 0;
    const baseOff = cjk ? cjkBaselineOffset : latinBaselineOffset;

    ctx.fillText(ch, cx + punctShiftX, cy + baseOff);

    const rawW = ctx.measureText(ch).width;
    let advance;
    if (CJK_PUNCT.has(ch)) {
      advance = (rawW / bodyHeightPx) * 0.92;
    } else if (cjk) {
      advance = (rawW / bodyHeightPx) * 1.12;
    } else {
      advance = (rawW / bodyHeightPx) * 1.06;
    }

    const quadW = CELL_W / bodyHeightPx;
    const quadH = CELL_H / bodyHeightPx;

    glyphs[i] = {
      char: ch,
      u0: (col * CELL_W + 1) / ATLAS_W,
      v0: (row * CELL_H + 1) / ATLAS_H,
      u1: ((col + 1) * CELL_W - 1) / ATLAS_W,
      v1: ((row + 1) * CELL_H - 1) / ATLAS_H,
      advance,
      quadW,
      quadH,
    };
  }

  const scrambleIndices = SCRAMBLE_CHARS.map((ch) => charToIndex.get(ch));
  const spaceAdvance = 0.72; // clean clause separator width relative to CJK body height

  return {
    canvas,
    width: ATLAS_W,
    height: ATLAS_H,
    glyphs,
    charToIndex,
    scrambleIndices,
    spaceAdvance,
    bodyHeightPx,
  };
}
