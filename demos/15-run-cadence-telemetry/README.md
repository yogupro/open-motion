# 跑步步频与海拔点阵遥测

面板以点阵图展示模拟跑步过程中的步频和海拔，下方同步显示配速、距离、累计爬升与步数。点击「公里」或「英里」可换算单位。拖动图表可跳转时间轴，按空格可暂停或继续播放。

- [app.js](./app.js) 管理播放进度、指标显示和单位切换动效。
- [simulation.js](./simulation.js) 根据模拟路线生成步频、海拔和累计指标。
- [chart.js](./chart.js) 在 Canvas 上绘制点阵图、刻度与播放位置。

[在线体验](https://yogupro.github.io/open-motion/demos/15-run-cadence-telemetry/index.html)
