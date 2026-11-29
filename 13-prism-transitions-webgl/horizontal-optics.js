// Both waves move through the card's own pixel coordinates. The report is lit
// from its upper left; the transfer notice emits from the currency badge.
export const horizontalOptics = `
const vec3 hSurface = vec3(30.0/255.0);

float hRadius(bool notice,float age) {
  if (notice) {
    float a = max(age-0.40,0.0);
    return 5.2 + a*(820.4+a*(-363.3+97.1*a));
  }
  return 18.7 + age*(1179.2+age*(-612.7+214.45*age));
}

// The old face stretches away from the emitter. In the wake the accent lands
// first, the diffuse image of the new words follows, and their ink settles last.
vec3 hSample(sampler2D face,vec2 p,vec2 ray,float sigma,float along) {
  float frameDistance = -box(p-size*0.5,size*0.5,radius);
  float footprint = max(1.0,2.9*sigma*density);
  float lod = log2(footprint);
  vec2 spread = ray*along/size;
  vec3 texel = textureLod(face,p/size,lod).rgb*0.5;
  texel += (textureLod(face,p/size-spread,lod).rgb+
            textureLod(face,p/size+spread,lod).rgb)*0.25;
  return mix(hSurface,texel,smoothstep(1.5+sigma,4.5+2.8*sigma,frameDistance));
}

// Blur taps for lettering must not pull pixels from the independently animated
// badge into the first word.
vec3 hWords(sampler2D face,vec2 point,vec2 ray,float sigma,float smear,bool notice) {
  vec3 texel = hSample(face,point,ray,sigma,smear);
  float separation = max(2.0,sigma+smear);
  return notice ? mix(hSurface,texel,smoothstep(130.0+separation,137.0+separation,point.x)) : texel;
}

vec3 hBadge(vec2 p,float clock) {
  vec2 center = vec2(80.5,81.0);
  float squeeze = smoothstep(0.0,0.23,clock)*(1.0-smoothstep(0.72,0.91,clock));
  float erase = smoothstep(0.58,0.83,clock);
  vec3 old = hSample(beforeFace,center+(p-center)/(1.0-0.10*squeeze),
                     vec2(1.0,0.0),4.1*smoothstep(0.59,0.72,clock),1.2*erase);
  vec3 done = hSample(afterFace,p,vec2(1.0,0.0),3.0*(1.0-smoothstep(0.76,0.87,clock)),0.0);
  vec2 check = p - center;
  float stroke = smoothstep(0.816,1.018,clock);
  float missing = smoothstep(-0.12,0.12,check.x/18.0-mix(-1.1,1.1,stroke));
  missing *= 1.0-smoothstep(21.0,32.0,length(check));
  done = mix(done,vec3(59.0/255.0),missing);
  return mix(old,done,erase);
}

vec3 hInk(vec2 p,vec2 ray,float travel,float d,bool notice) {
  float age = t;
  float press = notice ? smoothstep(0.0,0.41,age)*(1.0-smoothstep(0.44,0.68,age)) : 0.0;
  float on = notice ? smoothstep(0.483,0.59,age) : smoothstep(0.0,0.065,age);
  float frontBlur = bell((d+6.0)/(notice ? 48.0 : 46.0))*on;
  vec2 distortion = ray*frontBlur*(notice ? 12.0 : 16.0);
  vec2 oldPoint = p-distortion+vec2(13.0*press,0.0);
  vec3 old = hWords(beforeFace,oldPoint,ray,frontBlur*(notice ? 7.0 : 8.0),frontBlur*9.0,notice);
  float oldInk = mix(1.0,smoothstep(-19.0,68.0,d),on);
  old = mix(hSurface,old,oldInk);
  float entered = (1.0-smoothstep(-22.0,28.0,d))*on;
  if (notice && p.x < 137.0) {
    return hBadge(p,age);
  }
  if (entered < 0.001) return old;

  // The right-hand side clears progressively more slowly. These curves give
  // the time at which strokes regain half of their resting edge contrast.
  float halfFocus = notice ? 0.6801 + p.x*(0.000960+0.000001837*p.x)
                           : 0.1727 + travel*(0.000743+0.000001051*travel);
  halfFocus -= notice ? mix(0.055,0.031,smoothstep(320.0,485.0,p.x))
                      : mix(0.058,0.091,smoothstep(125.0,440.0,travel));
  // Match the edge contrast of the Chinese lettering at its final typeset size.
  // The small address stays close to the wave while the larger report title
  // takes a few more frames to resolve as the silver front travels right.
  if (notice) {
    float title = (1.0-smoothstep(75.0,94.0,p.y))*smoothstep(85.0,202.0,p.x);
    halfFocus -= 0.026*title*(1.0-smoothstep(388.0,556.0,p.x));
  } else {
    float row = smoothstep(102.0,125.0,p.y)*(1.0-0.56*smoothstep(164.0,222.0,p.y));
    halfFocus += 0.052*row*smoothstep(80.0,242.0,p.x);
  }
  float elapsed = age-halfFocus;
  float rate = notice ? mix(9.1,5.6,smoothstep(180.0,625.0,p.x))
                      : mix(15.0,8.2,smoothstep(150.0,575.0,travel));
  float relax = min(4.5,exp(-rate*elapsed));
  float sigma = (notice ? 1.10 : 1.15)*relax;
  vec2 q = p - ray*min(notice ? 25.0 : 22.0,(notice ? 7.2 : 3.8)*relax);
  vec3 focused = hWords(afterFace,q,ray,sigma*(notice ? 0.62 : 0.95),sigma*(notice ? 1.32 : 0.78),notice);
  float opacity = notice ? 1.0-0.34*min(2.0,exp(-7.3*elapsed)) : 1.0-0.15*min(3.0,exp(-9.0*elapsed));
  float condensation = 1.0-smoothstep(notice ? -0.16 : -0.13,notice ? -0.035 : -0.042,elapsed);
  vec3 ink = mix(hSurface,focused,opacity);
  if (condensation > 0.001) {
    vec3 cloud = hWords(afterFace,p-ray*(notice ? 18.0 : 15.0),ray,
                         notice ? 11.5 : 9.5,notice ? 13.0 : 8.0,notice);
    ink = mix(ink,cloud,condensation);
  }
  return mix(old,ink,entered);
}

vec3 hLight(vec2 p,float outer,float d,float travel, bool notice) {
  float age = notice ? max(t-0.40,0.0) : t;
  float amplitude = smoothstep(notice ? 0.055 : 0.015,notice ? 0.38 : 0.23,age);
  float y = uv.y;
  // The silvery core lies between a narrow incident band and a broader wake.
  // The dark-blue trailing film is particularly visible in the USDC notice.
  vec3 field;
  if (notice) {
    field = vec3(0.219,0.237,0.250)*bell(d/(d > 0.0 ? 34.0 : 61.0));
    field += vec3(0.036,0.132,0.176)*bell((d-42.7)/33.0);
    field += vec3(-0.022,0.0,0.073)*bell((d+83.4)/71.0);
  } else {
    float crest = d-9.45;
    field = vec3(0.179,0.179,0.181)*bell(crest/(crest > 0.0 ? 34.3 : 43.9));
    field += vec3(0.055,0.055,0.059)*bell((d+61.6)/62.1);
  }
  float edge = max(-outer,0.0);
  float entered = 1.0-smoothstep(-57.0,38.0,d);
  // Once reached, each segment of the perimeter lights and releases at its
  // own time. The upper and lower bands have different colour and thickness.
  float localStamp = notice ? 0.40 + max(p.x-77.0,0.0)*(0.00118+0.00000102*p.x)
                            : max(travel-20.0,0.0)*(0.00074+0.00000068*travel);
  float since = t - localStamp;
  float rimTime = smoothstep(-0.025,0.17,since)*(1.0-smoothstep(notice ? 0.37 : 0.26,notice ? 1.55 : 0.92,since));
  float cap = smoothstep(size.x-128.0,size.x-9.0,p.x);
  float leftCap = 1.0-smoothstep(25.0,162.0,p.x);
  float depth = notice ? mix(26.0+7.0*cos(p.x*0.023+age*3.4),64.0,leftCap)
                       : mix(16.0,29.0,cap);
  if (notice) depth = mix(depth,25.0+14.0*sin(uv.y*6.0+age*4.1),cap);
  float angle = atan(p.y-size.y*0.5,p.x-size.x*0.5);
  float lobe = notice ? 0.77+0.23*cos(0.024*p.x+age*5.1+sin(3.0*angle))
                      : 0.58+0.42*cos(0.014*p.x+0.015*p.y-age*0.94);
  float skirt = exp(-pow(edge/depth,1.32));
  vec3 rim;
  if (notice) {
    float side = smoothstep(0.2,0.8,y);
    vec3 top = mix(vec3(-0.065,0.27,0.32),vec3(-0.005,0.15,0.44),0.5+0.5*sin(age*3.4-0.019*p.x));
    vec3 bottom = mix(vec3(0.13,0.21,0.32),vec3(0.03,0.29,0.49),0.5+0.5*cos(age*2.2-0.013*p.x));
    rim = mix(top,bottom,side);
    rim *= 1.16;
    rim += vec3(0.22,0.16,0.19)*bell((y-0.59)/0.28)*leftCap*(1.0-smoothstep(0.71,1.58,age));
    rim += vec3(0.06,0.10,0.14)*cap*bell((p.y-18.0)/22.0);
  } else rim = vec3(0.235,0.235,0.247);
  field = field*(1.0-0.38*skirt*rimTime) + rim*rimTime*lobe*skirt*entered;
  field += (notice ? vec3(0.22,0.28,0.37) : vec3(0.20))*exp(-abs(outer+1.0)/1.3)*rimTime*entered;
  float release = 1.0-smoothstep(notice ? 2.14 : 1.35,notice ? 2.47 : 1.63,t);
  return field*amplitude*release;
}

vec3 renderHorizontal(vec2 p,float outer) {
  bool notice = kind == 2;
  vec2 origin = notice ? vec2(80.5,62.0) : vec2(0.0,-3.0);
  vec2 relative = p-origin;
  float travel = length(relative);
  vec2 ray = relative/max(travel,1.0);
  float d = travel-hRadius(notice,t);
  vec3 ink = hInk(p,ray,travel,d,notice);
  vec3 light = hLight(p,outer,d,travel,notice);
  float restOutline = 1.0-smoothstep(0.5,notice ? 2.6 : 1.8,-outer);
  ink = mix(ink,vec3(0.206),restOutline);
  vec3 color = ink+light*clamp((1.0-ink)/(1.0-hSurface),0.0,1.0);
  float age = t-(notice ? 0.40 : 0.0);
  vec2 sparkOrigin = notice ? vec2(80.5,81.0) : vec2(0.0,0.0);
  float particleD = length(p-sparkOrigin)-(notice ? 43.0 : 51.0)-age*(notice ? 330.0 : 465.0);
  vec2 cell = floor(p/8.0);
  float seed = hash(cell);
  vec2 speck = (fract(p/8.0)-vec2(hash(cell+8.2),hash(cell+12.2)))*8.0;
  float flash = (1.0-smoothstep(0.1,1.8,length(speck)))*step(mix(notice ? 0.66 : 0.78,0.94,smoothstep(0.07,0.35,age)),seed);
  float particleBand = bell(particleD/mix(5.5,23.0,smoothstep(0.02,0.40,age)));
  color += vec3(flash*particleBand)*smoothstep(0.002,0.047,age)*exp(-2.3*age)*0.72;
  return color;
}
`;
