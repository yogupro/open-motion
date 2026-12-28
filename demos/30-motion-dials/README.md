# 28 枚动态表盘

![28 枚动态表盘](../../assets/30-motion-dials.webp)

参考 Divan Raj（@desdivj）的 [Motion is pure bliss.](https://x.com/desdivj/status/2136783685668245675)。4 列、7 行的表盘共享 4 秒时间轴。所有图形和读数均由 Canvas 2D 实时绘制，数据为本地模拟。

点击或按空格暂停与继续，横向拖动定位时间，左右方向键逐帧查看。启用系统「减少动态效果」时，默认停在首帧。

## 源码

- [页面](./index.html) 与 [时间轴](./motion.js) 负责画布缩放、表盘排列和播放控制。每次绘制都从当前帧计算状态，支持反向拖动。
- [读数关键帧](./readings.js) 记录数字变化的时点。风速、分贝等读数分档更新，指针和曲线独立插值。
- [绘图工具](./drawing.js) 提供环形刻度、数字滚轮、文字切换和周期插值。角度从十二点方向顺时针计算。
- [第 1～2 行](./instruments.js) 包含计时器、分贝、呼吸、湿度、风向、洗衣进度、导航和指南针。
- [第 3～4 行](./services.js) 包含语音、航班、温控、用药、支付、提醒、登录和账单。
- [第 5～7 行](./trackers.js) 包含能量、钥匙定位、睡眠、时钟、翻译、距离、卫星、打车、步数、血糖、网速和音乐频谱。

字体使用 [Outfit](https://github.com/Outfitio/Outfit-Fonts)，遵循 [SIL Open Font License 1.1](./OFL.txt)。
