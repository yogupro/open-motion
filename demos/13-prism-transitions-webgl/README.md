# 卡片状态切换 · 光带折射

四张卡片演示不同方向的状态切换。点击转账卡片，虹彩从按钮向上扫过金额和头像。点击充值卡片，绿色弧光向下展开。底部两张卡片则从左向右更新内容。点击「重播」或按 R，可依次重播四组动效。

- [motion.js](./motion.js) 管理卡片状态、播放时序和交互。
- [faces.js](./faces.js) 在 Canvas 上绘制卡片切换前后的内容。
- [optics.js](./optics.js) 合成各张卡片的 WebGL 折射效果。

[在线体验](https://yogupro.github.io/open-motion/demos/13-prism-transitions-webgl/index.html)
