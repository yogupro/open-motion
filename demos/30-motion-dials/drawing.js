'use strict'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d', { alpha: false })
const dark = '#101113',
  paper = '#f5f5f3',
  white = '#f4f5f7',
  black = '#0b0b0a'
const orange = '#ff5016',
  grey = '#9c9d9f',
  faint = '#3e3f42',
  ink = '#545453',
  ash = '#c7c7c5'
const { sin, cos, PI, abs, round, floor, exp, min, max } = Math
const rad = PI / 180
const turn = PI * 2
const mix = (a, b, t) => a + (b - a) * t
const clamp = (x) => max(0, min(1, x))
const mod = (x, n) => ((x % n) + n) % n
function ease(f, start, end) {
  const t = clamp((f - start) / (end - start))
  return t * t * (3 - 2 * t)
}

// 以原片 60 fps 的帧号编排。等间隔采样间用三次插值，限制过冲以免读数越界。
function sample(f, values, drift = 0) {
  const n = values.length,
    x = (mod(f, 240) * n) / 240
  const i = floor(x),
    t = x - i
  const at = (j) => values[mod(j, n)] + floor(j / n) * drift
  const a = at(i),
    b = at(i + 1)
  const m = (b - at(i - 1)) / 2
  const k = (at(i + 2) - a) / 2
  const v = mix(a, b, t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m - t * k)
  return max(min(a, b), min(max(a, b), v))
}

function stroke(color, width = 1) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function fill(color) {
  ctx.fillStyle = color
  ctx.fill()
}

function line(x, y, x2, y2, color, width = 1) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x2, y2)
  stroke(color, width)
}

function dot(x, y, r, color) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, turn)
  fill(color)
}

// 十二点方向为 0°，顺时针为正。
function arc(r, a, b, color, width = 1, x = 0, y = 0) {
  ctx.beginPath()
  ctx.arc(x, y, r, (a - 90) * rad, (b - 90) * rad)
  stroke(color, width)
}

function ray(a, r, end, color, width = 1) {
  const x = sin(a * rad),
    y = -cos(a * rad)
  line(x * r, y * r, x * end, y * end, color, width)
}

function text(value, x, y, size, color = white, weight = 340, tracking = 0) {
  ctx.font = weight - (weight < 450 ? 32 : 16) + ' ' + size + 'px Outfit, sans-serif'
  ctx.letterSpacing = tracking + 0.012 * size + 'px'
  ctx.fillStyle = color
  ctx.fillText(value, x, y + size * 0.35)
}

function clip(x, y, w, h) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
}

// 滚轮仅裁切变化的那一位，其他数字保持原位。
function digit(value, x, y, size, color, weight) {
  const n = floor(value),
    shift = value - n,
    h = size * 0.98
  clip(x - size / 2, y - h / 2, size, h)
  text(n % 10, x, y - h * shift, size, color, weight)
  if (shift) text((n + 1) % 10, x, y + h * (1 - shift), size, color, weight)
  ctx.restore()
}

// 跨循环的文字切换，第一项可以从第 0 帧之前开始。
function roll(f, states, x, y, size, color = grey, weight = 370, duration = 12, height = 1.3) {
  const h = size * height
  let i = states.findLastIndex(([at]) => f >= at)
  if (i < 0) i = states.length - 1
  const [at, label] = states[i]
  const elapsed = mod(f - at, 240)
  const u = ease(elapsed, 0, states[i][2] ?? duration)
  if (u === 1) return text(label, x, y, size, color, weight)
  clip(x - 120, y - h / 2, 240, h)
  text(states[mod(i - 1, states.length)][1], x, y - h * u, size, color, weight)
  text(label, x, y + h * (1 - u), size, color, weight)
  ctx.restore()
}
