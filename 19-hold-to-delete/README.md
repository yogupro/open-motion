# 长按确认删除

![白色文件列表中，垃圾桶图标外的红色进度环正在填充](../assets/19-hold-to-delete.webp)

[在线体验](https://yogupro.github.io/open-motion/19-hold-to-delete/index.html) · [界面源码](./index.html) · [Dharmeesh Rathod 的 X 原帖](https://x.com/Dharmeesh_dev/status/2123481431326576747)

## 交互

长按垃圾桶图标 1.4 秒后移除演示文件。提前松手或移出按钮会取消操作。聚焦按钮后也可按住空格键或 Enter，移除后可恢复演示文件。

## 动效拆解

按住时用动画帧更新进度，CSS 圆锥渐变把进度画成环。提前松手时圆环沿原路径回退。确认后，文件行淡出并收拢，剩余条目随列表重新排列。
