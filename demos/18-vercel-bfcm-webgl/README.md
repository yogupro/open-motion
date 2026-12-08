# Vercel BFCM 2026 · 全景数据流卷轴

十幕 WebGL 2 场景随滚动切换，依次展示全球流量、区域光柱、流量分流、防火墙、边缘缓存和品牌城市等画面。按空格或点击顶部曲线按钮，可开启或暂停自动导览。

- [main.js](./main.js) 将滚动进度映射到各幕，并控制导览与章节导航。
- [scenes.js](./scenes.js) 定义各场景的几何、粒子和着色器。
- [gl-core.js](./gl-core.js) 管理 WebGL 渲染流程与资源。

[在线体验](https://yogupro.github.io/open-motion/demos/18-vercel-bfcm-webgl/index.html)
