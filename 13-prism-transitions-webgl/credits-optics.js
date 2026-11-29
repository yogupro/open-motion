// Green glass on the recharge card. Coordinates are native pixels from the
// frontal shot. The front and the typography use the same signed travel distance.
export const creditsOptics = `
float creditFront(vec2 p, float frame) {
  // Fit to the freely moving arc, before the lower lip is occluded by the button.
  // The centre sits just left of the midline. The expanding arc gradually flattens.
  float u = clamp((frame-120.0)/20.0,-0.78,1.20);
  vec2 center = vec2(306.4,55.2);
  vec2 delta = (p-center)*vec2(1.0,0.866+0.061*u);
  float r = 259.2+u*(280.2+u*(-59.4+u*28.1));
  r += max(frame-144.0,0.0)*13.0;
  return length(delta)-r;
}

vec3 creditBand(vec2 p, float d, float frame) {
  // A soft silver-green ridge separates the olive leading lip and teal wake.
  // Distances are normal to the ellipse, so the steep shoulders stay thick.
  vec3 radiance = vec3(49.0,35.0,65.0)*bell(d/24.0)
    + vec3(36.0,75.0,5.0)*bell((d-22.0)/32.0)
    + vec3(25.0,30.0,16.0)*bell((d+25.0)/37.0)
    + vec3(-11.0,16.5,8.0)*bell((d+60.0)/50.0);
  float flank = abs(normalize(p-vec2(306.4,55.2)+vec2(0.001)).x);
  float power = smoothstep(107.0,119.0,frame)*mix(0.86,1.13,flank*flank);
  return radiance*(power * mix(0.91,1.11,smoothstep(120.0,141.0,frame))/255.0);
}

// Reflected colour three pixels inside the stationary lip and the optical
// half-depth at 15-degree intervals, clockwise from the right midpoint.
const vec4 creditBevel[24] = vec4[24](
  vec4(10,79,26,6), vec4(-11,97,51,16), vec4(31,108,46,19), vec4(74,96,65,23),
  vec4(67,117,47,14), vec4(60,115,46,22), vec4(26,100,31,14), vec4(-10,87,18,15),
  vec4(17,106,42,23), vec4(63,125,73,21), vec4(19,117,57,21), vec4(22,114,59,46),
  vec4(28,109,58,42), vec4(26,103,52,21), vec4(26,95,45,18), vec4(31,107,31,28),
  vec4(17,99,23,10), vec4(4,46,7,8), vec4(7,43,5,11), vec4(16,61,1,20),
  vec4(-2,87,-10,17), vec4(14,70,17,4), vec4(40,113,24,15), vec4(37,100,31,8)
);
vec3 creditReflection(vec2 p, float d, float outer, float frame) {
  float depth = max(-outer,0.0);
  if (depth > 140.0 || d > 0.0) return vec3(0.0);
  vec2 rel = p-size*0.5;
  float angle = fract(atan(rel.y,rel.x)/(2.0*PI))*24.0;
  int i = int(angle);
  vec4 stop = mix(creditBevel[i],creditBevel[(i+1)%24],smoothstep(0.0,1.0,fract(angle)));
  // The deposit begins locally as the cap clears this particular edge.
  float arrived = 1.0-smoothstep(-115.0,-13.0,d);
  float paneAge = max(-d/13.3,0.0);
  float power = arrived*(1.0-smoothstep(9.0,52.0,paneAge));
  float halfDepth = mix(stop.a,stop.a*0.58,smoothstep(15.0,43.0,paneAge));
  float falloff = exp2(-pow(max(depth-3.0,0.0)/max(halfDepth-3.0,1.0),1.30));
  vec3 color = mix(stop.rgb, vec3(stop.r+3.0,stop.g*0.77,stop.b*0.56),
                   smoothstep(15.0,38.0,paneAge));
  // The top edge has two narrow unlit gaps between its lime highlights.
  float upper = exp(-p.y/28.0);
  float gaps = 0.89*bell((p.x-205.0)/50.0) + 0.74*bell((p.x-525.0)/39.0);
  return color*falloff*power*(1.0-upper*gaps)/255.0;
}

// Similar to a defocused lens, each glyph first stretches along the radius.
// The coarse samples carry its low frequencies before the fine strokes resolve.
vec3 creditText(sampler2D face, vec2 p, vec2 dir, float trace) {
  float blur = trace*trace;
  float settling = 0.31*smoothstep(114.0,130.0,t*60.0)*(1.0-smoothstep(148.0,193.0,t*60.0));
  float footprint = 1.0+15.0*blur+settling;
  float lod = log2(max(1.0,footprint*density));
  // Average across both axes. Extending the ray horizontally off-axis
  // softens both ends of a line while its centre begins to resolve.
  vec2 along = vec2(dir.x*1.60,dir.y*0.45)*13.0*blur;
  vec2 lateral = vec2(-dir.y,dir.x)*3.0*blur;
  vec3 ink = textureLod(face,p/size,lod).rgb*0.24;
  for (int j=-1; j<=1; j+=2) {
    float signTap=float(j);
    ink += textureLod(face,(p+signTap*along)/size,lod).rgb*0.185;
    ink += textureLod(face,(p+signTap*(2.0*along+lateral))/size,lod).rgb*0.105;
    ink += textureLod(face,(p+signTap*(3.0*along-lateral))/size,lod).rgb*0.040;
    ink += textureLod(face,(p+signTap*lateral)/size,lod).rgb*0.050;
  }
  float safe = min(-box(p-size*0.5,size*0.5,radius), button.y-p.y);
  float beyondBadge = smoothstep(41.0,47.0,length(p-vec2(312.0,88.5)));
  return mix(vec3(30.0/255.0),ink,smoothstep(2.0,5.0+blur*27.0,safe)*beyondBadge);
}
vec3 creditContent(vec2 p, float d, float frame) {
  vec3 paper = vec3(30.0/255.0);
  if (p.y > button.y-2.0) return paper;
  vec2 origin = vec2(312.0,88.5);
  float charge = smoothstep(90.0,105.0,frame)*(1.0-smoothstep(106.0,119.0,frame));
  vec2 rel = p-origin;
  vec2 ray = rel/max(length(rel),1.0);
  // All three checks release their initial contraction together. The outward
  // kick reaches the upper row first, before the luminous crest gets there.
  float travel = mix(13.6,9.5,smoothstep(130.0,445.0,length(rel)));
  float head = smoothstep(131.0,148.0,p.y)*(1.0-smoothstep(195.0,212.0,p.y));
  float column = abs(rel.x)/200.0;
  float trace = smoothstep(-178.0-32.0*min(column,1.0),-34.0,d)
               *(1.0-smoothstep(3.0,84.0,d));
  trace *= smoothstep(103.0,113.0,frame);
  trace *= mix(1.0,smoothstep(105.0,113.0,frame),head);
  float outward = (1.0-smoothstep(11.0,140.0,d))*smoothstep(-181.0,-41.0,d);
  float shift = -travel*charge + (16.5*outward+2.0*bell((d+110.0)/68.0))*smoothstep(105.0,115.0,frame);
  float headImpulse = -11.0*smoothstep(90.0,105.0,frame)+23.0*smoothstep(107.0,115.0,frame);
  shift = mix(shift,headImpulse,head*(1.0-smoothstep(113.0,119.0,frame)));
  vec2 q = p-ray*shift;
  float reveal = 1.0-smoothstep(-46.0,0.0,d);
  // Both inscriptions briefly share the same moving title line before the cap
  // submerges them. The list below continues to change at the travelling front.
  reveal = max(reveal,head*smoothstep(106.0,113.5,frame));
  vec3 ink;
  if (reveal <= 0.0) ink=creditText(beforeFace,q,ray,trace);
  else if (reveal >= 1.0) ink=creditText(afterFace,q,ray,trace);
  else ink=mix(creditText(beforeFace,q,ray,trace),creditText(afterFace,q,ray,trace),reveal);
  float returning = (1.0-smoothstep(-74.0,-5.0,d))*smoothstep(-265.0,-55.0,d);
  float submerged = trace*0.68*bell((d+17.0)/54.0) + 0.50*returning;
  ink = mix(ink,paper,submerged);

  float badgeZone = 1.0-smoothstep(49.0,58.0,length(rel));
  if (badgeZone > 0.0) {
    // The badge holds its position as the title compresses. It lifts seven
    // pixels on success, settles with a three-pixel rebound and writes the tick.
    float lift = -7.3*smoothstep(111.0,120.0,frame)*(1.0-smoothstep(126.0,133.0,frame))
               + 3.0*smoothstep(129.0,134.0,frame)*(1.0-smoothstep(138.0,145.0,frame));
    float badgeScale = 1.0-0.09*smoothstep(109.0,116.0,frame)*(1.0-smoothstep(120.0,132.0,frame));
    vec2 pos = origin+(p-origin-vec2(0.0,lift))/badgeScale;
    float grow = clamp((frame-112.0)/11.0,0.0,1.0);
    float amount = 1.0-pow(1.0-grow,1.65);
    float spread = 3.5*bell((frame-119.0)/6.0);
    float lod = log2(max(1.0,spread*density));
    vec3 base=textureLod(beforeFace,pos/size,lod).rgb;
    float coin = (1.0-smoothstep(20.0,28.0,length(pos-origin)))*smoothstep(112.0,113.2,frame);
    base=mix(base,vec3(44.0/255.0),coin);
    vec3 next=textureLod(afterFace,pos/size,lod).rgb;
    float written = clamp((frame-126.0)/10.0,0.0,1.0);
    float tip = mix(-12.7,13.2,1.0-pow(1.0-written,1.35));
    float blank = smoothstep(tip-1.4,tip+1.4,pos.x-origin.x)
                * (1.0-smoothstep(12.0,20.0,length(pos-origin)));
    next -= blank*next.b*(1.0-vec3(0.212,0.714,0.0));
    float diskMask = 1.0-smoothstep(40.0,44.0,length(pos-origin));
    ink = mix(ink,mix(base,next,amount),badgeZone*diskMask);
  }
  return ink;
}

vec3 creditPill(vec2 p, float frame, float contraction) {
  vec2 center = button.xy+button.zw*0.5;
  vec2 q = center+(p-center)/(1.0-contraction);
  bool buying = t < 0.62;
  float outgoing = buying ? 1.0-smoothstep(19.0,26.5,frame)
                          : 1.0-smoothstep(111.0,119.0,frame);
  float incoming = buying ? smoothstep(27.5,36.5,frame) : smoothstep(121.0,127.0,frame);
  float fill = 246.0-20.0*smoothstep(0.0,8.0,frame)-40.0*smoothstep(17.0,27.0,frame)
               +16.0*smoothstep(47.0,55.0,frame)+44.0*smoothstep(111.0,120.0,frame);
  float blurBefore = 5.0*(1.0-outgoing);
  float blurAfter = (buying?8.0:6.0)*(1.0-incoming);
  float oldInk=1.0-textureLod(beforeFace,q/size,log2(max(1.0,blurBefore*density))).r/(buying?246.0/255.0:203.0/255.0);
  float newInk=1.0-textureLod(afterFace,q/size,log2(max(1.0,blurAfter*density))).r/(buying?203.0/255.0:246.0/255.0);
  float glyphZone=(1.0-smoothstep(115.0,155.0,abs(q.x-center.x)))
                 *(1.0-smoothstep(19.0,34.0,abs(q.y-center.y)));
  return vec3(fill/255.0)*(1.0-clamp(max(oldInk*outgoing,newInk*incoming)*glyphZone,0.0,1.0));
}

vec3 renderCredits(vec2 p, float outer) {
  float f=t*60.0;
  float d=creditFront(p,f);
  vec3 face = t < 0.62 ? textureLod(beforeFace,uv,0.0).rgb : creditContent(p,d,f);
  float contraction=0.025*smoothstep(10.0,17.0,f)*(1.0-smoothstep(17.0,24.0,f));
  vec2 center=button.xy+button.zw*0.5;
  vec2 halfSize=button.zw*0.5*(1.0-contraction);
  float pill=box(p-center,halfSize,halfSize.y);
  // Removing the original printed pill also removes its ghost during the press.
  if (p.y>button.y-2.0) face=vec3(30.0/255.0);
  float outline=1.0-smoothstep(0.25,1.55,abs(outer));
  if (t>=0.62 || p.y>button.y-2.0) face=mix(face,vec3(0.212),outline);
  vec3 light=creditBand(p,d,f)+creditReflection(p,d,outer,f);
  vec3 color=face+light*clamp((1.0-face)/0.882,0.0,1.0);
  vec2 cell=floor(p/12.0);
  vec2 fleck=(fract(p/12.0)-vec2(hash(cell+3.2),hash(cell+9.4)))*12.0;
  float dust=step(0.89,hash(cell))*(1.0-smoothstep(0.1,1.35,length(fleck)));
  float dustFront=bell((d+45.0)/49.0);
  float wakeDust=0.24*step(0.96,hash(cell))*smoothstep(60.0,170.0,-d)*(1.0-smoothstep(135.0,174.0,f));
  color+=vec3(dust*(dustFront+wakeDust)*smoothstep(101.0,109.0,f)*0.64);
  float coverage=1.0-smoothstep(-fwidth(pill)*0.5,fwidth(pill)*0.5,pill);
  if (coverage>0.0) color=mix(color,creditPill(p,f,contraction),coverage);
  return color;
}
`;
