# Skywhale · 云端鲸落

**逐雷 / Chasing Thunder**　·　[直接开玩 / Play](https://dafeilaoshi666.github.io/skywhale/)　·　[2D 省电 / Lite](https://dafeilaoshi666.github.io/skywhale/?lite=1)　·　[44 秒预览 / Trailer](https://dafeilaoshi666.github.io/skywhale/preview.mp4)

[![赤狐随鲸群冲出雷暴，奔向日出 · A fox and a pod of whales race toward sunrise](docs/cover.jpg)](https://dafeilaoshi666.github.io/skywhale/)

化身赤狐，在十四头巨鲸的背上接力奔跑。跃过云海时，向左选青鲸补充护佑，向右追金鲸争取双倍星光。稳住翻身，甩开黑鲸，穿过雷暴，和鲸群一起迎接日出。

Race across the backs of fourteen flying whales. Jump into the clouds, choose a landing and stay upright when the whale rolls. Outrun the dark whale and break through the storm at dawn. The 1,658 m journey has no countdown. Finish it to unlock an endless run.

## 操作 / Controls

| 动作 · Action | 触屏 · Touch | 键盘 · Keyboard |
| --- | --- | --- |
| 跳跃 / Jump | 轻点或上滑 · Tap or swipe up | Space / ↑ / W |
| 换道、选鲸、保持平衡 / Steer | 左右滑 · Swipe left or right | ← → / A D |
| 俯身 / Slide | 下滑 · Swipe down | ↓ / S |
| 冲刺 / Dash | 集齐 8 枚星光后长按 · Hold with 8 stars | Shift |
| 暂停 / Pause | 右上角暂停键 · Pause button | P |
| 静音 / Mute | 扬声器图标 · Speaker button | M |

- 点「看演示」自动体验全程，轻点隐藏或恢复界面。点「选段试玩」可从四个章节任意开始。[中文玩法与二创指南](GUIDE.zh-CN.md)
- Select **看演示** for an autoplay tour. Tap to hide the interface. **选段试玩** opens chapter practice. The game interface is in Chinese.
- 支持超宽屏左右偏移、追风与平稳镜头。3D 画面以 30 帧为目标，持续掉帧时会调低画质。暂停后点「全景定格」可进入无界面的高分辨率静态画面。
- WebGL 2 powers the 3D view. A Canvas 2D fallback keeps the same gameplay. Stereo audio starts after interaction and follows the whales as the camera turns.

**仅限驻车娱乐。车内请从较低的音量开始。** In a vehicle, play only while parked. Browser support and available display area vary by device.

## 本地运行 / Local play

Download the repository and open [docs/index.html](docs/index.html) locally. The single file includes the game, textures and audio synthesis. No account, server or external asset downloads are needed for offline play.

## 开发 / Development

Edit the source files in the repository root. Preview the split source at `http://127.0.0.1:8000/` with the first command. Run the other commands in a second terminal to test and rebuild the single-file Pages version.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
node test.cjs
node budget.test.cjs
python3 build.py
```

GitHub Pages serves `main` → `/docs`. Commit the rebuilt `docs/index.html` alongside source changes. Optional browser tests in `qa/` use Playwright and Google Chrome.

## Credits

Runner mechanics adapted from Evan’s [Kraken Tentacle Escape](https://github.com/fanhhh1103/kraken-tentacle-escape/tree/8d662d8924d0f4a5fadcaf4b19ae316aac6c63d1). Rendering uses a local build of Three.js r180. See [third-party notices](LICENSE.txt).
