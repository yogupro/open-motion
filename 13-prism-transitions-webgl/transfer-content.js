// Coordinates use the 625 × 735 transfer card in the front-facing shot.
export const transferContent = `
const vec3 paper = vec3(30.0 / 255.0);

vec3 transferTexel(sampler2D face, vec2 q, float footprint, bool receipt) {
  // The source texture includes a white button and the outer bevel. Keep these
  // fixed surfaces out of the moving ink, including at coarse mip levels.
  vec2 uvFace = q / size;
  float frame = box(q-size*0.5,size*0.5,64.0);
  float room = min(-frame,button.y-q.y);
  float level = log2(max(1.0, min(footprint, max(0.0,0.48*room))*density));
  vec3 ink = textureLod(face,uvFace,level).rgb;
  float mask = smoothstep(2.0,5.0,-frame) * smoothstep(12.0,18.0,button.y-q.y);

  // On the green badge, blue comes almost exclusively from the white check.
  // Attenuate that contribution at sample time so its reveal follows the
  // optical blur instead of overlaying a sharp check on a defocused badge.
  if (receipt && t < 1.58) {
    vec2 badge = q-vec2(312.0,90.5);
    float start = 1.265 + 0.06*clamp(0.5+badge.x/23.0,0.0,1.0);
    float unwritten = (1.0-smoothstep(start,start+0.20,t)) *
                      (1.0-smoothstep(16.0,35.0,length(badge)));
    ink -= unwritten*ink.b*(1.0-vec3(0.212,0.714,0.0));
  }
  return mix(paper,max(ink,vec3(0.0)),mask);
}

// Integrate along the ray. A small mip footprint filters across it. Keeping the
// two axes independent gives the amount a vertical smear and the fee a slant.
vec3 spectralInk(sampler2D face, vec2 center, vec2 ray, float spread,
                 float streak, float footprint, bool receipt) {
  if (abs(spread)+streak < 0.20) return transferTexel(face,center,footprint,receipt);
  vec3 light = vec3(0.0);
  for (int i = -2; i <= 2; i++) {
    float tap = float(i);
    float weight = i == 0 ? 0.375 : abs(i) == 1 ? 0.25 : 0.0625;
    vec2 q = center + ray*(tap*streak);
    light.r += weight*transferTexel(face,q-ray*spread,footprint,receipt).r;
    light.g += weight*transferTexel(face,q,footprint,receipt).g;
    light.b += weight*transferTexel(face,q+ray*spread,footprint,receipt).b;
  }
  return light;
}

vec3 transferInk(vec2 p, float front, float outer) {
  if (outer > -1.0 || p.y > button.y-3.0) return paper;
  vec2 towardButton = button.xy+button.zw*0.5-p;
  float distanceToButton = length(towardButton);
  vec2 ray = towardButton/max(distanceToButton,1.0);

  // A 19 px downward pull at the amount becomes an inward, predominantly
  // horizontal displacement at the bottom corners. Red travels furthest.
  float aberration = 2.3 + 10.4*exp(-max(0.0,distanceToButton-210.0)/113.0);
  vec3 outgoing = paper;
  if (t < 1.02) {
    float reverseTime = 0.554 + distanceToButton*0.00039;
    float kick = 1.0 - 2.25*smoothstep(reverseTime-0.105,reverseTime+0.105,t);
    float pull = smoothstep(0.151,0.585,t) * kick;
    float travel = mix(25.4,16.2,smoothstep(135.0,655.0,distanceToButton));
    float oldExposure = mix(1.0,smoothstep(45.0,186.0,front),smoothstep(0.59,0.69,t));
    float aheadBlur = (1.0-smoothstep(55.0,176.0,front))*smoothstep(0.60,0.69,t);
    vec2 source = p-ray*pull*travel;
    float streak = abs(pull)*(0.20 + 0.035*aberration) + aheadBlur*3.3;
    // As the impulse rebounds, red reverses ahead of blue. The tips of
    // the amount briefly separate farther here than at maximum compression.
    float rebound = (1.8+0.76*aberration)*bell((t-reverseTime-0.038)/0.053);
    float footprint = 1.0 + 2.2*aheadBlur;
    vec3 old = spectralInk(beforeFace,source,ray,pull*aberration-rebound,streak,footprint,false);
    float compression = 0.08*smoothstep(0.15,0.24,t)*(1.0-smoothstep(0.64,0.73,t));
    outgoing += (old-paper)*oldExposure*(1.0+compression);
  }

  // The return starts behind the wave at the rent line, then the account and
  // amount, then the name and finally the badge. The chromatic displacement
  // now has the opposite sign and decays continuously back to the resting face.
  if (t < 0.77) return outgoing;
  float delay = (distanceToButton-215.0)*0.00028;
  float badge = 1.0-smoothstep(129.0,151.0,p.y);
  delay += 0.073*(1.0-smoothstep(0.10,0.27,uv.x));
  delay += 0.028*(1.0-smoothstep(0.24,0.30,uv.y))*(1.0-badge);
  delay -= 0.022*smoothstep(0.61,0.77,uv.y);
  float amountBand = smoothstep(0.21,0.27,uv.y)*(1.0-smoothstep(0.36,0.41,uv.y));
  delay += amountBand*(0.035*smoothstep(0.54,0.69,uv.x)
                     - 0.015*(1.0-smoothstep(0.04,0.14,abs(uv.x-0.5))));
  float outerColumn = smoothstep(0.21,0.41,abs(uv.x-0.5))*smoothstep(0.33,0.42,uv.y);
  delay += 0.020*outerColumn;
  float age = t - (0.975+delay);
  float relaxation = exp(-7.5*max(age,0.0));
  float side = 1.0-smoothstep(0.10,0.24,uv.x);
  float focus = smoothstep(0.15+0.06*side,0.45+0.085*side,age);
  relaxation *= mix(1.0-0.84*focus,1.0,badge);
  float envelope = 1.0-smoothstep(1.41+delay+badge*0.10,1.51+delay+badge*0.21,t);
  vec2 releaseRay = ray * vec2(1.0+0.65*amountBand,1.0);
  float displacement = 18.0 * relaxation * envelope;
  float fringe = mix(relaxation,exp(-6.1*max(age,0.0)),0.53*outerColumn*smoothstep(1.15,1.34,t));
  float split = (6.9+aberration*0.90)*fringe*envelope;
  // On the return the receipt rows emerge as horizontal streaks. Their ends
  // keep a fine coloured edge briefly after the centre of the word is sharp.
  vec2 inkRay = mix(releaseRay,vec2(sign(releaseRay.x),releaseRay.y*0.55),
                    outerColumn*(1.0-smoothstep(1.12,1.28,t)));
  float streak = mix(4.6+0.28*aberration,15.0,badge)*relaxation*envelope;
  float footprint = 1.0+mix(4.2,16.8,badge)*relaxation*envelope;
  float farInk = smoothstep(278.0,425.0,distanceToButton)*(1.0-badge);
  float exposure = smoothstep(mix(-0.10,-0.07,farInk),mix(0.20,0.335,farInk),age);
  vec3 receipt = spectralInk(afterFace,p+releaseRay*displacement,inkRay,-split,streak,footprint,true);
  vec3 ink = outgoing + (receipt-paper)*exposure;

  // Before the strokes resolve, the same glyphs are already transmitting a
  // broad, spectrally separated image. Reveal their low frequencies first.
  float ghostStart = 0.80 + 1.38*delay;
  float ghost = smoothstep(ghostStart,ghostStart+0.16,t) *
                (1.0-smoothstep(-105.0,-8.0,front))*(1.0-exposure);
  ghost *= mix(1.0+0.52*(1.0-smoothstep(0.085,0.245,age)),0.12,badge);
  if (ghost > 0.001) {
    float diffuse = exp(-3.0*max(age,0.0));
    vec3 cloud = spectralInk(afterFace,p+releaseRay*(24.0*diffuse),
                             releaseRay,-20.0*diffuse,8.0*diffuse,28.0*diffuse,true);
    ink += (cloud-paper)*ghost;
  }
  float early = 1.0-smoothstep(1.08,1.24,t);
  float colorRetention = 1.0 - early*(0.18+0.44*outerColumn)*(1.0-badge);
  return mix(vec3(dot(ink,vec3(0.213,0.715,0.072))),ink,colorRetention);
}
`;
