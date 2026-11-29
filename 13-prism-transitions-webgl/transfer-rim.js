// Reflected light at the four-pixel bevel, clockwise from the right midpoint.
// The three palettes describe deposition, the cyan-to-gold turn, and release.
// Values are the added sRGB light above the card's unlit surface.
const rimPalettes = [
  [0x4c0b67, 0x7e1e82, 0x2c0e24, 0x7b294b, 0x673431, 0x7a5654, 0x605e95, 0x5f69ae,
   0x5081ab, 0x3c8599, 0x6d748c, 0x6a5240, 0x7d7754, 0x4787ac, 0x546578, 0x6e42a3],
  [0x50183c, 0x642a41, 0x1b0c11, 0x35201a, 0x0c090f, 0x26223b, 0x2a465d, 0x2a5a67,
   0x576958, 0x8a7110, 0x997912, 0x323a40, 0x2e4968, 0x4e2679, 0x3b004f, 0x6e1966],
  [0x260d1a, 0x321c1b, 0x0f0708, 0x0f0a10, 0x050207, 0x121118, 0x0f262b, 0x24261c,
   0x403200, 0x4c4112, 0x4a5b64, 0x1d3043, 0x361d51, 0x3f0054, 0x320b2e, 0x491630],
];

export const transferRim = `
const uint rimStops[48] = uint[48](${rimPalettes.flat().map(rgb => '0x' + rgb.toString(16) + 'u').join(', ')});
// Half-maximum penetration, measured in card pixels at 15° intervals.
// The left flank retains a broad caustic while the right midpoint nearly pinches shut.
const float rimHalfDepth[24] = float[24](
  6.7,15.4,20.4,6.7,7.3,17.9,8.8,11.5,24.2,12.9,17.1,37.9,
  40.4,26.0,13.2,21.4,10.9,7.8,7.9,12.7,7.9,7.0,23.2,9.0
);
vec3 rimStop(int index) {
  uint rgb = rimStops[index];
  return vec3(uvec3(rgb >> 16u, rgb >> 8u, rgb) & uvec3(255u)) / 255.0;
}
vec3 rimPalette(int phase, float angle) {
  float u = fract(angle)*16.0;
  int i = int(u);
  return mix(rimStop(phase*16+i), rimStop(phase*16+(i+1)%16), smoothstep(0.0,1.0,fract(u)));
}
float rimPeak(vec3 rgb) { return max(max(rgb.r,rgb.g),rgb.b); }
// The hue travels along the glass. Its intensity stays attached to the bevel.
vec3 driftRim(int phase, float angle, float seconds) {
  vec3 stationary = rimPalette(phase,angle);
  vec3 shifted = rimPalette(phase,angle + seconds*0.24);
  return shifted * (rimPeak(stationary)/max(rimPeak(shifted),0.001));
}
vec3 transferEdge(vec2 p, float outer, float front) {
  float depth = max(-outer,0.0);
  if (depth > 145.0 || t < 0.77 || t > 2.63 || front > 60.0) return vec3(0.0);
  vec2 center = p - size*0.5;
  float angle = atan(center.y,center.x)/(2.0*PI);
  float u = fract(angle)*24.0;
  int i = int(u);
  float halfDepth = mix(rimHalfDepth[i],rimHalfDepth[(i+1)%24],smoothstep(0.0,1.0,fract(u)));
  float thinning = mix(0.21,0.48,smoothstep(0.0,0.15,p.y/size.y));
  halfDepth *= 1.0 - thinning*smoothstep(1.42,2.12,t);
  float penetration = max(depth-3.5,0.0)/max(halfDepth-3.5,1.3);
  float attenuation = exp2(-pow(penetration,1.34));

  const float deposited = 71.0/60.0, gold = 98.0/60.0, released = 113.0/60.0;
  vec3 tint;
  if (t < gold) {
    tint = mix(driftRim(0,angle,t-deposited),driftRim(1,angle,t-gold),
               smoothstep(deposited,gold,t));
  } else {
    tint = mix(driftRim(1,angle,t-gold),driftRim(2,angle,t-released),
               smoothstep(gold,released,t));
  }
  float y = p.y/size.y;
  float hold = bell((t-1.43)/0.19)*bell((p.y-382.0)/86.0);
  tint *= 1.0 + 0.16*hold*(1.0-smoothstep(0.01,0.24,p.x/size.x));
  float finish = mix(2.46,2.22,y);
  float release = 1.0-smoothstep(released,finish,t);
  // A last, narrow reflection survives at the upper lip after the wide band fades.
  release += (1.0-smoothstep(0.0,0.29,y))*0.12*smoothstep(2.12,2.28,t)*(1.0-smoothstep(2.28,2.62,t));
  float arrival = 1.0-smoothstep(-18.0,60.0,front);
  float pill = box(p-vec2(312.0,660.5),vec2(278.0,39.5),39.5);
  // As the crest meets the top, the broad transmitted light collapses into
  // the bevel. Its shallow pink/blue film vanishes before the thin reflection.
  vec3 filmColor = mix(vec3(0.90,0.59,0.72),vec3(0.45,0.69,0.90),smoothstep(0.32,0.71,p.x/size.x));
  float film = 0.46*exp(-max(t-1.07,0.0)*7.2-p.y/66.0)*smoothstep(0.94,1.06,t);
  film *= smoothstep(0.5,9.0,depth);
  return (tint*attenuation*release+filmColor*film)*arrival*smoothstep(-0.7,0.7,pill);
}
`;
