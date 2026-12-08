# 54 枚 WebGL2 加载动效矩阵

同一个 WebGL 2 上下文绘制 54 枚几何、物理与线框加载动画。可切换 6×9 或 9×6 排列和配色，点击单枚动效可放大查看。

- [main.js](./main.js) 管理网格、配色和放大交互。
- [loaders.js](./loaders.js) 定义各枚加载动效的几何与运动。
- [webgl-engine.js](./webgl-engine.js) 批量渲染图元并合成 HDR 泛光。

[在线体验](https://yogupro.github.io/open-motion/demos/17-loading-matrix-webgl/index.html)
