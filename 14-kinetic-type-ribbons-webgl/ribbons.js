// 3D ribbon geometry, verbatim Roosevelt "Man in the Arena" text stream,
// cyclic iridescent spectral palette, and deterministic per-character decoding.

export const VIRTUAL_W = 1080;
export const VIRTUAL_H = 1350;
export const CAMERA_CX = 540;
export const CAMERA_CY = 664;
export const CAMERA_D = 1550;
export const SCROLL_SPEED = 55; // virtual px/sec left-to-right

// Chinese poem text flowing across all 46 3D ribbons with balanced clause pauses.
export const QUOTE_TEXT =
  '二十岁的狂，敢与岁月争锋芒；   ' +
  '三十岁的慌，怕梦未圆鬓先霜；   ' +
  '四十岁的投降，知世事本有平常。   ';

// Rich 16-stop cyclic iridescent spectral palette (period 1.0) calibrated directly to the
// deep jewel-like tangerine, electric cobalt, crimson-coral, cerulean-cyan, and seafoam tones
// of the reference video (with tight pearl/lavender transitions instead of washed-out white).
export const PALETTE_16 = [
  [1.000, 0.235, 0.205], // 0.0000 deep crimson-coral red
  [0.985, 0.620, 0.420], // 0.0625 warm salmon-peach
  [0.415, 0.905, 0.665], // 0.1250 crisp seafoam-mint green
  [0.195, 0.785, 0.920], // 0.1875 turquoise aqua
  [0.155, 0.610, 1.000], // 0.2500 vivid cerulean cyan
  [0.365, 0.720, 0.985], // 0.3125 crisp ice-sky blue
  [0.905, 0.855, 0.805], // 0.3750 subtle silver-pearl white
  [1.000, 0.475, 0.135], // 0.4375 deep glowing tangerine orange
  [0.975, 0.515, 0.355], // 0.5000 warm burnt amber-coral
  [0.640, 0.575, 0.990], // 0.5625 electric periwinkle lavender
  [0.215, 0.425, 1.000], // 0.6250 vivid electric cobalt
  [0.145, 0.385, 1.000], // 0.6875 deep ultramarine blue
  [0.215, 0.460, 1.000], // 0.7500 sapphire cobalt
  [0.365, 0.535, 0.965], // 0.8125 cool indigo-blue
  [0.775, 0.575, 0.960], // 0.8750 orchid violet
  [0.985, 0.385, 0.475], // 0.9375 vivid rose-crimson
];

// Compact 46-ribbon 3D composition data extracted from the reference video.
// Each ribbon defines:
//   xl: left start x in virtual 1080px coordinates
//   y:  9 smooth screen-y knots across u in [0, 1]
//   s:  9 smooth perspective depth-scale knots across u in [0, 1]
//   l:  9 smooth depth-luminance knots across u in [0, 1]
//   p0: spectral palette start phase
//   f:  spectral palette frequency span across the ribbon
//   braid: optional +1 / -1 for the R11/R12 3D double-helix weave on the right
const RAW_RIBBONS = [
  { xl: 893, y: [22.7, 25.2, 29.4, 33.1, 35.0, 35.6, 35.5, 34.8, 34.3], s: [0.72, 0.77, 0.78, 0.84, 0.93, 0.95, 0.92, 0.93, 1.00], l: [0.64, 0.66, 0.65, 0.70, 0.81, 0.86, 0.80, 0.85, 0.98], p0: 0.480, f: 0.85 },
  { xl: 892, y: [51.2, 53.6, 57.9, 61.5, 63.4, 64.1, 64.0, 63.2, 62.7], s: [0.75, 0.80, 0.81, 0.88, 0.99, 1.01, 0.97, 1.03, 1.11], l: [0.66, 0.68, 0.67, 0.71, 0.86, 0.89, 0.82, 0.89, 0.99], p0: 0.510, f: 0.85 },
  { xl: 891, y: [79.6, 82.1, 86.5, 90.2, 92.0, 92.7, 92.6, 92.1, 91.9], s: [0.71, 0.77, 0.78, 0.85, 0.96, 0.98, 0.97, 1.02, 1.04], l: [0.64, 0.66, 0.64, 0.71, 0.89, 0.90, 0.87, 0.96, 1.00], p0: 0.530, f: 0.85 },
  { xl: 892, y: [108.5, 111.0, 115.3, 118.9, 120.9, 121.7, 121.6, 120.7, 120.3], s: [0.72, 0.76, 0.75, 0.84, 0.93, 0.93, 0.95, 1.03, 1.08], l: [0.58, 0.60, 0.59, 0.65, 0.75, 0.73, 0.75, 0.83, 0.85], p0: 0.560, f: 0.85 },
  { xl: 892, y: [137.2, 139.7, 144.0, 147.7, 149.5, 150.4, 150.1, 149.4, 149.0], s: [0.76, 0.80, 0.79, 0.88, 0.97, 0.97, 0.97, 1.02, 1.06], l: [0.66, 0.68, 0.68, 0.76, 0.85, 0.80, 0.82, 0.93, 1.00], p0: 0.590, f: 0.85 },
  { xl: 668, y: [179.1, 169.5, 158.2, 153.3, 159.6, 173.8, 180.1, 179.3, 178.0], s: [0.68, 0.80, 0.82, 0.86, 0.78, 0.58, 0.65, 0.80, 1.01], l: [0.60, 0.68, 0.66, 0.71, 0.67, 0.37, 0.55, 0.75, 0.98], p0: 0.620, f: 0.85 },
  { xl: 664, y: [199.4, 189.9, 178.2, 172.6, 178.6, 192.7, 203.4, 208.8, 208.7], s: [0.74, 0.82, 0.80, 0.86, 0.74, 0.64, 0.90, 1.11, 1.18], l: [0.58, 0.62, 0.55, 0.70, 0.55, 0.42, 0.71, 1.03, 1.12], p0: 0.660, f: 0.85 },
  { xl: 882, y: [235.2, 237.8, 240.5, 242.6, 244.0, 244.8, 244.8, 244.2, 243.7], s: [0.60, 0.63, 0.63, 0.68, 0.75, 0.82, 0.86, 0.90, 0.94], l: [0.46, 0.46, 0.45, 0.49, 0.58, 0.67, 0.75, 0.83, 0.89], p0: 0.680, f: 0.85 },
  { xl: 789, y: [241.0, 247.3, 257.5, 266.7, 271.6, 272.2, 271.8, 270.7, 270.4], s: [0.66, 0.70, 0.69, 0.74, 0.77, 0.97, 1.06, 1.12, 1.11], l: [0.48, 0.48, 0.46, 0.53, 0.57, 0.78, 0.92, 1.02, 0.99], p0: 0.700, f: 0.85 },
  { xl: 506, y: [296.9, 284.7, 267.9, 261.3, 272.4, 291.5, 299.7, 299.0, 297.4], s: [0.69, 0.81, 0.90, 0.91, 0.63, 0.79, 1.03, 1.12, 1.13], l: [0.68, 0.74, 0.75, 0.76, 0.45, 0.64, 0.97, 1.10, 1.07], p0: 0.740, f: 0.85 },
  { xl: 466, y: [342.0, 329.0, 315.5, 308.5, 311.0, 318.5, 323.0, 322.5, 322.0], s: [0.63, 0.76, 0.85, 0.91, 0.81, 0.73, 0.88, 1.13, 1.19], l: [0.58, 0.68, 0.70, 0.72, 0.59, 0.51, 0.69, 1.07, 1.14], p0: 0.760, f: 0.88, braid: 1 },
  { xl: 544, y: [361.0, 355.5, 344.0, 333.0, 328.5, 332.5, 339.8, 341.0, 341.0], s: [0.66, 0.78, 0.92, 0.89, 0.87, 0.99, 1.13, 1.19, 1.19], l: [0.64, 0.74, 0.80, 0.69, 0.66, 0.81, 1.03, 1.14, 1.14], p0: 0.780, f: 0.88, braid: -1 },
  { xl: 539, y: [380.5, 375.8, 364.7, 353.2, 347.0, 352.0, 359.6, 364.8, 366.3], s: [0.74, 0.82, 0.90, 0.85, 0.91, 0.81, 0.83, 1.04, 1.18], l: [0.74, 0.82, 0.81, 0.62, 0.55, 0.42, 0.66, 0.96, 1.13], p0: 0.795, f: 0.90 },
  { xl: 381, y: [399.7, 398.7, 398.8, 389.8, 374.4, 366.9, 374.9, 388.5, 393.3], s: [0.68, 0.84, 0.97, 0.98, 1.16, 1.15, 0.99, 0.99, 1.14], l: [0.72, 0.88, 0.94, 0.76, 0.94, 1.01, 0.87, 0.92, 1.12], p0: 0.825, f: 0.87 },
  { xl: 417, y: [426.1, 425.7, 418.7, 408.1, 397.6, 398.1, 412.3, 420.4, 420.4], s: [0.65, 0.86, 1.01, 1.06, 1.16, 1.02, 0.86, 1.12, 1.18], l: [0.66, 0.80, 0.79, 0.73, 0.98, 0.90, 0.78, 1.08, 1.14], p0: 0.825, f: 0.92 },
  { xl: 354, y: [455.8, 453.6, 445.1, 433.5, 430.4, 442.3, 450.2, 450.4, 450.2], s: [0.74, 0.90, 0.94, 1.11, 1.08, 0.85, 1.02, 1.15, 1.17], l: [0.78, 0.85, 0.82, 0.81, 0.98, 0.80, 1.01, 1.14, 1.14], p0: 0.850, f: 0.92 },
  { xl: 222, y: [486.4, 486.4, 486.0, 477.3, 466.0, 467.5, 479.7, 482.5, 481.3], s: [0.71, 0.86, 0.89, 1.09, 1.21, 1.06, 0.97, 1.22, 1.27], l: [0.72, 0.80, 0.75, 0.88, 1.05, 0.91, 0.85, 1.14, 1.14], p0: 0.875, f: 0.92 },
  { xl: 198, y: [513.5, 514.5, 514.8, 509.4, 499.0, 496.1, 506.5, 511.2, 510.0], s: [0.73, 0.84, 0.84, 1.06, 1.15, 1.11, 0.89, 1.15, 1.16], l: [0.74, 0.78, 0.74, 0.92, 1.05, 1.02, 0.78, 1.13, 1.14], p0: 0.900, f: 0.92 },
  { xl: 148, y: [530.5, 538.6, 543.9, 543.9, 541.0, 532.5, 529.1, 537.2, 541.9], s: [0.68, 0.72, 0.76, 0.97, 1.10, 1.19, 1.16, 0.95, 1.15], l: [0.68, 0.72, 0.65, 0.90, 1.02, 1.09, 1.02, 0.84, 1.13], p0: 0.930, f: 0.92 },
  { xl: 0,   y: [558.2, 559.3, 568.5, 573.6, 573.4, 568.9, 561.6, 565.4, 570.5], s: [1.02, 0.92, 0.64, 1.04, 1.08, 1.11, 1.24, 0.98, 1.01], l: [0.92, 0.82, 0.56, 1.04, 1.10, 1.09, 1.14, 0.92, 1.00], p0: 0.960, f: 0.92 },
  { xl: 47,  y: [600.4, 603.6, 604.5, 604.0, 600.0, 597.1, 600.9, 603.2, 602.4], s: [0.66, 0.72, 0.89, 1.09, 1.24, 1.15, 0.99, 1.14, 1.09], l: [0.66, 0.76, 0.84, 1.05, 1.14, 1.06, 0.87, 1.14, 1.07], p0: 0.990, f: 0.92 },
  { xl: 0,   y: [629.5, 632.8, 634.5, 634.3, 632.0, 629.3, 631.3, 633.4, 633.2], s: [0.79, 0.80, 0.99, 1.06, 1.19, 1.18, 0.96, 1.10, 1.12], l: [0.88, 0.90, 0.96, 1.00, 1.11, 1.08, 0.86, 1.07, 1.05], p0: 0.015, f: 0.92 },
  { xl: 0,   y: [663.2, 664.0, 663.8, 663.9, 664.2, 664.2, 663.6, 663.7, 663.5], s: [1.00, 0.94, 1.03, 1.05, 0.99, 0.64, 0.66, 0.88, 1.16], l: [0.96, 0.98, 1.01, 1.01, 0.97, 0.44, 0.52, 0.83, 1.12], p0: 0.035, f: 0.96 },
  { xl: 0,   y: [696.7, 695.7, 694.1, 693.7, 693.6, 693.5, 694.0, 694.1, 693.4], s: [1.04, 0.98, 0.85, 1.04, 1.07, 1.16, 1.25, 0.95, 1.08], l: [0.96, 0.94, 0.77, 0.99, 1.01, 1.11, 1.15, 0.82, 1.04], p0: 0.070, f: 0.92 },
  { xl: 0,   y: [730.8, 726.8, 723.3, 723.5, 725.1, 728.3, 727.6, 724.4, 724.2], s: [0.78, 0.86, 1.04, 1.09, 1.16, 1.30, 1.08, 1.06, 1.21], l: [0.88, 0.96, 1.08, 1.11, 1.10, 1.15, 0.97, 1.05, 1.15], p0: 0.085, f: 0.96 },
  { xl: 0,   y: [762.4, 758.6, 752.6, 751.1, 752.4, 757.4, 758.6, 753.5, 752.5], s: [0.94, 0.89, 1.00, 1.18, 1.25, 1.30, 1.18, 1.15, 1.26], l: [0.94, 0.96, 0.95, 1.14, 1.15, 1.15, 1.07, 1.06, 1.15], p0: 0.130, f: 0.92 },
  { xl: 322, y: [784.5, 783.9, 786.9, 791.7, 796.5, 793.7, 787.3, 786.2, 786.3], s: [0.62, 0.85, 1.02, 1.30, 1.32, 1.03, 0.98, 1.12, 1.15], l: [0.62, 0.86, 0.94, 1.14, 1.15, 0.91, 0.91, 1.14, 1.14], p0: 0.150, f: 0.92 },
  { xl: 327, y: [811.5, 810.7, 810.6, 812.6, 819.1, 825.8, 825.2, 817.3, 814.0], s: [0.64, 0.88, 1.01, 1.28, 1.31, 1.33, 1.19, 0.97, 1.06], l: [0.68, 0.96, 1.04, 1.10, 1.15, 1.15, 0.94, 0.85, 0.99], p0: 0.180, f: 0.92 },
  { xl: 327, y: [841.1, 842.4, 848.2, 855.6, 860.8, 853.9, 845.5, 844.9, 846.1], s: [0.64, 0.86, 1.13, 1.28, 1.32, 1.01, 1.19, 1.16, 1.05], l: [0.68, 0.95, 1.05, 1.08, 1.15, 0.87, 1.00, 1.12, 0.92], p0: 0.210, f: 0.92 },
  { xl: 182, y: [887.1, 877.2, 871.0, 871.3, 877.3, 887.6, 894.3, 883.0, 875.4], s: [0.66, 0.80, 1.02, 1.16, 1.32, 1.28, 1.19, 0.96, 0.90], l: [0.68, 0.88, 0.98, 1.02, 1.15, 1.13, 1.06, 0.83, 0.79], p0: 0.240, f: 0.92 },
  { xl: 536, y: [900.9, 905.3, 914.0, 923.4, 928.0, 924.0, 911.6, 905.3, 905.0], s: [0.62, 0.78, 0.86, 1.01, 1.13, 0.96, 0.86, 0.98, 0.92], l: [0.62, 0.78, 0.76, 0.87, 1.02, 0.85, 0.77, 0.88, 0.79], p0: 0.260, f: 0.92 },
  { xl: 206, y: [947.4, 935.5, 929.3, 928.8, 935.9, 951.7, 957.7, 945.2, 936.0], s: [0.74, 0.88, 0.99, 1.15, 1.24, 1.20, 1.20, 0.80, 0.85], l: [0.76, 0.92, 0.95, 1.09, 1.14, 1.05, 1.08, 0.64, 0.68], p0: 0.290, f: 0.92 },
  { xl: 514, y: [950.0, 952.8, 962.0, 974.4, 981.8, 977.7, 970.3, 966.8, 966.1], s: [0.74, 0.84, 0.92, 1.08, 1.16, 0.78, 0.83, 0.87, 0.92], l: [0.76, 0.85, 0.82, 0.96, 0.98, 0.36, 0.61, 0.69, 0.71], p0: 0.310, f: 0.92 },
  { xl: 513, y: [969.3, 972.1, 981.4, 993.8, 1001.2, 996.4, 989.0, 986.8, 986.3], s: [0.68, 0.80, 0.86, 1.03, 1.15, 1.14, 1.21, 1.06, 1.06], l: [0.68, 0.76, 0.70, 0.83, 0.99, 0.94, 1.04, 0.80, 0.79], p0: 0.340, f: 0.92 },
  { xl: 496, y: [996.0, 1002.0, 1011.0, 1019.0, 1020.5, 1015.0, 1008.0, 1005.2, 1004.6], s: [0.62, 0.72, 0.75, 0.84, 0.80, 0.72, 0.83, 1.03, 1.13], l: [0.56, 0.62, 0.60, 0.64, 0.58, 0.50, 0.61, 0.83, 0.97], p0: 0.370, f: 0.90 },
  { xl: 676, y: [1043.9, 1048.1, 1050.8, 1045.3, 1036.3, 1028.1, 1025.2, 1025.3, 1026.1], s: [0.67, 0.76, 0.79, 0.69, 0.58, 0.84, 0.95, 0.94, 1.08], l: [0.66, 0.74, 0.76, 0.55, 0.41, 0.74, 0.80, 0.74, 0.94], p0: 0.440, f: 0.85 },
  { xl: 692, y: [1065.2, 1068.8, 1069.6, 1062.9, 1053.8, 1046.2, 1044.0, 1044.3, 1044.0], s: [0.73, 0.84, 0.86, 0.77, 0.86, 1.22, 1.14, 1.16, 1.28], l: [0.74, 0.80, 0.78, 0.69, 0.74, 1.08, 0.86, 0.86, 1.12], p0: 0.460, f: 0.85 },
  { xl: 582, y: [1072.4, 1082.2, 1091.8, 1091.2, 1083.4, 1072.1, 1065.0, 1063.9, 1064.5], s: [0.66, 0.78, 0.85, 0.81, 0.60, 0.58, 0.87, 1.16, 1.28], l: [0.66, 0.74, 0.75, 0.74, 0.45, 0.30, 0.59, 0.92, 1.12], p0: 0.480, f: 0.85 },
  { xl: 872, y: [1094.0, 1092.5, 1090.5, 1088.8, 1087.6, 1087.0, 1086.6, 1086.7, 1086.9], s: [0.62, 0.66, 0.65, 0.70, 0.78, 0.84, 0.89, 0.95, 1.00], l: [0.50, 0.52, 0.50, 0.53, 0.61, 0.69, 0.75, 0.81, 0.88], p0: 0.510, f: 0.85 },
  { xl: 867, y: [1129.3, 1125.8, 1120.9, 1117.4, 1116.0, 1116.0, 1116.5, 1117.2, 1117.7], s: [0.62, 0.63, 0.59, 0.69, 0.83, 0.86, 0.90, 1.00, 1.03], l: [0.46, 0.46, 0.44, 0.55, 0.73, 0.75, 0.72, 0.85, 0.88], p0: 0.540, f: 0.85 },
  { xl: 834, y: [1164.0, 1158.7, 1151.4, 1146.8, 1144.7, 1145.2, 1146.3, 1147.0, 1147.7], s: [0.64, 0.64, 0.61, 0.77, 0.95, 0.91, 0.89, 1.01, 1.00], l: [0.48, 0.48, 0.46, 0.58, 0.81, 0.74, 0.72, 0.89, 0.95], p0: 0.570, f: 0.85 },
  { xl: 920, y: [1179.3, 1179.0, 1178.8, 1178.9, 1179.4, 1179.9, 1180.1, 1180.2, 1180.3], s: [0.62, 0.62, 0.58, 0.58, 0.60, 0.64, 0.71, 0.79, 0.85], l: [0.46, 0.46, 0.43, 0.43, 0.48, 0.53, 0.62, 0.74, 0.85], p0: 0.590, f: 0.85 },
  { xl: 919, y: [1207.8, 1207.5, 1207.2, 1207.4, 1208.0, 1208.7, 1208.9, 1208.7, 1208.6], s: [0.60, 0.60, 0.58, 0.58, 0.59, 0.59, 0.63, 0.73, 0.83], l: [0.42, 0.42, 0.39, 0.37, 0.38, 0.41, 0.48, 0.60, 0.70], p0: 0.615, f: 0.85 },
  { xl: 922, y: [1236.3, 1236.1, 1236.0, 1236.3, 1236.9, 1237.4, 1237.6, 1237.6, 1237.6], s: [0.60, 0.60, 0.58, 0.58, 0.58, 0.60, 0.66, 0.75, 0.82], l: [0.40, 0.40, 0.36, 0.35, 0.39, 0.44, 0.51, 0.62, 0.71], p0: 0.640, f: 0.85 },
  { xl: 921, y: [1265.2, 1265.0, 1264.8, 1265.0, 1265.7, 1266.2, 1266.3, 1266.4, 1266.4], s: [0.59, 0.59, 0.58, 0.58, 0.58, 0.58, 0.66, 0.75, 0.80], l: [0.38, 0.38, 0.34, 0.34, 0.38, 0.44, 0.54, 0.62, 0.67], p0: 0.665, f: 0.85 },
  { xl: 920, y: [1293.8, 1293.5, 1293.3, 1293.5, 1294.2, 1294.8, 1294.9, 1294.8, 1294.6], s: [0.59, 0.59, 0.58, 0.58, 0.58, 0.58, 0.65, 0.71, 0.74], l: [0.38, 0.38, 0.35, 0.34, 0.36, 0.41, 0.55, 0.66, 0.71], p0: 0.690, f: 0.85 },
];

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Catmull-Rom spline evaluation on uniform knots array of length K.
function sampleCatmullRom(knots, u) {
  const n = knots.length - 1;
  const f = Math.max(0, Math.min(n, u * n));
  const i = Math.min(n - 1, Math.floor(f));
  const t = f - i;
  const p0 = knots[Math.max(0, i - 1)];
  const p1 = knots[i];
  const p2 = knots[Math.min(n, i + 1)];
  const p3 = knots[Math.min(n, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

// Cyclic Catmull-Rom / smooth interpolation over the 16-stop iridescent palette.
export function samplePalette(phase, out) {
  const p = ((phase % 1) + 1) % 1;
  const f = p * 16;
  const i1 = Math.floor(f) & 15;
  const t = f - Math.floor(f);
  const i0 = (i1 + 15) & 15;
  const i2 = (i1 + 1) & 15;
  const i3 = (i1 + 2) & 15;
  const c0 = PALETTE_16[i0];
  const c1 = PALETTE_16[i1];
  const c2 = PALETTE_16[i2];
  const c3 = PALETTE_16[i3];
  const t2 = t * t;
  const t3 = t2 * t;
  for (let k = 0; k < 3; k++) {
    const v = 0.5 * (
      2 * c1[k] +
      (-c0[k] + c2[k]) * t +
      (2 * c0[k] - 5 * c1[k] + 4 * c2[k] - c3[k]) * t2 +
      (-c0[k] + 3 * c1[k] - 3 * c2[k] + c3[k]) * t3
    );
    out[k] = v < 0 ? 0 : v > 1 ? 1 : v;
  }
}

// Deterministic fast integer hash in [0, 1).
export function hash01(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function hashInt(a, b, c) {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return (x ^ (x >>> 16)) >>> 0;
}

const PUNCT_SET = new Set(['，', '；', '。', '、', '！', '？', '：', ',', ';', '.']);

// Precompute character stream metrics for proportional text layout along any 3D ribbon.
export function buildTextStream(atlas, baseCapHeight) {
  const chars = Array.from(QUOTE_TEXT);
  const len = chars.length;
  const glyphIdx = new Int16Array(len);
  const advance = new Float32Array(len);
  const cumPos = new Float32Array(len + 1);
  const isLetter = new Uint8Array(len);
  const isSpace = new Uint8Array(len);

  let cursor = 0;
  for (let i = 0; i < len; i++) {
    const ch = chars[i];
    cumPos[i] = cursor;
    if (ch === ' ') {
      glyphIdx[i] = -1;
      isSpace[i] = 1;
      advance[i] = atlas.spaceAdvance * baseCapHeight;
    } else {
      const idx = atlas.charToIndex.get(ch);
      glyphIdx[i] = idx !== undefined ? idx : 0;
      isLetter[i] = PUNCT_SET.has(ch) ? 0 : 1;
      advance[i] = atlas.glyphs[glyphIdx[i]].advance * baseCapHeight;
    }
    cursor += advance[i];
  }
  cumPos[len] = cursor;

  return {
    length: len,
    totalWidth: cursor,
    glyphIdx,
    advance,
    cumPos,
    isLetter,
    isSpace,
    baseCapHeight,
  };
}

// Precompute 3D spline + arc-length LUT for all 46 ribbons.
const SAMPLES = 128;

export function buildRibbons() {
  return RAW_RIBBONS.map((raw, rIdx) => {
    const xStart = raw.xl;
    const xEnd = VIRTUAL_W + 24; // slight bleed past right edge so letters exit smoothly
    const spanX = VIRTUAL_W - xStart;

    const px = new Float32Array(SAMPLES + 1);
    const py = new Float32Array(SAMPLES + 1);
    const pz = new Float32Array(SAMPLES + 1);
    const tx = new Float32Array(SAMPLES + 1);
    const ty = new Float32Array(SAMPLES + 1);
    const tz = new Float32Array(SAMPLES + 1);
    const lum = new Float32Array(SAMPLES + 1);
    const uParam = new Float32Array(SAMPLES + 1);
    const arc = new Float32Array(SAMPLES + 1);
    const scrX = new Float32Array(SAMPLES + 1);
    const scrY = new Float32Array(SAMPLES + 1);
    const effSc = new Float32Array(SAMPLES + 1);

    // Gentle 3-tap smoothing on raw scale knots so depth transitions stay silky.
    const smoothS = raw.s.map((v, idx, arr) => {
      const a = arr[Math.max(0, idx - 1)];
      const b = arr[Math.min(arr.length - 1, idx + 1)];
      return a * 0.2 + v * 0.6 + b * 0.2;
    });

    // 1. Evaluate 3D world coordinates unprojected from exact screen curves + smooth depth scale.
    for (let i = 0; i <= SAMPLES; i++) {
      const f = i / SAMPLES;
      const xScr = xStart + f * (xEnd - xStart);
      const u = Math.min(1, (xScr - xStart) / Math.max(1, spanX));
      let yScr = sampleCatmullRom(raw.y, u);
      let sVal = Math.max(0.58, Math.min(1.34, sampleCatmullRom(smoothS, u)));
      let lVal = Math.max(0.26, Math.min(1.16, sampleCatmullRom(raw.l, u)));
      let zBraid = 0;

      // Signature 3D double-helix infinity braid on R11 & R12 near the right edge.
      if (raw.braid) {
        const bw = smoothstep(998, 1022, xScr);
        if (bw > 0) {
          const theta = ((xScr - 1014) / 64) * Math.PI * 2;
          const yMid = 331.5;
          const yTarget = yMid - raw.braid * 10.5 * Math.cos(theta);
          yScr = yScr + (yTarget - yScr) * bw;
          zBraid = raw.braid * 30 * Math.sin(theta) * bw;
        }
      }

      const zWorld = CAMERA_D * (1 - 1 / sVal) + zBraid;
      const effScale = CAMERA_D / (CAMERA_D - zWorld);
      const xWorld = CAMERA_CX + (xScr - CAMERA_CX) / effScale;
      const yWorld = CAMERA_CY + (yScr - CAMERA_CY) / effScale;

      px[i] = xWorld;
      py[i] = yWorld;
      pz[i] = zWorld;
      lum[i] = lVal;
      uParam[i] = u;
      scrX[i] = xScr;
      scrY[i] = yScr;
      effSc[i] = effScale;
    }

    // 2. Strictly monotonic ribbon arc-length measured in screen-projected ribbon coordinates
    //    divided by perspective scale (so big crest letters take proportionally more screen width
    //    and recessed trough letters pack tighter, with zero backward-x loops!).
    arc[0] = 0;
    for (let i = 1; i <= SAMPLES; i++) {
      const dxScr = scrX[i] - scrX[i - 1];
      const dyScr = scrY[i] - scrY[i - 1];
      const avgScale = 0.5 * (effSc[i] + effSc[i - 1]);
      // Subtle extra horizontal packing in recessed troughs (scale < 0.85) matching reference foreshortening.
      const squish = 0.82 + 0.18 * smoothstep(0.62, 1.05, avgScale);
      arc[i] = arc[i - 1] + Math.hypot(dxScr, dyScr) / Math.max(0.45, avgScale * squish);
    }

    // 3. Camera-plane unit tangents computed from monotonic screen-space curves (dxScr > 0 ALWAYS,
    //    guaranteeing upright, crisp, never-flipped glyphs across all waves and the infinity braid).
    for (let i = 0; i <= SAMPLES; i++) {
      const i0 = Math.max(0, i - 2);
      const i1 = Math.min(SAMPLES, i + 2);
      const dx = scrX[i1] - scrX[i0];
      const dy = scrY[i1] - scrY[i0];
      const len = Math.hypot(dx, dy) || 1;
      tx[i] = dx / len;
      ty[i] = dy / len;
      tz[i] = 0;
    }

    // Distribute starting text offset across ribbons using golden ratio + curated spread
    // so neighboring ribbons always display distinct phrases of the quote.
    const textPhase = ((rIdx * 0.61803398875 + 0.137 + hash01(rIdx * 41 + 7) * 0.14) % 1);

    return {
      index: rIdx,
      xLeft: raw.xl,
      isEdgeLeft: raw.xl <= 6,
      p0: raw.p0,
      freq: raw.f,
      braid: raw.braid || 0,
      arcLen: arc[SAMPLES],
      textPhase,
      speed: SCROLL_SPEED * (0.97 + hash01(rIdx * 73 + 11) * 0.06),
      px,
      py,
      pz,
      tx,
      ty,
      tz,
      lum,
      uParam,
      arc,
      scrX,
    };
  });
}

// Fast binary-search arc-length lookup on a ribbon.
export function sampleRibbonAtArc(ribbon, s, out) {
  const arc = ribbon.arc;
  let lo = 0;
  let hi = SAMPLES;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (arc[mid] <= s) lo = mid;
    else hi = mid;
  }
  const s0 = arc[lo];
  const s1 = arc[hi];
  const t = s1 > s0 ? (s - s0) / (s1 - s0) : 0;

  out.x = ribbon.px[lo] + (ribbon.px[hi] - ribbon.px[lo]) * t;
  out.y = ribbon.py[lo] + (ribbon.py[hi] - ribbon.py[lo]) * t;
  out.z = ribbon.pz[lo] + (ribbon.pz[hi] - ribbon.pz[lo]) * t;
  out.tx = ribbon.tx[lo] + (ribbon.tx[hi] - ribbon.tx[lo]) * t;
  out.ty = ribbon.ty[lo] + (ribbon.ty[hi] - ribbon.ty[lo]) * t;
  out.tz = ribbon.tz[lo] + (ribbon.tz[hi] - ribbon.tz[lo]) * t;
  out.lum = ribbon.lum[lo] + (ribbon.lum[hi] - ribbon.lum[lo]) * t;
  out.u = ribbon.uParam[lo] + (ribbon.uParam[hi] - ribbon.uParam[lo]) * t;
  out.scrX = ribbon.scrX[lo] + (ribbon.scrX[hi] - ribbon.scrX[lo]) * t;
}
