# 下滑关闭通知

![深色背景上展开的三张 Sonner 通知，最下面一张正在下拖](../../assets/20-swipe-dismiss-toast.webp)

[在线体验](https://yogupro.github.io/open-motion/demos/20-swipe-dismiss-toast/index.html) · [界面源码](./index.html)

## 交互

鼠标移入时通知展开。按住最下面一张向下拖动或快速下滑可关闭，剩余通知依次补位。向上拖动时阻力逐渐增大，松手后卡片回到原位。

## 动效拆解

CSS 根据叠放顺序控制每张卡片的位移和缩放。拖动时，只有最下面一张响应指针。向下的位移直接跟随指针，向上的位移则逐渐逼近上限。松手时依据下拖距离和速度决定关闭或回弹。
