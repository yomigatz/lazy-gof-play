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
│           games/framework.js (脚本框架: 动作/识别/状态机/调试) │
│           games/<游戏>/*     (config/pages/flows/tasks)        │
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
│   │                         #     recognizer 界面识别 / nav 状态机 / debug 调试
│   └── whiteout/             #   示例游戏: 无尽冬日
│       ├── whiteout.js       #     游戏入口 (meta + tasks + pages + flows)
│       ├── config.js         #     包名/坐标/图片名/延迟/开关
│       ├── pages.js          #     ★ 界面定义 (每界面 = 多特征: 图/文字/色/包名)
│       ├── flows.js          #     ★ 状态机流程 (A界面 →动作→ B界面)
│       └── tasks/
│           ├── daily.js      #     每日奖励 (示例)
│           └── intel.js      #     情报任务 (示例)
│
├── web/                      # 前端界面
│   ├── index.html            #   Vue2/Vant/vue2-sfc-loader 加载器
│   ├── main.vue              #   外壳: NavBar + Tabs (脚本/调试/首页/网络/日志/资源)
│   └── pages/                #   页面 (一页一文件, 业务隔离)
│       ├── script.vue        #     脚本控制台 (选游戏/任务/进度/日志)
│       ├── debug.vue         #     ★ 调试面板 (截屏/识别/点选坐标/找图测试)
│       ├── home.vue
│       ├── network.vue
│       ├── log.vue
│       └── files.vue
│
├── assets/                   # 找图模板 (按游戏分目录)
│   └── whiteout/             #   无尽冬日图色模板 (png)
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
      { type: 'image', value: 'whiteout/home_marker.png' },
      { type: 'text',  value: '联盟' },
    ],
  },
  // 可加 color / pkg 类型
};
```
> 用**调试面板**验证识别: 它会告诉你"当前识别到哪个界面"及命中特征坐标。

### 2. 定义流程 `flows.js`
```js
module.exports = {
  daily: {
    pages: <pages>,
    goal: 'HOME',                     // 到达该界面即算成功
    steps: [
      { page: 'HOME',  do: { type: 'tapPoint', target: { x: 0.9, y: 0.2 } }, goto: 'DAILY' },
      { page: 'DAILY', do: { type: 'tapText',  target: '领取' },             goto: 'REWARD_POPUP' },
      { page: 'REWARD_POPUP', do: { type: 'tapText', target: '确定' },       goto: 'HOME' },
    ],
  },
};
```
**动作类型** `do.type`: `tapImage` / `tapText` / `tapPoint` / `tapColor` / `swipe` / `wait` / `back` / `home` / `launch` / `ensureForeground`。

### 3. 写任务 `tasks/*.js`
> ⚠️ Rhino **不支持 ES6 `class`**！用 `FW.defineTask` + 原型式继承。
```js
'ui';
var FW = global.__FW;
var Config = global.__WConfig;
var Pages = global.__WPages;
var Flows = global.__WFlows;

var MyTask = FW.defineTask(function MyTask() {
    FW.Task.call(this, { id: 'my', name: '我的任务', description: '...' });
});

MyTask.prototype.run = function (ctx) {
    ctx.action.ensureAuto();
    // 1. 自动拉起游戏并等到前台
    ctx.appmgr.ensureForeground(Config.packageName, { timeout: 20000 });
    // 2. 持续检测, 直到识别到主城界面
    ctx.recognizer.waitPage(Pages, 'HOME', { timeout: 30000, ctx: ctx });
    // 3. 状态机自动跑流程
    ctx.nav.run(Flows.daily, ctx, { timeout: 120000 });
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
| `debug-snapshot` | **调试**: 截屏 (返回 base64 + 尺寸 + 前台包名) |
| `debug-identify` | **调试**: 识别当前界面 `{game}` → 返回命中特征坐标 |
| `debug-identify-base64` | **调试**: 识别上传图片 `{game, image(base64)}` → 命中特征 |
| `debug-tap` | **调试**: 点击坐标 `{x,y}` |
| `debug-find-image` | **调试**: 测试找图 `{path,threshold}` |

> 脚本运行在**子线程**（`threads.start`），不阻塞 UI；进度通过 `emitter` 上报，
> 前端 `game-status` 轮询获取（不依赖双向事件推送，更稳）。
> 任务可"后台持续运行"：即使切换/关闭 WebView 界面，脚本线程仍在跑；
> 任务内用 `appmgr.ensureForeground` 保证游戏在前台，用 `recognizer.waitPage` 持续检测界面。

## 开发一个游戏脚本的推荐流程

| 步骤 | 做什么 | 产出 |
|------|--------|------|
| 1. 建目录 | `games/<游戏>/` + 注册到 `registry.js` | 空壳 |
| 2. 填 config | 包名、阈值、延迟（坐标稍后） | `config.js` |
| 3. 收集素材 | 各界面截图, 裁剪关键标记图放入 `assets/<游戏>/` | png |
| 4. 定义 pages | 每界面写 markers (图/文字/色) | `pages.js` |
| 5. **调试面板验证识别** | 用「调试」tab 确认识别准确 | — |
| 6. 写 flows | 描述 A→B→C 步骤 | `flows.js` |
| 7. 写 task | 串起来: 拉游戏→等主城→跑流程 | `tasks/*.js` |
| 8. 联调 | 脚本页启动, 看进度/日志 | 跑通 |

## 运行

1. 用 AutoJs6 打开本目录项目, 点击运行。
2. 界面 6 个 Tab：**脚本 / 调试 / 首页 / 网络 / 日志 / 资源**。
3. 「调试」页：截屏 → 识别界面 → 点选坐标/测试找图, 辅助你填 `pages.js`/`flows.js`。
4. 「脚本」页：启动示例任务 (示例坐标/图片需按实际游戏补全)。

> 依赖 CDN（vue/vant/vue2-sfc-loader），首次加载需联网。


