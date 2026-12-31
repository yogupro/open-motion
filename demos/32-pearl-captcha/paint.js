// 笔触采用固定种子，倒放与逐帧定位时保持相同的纹理。
async function createPaint(image, rays) {
  let seed = 32
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const surface = (w, h) => {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    return el.getContext('2d', { willReadFrequently: true })
  }
  const colors = [
    '#172433',
    '#283b4d',
    '#415970',
    '#6a86a4',
    '#98adc6',
    '#b9c9da',
    '#edece5',
    '#fffbee',
    '#c6ac7c',
    '#846a47',
    '#dad0b7',
  ]

  // 颜色量化后共用笔刷。深色底、刷毛高光与干笔断口都随笔尖转动。
  const atlas = surface(128 * 32, 32 * 64)
  const palette = new Map()
  function brush(color) {
    if (palette.has(color)) return palette.get(color)
    const id = palette.size
    palette.set(color, id)
    atlas.save()
    atlas.translate((id % 32) * 128, Math.floor(id / 32) * 32)
    atlas.fillStyle = color
    atlas.beginPath()
    atlas.roundRect(7, 4, 113, 24, 8)
    atlas.fill()
    for (let j = 0; j < 18; j++) {
      const x = random() * 13
      const y = random() * 26 + 2
      atlas.fillStyle = color
      atlas.fillRect(x, y, 113 + random() * 8 - x, 2.5)
      atlas.fillStyle = random() < 0.5 ? '#ffffff38' : '#0a101832'
      atlas.fillRect(x, y, 44 + random() * 66, random() * 1.5 + 0.35)
    }
    atlas.restore()
    return id
  }
  colors.forEach(brush)
  function stroke(c, i, x, y, a, w, h) {
    const cos = Math.cos(a),
      sin = Math.sin(a)
    c.setTransform(cos, sin, -sin, cos, x, y)
    c.drawImage(
      texture,
      (i % 32) * 128,
      Math.floor(i / 32) * 32,
      128,
      32,
      -w / 2,
      -h / 2,
      w,
      h,
    )
  }
  const tau = Math.PI * 2
  const trail = [],
    swirl = []
  for (let i = 0; i < 1800; i++) {
    const a = random() * tau,
      r = Math.sqrt(random())
    trail.push({
      x: r * Math.cos(a),
      y: r * Math.sin(a),
      w: 24 + random() * 55,
      h: 5 + random() * 12,
      s: random(),
    })
  }
  for (let i = 0; i < 185; i++)
    swirl.push({
      a: random() * tau,
      r: 55 + random() * 160,
      tone: Math.floor(random() * 11),
      s: random(),
    })

  const figure = new Path2D(
    'M341 1106 Q358 1032 395 975 Q402 935 439 893 L416 851 Q310 868 297 813 C267 738 250 638 264 581 Q254 548 274 500 Q280 372 436 336 L486 314 Q551 225 647 287 Q691 303 734 398 Q774 403 820 562 Q870 654 916 1013 Q912 1056 875 1054 L878 1106 Z M708 618 Q690 688 629 712 Q610 760 610 820 Q674 801 723 813 Z',
  )
  const gold = new Path2D(
    'M352 351 Q550 108 742 341 L960 1054 L735 1084 L701 490 Q589 322 352 351',
  )
  const blue = new Path2D(
    'M256 534 Q288 419 462 534 L632 727 L716 671 L711 352 L370 289Z',
  )
  const art = new Path2D()
  art.roundRect(114, 215, 852, 890, 32)
  const test = surface(1, 1)
  const groups = { ground: [], coat: [], face: [], scarf: [], turban: [] }
  const fragments = []
  const quantize = (n) => Math.floor(n / 12) * 12 + 5
  for (let row = 0; row < 99; row++)
    for (let col = 0; col < 95; col++) {
      const x = 118 + col * 9,
        y = 219 + row * 9
      if (!test.isPointInPath(art, x, y)) continue
      const index = (row * 95 + col) * 3
      const rgb = [0, 1, 2].map((i) =>
        quantize(portraitColors.charCodeAt(index + i)),
      )
      const tone = brush('rgb(' + rgb.join(',') + ')')
      const group = !test.isPointInPath(figure, x, y, 'evenodd')
        ? 'ground'
        : test.isPointInPath(gold, x, y) || (x > 707 && y < 813)
          ? 'scarf'
          : test.isPointInPath(blue, x, y)
            ? 'turban'
            : y > Math.max(802, 1047 - x * 0.36)
              ? 'coat'
              : 'face'
      const p = {
        x: x + random() * 6 - 3,
        y: y + random() * 6 - 3,
        tone,
        s: random(),
        j: random() - 0.5,
        a: Math.atan2(y - 670, x - 510),
      }
      groups[group].push(p)
      fragments.push(p)
    }
  const texture = await createImageBitmap(
    atlas.canvas,
    0,
    0,
    4096,
    Math.ceil(palette.size / 32) * 32,
  )
  const under = new Path2D(figure)
  under.addPath(art)
  // 轨迹的坐标为笔束中心，角度以弧度表示。
  const sweep = [
    [1.09, -225, 1400, -1.95],
    [1.2, -114, 1120, -1.48],
    [1.3, 74, 807, -1.04],
    [1.4, 303, 572, -0.54],
    [1.5, 430, 477, -0.15],
    [1.6, 464, 484, -0.036],
    [1.74, 478, 500, 0],
  ]
  const scarfPath = [
    [1.33, -3.02, 526],
    [1.4, -2.61, 536],
    [1.5, -1.76, 503],
    [1.6, -1, 588],
    [1.7, -0.56, 620],
    [1.8, -0.07, 578],
    [1.9, 0.29, 535],
    [2, 0.55, 501],
    [2.15, 0.71, 464],
    [2.4, 0.88, 458],
  ]
  function pose(t, path) {
    let i = 1
    while (i < path.length - 1 && t > path[i][0]) i++
    const a = path[i - 1],
      b = path[i],
      k = clamp((t - a[0]) / (b[0] - a[0]))
    return [
      mix(a[1], b[1], k),
      mix(a[2], b[2], k),
      mix(a[3] || 0, b[3] || 0, k),
    ]
  }
  function dab(c, p, x, y, a, f, alpha = 1) {
    if (alpha <= 0 || x < -100 || x > 1180 || y < -100 || y > 1450) return
    c.globalAlpha = clamp(alpha)
    stroke(
      c,
      p.tone,
      x,
      y,
      a + p.j * 0.18,
      20 + (64 + p.s * 52) * f,
      16 + p.s * 6 - 4 * (1 - f),
    )
  }
  function settle(c, group, t, from, to) {
    const k = ease(t, from, to)
    if (!k) return
    c.save()
    c.resetTransform()
    c.globalAlpha = k
    c.clip(art)
    c.clip(figure, 'evenodd')
    if (group === 'head') {
      const head = new Path2D(
        'M180 276 H676 Q713 426 708 613 Q694 652 645 690 Q608 715 591 789 Q543 833 400 863 H200Z',
      )
      c.clip(head)
    }
    c.drawImage(image, 114, 215)
    c.restore()
  }
  function arrive(c, t) {
    c.save()
    // 背景从耳侧向四角铺开，先沿圆周携带邻近衣纹的颜色。
    if (t > 1.81) {
      for (const p of fragments) {
        if (p.s < 0.89 || ground.has(p)) continue
        const k = clamp((t - 1.825 - p.s * 0.07 - p.j * 0.061) / 0.43)
        const r = Math.hypot(p.x - 510, p.y - 670) + 31 + 150 * k
        const a = p.a - 0.97 * (1 - k)
        const x = 510 + Math.cos(a) * r,
          y = 670 + Math.sin(a) * r
        if (x > 114 && x < 966 && y > 215 && y < 1105)
          dab(c, p, x, y, a + 1.57, 0.76, Math.sin(k * Math.PI) * 0.99)
      }
      c.save()
      c.resetTransform()
      c.clip(art)
      for (const p of groups.ground) {
        const k = ease(t, 1.925 + p.s * 0.155, 2.26 + p.s * 0.11)
        if (!k) continue
        const a = (1 - k) * 0.84
        const x = 510 + (p.x - 510) * Math.cos(a) - (p.y - 670) * Math.sin(a)
        const y = 670 + (p.x - 510) * Math.sin(a) + (p.y - 670) * Math.cos(a)
        dab(c, p, x, y, p.a + a + 1.57, 1 - k, clamp(k * 4))
      }
      c.restore()
      c.resetTransform()
      c.globalAlpha = ease(t, 2.09, 2.42)
      c.save()
      c.clip(art)
      c.clip(under, 'evenodd')
      c.drawImage(image, 114, 215)
      c.restore()
    }
    for (const p of groups.coat) {
      const k = ease(
        t,
        1.72 + (p.y - 815) * 0.00088 + p.s * 0.095,
        2.23 + (p.y - 815) * 0.00125,
      )
      if (k === 0) continue
      const d = 1 - k
      const a = p.a - 0.73 * d
      const r = Math.hypot(p.x - 510, p.y - 670) + d * 320
      dab(
        c,
        p,
        510 + Math.cos(a) * r,
        670 + Math.sin(a) * r,
        a - 1.57,
        d,
        clamp(k * 5),
      )
    }
    for (const p of groups.face) {
      const k = ease(
        t,
        1.51 + (p.y - 469) * 0.00041 + p.s * 0.055,
        1.72 + (p.y - 469) * 0.00041,
      )
      if (k === 0 || (p.y > 799 && p.x > 527)) continue
      const d = 1 - k
      dab(
        c,
        p,
        p.x - 28 * d + (p.y - 670) * d * 0.18,
        p.y - 58 * d + (p.x - 490) * 0.08 * d,
        1.48 + p.j * 0.61,
        d,
        k * 1.6,
      )
    }
    // 头巾根部先落位，尾端沿同一个弧线经过画框外侧。
    const [angle, distance] = pose(t, scarfPath)
    for (const p of groups.scarf) {
      const v = clamp((p.y - 270) / 800)
      const start = 1.315 + 0.18 * v + 0.05 * p.j
      if (t < start) continue
      const k = ease(t, start, 1.76 + 0.66 * v)
      const d = 1 - k
      const tail = ease(v, 0.12, 0.65)
      const tip = angle + (v - 0.55) * 1.02 + p.j * 0.53
      const root = p.a - 1.45 * d * d
      const a = mix(root, tip, tail * (1 - ease(t, 1.95, 2.4)))
      const base = Math.hypot(p.x - 510, p.y - 670)
      const r = mix(
        base + (30 + 182 * p.s) * d * d,
        distance + (p.s - 0.5) * 202,
        tail * (1 - ease(t, 1.72, 2.34)),
      )
      const x = 510 + Math.cos(a) * r,
        y = 670 + Math.sin(a) * r
      const f = 1 - ease(t, 1.42 + 0.51 * v, 1.81 + 0.63 * v)
      const alpha = clamp((t - start) * 11)
      dab(c, p, x, y, a + 1.57 - v * k, f, alpha)
      if (f > 0 && p.s > 0.45) {
        const radius = r + 91 * f
        c.globalAlpha = f * alpha
        stroke(
          c,
          p.s > 0.72 ? 0 : p.tone,
          510 + Math.cos(a) * radius,
          670 + Math.sin(a) * radius,
          a + 1.57 + p.j * 0.2,
          119,
          19,
        )
      }
    }
    const [cx, cy, rotation] = pose(t, sweep)
    const f = 1 - ease(t, 1.35, 1.79)
    for (const p of groups.turban) {
      const u = (p.x - 478) * (1 + 0.12 * f),
        v = (p.y - 500) * (1 + 0.14 * f)
      const x = cx + Math.cos(rotation) * u - Math.sin(rotation) * v
      const y = cy + Math.sin(rotation) * u + Math.cos(rotation) * v
      dab(
        c,
        p,
        x,
        y,
        rotation + u * 0.0036 - 0.16 * f,
        f * 1.28,
        ease(t, 1.1, 1.21),
      )
    }
    settle(c, 'head', t, 1.62, 1.86)
    settle(c, 'all', t, 2.15, 2.48)
    c.restore()
  }
  // 扩散的前缘先绕着人物旋转，到达画框后分成不同长度的笔束。
  const tips = Array.from({ length: 320 }, (_, i) => ({
    a: (tau * i) / 320,
    jitter: random() - 0.5,
    speed: 1 + 0.017 * Math.sin(i * 0.4) + 0.008 * random(),
  }))
  const rim = Array.from({ length: 2300 }, () => ({
    a: random() * tau,
    dr: random(),
    s: random(),
    tone: random() < 0.5 ? 8 : 10,
  }))
  function flash(c, t) {
    if (t < 5 || t > 5.56) return
    const radius = track(t, [
      [5, 45],
      [5.16, 155],
      [5.28, 270],
      [5.39, 428],
      [5.56, 746],
    ])
    c.save()
    c.clip(art)
    c.globalCompositeOperation = 'screen'
    const light = c.createRadialGradient(566, 788, 0, 566, 788, radius + 160)
    light.addColorStop(
      Math.max(0, (radius - 115) / (radius + 160)),
      '#ffe8ca00',
    )
    light.addColorStop(radius / (radius + 160), '#ffefd65a')
    light.addColorStop(1, '#fff6dd00')
    c.fillStyle = light
    c.globalAlpha = ease(t, 5, 5.22) * (1 - ease(t, 5.34, 5.56))
    c.fillRect(114, 215, 852, 890)
    c.clip(under, 'evenodd')
    for (const b of rim) {
      const r = radius + b.dr * 168
      const a = b.a + t * 2.6 + b.dr * 0.4
      c.globalAlpha =
        (1 - b.dr) * 0.48 * ease(t, 5.05, 5.2) * (1 - ease(t, 5.37, 5.56))
      stroke(
        c,
        b.tone,
        566 + r * Math.cos(a),
        788 + r * Math.sin(a),
        a + 1.35 + b.s * 0.27,
        24 + b.s * 96,
        1 + b.s * 3,
      )
    }
    c.restore()
  }
  function expand(c, t) {
    const inner = track(t, [
      [5, 50],
      [5.16, 140],
      [5.26, 264],
      [5.36, 394],
      [5.45, 512],
      [5.57, 757],
      [5.7, 940],
    ])
    const outer = track(t, [
      [5.43, 345],
      [5.5, 428],
      [5.6, 527],
      [5.7, 639],
      [5.8, 738],
      [5.96, 849],
      [6.2, 950],
    ])
    c.save()
    if (t < 6.2) {
      c.beginPath()
      for (const b of tips) {
        const cos = Math.cos(b.a),
          sin = Math.sin(b.a)
        const edge = Math.min(
          (cos > 0 ? 414 : -466) / cos,
          (sin > 0 ? 459 : -685) / sin,
        )
        const r = Math.min(
          inner * b.speed + 19 * b.jitter,
          Math.max(
            edge - 18,
            outer * (b.speed + 0.045 * Math.sin(b.a * 8)) + b.jitter * 15,
          ),
        )
        const x = 566 + r * cos,
          y = 788 + r * sin
        const halfWidth = (r * Math.PI) / tips.length
        c.lineTo(x + sin * halfWidth, y - cos * halfWidth)
        c.quadraticCurveTo(
          x + cos * halfWidth * 2,
          y + sin * halfWidth * 2,
          x - sin * halfWidth,
          y + cos * halfWidth,
        )
      }
      c.closePath()
      c.clip()
    }
    // 让色束在发光前缘后继续向外滑动，最终与肖像轮廓对齐。
    c.drawImage(rays, 0, 0)
    if (t < 5.65) {
      c.save()
      c.clip(art)
      c.clip(under, 'evenodd')
      const d = 1 - ease(t, 5.19, 5.65)
      c.globalAlpha = d
      c.translate(566, 788)
      c.rotate(-0.19 * d)
      c.scale(1 - 0.13 * d, 1 - 0.13 * d)
      c.drawImage(rays, -566, -788)
      c.restore()
    }
    c.restore()
    flash(c, t)
  }
  const ground = new Set(groups.ground)
  const exitBrushes = fragments.map((p) => {
    if (!ground.has(p)) return p
    return {
      ...p,
      tone: Math.floor((0.5 + 0.5 * Math.cos(p.a * 11)) * 4 + p.s * 3),
    }
  })
  function depart(c, t) {
    const fade = ease(t, 8.73, 9.03)
    c.save()
    c.globalAlpha = 1 - fade
    const shrink = ease(t, 8.44, 8.91)
    const w = 1080 - 161 * shrink,
      h = 1350 - 398 * shrink
    c.beginPath()
    c.roundRect((1080 - w) / 2, (1350 - h) / 2, w, h, 36)
    c.clip()
    c.drawImage(image, 114, 215)
    c.drawImage(rays, 0, 0)
    c.restore()
    c.save()
    for (const p of exitBrushes) {
      const d = ease(
        t,
        8.45 + (1 - p.x / 1080) * 0.42 + p.s * 0.08,
        9.39 + p.s * 0.17,
      )
      if (!d) continue
      const a = p.a - d * 0.88
      const r = Math.hypot(p.x - 510, p.y - 670) * (1 - d * 0.18)
      const x = 510 + Math.cos(a) * r + d ** 1.92 * 890
      const y = 670 + Math.sin(a) * r + Math.sin(d * Math.PI) * 244 + d * 42
      dab(
        c,
        p,
        x,
        y,
        a + 1.57,
        d * 1.49,
        clamp(d * 18) * (1 - ease(t, 9.4, 9.58)),
      )
    }
    c.restore()
  }
  return {
    ring(c, t, alpha) {
      c.save()
      for (const p of swirl) {
        const a = p.a - t * (0.65 + p.s * 0.8)
        c.globalAlpha = alpha * (1 - p.r / 290)
        stroke(
          c,
          p.tone,
          955 + Math.cos(a) * p.r,
          675 + Math.sin(a) * p.r,
          a + 1.35,
          19 + p.s * 40,
          7 + p.s * 10,
        )
      }
      c.restore()
    },
    portrait(c, t) {
      if (t < 1.09 || t > 9.58) return
      if (t < 2.6) {
        arrive(c, t)
        if (t > 2.42) {
          c.save()
          c.globalAlpha = ease(t, 2.42, 2.6)
          c.drawImage(image, 114, 215)
          c.restore()
        }
        return
      }
      if (t > 8.48) return depart(c, t)
      c.drawImage(image, 114, 215)
      if (t >= 5) expand(c, t)
    },
    halo(c, x, y, p, alpha) {
      if (alpha <= 0) return
      c.save()
      c.beginPath()
      c.roundRect(114, 215, 852, 890, 32)
      c.clip()
      c.clip(under, 'evenodd')
      for (const b of trail) {
        const r = Math.hypot(b.x, b.y)
        const dx = b.x * 265,
          dy = b.y * 275
        const tone = Math.floor(1 + b.s * 3 + 4 * (1 - r))
        c.globalAlpha = alpha * clamp((1 - r) * 2.4)
        stroke(
          c,
          Math.abs(b.y + 0.45) < 0.19 ? (b.s < 0.17 ? 10 : 7) : tone,
          x + dx,
          y + dy,
          0.78 - b.x * 0.46 - p * 1.4,
          b.w,
          b.h,
        )
      }
      c.restore()
    },
  }
}
