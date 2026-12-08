# 3D 光谱文字丝带

文字沿 46 条起伏的三维丝带滚动，从左端逐字解码，右上方的两条丝带交织成双螺旋。拖动画面可旋转视角，松手后视角弹回。按空格可暂停或继续播放。

- [ribbons.js](./ribbons.js) 定义丝带一路径、文字排布和光谱配色。
- [atlas.js](./atlas.js) 生成文字与解码字符的字形图集。
- [renderer.js](./renderer.js) 绘制 WebGL 文字、透视和泛光。
- [motion.js](./motion.js) 处理拖动、弹性回位与播放控制。

[在线体验](https://yogupro.github.io/open-motion/demos/14-kinetic-type-ribbons-webgl/index.html)
