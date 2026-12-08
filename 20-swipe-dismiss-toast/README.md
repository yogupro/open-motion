# 下滑关闭通知

![白色窗口右下角展开的三张 Sonner 通知卡片](../assets/20-swipe-dismiss-toast.webp)

[在线体验](https://yogupro.github.io/open-motion/20-swipe-dismiss-toast/index.html) · [界面源码](./index.html) · [Emil Kowalski 的 X 原帖](https://x.com/emilkowalski/status/2109640956882592128)

## 交互

鼠标移入时通知展开。按住最下面一张向下拖动或快速下滑可关闭，剩余通知依次补位。向上拖动时阻力逐渐增大，松手后卡片回到原位。

## 动效拆解

CSS 根据叠放顺序控制每张卡片的位移和缩放。拖动时，只有最下面一张响应指针。向下的位移直接跟随指针，向上的位移则逐渐逼近上限。松手时依据下拖距离和速度决定关闭或回弹。
