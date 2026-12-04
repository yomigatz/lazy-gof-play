# Gof-play

AutoJs6 脚本项目脚手架。界面用 **Vue 2 + Vant 2 (SFC) + WebView**，脚本能力用 **AutoJs6 (Rhino)**。
主要用于开发**手机游戏自动化脚本**（无障碍操作 + 找图找色）。

> 📌 **多电脑协同 / 换机开发**：请先阅读 **[COLLAB.md](./COLLAB.md)**（Git 工作流 / 自查规则 / 快速交接）。

## 分层架构

```
┌──────────────────────────────────────────────────────────────┐
│ ① 前端界面层  WebView (浏览器引擎) · Vue2 + Vant              │
│    web/index.html → web/main.vue → web/pages/*.vue            │
│    可用现代 JS 语法；只负责显示与交互                          │
└───────────────────────────┬──────────────────────────────────┘
                            │ jsBridge
             $autojs.invoke('handler', args)  →  Promise
             $autojs.send('event', data)      →  广播
                            │
┌───────────────────────────┴──────────────────────────────────┐
│ ② 调度层  modules/bootstrap.js (注册所有 handler)             │
│            modules/game-runner.js (游戏脚本调度)              │
└───────────────────────────┬──────────────────────────────────┘
                            │ require()
┌───────────────────────────┴──────────────────────────────────┐
│ ③ 能力层  modules/*  (日志/网络/存储/文件)                    │
│           games/framework.js (脚本框架: 动作/识别/状态机/弹窗/调试) │
│           games/<游戏>/*     (config/pages/popups/common/flows/tasks) │
│   真正操作手机：无障碍(auto) + 找图找色(images/colors)        │
└──────────────────────────────────────────────────────────────┘
```

## 目录结构

```
Gof-play/
├── main.js                   # 'ui' 入口: 注入 global + bootstrap.run()
├── project.json              # AutoJs6 项目配置
│
├── modules/                  # 后端基础能力 (CommonJS / Rhino 兼容)
│   ├── bootstrap.js          #   启动: 初始化 + WebView + 注册 jsBridge handler
│   ├── log-util.js           #   日志 (控制台/logcat/文件滚动)
│   ├── http-client.js        #   HTTP 请求 (GET/POST/JSON)
│   ├── store.js              #   KV 持久化存储
│   ├── file-util.js          #   本地文件/目录管理
│   └── game-runner.js        #   ★ 游戏脚本运行调度 (桥接 handler 与 games/)
│
├── games/                    # ★ 游戏脚本
│   ├── registry.js           #   游戏注册表 (集中登记所有游戏)
│   ├── framework.js          #   脚本通用框架 (单文件):
│   │                         #     action 动作 / finder 找图 / screen 屏幕
│   │                         #     appmgr 启停App / waiter 轮询等待
│   │                         #     recognizer 界面识别 / nav 状态机 / popup 弹窗 / debug 调试
│   └── whiteout/             #   示例游戏: 无尽冬日
│       ├── whiteout.js       #     游戏入口 (meta + tasks + pages + flows + popups)
│       ├── config.js         #     包名/坐标/图片名/延迟/开关
│       ├── pages.js          #     ★ 界面定义 (每界面 = 多特征: 图/色/包名)
│       ├── popups.js         #     ★ 弹窗规则 (只定义"能关它的按钮", 不认弹窗类型)
│       ├── common.js         #     任务共用前置 (enterHome / enterWild / clearPopups)
│       ├── flows.js          #     ★ 状态机流程 (A界面 →动作→ B界面)
│       └── tasks/
│           ├── daily.js      #     每日奖励 (示例)
│           └── intel.js      #     情报任务 (示例)
│
├── web/                      # 前端界面
│   ├── index.html            #   Vue2/Vant/vue2-sfc-loader 加载器 (addStyle 负责把 .vue 样式注入页面)
│   ├── main.vue              #   外壳: NavBar + Tabs (脚本/调试/首页/网络/日志/资源)
│   └── pages/                #   页面 (一页一文件, 业务隔离)
│       ├── script.vue        #     脚本控制台 (选游戏/任务/进度/日志)
│       ├── debug.vue         #     ★ 调试面板 (6 张功能卡片: 点选坐标/控件树/采样/裁剪/找图/弹窗体检)
│       ├── home.vue
│       ├── network.vue
│       ├── log.vue
│       └── files.vue
│
├── assets/                   # 找图模板 (按游戏分目录)
│   └── whiteout/             #   无尽冬日图色模板 (png)
│       └── common/           #   弹窗关闭按钮 (按弹窗分别采, 遇一个加一条规则)
│
└── simple/                   # 官方示例 (勿改)
```

## ⚠️ 两个必须遵守的规则

### 1. Rhino 语法限制（后端 `modules/` 与 `games/`）
AutoJs6 后端使用 Rhino 引擎，**不支持**以下语法：
- **ES6 `class`**（会报 `标志符使用了保留关键字: class`）→ 用 `function` + `prototype` 或 `FW.defineTask`
- `for...of`（用传统 `for (var i=0; ...)`）
- 可选链 `?.`、空值合并 `??`
- 对象展开 `{ ...obj }` / 数组展开 `[...arr]`

后端建议统一用 **ES5 风格**：`var` / `function` / 原型继承。
（实测：箭头函数、`let`/`const`、模板字符串、`Object.create` 等可用。）

前端 `web/**`（浏览器引擎）**不受此限制**，现代语法随意用。

### 2. 模块文件名 (basename) 必须全项目唯一
AutoJs6 的 jvm-npm 会以**模块文件 basename（不含路径和扩展名）作为全局变量名**来缓存模块。
若同一个 basename 被 require 多次、或两个模块 basename 相同，就会报：
`TypeError: 变量 X 重复声明 (已存在 "var X")`。

因此：
- **不要让多个文件都叫 `index.js` / `config.js` / `daily.js`**（加多个游戏时必然重名）。
- 模块 basename 带连字符（如 `log-util`、`http-client`）不会被当作合法标识符，天然安全。
- 约定：
  - 框架入口 `games/framework.js`（单文件，内部**不再互相 require**）
  - 注册表 `games/registry.js`
  - 游戏入口 `games/<id>/<id>.js`（**不用 index.js**）
  - 新增游戏时，其配置/任务文件名建议带游戏前缀，例如 `whiteout-config.js`、`whiteout-daily.js`，确保 basename 全项目唯一。

### 3. 跨目录 require 走 global 注入
AutoJs6 的 `require()` 对 `../` 相对路径解析**不可靠**。
因此：
- **同目录/子目录** 用 `./`（可靠）
- **跨目录**（如 `modules/` ↔ `games/`）统一用 **global 注入**：
  - `main.js` 注入：`global.__FW`（框架）、`global.__Games`（注册表）
  - `games/whiteout/whiteout.js` 注入：`global.__WConfig`（该游戏配置）

## 后端工具

### 日志 `modules/log-util.js`
```js
const Log = require('./modules/log-util');
Log.init({ level: 0 });      // 0=debug,1=info,2=warn,3=error
Log.info('信息'); Log.error('错误', err);
```

### 运行时日志的去向
任务跑到哪、点了什么, 一路都是 `ctx.log(...)` → `games/framework.js` 的 `emitter.log`。
这条链现在**双写**: 界面日志面板 + AutoJs6 控制台(`console.log`)。
所以远程运行时, 编辑器控制台里能同步看到同样的行 (格式 `[时:分:秒] [任务id] 内容`);
`ctx.progress(p, msg)` 也会额外打一行 `[进度 p%] msg`(只进控制台, 不刷界面日志)。
出错时 `emitter.setError` 额外走 `console.error`。

### 网络 `modules/http-client.js`
统一返回 `{ ok, statusCode, body, error }`。
```js
HttpClient.get(url, { params: { id: 1 } });
HttpClient.post(url, { name: 'x' });
HttpClient.postJSON(url, { a: 1 });
```

### 存储 `modules/store.js`
```js
Store.init('my-app');
Store.set('key', { v: 1 });
Store.get('key', null);
```

### 文件 `modules/file-util.js`
```js
FileUtil.init(files.path(''));
FileUtil.list('data'); FileUtil.readText('data/a.txt');
FileUtil.writeText('data/a.txt', 'hi'); FileUtil.remove('data/a.txt');
```

## 游戏脚本开发 (状态机模式)

核心思想: **识别 / 决策 / 动作** 三者分离。

- **识别**: 每个界面用「多特征」(图/文字/颜色/包名) 描述 → `pages.js`
- **决策**: 用状态机声明「我在哪个界面该做什么、做完去哪」 → `flows.js`
- **动作**: 框架提供 `ctx.action / ctx.finder / ctx.appmgr / ctx.waiter` 等

### 1. 定义界面 `pages.js`
每个界面 = 一组特征, `match:'any'` 任一命中即算在该界面。
```js
module.exports = {
  HOME: {
    name: '主城', match: 'any', markers: [
      // regionRatio = [左, 上, 右, 下] 相对屏幕的比例, 把查找限死在屏幕某块 (提速 + 防误命中)
      { type: 'image', value: 'whiteout/主页/主页_野外.png', regionRatio: [0.72, 0.84, 1.0, 1.0] },
      // { type: 'color', value: '#e8b06a', regionRatio: [0.0, 0.9, 1.0, 1.0] },
    ],
  },
  // 可加 pkg 类型 (前台包名)
};
```
> **Unity 自绘的游戏 (无尽冬日就是) 控件树里读不到任何文字** —— 实测只有一个
> `SurfaceView`、`textCount=0`, 所以 `{type:'text'}` 特征**永远命不中**, 只能用
> `image` / `color`。判断方法: 调试面板「无障碍控件树」扫一次就知道。
> 用**调试面板**验证识别: 它会告诉你"当前识别到哪个界面"及命中特征坐标。

> ★ **界面的书写顺序 = 识别优先级**（`identify` 返回第一个命中的界面）。所以：
> 浮层要排在被它盖住的界面**之前**（否则永远先命中底下那层，还会去点被盖住的按钮）；
> 整屏结算页要排在地图/主城之前 (例: `VICTORY` 排在 `WILD` / `HOME` 前)。
> 详细规则写在 [whiteout/pages.js](./games/whiteout/pages.js) 头部注释里。

### 1.5 定义弹窗规则 `popups.js`
弹窗千变万化, 逐个识别"这是哪种弹窗"既写不完也不稳。这里换个思路:
**不识别弹窗类型, 只识别"有没有可以关掉它的按钮"**。

> ⚠️ **本游戏没有可复用的通用按钮**: 无尽冬日每个弹窗的按钮**文案/外观都不一样**,
> 采一张"确定"套到别的弹窗上匹配不上。所以 `popups.js` 现在是**空的** (`rules: []`,
> 清弹窗就是空操作, 不会卡死也不会误点), 遇到挡路的弹窗**按弹窗分别采一张**再加规则。

模板长这样 (注释里也有, 复制改就行):
```js
module.exports = {
  rules: [
    {
      id: 'offline_ok', name: '离线收益弹窗「确定」',
      markers: [{ type: 'image', value: 'whiteout/common/弹窗_离线收益_确定.png' }],
      regionRatio: [0.1, 0.5, 0.9, 1.0],
      threshold: 0.85,
      close: { type: 'tapHit' },     // 命中点就是按钮 → 直接点它
      maxFail: 2,                    // 同一规则连续关不掉 N 次就跳过, 防死循环
    },
    // 每遇到一个挡路弹窗, 加一条 ...
  ],
  opt: { maxRound: 8, interval: 700, maxFail: 2 },
};
```
- 按钮图**本身就是特征图**, 采集一张就够 (比"先识别弹窗再找关闭按钮"少一步)。
- 只用**弹窗里才有的按钮样式**当模板图, 就不会在主城上误点。
- 刻意**不默认加 `notPages: ['HOME']`**: 弹窗常常盖在主城上而主城标记仍然可见, 加了反而关不掉。
- 确认规则有没有命中: 调试页「弹窗规则体检」→「延时体检」(只报不点, 不会误触游戏)。

### 2. 定义流程 `flows.js`
```js
module.exports = {
  daily: {
    pages: <pages>,
    start: 'HOME',                    // 起点界面 (目标界面==起点界面时必须写, 见下)
    goal: 'HOME',                     // 到达该界面即算成功
    postDelay: { min: 500, max: 900 },// 每步动作完先等一会儿再识别 (界面切换有动画)
    steps: [
      { page: 'HOME',  do: { type: 'tapPoint', target: { x: 0.9, y: 0.2 } }, goto: 'DAILY' },
      { page: 'DAILY', do: { type: 'tapImage', target: 'whiteout/daily_panel.png' }, goto: 'HOME' },
    ],
  },
};
```
- **`start`**: 从哪张界面开始。**当 `goal` 就是起点界面时 (例: 野外 → … → 野外) 必须写**,
  否则流程第一轮就判定"已到达目标", 一步都不会走。写了之后: 先离开起点界面, 再回到它才算到达。
- **`postDelay`**: 动作执行完先睡一下再识别下一个界面。写法 `{ min:500, max:900 }` (区间随机,
  更像人手速) / `{ ms:800 }` / `800`。步骤里也可以单独写, 覆盖流程级的。
  战斗这种"要等演出"的地方就写步骤级, 例如 `postDelay: 2000`。
- **`goto`** 会真的等目标界面出现 (最多 `step.timeout`, 默认 8s), 不是死等固定时间。

**动作类型** `do.type`: `tapImage` / `tapText` / `tapPoint` / `tapColor` / `swipe` / `wait` / `back` / `home` / `launch` / `ensureForeground`。
`tapImage` / `tapColor` 的 `do.opt` 支持 `{ threshold, regionRatio, region }` —— 和 `pages.js` 里
marker 的写法完全一样, 顺手限个区域能明显提速。`wait` 支持 `{ ms }` 固定或 `{ min, max }` 随机。

> ⚠️ 两种区域的写法**不一样**, 别混:
> - `regionRatio: [左, 上, 右, 下]` —— 0~1 的比例;
> - `region: [x, y, 宽, 高]` —— 绝对像素。这就是 AutoJs6 `images.findImage` / `images.findColor`
>   的 `region` 语义, 写成 `[左, 上, 右, 下]` 会抛 `Excessive width: region [...] > image [...]`。
>   越界/比模板还小的区域会被自动夹回屏幕、撑到放得下模板, 不会崩。

> `tapText` 只对非 Unity 的游戏可用 (本游戏读不到文字, 见上面 `pages.js` 的说明), 用图/色/坐标代替。

### 3. 写任务 `tasks/*.js`
> ⚠️ Rhino **不支持 ES6 `class`**！用 `FW.defineTask` + 原型式继承。
```js
'ui';
var FW = global.__FW;
var Config = global.__WConfig;
var Pages = global.__WPages;
var Flows = global.__WFlows;
var Common = global.__WCommon;      // 任务共用前置 (enterHome / enterWild / clearPopups)

var MyTask = FW.defineTask(function MyTask() {
    FW.Task.call(this, { id: 'my', name: '我的任务', description: '...' });
});

MyTask.prototype.run = function (ctx) {
    // 站到该站的界面: 自动开无障碍 + 拉游戏到前台 + 循环「清弹窗 → 识别 → 不对就切视图」
    // 先清弹窗再识别, 否则盖在主城上的弹窗会先被识别出来
    var page = Common.enterHome(ctx, { timeout: Config.homeTimeout });   // 要野外就 enterWild
    if (!page) { throw new Error('没进到主城'); }

    ctx.nav.run(Flows.daily, ctx, { timeout: 120000 });

    ctx.progress(95, '收尾');
    Common.clearPopups(ctx);        // 收尾把残留弹窗关掉, 免得挡下一个任务
    ctx.progress(100, '完成');
};

module.exports = new MyTask();
```
然后在 `games/<游戏>/<游戏>.js` 的 `_tasks` 中登记。

### 框架能力速查 (ctx.*)
| API | 说明 |
|-----|------|
| `ctx.action` | `tap/longTap/swipeXY/tapText/input/goBack/goHome/ensureAuto` |
| `ctx.finder` | `findImage/waitImage/tapImage/findColor/waitColor/matchColor/tapText...` |
| `ctx.screen` | `width/height/byRatio(rx,ry)/byPercent(px,py)` |
| `ctx.appmgr` | `current/isForeground/launch/ensureForeground/home/back` |
| `ctx.waiter` | `image/text/color/foreground/until/waitFor` (带超时, 可被停止打断) |
| `ctx.recognizer` | `identify(pages)/waitPage(pages,ids,opt)` |
| `ctx.nav` | `run(flow,opt)/execStep(do,ctx)` |
| `ctx.popup` | `scan(defs,opt)/clear(defs,ctx,opt)/scanImage(defs,b64,opt)/diagnose(defs,opt)/diagnoseImage(defs,b64,opt)` (按 `popups.js` 规则开关闭按钮; `diagnose*` 只报不点) |
| `ctx.log/progress/checkCancelled/sleep` | 日志/进度/响应停止/可打断睡眠 |

### 增删任务/游戏
- **加任务**：写 `games/<游戏>/tasks/*.js` + 在入口 `games/<游戏>/<游戏>.js` 的 `_tasks` 登记。
- **加游戏**：新建 `games/<游戏>/`（config + pages + flows + tasks + 入口），在 `games/registry.js` 登记。

### 前端调用 (脚本页 + 调试页)
| handler | 说明 |
|---------|------|
| `game-list` | 列出所有游戏 |
| `game-tasks` | 列出某游戏任务 `{game}` |
| `game-start` | 启动 `{game, task}` |
| `game-stop` / `game-pause` / `game-resume` | 停止/暂停/恢复 |
| `game-status` | 状态快照 (前端每秒轮询) |
| `game-clear-logs` | 清空状态日志 |
| `debug-snapshot` | **调试**: 截屏 `{delay?}` (返回 base64 + 尺寸 + 前台包名；`delay` 毫秒后才抓屏, 用于切到目标页面) |
| `debug-identify` | **调试**: 识别当前界面 `{game}` → 返回命中特征坐标 |
| `debug-identify-base64` | **调试**: 识别上传图片 `{game, image(base64)}` → 命中特征 |
| `debug-tap` | **调试**: 点击坐标 `{x,y}` |
| `debug-find-image` | **调试**: 测试找图 `{path,threshold}`；带 `image(base64)` 时在上传图上找, 否则在实时屏幕上找 |
| `debug-crop-save` | **调试**: 框选裁剪并保存标记图 `{game,name,image(base64),x,y,w,h}` → 写入 `assets/<game>/<name>` |
| `debug-dump-nodes` | **调试**: 扫描无障碍控件树 `{game,delay?,all?}`, 判断 `text` 特征是否可用（`delay` 毫秒后扫描, 用于切回游戏） |
| `debug-sample-at` | **调试**: 元素采样 `{game,image(base64),x,y,rect?,pad?,size?,tolerance?,name?,save?}` → 一次返回邻域主色 (`color` 特征) + 裁剪框/预览/保存结果 (`image` 特征)。给了 `rect`（`[x,y,w,h]` 或 `{x,y,w,h}`）就用它当裁剪区、取色点取框中心, 返回 `manualRect=true` |
| `debug-scan-popups` | **调试**: 弹窗规则体检 `{game,image?,delay?}` → 按 `popups.js` 的规则扫一遍画面,**只报告不点击**, 逐条返回命中点或未命中原因(模板图未采集 / 图在但没匹配上) |

> 脚本运行在**子线程**（`threads.start`），不阻塞 UI；进度通过 `emitter` 上报，
> 前端 `game-status` 轮询获取（不依赖双向事件推送，更稳）。
> 任务可"后台持续运行"：即使切换/关闭 WebView 界面，脚本线程仍在跑；
> 任务内用 `appmgr.ensureForeground` 保证游戏在前台，用 `recognizer.waitPage` 持续检测界面。

## 开发一个游戏脚本的推荐流程

| 步骤 | 做什么 | 产出 |
|------|--------|------|
| 1. 建目录 | `games/<游戏>/` + 注册到 `registry.js` | 空壳 |
| 2. 填 config | 包名、阈值、延迟（坐标稍后） | `config.js` |
| 3. 收集素材 | 各界面截图, 裁剪关键标记图放入 `assets/<游戏>/` (可在「调试」页框选裁剪直接保存) | png |
| 4. 定义 pages | 每界面写 markers (图/色/包名) | `pages.js` |
| 4.5 定义弹窗 | 采弹窗里的关闭按钮 (确定/领取/右上角 X) | `popups.js` |
| 5. **调试面板验证识别** | 用「调试」tab 确认识别准确 | — |
| 6. 写 flows | 描述 A→B→C 步骤 | `flows.js` |
| 7. 写 task | 串起来: 拉游戏→等主城→跑流程 | `tasks/*.js` |
| 8. 联调 | 脚本页启动, 看进度/日志 | 跑通 |

## 运行

1. 用 AutoJs6 打开本目录项目, 点击运行。
2. 界面 6 个 Tab：**脚本 / 调试 / 首页 / 网络 / 日志 / 资源**。
3. 「调试」页：截屏/上传截图 → 识别界面 → 点选坐标（自动换算比例坐标并可一键复制 flows 片段）/测试找图,
   辅助你填 `pages.js`/`flows.js`。
   **截屏有延时**: 顶部「延时(秒)」默认 3 (截屏按钮上会直接写着当前延时, 如「截屏(3秒)」) ——
   点「截屏」后会先等这么久再抓屏, 留时间切到目标页面
   (等待期间按钮转圈并显示提示文案; 填 `0` 就是「截屏(立即)」)。「识别界面」走同一条截屏路径,
   所以也会先等这个延时再抓屏/识别。
   页面是**折叠卡片式**：顶部只留「游戏ID / 当前界面」+ 按钮行 + 预览图 + 一行来源汇总
   （来源 · 尺寸 · 前台包名），下面 6 张功能卡片 —— **点选坐标 / 无障碍控件树 / 元素采样 /
   裁剪标记图 / 找图测试 / 弹窗规则体检** —— 点标题展开详情（**可以同时展开多张**），收起时标题右侧会显示
   该功能最新的摘要（坐标 / 控件结论 / 主色 / 裁剪尺寸 / 找图结果 / 弹窗体检结论），箭头收起指右、展开指下。
   打开「采样模式 / 框选模式」时预览图上方会出现提示条（带「关闭」按钮，一次退掉两个模式）；
   操作后会自动展开相关卡片（在预览图上点一下 → 展开「点选坐标」，采样 → 展开「元素采样」，
   框选 → 展开「裁剪标记图」）。
   「找图测试」在上传了截图时就在该图上找, 否则在实时屏幕上找。
   「裁剪标记图」打开框选模式后可直接在预览图上拖拽框选 → 填文件名 → 「保存为标记图」,
   即写入手机上的 `assets/<游戏>/<文件名>`（采集模板图不用再传到电脑裁剪）。
   **框偏了不用重画**: 拖框内可整框平移, 拖框的 4 个角 / 4 条边可缩放(拖过对边会翻转,
   松手保留), 只有拖框外空白才是重画; 拖动时手指滑出图片也会继续跟手, 框会被钳在图片内。
   「元素采样」是最省事的一条路: 打开「采样模式」→ 在预览图上**点一下**要点的按钮/图标,
   **一次同时**得到邻域主色（`color` 特征）和点周围的裁剪图（自动存成 `image` 标记图）,
   并可一键复制两个特征片段; 面板还会提示颜色是否均匀、全图有多少处命中,
   用来判断该用 `color` 还是 `image`。**点一下**是按「裁剪边长」取以该点为中心的居中框;
   目标不在框中心时, 直接在预览图上**拖一个框**即可用你框出的区域采样 (取色点自动取框中心,
   面板会显示「采样区域」)。非 Unity 自绘的游戏可先用「延时扫描控件树」看能否用文字特征。
   「弹窗规则体检」是采完弹窗按钮图后的验收工具: 点「延时体检」先等几秒 (留出切回游戏的时间),
   然后按 `popups.js` 的规则扫一遍画面, **只报告不点击**(不会误触游戏)。未命中会写清原因 ——
   「模板图未采集: whiteout/common/弹窗_离线收益_确定.png」= 图还没采;「图已存在但未命中」= 阈值或查找区域不对。
   点某一条可复制该条结论, 「复制结果」复制全部。
4. 「脚本」页：启动示例任务 (示例坐标/图片需按实际游戏补全)。

> **采样图存在哪**: 保存目标是**脚本在手机上运行时的目录** (远程调试时为
> `/data/user/0/org.autojs.autojs6/cache/remote_project/<hash>/assets/<游戏>/`),
> **电脑项目里的 `assets/` 不会自动出现新截图**。保存成功后会自动再复制一份到手机公共存储
> `/sdcard/Pictures/GofPlay/<游戏>/` (并触发媒体扫描, 相册可见), 调试页会显示
> 「实际路径」与「已导出一份到」两行, 点一下可复制; 要拿回电脑就从后者取。

> 依赖 CDN（vue/vant/vue2-sfc-loader），首次加载需联网。**首次运行会有几秒"白屏"**：
> 那个时段在下载 CDN 脚本并编译 7 个 `.vue`，页面此时显示「Gof-play 正在加载…」；
> 若长时间停在那里，页面会把原因写在下面（如「CDN 没加载成功」= 手机网络到 unpkg 不通），
> 同时 AutoJs6 控制台会打印 `[boot +...ms]` 三行时间线 —— `CDN` 那行来得很晚就是网络慢，
> `界面挂载完成` 那行数字大就是编译慢。

> **改前端时注意**：本项目是 **Vue 2.6 + Vant 2.12**（不是 Vue 3 / Vant 4）。
> 例如 `van-cell` 在 Vant 2 **没有 `#value` slot**（写了会被静默丢弃、值区永远空白，值要写成
> cell 的默认 slot 内容）、开关必须用 `v-model`；`van-cell` 也没有 `align-items: center`
> （右侧箭头/开关会贴顶，需要自己补）；`web/index.html` 里的 `addStyle(css)` 是
> vue2-sfc-loader 把 `.vue` 内 `<style>` 注入页面的**唯一通道**，不要写成空函数（否则组件样式集体失效）。
> 完整踩坑清单见 `COLLAB.md` 第 5 节。


