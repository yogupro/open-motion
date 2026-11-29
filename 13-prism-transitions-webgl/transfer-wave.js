// Heights along the luminous crest at nine equally spaced positions on the card.
// Time is in original 60 fps frames, distances are in 625 × 735 card coordinates.
// The initially flat front buckles at the left shoulder before reaching the top.
const sections = [
  [28, 806, 767, 756, 752, 752, 752, 756, 767, 806],
  [36, 679, 623, 615, 615, 617, 615, 615, 624, 679],
  [38, 609, 557, 557, 559, 557, 559, 559, 559, 614],
  [40, 573, 530, 519, 522, 526, 529, 540, 547, 584],
  [42, 524, 445, 423, 432, 445, 447, 447, 473, 551],
  [46, 507, 379, 328, 319, 332, 342, 366, 427, 538],
  [50, 442, 310, 244, 219, 224, 246, 286, 348, 461],
  [54, 305, 204, 150, 127, 134, 155, 186, 232, 306],
  [58, 194, 110, 62, 43, 52, 70, 96, 130, 188],
  [62, 104, 34, -14, -28, -17, 0, 20, 48, 100],
  [68, -8, -70, -107, -120, -114, -98, -77, -40, -8],
  [80, -180, -237, -262, -270, -268, -261, -244, -216, -175],
];

export function sampleTransferCrest(seconds, result) {
  const frame = Math.min(sections.at(-1)[0], Math.max(sections[0][0], seconds * 60));
  let i = 0;
  while (i < sections.length - 2 && frame > sections[i + 1][0]) i++;
  const a = sections[i], b = sections[i + 1];
  const prev = sections[Math.max(0,i - 1)], next = sections[Math.min(sections.length - 1,i + 2)];
  const duration = b[0]-a[0];
  const u = (frame-a[0])/duration;
  for (let j = 1; j <= result.length; j++) {
    const m0 = (b[j]-prev[j]) / (b[0]-prev[0]) * duration;
    const m1 = (next[j]-a[j]) / (next[0]-a[0]) * duration;
    result[j-1] = a[j] + u*(m0 + u*(3*(b[j]-a[j])-2*m0-m1 + u*(2*(a[j]-b[j])+m0+m1)));
  }
  return result;
}

export const transferSurface = `
uniform float transferCrest[9];

// Cubic cross-section and its slope. Dividing by the normal length lets a
// constant optical width occupy more vertical pixels on a steep shoulder.
float transferFront(vec2 p) {
  float x = clamp(p.x/size.x*8.0, 0.0, 8.0);
  int i = min(7,int(floor(x)));
  float u = x-float(i);
  float a = transferCrest[i], b = transferCrest[i+1];
  float m0 = i == 0 ? b-a : 0.5*(b-transferCrest[max(i-1,0)]);
  float m1 = i == 7 ? b-a : 0.5*(transferCrest[min(i+2,8)]-a);
  float c = 3.0*(b-a)-2.0*m0-m1, e = 2.0*(a-b)+m0+m1;
  float height = a + u*(m0+u*(c+u*e));
  float slope = (m0 + u*(2.0*c+3.0*u*e))*8.0/size.x;
  return (height+1.8-p.y)*inversesqrt(1.0+slope*slope);
}

vec3 alongCrest(float x, vec3 pink, vec3 rose, vec3 middle, vec3 pewter, vec3 peach) {
  vec3 tint = mix(pink,rose,smoothstep(0.09,0.30,x));
  tint = mix(tint,middle,smoothstep(0.27,0.52,x));
  tint = mix(tint,pewter,smoothstep(0.49,0.73,x));
  return mix(tint,peach,smoothstep(0.70,0.92,x));
}

vec3 crestLight(float distance) {
  float x = uv.x;
  // Light is split along the normal: rose and amber on approach, a broad
  // pearl at the crest, then a separate violet and cyan transmitted lobe.
  vec3 pearl = alongCrest(x,vec3(204,161,181),vec3(182,153,158),vec3(160,153,170),
                             vec3(166,171,184),vec3(196,186,178));
  vec3 incident = alongCrest(x,vec3(248,90,157),vec3(217,118,117),vec3(172,124,175),
                                vec3(188,125,87),vec3(244,165,127));
  vec3 transmitted = alongCrest(x,vec3(168,120,211),vec3(152,108,147),vec3(150,145,148),
                                   vec3(98,145,205),vec3(85,184,210));
  float topLight = smoothstep(0.80,1.04,t) * bell((x-0.41)/0.28);
  pearl += vec3(42.0,45.0,50.0)*topLight;
  float arrival = smoothstep(0.935,1.06,t)*exp(-uv.y*7.0);
  float shoulder = smoothstep(8.0,54.0,abs(distance));
  vec3 spectral = mix(transmitted,incident,smoothstep(-12.0,12.0,distance));
  vec3 tint = mix(pearl,spectral,shoulder);
  vec3 upperGlass = mix(vec3(221,157,174),vec3(164,141,200),smoothstep(0.70,0.98,x));
  tint = mix(tint, upperGlass, arrival*smoothstep(27.0,90.0,distance)*0.85);
  float aheadWidth = 79.0-10.0*abs(x-0.5)*2.0;
  float behindWidth = 71.0 + 11.0*abs(x-0.5)*2.0 + 19.0*smoothstep(0.58,0.85,x);
  float ahead = exp(-0.693*pow(max(distance,0.0)/aheadWidth,2.40));
  float behind = 1.0/(1.0+pow(max(-distance,0.0)/behindWidth,2.35));
  float emergence = 0.31*smoothstep(0.56,0.637,t) + 0.69*smoothstep(0.65,0.755,t);
  return max(tint-30.0,vec3(0.0))/255.0 * ahead * behind * emergence;
}

// Inside the moving cap, the flanks transmit violet and teal. The outermost
// glass reflects a warmer image of the front; the bottom lip catches the
// button in two bright pools with an unlit gap beneath the inscription.
vec3 transferWake(vec2 p, float front, vec3 wave) {
  float gain = smoothstep(0.58,0.76,t);
  float sunk = smoothstep(35.0,145.0,-front);
  float side = min(p.x,size.x-p.x);
  float right = smoothstep(0.45,0.70,uv.x);
  vec3 tint = mix(vec3(0.36,0.16,0.54),vec3(0.20,0.55,0.70),right);
  float flank = bell((side-59.0)/89.0);
  float ember = (1.0-smoothstep(0.86,1.05,t))*gain*sunk;
  wave += (tint*(0.13*flank+0.037) + vec3(0.063,0.032,0.039)*bell((uv.x-0.48)/0.21))*ember;

  vec3 pearl = mix(vec3(0.75,0.60,0.78),vec3(0.82,0.70,0.73),right);
  vec3 spent = mix(vec3(0.40,0.32,0.56),vec3(0.50,0.28,0.48),right);
  vec3 deposited = mix(vec3(0.34,0.55,0.74),vec3(0.48,0.19,0.53),right);
  spent = mix(spent,deposited,smoothstep(0.87,1.025,t));
  vec3 lip = mix(pearl,spent,smoothstep(22.0,210.0,-front))*gain;
  wave = mix(wave,lip,exp(-side/23.0)*smoothstep(6.0,68.0,-front));
  float depth = size.y-p.y;
  vec3 pools = vec3(0.63,0.40,0.44)*bell((uv.x-0.075)/0.18)
             + vec3(0.76,0.27,0.45)*bell((uv.x-0.66)/0.11)
             + vec3(0.20,0.40,0.56)*bell((uv.x-0.84)/0.10)
             + vec3(0.43,0.40,0.27)*bell((uv.x-0.97)/0.09);
  wave += pools*exp(-depth/30.0)*ember;
  return wave;
}

vec3 buttonPrism(vec2 p, float d) {
  // A travelling caustic clings to the edge and underside of the pressed pill.
  float phase = 6.283*(uv.x*1.35 + t*0.92 + 0.33);
  vec3 caustic = 0.5+0.5*cos(phase+vec3(0.0,2.09,4.19));
  float envelope = smoothstep(0.12,0.56,t)*(1.0-smoothstep(1.74,2.82,t));
  float contact = exp(-max(d,0.0)/15.0);
  float halo = bell((p.y-674.0)/75.0)*smoothstep(0.10,0.60,t)
             * (1.0-smoothstep(0.64,0.99,t));
  return (caustic*0.19*contact + vec3(0.13,0.09,0.15)*halo)*envelope;
}

vec3 transferButton(vec2 p, vec2 pillSize, vec2 center, float d) {
  // Scale the plate on press; sample only the central inscription so the
  // high-contrast outline stays sharp even when the inscription loses focus.
  vec2 at = (p-center)*button.zw/pillSize + center;
  float switched = smoothstep(1.0,61.0/60.0,t);
  float fadeNew = switched*mix(0.17,1.0,smoothstep(1.017,1.15,t));
  float blur = 15.0*exp(-22.0*max(t-1.017,0.0));
  float level = log2(max(1.0,blur*density));
  float oldInk = 1.0-textureLod(beforeFace,at/size,0.0).r/(246.0/255.0);
  float newInk = 1.0-textureLod(afterFace,at/size,level).r/(226.0/255.0);
  float textArea = 1.0-smoothstep(53.0,71.0,abs(at.x-center.x));
  float ink = max(oldInk*(1.0-switched),newInk*fadeNew)*textArea*(1.0-smoothstep(17.0,29.0,abs(at.y-center.y)));
  float face = mix(246.0,226.0,smoothstep(0.0,0.15,t))/255.0;
  vec3 glass = buttonPrism(p,0.0);
  return (vec3(face)+(glass-dot(glass,vec3(0.333)))*0.36*exp(-abs(d)/23.0))*(1.0-clamp(ink,0.0,1.0));
}

vec3 renderTransfer(vec2 p, float outer) {
  float front = transferFront(p);
  vec3 face = transferInk(p,front,outer);
  float press = smoothstep(0.0,0.13,t)*(1.0-smoothstep(0.59,0.72,t));
  vec2 center = button.xy+button.zw*0.5;
  vec2 pillSize = button.zw*(1.0-0.032*press);
  float pill = box(p-center,pillSize*0.5,pillSize.y*0.5);
  vec3 wave = transferWake(p,front,crestLight(front));
  float handoff = smoothstep(0.91,1.16,t);
  // In the centre the crest can pass freely. At the bevel it resolves into
  // the reflected light instead of stacking a second luminous border on top.
  float perimeter = exp(min(outer,0.0)/60.0);
  wave *= 1.0-smoothstep(1.08,1.43,t);
  vec3 light = wave*(1.0-perimeter*handoff) + transferEdge(p,outer,front)*handoff;
  light += buttonPrism(p,pill);
  vec3 color = face + light*clamp((1.0-face)/(1.0-30.0/255.0),0.0,1.0);
  float outline = 1.0-smoothstep(0.30,1.60,abs(outer));
  color += vec3(0.087)*outline;
  float mask = 1.0-smoothstep(-0.5*fwidth(pill),0.5*fwidth(pill),pill);
  if (mask > 0.0) color = mix(color,transferButton(p,pillSize,center,pill),mask);

  vec2 cell = floor(p/13.0);
  vec2 fleck = (fract(p/13.0)-vec2(hash(cell+7.2),hash(cell+14.8)))*13.0;
  float dust = step(0.84,hash(cell))*(1.0-smoothstep(0.05,1.40,length(fleck)));
  float scintillation = 0.55+0.45*sin(18.0*t+hash(cell+8.3)*16.0);
  color += vec3(dust*(1.0-mask)*scintillation*bell((front+30.0)/70.0)*0.62*smoothstep(0.54,0.67,t));
  return color;
}
`;
