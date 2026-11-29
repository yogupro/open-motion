// Logical coordinates come from the fixed, front-facing overview in the reference.
const bounds = (x, y, width, height) => ({ x, y, width, height });

export const cards = {
  transfer: {
    width: 625, height: 735, radius: 64, label: '转账回执', startLabel: '确认转账',
    action: bounds(34, 621, 556, 79),
  },
  credits: {
    width: 625, height: 635, radius: 64, label: '余额充值', startLabel: '充值 20 美元',
    action: bounds(34, 521, 556, 79),
  },
  toast: {
    width: 725, height: 162, radius: 81, label: 'USDC 转账通知', startLabel: '播放 USDC 转账通知',
    action: bounds(0, 0, 725, 162),
  },
  report: {
    width: 625, height: 328, radius: 64, label: '投资者简报', startLabel: '更新简报草稿',
    action: bounds(0, 0, 625, 328),
  },
};

export const spinners = {
  credits: { x: 254, y: 561, r: 15, line: 3.2, color: '#111111', track: '#959595' },
  toast: { x: 643, y: 81, r: 22, line: 4.7, color: '#ffffff', track: '#454545' },
};

const reportCopy = {
  initial: {
    title: '第三季度速览',
    lines: [
      '本季度稳定币交易量增长 38%。Solana 结算提速，',
      '两家支付合作伙伴也已加入，共同带动了增长。',
      '每笔转账的平均手续费降至 0.002 美元。',
    ],
  },
  done: {
    title: '第三季度，业务表现强劲',
    lines: [
      '本季度，转账结算所需的时间缩短，单笔手续费也更低。',
      '随着 Solana 网络结算提速、两家新支付合作伙伴上线，',
      '稳定币交易量也增长了 38%。',
    ],
  },
};

export const messages = {
  transfer: {
    initial: '向陈玛雅转账 1,250.00 美元。付款账户为尾号 4821 的日常账户，预计数秒内到账，免手续费。备注为工作室租金。',
    done: '已向陈玛雅转账 1,250.00 美元，上午 9:41 到账。付款账户为尾号 4821 的日常账户，免手续费。备注为工作室租金。',
  },
  credits: {
    initial: '当前余额为 65.73 美元。充值 20 美元后，余额将立即增至 85.73 美元。余额可用于改写文档，长期有效。',
    pending: '正在充值 20 美元。',
    done: '充值成功，当前余额为 85.73 美元。余额可用于改写文档，长期有效。',
  },
  toast: {
    initial: '正在发送 11.054 USDC，收款地址为 HTjz…sUjs。',
    done: '已发送 11.054 USDC，收款地址为 HTjz…sUjs。',
  },
  report: {
    initial: '投资者简报，草稿，2 分钟前编辑。' + reportCopy.initial.title + '。' + reportCopy.initial.lines.join(''),
    done: '投资者简报，草稿，2 分钟前编辑。' + reportCopy.done.title + '。' + reportCopy.done.lines.join(''),
  },
};

const ink = '#ffffff';
const secondary = '#909090';
const fontFamily = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif';
let portrait;
let assetsReady;

export function loadFaceAssets() {
  if (!assetsReady) {
    portrait = new Image();
    portrait.src = new URL('./maya.webp', import.meta.url).href;
    assetsReady = portrait.decode().catch(() => { portrait = null; });
  }
  return assetsReady;
}

function rounded(ctx, x, y, width, height, r, fill, border, lineWidth = 1.5) {
  const half = border ? lineWidth / 2 : 0;
  ctx.beginPath();
  ctx.roundRect(x + half, y + half, width - 2 * half, height - 2 * half, Math.max(0, r - half));
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = border;
    ctx.stroke();
  }
}

// Chinese runs keep their native advances. Only the dollar amount has a fixed optical width.
function label(ctx, value, x, baseline, size, {
  color = ink, weight = 400, align = 'left', width,
} = {}) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px ' + fontFamily;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.translate(x, baseline);
  if (width) ctx.scale(width / ctx.measureText(value).width, 1);
  ctx.fillText(value, 0, 0);
  ctx.restore();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokePath(ctx, color, width, draw) {
  ctx.beginPath();
  draw();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function check(ctx, x, y, size) {
  strokePath(ctx, ink, size * .21, () => {
    ctx.moveTo(x - size * .49, y + .01 * size);
    ctx.lineTo(x - size * .15, y + .35 * size);
    ctx.lineTo(x + size * .50, y - .37 * size);
  });
}

function success(ctx, x, y, radius, neutral = false) {
  circle(ctx, x, y, radius, neutral ? '#3b3b3b' : '#36b600');
  strokePath(ctx, neutral ? '#505050' : '#6dc448', 1.1, () => {
    ctx.arc(x, y, radius - .65, Math.PI * 1.03, Math.PI * 1.81);
  });
  check(ctx, x, y, radius * .55);
}

function button(ctx, card, text, busy = false, surface = busy ? '#cbcbcb' : '#f6f6f6') {
  const { x, y, width, height } = card.action;
  rounded(ctx, x, y, width, height, height / 2, surface);
  const ring = spinners.credits;
  const textX = busy ? ring.x + ring.r + 14 : x + width / 2;
  label(ctx, text, textX, y + height / 2 + 8.5, 25.5, {
    color: '#0c0c0c', weight: 500, align: busy ? 'left' : 'center',
  });
}

function detailBox(ctx, x, y, w, h, rows) {
  rounded(ctx, x, y, w, h, 40, '#262626', '#393939', 1.5);
  const top = y + (h - rows * 74) / 2;
  ctx.fillStyle = '#303030';
  for (let i = 1; i < rows; i++) ctx.fillRect(x + 25, top + i * 74, w - 50, 1.25);
}

function transfer(ctx, done) {
  const center = 312;
  if (done) {
    success(ctx, center, 90.5, 39.5);
  } else if (portrait) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, 90.5, 40, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(portrait, center - 40, 50.5, 80, 80);
    ctx.restore();
  } else {
    circle(ctx, center, 90.5, 39.5, '#61543a');
    label(ctx, '陈', center, 99, 24, { align: 'center' });
  }
  const prefix = done ? '已转给' : '转账给';
  const name = '陈玛雅';
  const headerGap = 7;
  ctx.font = '400 24px ' + fontFamily;
  const prefixWidth = ctx.measureText(prefix).width;
  const headerX = center - (prefixWidth + headerGap + ctx.measureText(name).width)/2;
  label(ctx, prefix, headerX, 178, 24, { color: secondary });
  label(ctx, name, headerX + prefixWidth + headerGap, 178, 24, { color: '#cfcfcf' });
  label(ctx, '$1,250.00', center, 248.5, 54, { weight: 360, align: 'center', width: 242 });

  detailBox(ctx, 34, 294, 556, 301, 4);
  const details = [
    ['付款账户', '日常账户 ·· 4821'],
    [done ? '到账时间' : '预计到账', done ? '上午 9:41' : '数秒内'],
    ['手续费', '免费'],
    ['备注', '工作室租金'],
  ];
  details.forEach(([name, value], i) => {
    const y = 342 + i * 74;
    label(ctx, name, 59, y, 23.5, { color: secondary });
    label(ctx, value, 565, y, 23.5, { align: 'right' });
  });
  button(ctx, cards.transfer, done ? '完成' : cards.transfer.startLabel, false, done ? '#e2e2e2' : '#f6f6f6');
}

function coinStack(ctx, x, y, behind) {
  const hue = '#989898';
  if (behind) {
    rounded(ctx, x - 10, y - 5, 20, 18, 3, '#2c2c2c');
  }
  strokePath(ctx, hue, 2.25, () => {
    ctx.ellipse(x, y, 7.5, 2.9, 0, 0, 2 * Math.PI);
    ctx.moveTo(x - 7.5, y);
    ctx.lineTo(x - 7.5, y + 10);
    ctx.bezierCurveTo(x - 7.5, y + 14.2, x + 7.5, y + 14.2, x + 7.5, y + 10);
    ctx.lineTo(x + 7.5, y);
    ctx.moveTo(x - 7.5, y + 5);
    ctx.bezierCurveTo(x - 7.5, y + 8.7, x + 7.5, y + 8.7, x + 7.5, y + 5);
  });
}

function credits(ctx, done, busy) {
  if (done) {
    success(ctx, 312, 88.5, 38);
  } else {
    rounded(ctx, 274.5, 51, 75, 76, 38, '#2c2c2c', '#383838', 1);
    coinStack(ctx, 306.5, 78, false);
    coinStack(ctx, 319, 86, true);
  }
  label(ctx, done ? '充值成功' : '余额充值', 312, 188, 47, {
    align: 'center',
  });
  label(ctx, '当前余额 ' + (done ? '$85.73' : '$65.73'), 312, 228.5, 23.5, {
    align: 'center', color: secondary,
  });
  detailBox(ctx, 34, 266, 556, 228, 3);
  const benefits = ['充值后余额立即增至 $85.73', '余额可用于改写文档', '余额长期有效'];
  benefits.forEach((value, i) => {
    const y = 305.5 + 74 * i;
    circle(ctx, 75.5, y, 16.3, '#333333');
    check(ctx, 75.5, y, 13);
    label(ctx, value, 111.5, y + 8.5, 23.5);
  });
  button(ctx, cards.credits, done ? '完成' : busy ? '正在充值' : cards.credits.startLabel, busy);
}

function usdCoin(ctx, x, y) {
  circle(ctx, x, y, 49, '#2775ca');
  strokePath(ctx, ink, 5.3, () => {
    ctx.arc(x, y, 28, -Math.PI * .365, Math.PI * .365);
    ctx.moveTo(x - 28 * Math.cos(Math.PI * .365), y + 28 * Math.sin(Math.PI * .365));
    ctx.arc(x, y, 28, Math.PI * .635, Math.PI * 1.365);
  });
  strokePath(ctx, ink, 5.1, () => {
    ctx.moveTo(x + 9, y - 9);
    ctx.bezierCurveTo(x + 7, y - 17, x - 10, y - 17, x - 10, y - 7);
    ctx.bezierCurveTo(x - 10, y + 2, x + 10, y - 1, x + 10, y + 8);
    ctx.bezierCurveTo(x + 10, y + 18, x - 7, y + 18, x - 10, y + 9);
    ctx.moveTo(x, y - 20);
    ctx.lineTo(x, y - 15);
    ctx.moveTo(x, y + 15);
    ctx.lineTo(x, y + 20);
  });
}

function toast(ctx, done) {
  if (done) success(ctx, 80.5, 81, 49, true);
  else usdCoin(ctx, 80.5, 81);
  label(ctx, done ? '已发送 11.054 USDC' : '正在发送 11.054 USDC', 159.5, 72, 34.5);
  label(ctx, '收款地址 HTjz…sUjs', 159.5, 116.5, 30, { color: secondary });
  if (done) {
    rounded(ctx, 554, 37.5, 134, 87, 43.5, '#2c2c2c', '#393939', 1.5);
    label(ctx, '查看', 621, 92, 32, { align: 'center' });
  }
}

function report(ctx, done) {
  rounded(ctx, 34.5, 34, 65.5, 66, 33, '#3b3b3b', '#474747', 1);
  rounded(ctx, 54.5, 50.5, 25.5, 33, 5, '#3b3b3b', '#999999', 2.6);
  ctx.fillStyle = '#999999';
  [13, 13, 6].forEach((w, i) => rounded(ctx, 61, 58 + i * 6.1, w, 2.1, 1, '#999999'));
  label(ctx, '投资者简报', 119.5, 60.5, 23.5);
  label(ctx, '草稿 · 2 分钟前编辑', 119.5, 90, 21, { color: secondary });
  const copy = done ? reportCopy.done : reportCopy.initial;
  label(ctx, copy.title, 35, 159, 34.5);
  copy.lines.forEach((line, i) => label(ctx, line, 35, 218.5 + i * 33, 21, { color: '#b5b5b5' }));
}

export function drawFace(canvas, kind, state = 'initial', pixelRatio = 1) {
  const card = cards[kind];
  canvas.width = Math.max(1, Math.round(card.width * pixelRatio));
  canvas.height = Math.max(1, Math.round(card.height * pixelRatio));
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / card.width, canvas.height / card.height);
  rounded(ctx, 0, 0, card.width, card.height, card.radius, '#1e1e1e', '#363636', kind === 'toast' ? 2.2 : 1.5);
  const done = state === 'done';
  switch (kind) {
    case 'transfer': transfer(ctx, done); break;
    case 'credits': credits(ctx, done, state === 'pending'); break;
    case 'toast': toast(ctx, done); break;
    case 'report': report(ctx, done); break;
  }
}
