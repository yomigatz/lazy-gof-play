# assets/ 找图资源目录

按游戏分子目录存放截图模板 (PNG)：

```
assets/
└── whiteout/          # 无尽冬日
    ├── home_marker.png   # 主城界面标记
    ├── intel_panel.png   # 情报面板标记
    └── ...
```

## 如何制作模板图

1. 在目标界面用 AutoJs6 的「截图」功能截取屏幕。
2. 裁剪出**稳定、有辨识度**的小区域（按钮、图标、标记）。
3. 保存为 PNG（建议保留原始分辨率，不要缩放）。
4. 放入对应游戏目录，文件名与 `games/<游戏>/config.js` 里的 `images` 配置一致。

## 使用方式（脚本中）

```js
// 查找并点击
ctx.finder.tapImage('whiteout/home_marker.png', 5000, { threshold: 0.8 });

// 等待出现
let p = ctx.finder.waitImage('whiteout/intel_panel.png', 8000);

// 找色
let c = ctx.finder.findColor('#ff0000', { region: [0, 0, 400, 300] });
```

> 注意：模板图受分辨率/画质影响较大。换设备或改画质后需重新采集。
> 阈值 `threshold` 越小越宽松（0.7 宽松，0.9 严格）。
