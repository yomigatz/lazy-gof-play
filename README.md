# Gof-play

AutoJs6 脚本脚手架项目, 基于 **Vue 2 + Vant 2 (SFC)** 的 WebView 界面。

## 架构

```
前端 WebView (浏览器引擎)                 后端 AutoJs6 (Rhino)
  web/index.html  ───────────────┐
  web/main.vue                   │ $autojs.invoke('handler', args)  →  main.js 注册 jsBridge.handle
  web/pages/*.vue                │ $autojs.send('event', data)      →  web.jsBridge.on('event')
  web/lib/router.js (window.appRouter)
  web/lib/bridge.js (window.bridge)
```

> 后端模块命名刻意**避开 AutoJs6 内置全局名**
> (内置: `http` / `files` / `storages` / `log` / `logger` / `console` 等),
> 因此后端工具命名为 `http-client` / `file-util` / `store` / `log-util`,
> 避免 Rhino 层 "重复声明" 报错。
>
> ⚠️ 重要: AutoJs6 的 jvm-npm 在**脚本顶层**对 `const X = require('...')`
> 会在全局作用域绑定同名模块, 与顶层已声明的 `const X` 冲突 ("变量 X 重复声明")。
> 因此**不要在 main.js 顶层写 `const X = require(...)`**;
> 所有 require 已统一放入 `modules/*.js` (模块作用域) 中, main.js 仅作入口调用 `run()`。

## 目录结构

```
Gof-play/
├── main.js                  # 'ui' 入口: 仅调用 modules/bootstrap.run()
├── modules/                 # 后端工具 (CommonJS, Rhino 兼容)
│   ├── bootstrap.js         #   应用启动: 初始化 + WebView + jsBridge 注册
│   ├── log-util.js          #   日志: 控制台 + logcat + 文件滚动日志
│   ├── http-client.js       #   网络请求: GET/POST/JSON 统一封装
│   ├── store.js             #   KV 键值对持久化存储
│   └── file-util.js         #   本地文件/目录资源管理
├── web/                     # 前端 (WebView)
│   ├── index.html           # Vue2/Vant/vue2-sfc-loader 加载器
│   ├── main.vue             # 应用根壳: NavBar + 底部 Tabbar + 页面容器
│   ├── lib/
│   │   ├── router.js        #   页面路由 (window.appRouter)
│   │   └── bridge.js        #   jsBridge 封装 (window.bridge)
│   └── pages/
│       ├── home.vue         #   首页 (功能入口 + 存储示例)
│       ├── network.vue      #   网络请求测试
│       ├── log.vue          #   日志查看/清空
│       └── files.vue        #   本地资源管理
└── simple/                  # 官方示例 (请勿修改)
```

> 说明: `modules/` 下旧的 `http.js` / `files.js` / `logger.js` / `storage.js`
> 目前仅为兼容转发文件 (不再被 main.js 引用), 可手动删除。

## 后端工具使用

### 日志 `modules/log-util.js`
初始化后, 日志会同时输出到控制台 (logcat) 与文件 `logs/run-N.log`。
```js
const Log = require('./modules/log-util');
Log.init({ level: 0 });             // 0=debug, 1=info, 2=warn, 3=error
Log.info('信息'); Log.error('错误', err);
Log.listFiles(); Log.readLatest(); Log.clearFiles();
```

### 网络请求 `modules/http-client.js`
统一返回 `{ ok, statusCode, body, error }`, body 若为 JSON 字符串会自动解析。
```js
const HttpClient = require('./modules/http-client');
HttpClient.get('https://api.example.com/data', { params: { id: 1 } }).then(res => console.log(res.body));
HttpClient.post('https://api.example.com/submit', { name: 'x' });
HttpClient.postJSON('https://api.example.com/json', { a: 1 });
```

### 存储 `modules/store.js`
```js
const Store = require('./modules/store');
Store.init('my-app');
Store.set('key', { value: 1 });
Store.get('key', null); Store.remove('key');
```

### 本地资源管理 `modules/file-util.js`
```js
const FileUtil = require('./modules/file-util');
FileUtil.init(files.path(''));            // 设置根目录 (内置 files)
FileUtil.list('data');                    // 列出目录
FileUtil.readText('data/a.txt');          // 读取文本
FileUtil.writeText('data/a.txt', 'hi');   // 写入
FileUtil.mkdir('data'); FileUtil.remove('data/a.txt');
```

## 前端 API (`window.bridge`)

| 对象 | 方法 | 说明 |
|------|------|------|
| `bridge.log` | `info/warn/error/debug`, `list`, `read`, `clear`, `openConsole` | 日志 |
| `bridge.httpClient` | `get/post/postJSON/request` | 网络请求 |
| `bridge.fileUtil` | `list/read/write/append/mkdir/remove` | 本地资源 |
| `bridge.store` | `get/set/remove/keys` | 持久化存储 |
| `bridge.app` | `deviceInfo/toast/openUrl` | 其它 |

## 前端路由 (`window.appRouter`)

```js
const router = window.appRouter;
router.register('detail', { path: '/pages/detail.vue', title: '详情' });
router.go('detail', { id: 1 });   // 跳转
router.back();                    // 返回
router.replace('home');           // 替换
```

`main.vue` 订阅路由变化, 通过 `<component :is>` 渲染当前页面组件。
新增页面: 在 `web/pages/` 创建 `.vue`, 并在 `main.vue` 的 `created()` 中 `router.register(...)` 即可。

## 运行

1. 用 AutoJs6 打开本目录项目。
2. 点击运行, 会启动装载 Vue 界面的 Activity。
3. 首页可测试存储、日志; "网络" 页测试 HTTP; "日志" 页查看运行日志; "资源" 页管理本地文件。

> 依赖 CDN (vue/vant/vue2-sfc-loader), 首次加载需要联网。若需离线, 可将这些库打包进 `web/` 本地目录。


