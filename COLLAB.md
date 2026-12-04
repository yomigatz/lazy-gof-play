# 多电脑协同指南 (COLLAB.md)

本文件说明如何在**多台电脑**之间协同开发本项目，以及每次改完必须遵守的自查规则。

> 核心原则：**以项目目录为唯一真相源**。
> 代码 / 配置 / 文档全在项目里；AI 聊天记录、设备上的临时改动都不算数。

---

## 1. 目录与文件约定

```
Gof-play/
├── main.js                   # 'ui' 入口
├── project.json              # AutoJs6 项目配置
├── modules/                  # 后端基础能力 (Rhino)
├── games/                    # ★ 游戏脚本 (framework + registry + <游戏>/)
├── web/                      # 前端 (Vue2 + Vant SFC)
├── assets/                   # 找图模板 (按游戏分目录, 如 assets/whiteout/)
├── simple/                   # 官方示例 —— 永远不要改!
├── .internal/                # 工具脚本 (进 Git)
├── .gitignore
├── README.md                 # 项目说明书 (架构/规则/开发流程)
└── COLLAB.md                 # 本文件
```

### 必进 Git (要同步)
- 所有 `.js` / `.vue` / `.html` / `.json` / `.md`
- `assets/**` 里的标记图 (png) —— 脚本必需, 且不大

### 绝不进 Git (已在 .gitignore)
- `node_modules/`、`declarations/`、`logs/`、`out/`、`dist/`、`.cache/`
- IDE 配置 (`.idea/`、`.vscode/`、`*.iml`)、系统文件 (`.DS_Store` 等)

### 特殊: 不要改 / 不要提交的内容
- **`simple/`** —— 官方示例, 只作参考, 切勿修改
- **本机路径** —— 任何含你自己电脑绝对路径的临时文件, 不要提交

---

## 2. Git 工作流 (每台电脑相同)

### 第一次 (在新电脑)
```bash
git clone <你的私有仓库地址>
cd Gof-play
# (可选) 安装类型声明依赖, 用于智能补全
npm install
```

### 每次开工前 (必做)
```bash
git pull
```
> 目的: 拿到另一台电脑最新的提交, 避免冲突。

### 每次收工前 (必做)
```bash
git status          # 看看改了哪些
git add .
git commit -m "简述这次改了什么"
git push
```
> 收工必须 push, 否则换电脑就丢改动。

### 推荐的分支习惯 (可选)
- 单人多机: 直接在主分支 (`main`) 上提交即可
- 想更稳: 每台电脑用不同分支, 或每次开新分支, 完成后合并

---

## 3. 多机同时工作的注意事项

| 场景 | 做法 |
|------|------|
| A 机改了没 push, B 机也改了 | **先 pull 再改**; 冲突时手动合并, 别强行覆盖 |
| 怕改乱, 想回滚 | `git log` 看提交, `git checkout <文件>` 或 `git reset` 回退 |
| 设备上的脚本和电脑上不一致 | **以电脑 Git 为准**, 同步到设备 |
| 两台都想改同一文件 | 尽量**错开**, 或一人改完 push 后另一人 pull 再改 |

**口诀**: 开工 `pull`, 收工 `push`, 改前先同步。

---

## 4. 同步到设备的建议

电脑写完 → 同步到手机 (AutoJs6) 的常用方式:
- **VSCode + AutoJs6 插件**: 直接一键运行/推送
- **Git**: 手机端装支持 Git 的工具, 或手动拷
- **USB / 云盘**: 直接覆盖项目目录

> 同步时, **设备侧不需要的** (node_modules / declarations / simple) 可不拷。
> 设备侧只需: `main.js` + `project.json` + `modules/` + `games/` + `web/` + `assets/`。

---

## 5. ★ 项目专属自查规则 (每次改完必看)

这些是本项目踩过坑总结的**硬性约束**, 违反会直接报错。

### 规则 1: 后端 Rhino 语法限制
后端 (`modules/`、`games/` 下的 `.js`) **禁止**:
- ❌ ES6 `class` → 用 `function` + `prototype` 或 `FW.defineTask`
- ❌ `for...of` → 用 `for (var i=0; ...)`
- ❌ 可选链 `?.`、空值合并 `??`
- ❌ 展开 `{ ...obj }`、`[...arr]`
- ✅ 可用: 箭头函数、`let`/`const`、模板字符串、`Object.create`

前端 (`web/**`) 是浏览器引擎, **不受限制**。

### 规则 2: 模块 basename 全项目唯一
AutoJs6 的 jvm-npm 以**文件 basename** 作全局变量缓存, 同名会报
`变量 X 重复声明`。
- 不要有多个 `index.js` / `config.js` / `daily.js`
- 加新游戏时, 文件名带游戏前缀 (如 `whiteout-daily.js`) 更保险

### 规则 3: 跨目录 require 用 global 注入
`../` 相对路径不可靠。跨目录访问用 global:
- `main.js` 注入: `global.__FW`、`global.__Games`
- `games/whiteout/whiteout.js` 注入: `global.__WConfig`、`global.__WPages`、`global.__WFlows`

### 规则 4: 前端是 Vue 2.6 + Vant 2.12 (不是 Vue 3!)
`web/index.html` 从 CDN 加载 `vue@2.6` + `vant@2.12`, **写前端时不要用 Vue3/Vant4 的 API**:

- `van-switch`: 必须 `v-model` (即 `value` + `@input`)。
  ❌ `:model-value` + `@update:model-value` 是 Vant 4 写法, 在 Vant 2 里不是 prop
  → 会落进 `$attrs`, 开关**点了没反应**(受控组件, 永远 off)。
  (实测: Vant 2.12 `switch` 源码 `checked = value === activeValue`, 只 `$emit('input'/'change')`)
- `van-field`: 事件是 `input` / `blur` / `focus` / `click` / `keypress`。
  `@change` **能用** —— Vant 2.12 Field 会把 `$listeners` 铺到原生 `<input>` 上,
  所以 `@change` 是原生 change (改完失焦/回车才触发一次), 适合「改完自动重算」。
- `van-cell`: **没有 `#value` slot**。写 `<template #value>` Vant 2 会**静默丢弃**
  (连 `.van-cell__value` 都不渲染) → 值区永远空白。
  值要写成 cell 的**默认 slot** (`<van-cell title="X"><span>{{ v }}</span></van-cell>`),
  Vant 2 会把它包进 `.van-cell__value`。
  (`value` prop / `#label` / `#right-icon` / `van-field` 的 `#button` 都是正常可用的;
  `#right-icon` 没有额外 wrapper, 它直接就是 `.van-cell` 的子元素)
- `van-cell` 是 flex 行但**没有 `align-items: center`** (实测计算值 `align-items: normal`)
  → cell 高度大于内容时, 右侧的东西 (自定义箭头 / `van-switch` / vant 自带的
  `van-cell__right-icon`) 全部**贴顶**, 肉眼看就是"箭头没垂直居中"。
  不用逐个 `align-self`, 给 cell 补一条就行:
  调试页 `.panel .van-cell:not(.van-field) { align-items: center; }` (排除 `van-field`,
  免得动到输入框自己的行内布局)。实测 11 处右侧元素偏移从 -8 ~ -37px 全部归 0。
- `web/index.html` 里 `vue2-sfc-loader` 的 `options.addStyle(css)` **不能是空实现**:
  它是 `.vue` 内 `<style>` 注入文档的**唯一通道**, 写成 `addStyle() { /* unused */ }`
  = 全项目组件样式**静默丢失** (页面看起来"很乱"/没样式)。
  必须 `const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);`
- 别再引入 `van-field` 的 `change` 之类的"文档上有但源码没有"的事件; 拿不准就直接
  读 `https://unpkg.com/vant@2.12/es/<组件>/index.js` 源码确认。
- `web/index.html` 里除了 `loadModule(...).then(mount)` 还加了**启动自检** (别删):
  `#app` 里放 `正在加载…` 占位 (CDN + 7 个 `.vue` 编译要几秒, 没占位看着就是"白屏"),
  并在 `loadModule` 后接 `.catch` 把错误显示到占位里 + 打印 `[boot ...]` 时间线。
  未挂钩的话任何 CDN/编译失败都是**无声白屏**。注意两处坑:
  ① 自检里**不能裸写 `Vue`** —— 走 unpkg 的 `<script>` 没加载出来时 `Vue` 未声明,
  `!Vue` 会先抛 `ReferenceError` 把自己的报错信息顶掉, 要用 `typeof Vue === 'undefined' ? null : Vue`;
  ② `getFile` 失败要 `throw new Error('读取 ' + url + ' 失败 — ' + err)`,
  因为外层 `.catch` 只显示 `err.message`, 不塞文件名就不知道是哪个 `.vue` 挂了。

### 规则 5: 别改 simple/
只作参考。

---

## 6. 快速交接 (换电脑 / 换 AI)

若另一台电脑没有聊天记录, 把下面这段交给 AI 即可无缝续上:

> 项目: AutoJs6 手机游戏自动化脚本 (Gof-play), Vue2+Vant SFC 前端 + Rhino 后端。
> 已完成:
> - 六 Tab 界面 (脚本/调试/首页/网络/日志/资源)
> - 状态机脚本框架 `games/framework.js` (识别/决策/动作分离)
> - 无尽冬日示例: `config.js`(包名 com.gof.china)、`pages.js`(界面定义)、
>   `flows.js`(流程)、`tasks/daily.js`、`tasks/intel.js`
> - 调试面板 `web/pages/debug.vue`: 截屏/上传截图/识别界面/点选坐标/找图测试
> - **截屏延时**: `debug-snapshot` 支持 `{delay}`, 调试页顶部「延时(秒)」(默认 3, 按钮上写「截屏(3秒)」,
>   填 0 = 「截屏(立即)」) → 点「截屏」后先 `sleep` 再抓屏, 留时间切到目标页面
>   (等待时按钮转圈 + 提示文案);「识别界面」复用同一条截屏路径, 所以也会先等这个延时。
> - 调试增强: 上传图识别 (`debug-identify-base64`)、上传图找图 (`debug-find-image` 带 `image`)、
>   命中特征标注、点选坐标 → 比例坐标 / 一键复制 flows 片段、前端 console 全链路日志
> - 框选采集标记图 (`debug-crop-save`): 调试页开「框选模式」拖拽框选 → 保存到 `assets/<游戏>/`;
>   框画好后**不用重画**: 拖框内 = 整框平移, 拖 4 角 / 4 边手柄 = 缩放 (拖动时框贴边即被
>   钳在图片内), 拖框外空白才是重画。命中判定用几何距离 (角优先于边, 容差 = 显示像素
>   `max(6, min(16, min(dw,dh)/3))`), 手柄本身 `pointer-events: none`。
> - 无障碍控件树诊断 (`debug-dump-nodes`): 调试页「延时扫描控件树」(先 sleep, 期间切回游戏)
>   → 一次拿到文字/描述/可点击节点清单, 用于判断 `text` 特征（`tapText`）到底能不能用
> - **真机实测结论 (已定论, 别再重复扫)**: 本游戏是单个 Unity `SurfaceView` 全自绘
>   (`textCount=0 / clickableCount=0`, 唯一叶子 `android.view.SurfaceView`),
>   → `text` / `tapText` / `desc` 全部不可用, 只能用 `image` / `color` 特征。
> - 元素采样器 (`debug-sample-at`): 调试页开「采样模式」在预览图上**点一下**或**拖一个框** →
>   一次同时产出「邻域主色 color 特征」+「裁剪图 image 标记图(自动入库)」,
>   并给出颜色是否均匀 / 全图命中密度结论; 两个片段可一键复制。
>   原先 6 步 (截图→传电脑→裁剪→取色→命名→填回代码) 压成 1 步。
>   - **点一下** = 以点为取色点, 按「裁剪边长」取**居中框**当裁剪区。
>   - **拖一个框** = 用你框出的**那块区域**当裁剪区, 取色点自动取**框中心**
>     (拖动阈值: 显示坐标 `dw/dh < 8` 视为手抖 → 退回点采样; 结果里 `manualRect=true`)。
>   - 后端 `opt.rect` 支持 `[x,y,w,h]` 或 `{x,y,w,h}`; `_parseRect` 的钳制语义是
>     **按 `x0+rw` 与图边界取小值截断**, 不是把框收缩进图内; 宽/高缺省或 < 1 → 回退居中框。
> - **采样图存在哪 (常见误解)**: 后端 `_assetPath()` = `files.path('') + '/assets'`,
>   而 `files.path('')` 是**脚本在手机上运行时的目录**, 远程调试时 =
>   `/data/user/0/org.autojs.autojs6/cache/remote_project/<hash>/assets/<游戏>/`。
>   所以**电脑项目的 `assets/` 目录永远不会自动出现新截图**, 那是两处不同的存储。
>   为此采样/框选保存后会**额外复制一份到手机公共存储** `/sdcard/Pictures/GofPlay/<游戏>/`
>   (并触发 `media.scanFile` 让它进相册), 前端「元素采样」分组会显示
>   「实际路径」(手机内) 与「已导出一份到」(公共存储, 可拷回电脑) 两行, 点一下即复制。
> - 修掉调试页开关点不动的 bug: 之前把开关写成 Vant 4 的 `:model-value` / `@update:model-value`,
>   但本项目是 **Vue 2.6 + Vant 2.12**, 必须用 `v-model` (详见第 5 节规则 4)。
>   采样模式 / 框选模式的互斥已改由 `watch` 实现。
> - 调试页已重排为「功能卡片 (手风琴)」布局: 顶部只留「游戏ID / 当前界面」+ 按钮行 + 预览图
>   + 一行来源汇总 (来源·尺寸·前台包名); 其余各功能各占一张卡 ——
>   **点选坐标 / 无障碍控件树 / 元素采样 / 裁剪标记图 / 找图测试 / 弹窗规则体检** (共 6 张) ——
>   点标题展开详情 (**可同时展开多张**), 收起时标题右侧显示该功能最新摘要
>   (坐标 / 控件结论 / 主色 hex / 裁剪尺寸 / 找图命中 / 弹窗体检结论), 右侧箭头收起指右、展开指下。
>   开「采样模式 / 框选模式」时预览图上方出现提示条 (带「关闭」按钮, 一键退两个模式);
>   操作后自动展开相关卡片 (点图 → 坐标卡, 采样 → 采样卡, 框选 → 裁剪卡)。
> - 顺手修掉两个**静默失败** bug (都是实测挖出来的, 不是感觉):
>   ① `van-cell` 的 `#value` slot 在 Vant 2 不生效 → 全项目 21 处 cell 的值全是空白, 已全改
>   默认 slot; ② `web/index.html` 的 `addStyle(){}` 是空实现 → `vue2-sfc-loader` 把所有
>   `.vue` 的 `<style>` 丢掉, 页面自定义样式集体失效。两个坑都写进第 5 节规则 4 了。
> - 关键约束见本文件第 5 节 (Rhino 不支持 class/for...of 等; basename 唯一; global 注入; 前端 Vant 2 写法)
> - **情报任务流程 (野外→情报→英雄之旅→战斗→退出) 代码已完工**: `framework.js` 支持流程级/步骤级
>   `postDelay` (页面跳转等 500~900ms) 与 `flow.start` (起点==目标时必须写, 否则一步不走),
>   `do.opt` 现在真的支持 `regionRatio`; `pages.js` 按识别优先级排序
>   (VICTORY→HERO_TIP→HERO_MAP→TEAM_SETUP→DAILY→INTEL→WILD→HOME),
>   新增 `WILD`(野外) / `HOME` 双标记; `common.js` 新增 `enterWild()` 且 `enterHome()` 会自动点
>   右下角按钮切视图; `flows.js` 的 `intelFlow` 全程图片识别 + 点击
> - **弹窗策略改了 (用户实测反馈)**: 原计划采 3 张**通用**弹窗按钮 (`btn_ok/btn_claim/btn_close`)
>   一次覆盖所有弹窗, 实测**行不通** —— 本游戏每个弹窗的按钮文案/外观都不一样, 采一张"确定"
>   套不上别的弹窗。已删除 `pages.js` 的 `REWARD_POPUP` 界面、`intelFlow` 的兜底步、
>   `dailyFlow` 里的 `REWARD_POPUP` 步骤; `popups.js` 改成 `rules: []` (空规则 = 清弹窗是
>   空操作, 不会卡死也不会误点)。以后遇到挡路弹窗, **按弹窗分别采一张** (`common/弹窗_<来源>_<按钮>.png`)
>   再加一条规则即可。
> 当前卡点 (只剩真机实测, 代码无需再改):
>   1) **11 张模板图已采集完毕**, 并按真实文件名/目录一次性重映射到 `pages.js` /
>      `flows.js` / `common.js` / `config.js` (现在都在子目录里: `whiteout/主页/*.png`、
>      `whiteout/情报/*.png`)。清单与实际用途对照见 `assets/README.md` 的 B/C 两组;
>      注意: 采样出的图存在**手机**运行目录, 电脑项目 `assets/` 看不到, 要拿回电脑请用
>      「已导出一份到」显示的 `/sdcard/Pictures/GofPlay/whiteout/...` 路径;
>   2) 情报链路那批图的 `regionRatio` **故意留空** (先全屏查找保稳), 真机跑通后按命中点回填提速;
>   3) `flows.js` 的 `dailyFlow` 还是猜的坐标 + `tapText` (本游戏读不到文字), 待重做或先停用;
>   4) 弹窗按钮**按需采**: 只有真机撞上挡路的弹窗才采它 + 加规则, 现在不用管
> 下一步: 采 11 张图 → 同步回工作区 → 真机联调 `intel` (看日志回填 regionRatio)。

---

## 7. 当前进度 & 待办

> 分支: `dev` (远程同名分支已同步)。`master` 上只有最早的 `first commit`, 已废弃, 别在上面开发。
> 收工前记得 `git add . && git commit && git push`。

### 已完成
- [x] 六 Tab 界面骨架 (脚本/调试/首页/网络/日志/资源)
- [x] 状态机脚本框架 `games/framework.js` (action/finder/screen/appmgr/waiter/recognizer/nav/debug/emitter/runner)
- [x] 无尽冬日示例目录 (config/pages/flows/tasks)
- [x] 调度桥接 `modules/game-runner.js` + `game-*` / `debug-*` 全套 jsBridge handler
- [x] 调试面板 (截屏/上传截图/识别/点选/找图测试)
- [x] 调试面板增强: 上传图识别、上传图找图、点选→比例坐标、一键复制 flows 片段、命中特征标注
- [x] 调试面板「裁剪标记图」: 预览图上框选 → 保存为标记图 (`debug-crop-save`),
      直接写入手机项目目录 `assets/<游戏>/<文件名>`, 采集模板图不用再回传电脑
- [x] 调试面板「无障碍控件树」扫描 (`debug-dump-nodes`): 「延时扫描」先 `sleep` 让玩家切回游戏 →
      枚举文字/描述/可点击节点 + 包名校验告警（读到 AutoJs6 自己会提示）, 用于判定 `text` 特征可用性
- [x] **真机实测无障碍结论 (1264x2780, 已定论)**: 游戏是单个 Unity `SurfaceView` 全自绘 ——
      控件树共 6 个控件 / 深度 5, 唯一叶子 `android.view.SurfaceView` (`desc="Game view"`),
      `textCount=0` / `descCount=1` / `clickableCount=0`。
      → **`text` 特征、`tapText`、`desc` 全部不可用**, 元素采集只能走 `image` / `color` 特征。
      (`packages=['com.gof.china']` 说明确实读到了游戏窗口, 不是读到 AutoJs6 自己)
- [x] 调试面板「元素采样」(`debug-sample-at`): 预览图上点一下 → **一次同时**得到
      ①邻域主色 (color 特征) ②点周围裁剪图 (自动存 `assets/<游戏>/`, image 特征),
      并给出「颜色是否均匀 / 全图命中密度」结论, 两个片段一键复制。
      采样器把原来「截图→传电脑→裁剪→取色→命名→填回代码」6 步压成 1 步
- [x] **采样模式支持手动拖框**: 之前只能点一下按固定边长取居中框, 目标偏离框中心时
      采出来的模板不对。现在「采样模式」下可直接在预览图上**拖一个框**, 用拖出的区域采样,
      取色点自动取框中心 (点一下仍走居中框, 两种方式共存)。
      拖动误触阈值用**显示坐标**判定 (`dw/dh < 8` 视为手抖 → 退回点采样);
      后端 `sampleAt` 新增 `opt.rect` (数组/对象) 与 `manualRect` 返回标记,
      新增 `_parseRect()` 做解析+钳制 (超界按 `x0+rw` 截断, 不是收缩进图内)。
      前端新增「采样区域」cell 显示框的 `x, y  w × h`;
      `.shot-select` 的 `touch-action: none` 现在在**采样模式**下也生效 (否则拖框会被 WebView 滚动抢走)
- [x] 修复调试页开关点不动: 4 个 `van-switch` 统一为 Vant 2 的 `v-model` 写法
      (`:model-value` / `@update:model-value` 是 Vant 4 API, 在 Vant 2 里静默失效),
      「采样模式 / 框选模式」互斥改用 `watch`; 已用真实 CDN 的 Vue 2.6.14 + Vant 2.12 实证
- [x] **采样图保存位置说明 + 公共目录导出**: 采样/框选保存的图落在**手机**上的
      `files.path('') + '/assets/<游戏>/'` (远程调试时是应用私有 cache 目录),
      **电脑项目的 `assets/` 不会自动出现**。现在保存成功后额外复制一份到
      `/sdcard/Pictures/GofPlay/<游戏>/` 并 `media.scanFile`, 调试页新增
      「实际路径」(手机内, 点一下复制) 与「已导出一份到」(公共存储, 可用文件管理器/相册取回电脑),
      导出失败会单独显示告警行且不影响主保存
- [x] 包名更新为 `com.gof.china`
- [x] 调试页改「功能卡片 (手风琴)」布局: 原来 20 多个 cell 全平铺、越滚越长;
      现在顶部只留「游戏ID / 当前界面」+ 按钮行 + 预览图 + 一行来源汇总,
      其余各功能各一张卡 (**点选坐标 / 无障碍控件树 / 元素采样 / 裁剪标记图 / 找图测试 / 弹窗规则体检**, 共 6 张),
      点标题展开详情、**可同时展开多张**, 收起时标题右侧显示该功能最新摘要,
      箭头收起指右展开指下; 开模式时顶部出现提示条 (带「关闭」一键退两个模式);
      操作后自动展开对应卡片 (点图 → 坐标卡, 采样 → 采样卡, 框选 → 裁剪卡)
- [x] 修掉两个**静默失败** bug (Vant 2 实测发现, 详见第 5 节规则 4):
      ① `van-cell` **没有 `#value` slot**, 写了会被静默丢弃 → 全项目 21 处 cell 值全空白,
      已全部改成默认 slot; ② `web/index.html` 的 `addStyle(){}` **空实现**会让
      `vue2-sfc-loader` 丢掉所有 `.vue` 的 `<style>` → 页面自定义样式集体失效, 已改为注入 `<style>`
- [x] 修掉功能卡右侧元素不垂直居中: Vant 2 的 `.van-cell` 是 flex 行但**没有 `align-items: center`**,
      于是 cell 高度大于内容时, 折叠箭头 / 开关 / vant 自带的箭头图标全贴顶 (实测偏移 -8 ~ -37px)。
      已给卡内 cell 补 `align-items: center` (排除 `van-field`), 6 张卡的右侧元素偏移全部归 0,
      且实测没有改动标题/值/输入框的任何尺寸
- [x] **框选框可平移 / 缩放**: 「框选模式」拖出框后不用重画 —— 拖框内 = 整框平移,
      拖 4 个角 / 4 条边 = 缩放 (拖过对边会翻转, 边长保底 4 原图像素), 拖框外空白才是重画。
      做法上给 `.sel-box` 加了 8 个视觉手柄 (`.sel-h`, `pointer-events: none`),
      真正命中判定走几何距离 (`hitSelArea`: 角优先于边, 容差 = 显示像素
      `max(6, min(16, min(dw,dh)/3))`, 小框自动收窄容差以免"只剩手柄没地方拖"),
      平移记 `dragGrab` (指针−框左上角)、缩放记 `dragBase` (起始矩形) 当基准 → 不累积漂移;
      坐标统一 `clampPoint` 钳在图片内 (手指滑出图外也继续跟手), 平移/缩放松手**保留**框
      (走原「手抖 = 误触」判定的只剩新框这一条路径)。采样模式的框是临时的, 不给手柄
- [x] **启动白屏可见化**: 以前 `loadModule(...)` 没接 `.catch`, CDN 不通或某个 `.vue`
      编译失败就是**无声白屏**, 只能猜。现在 `#app` 里有「Gof-play 正在加载…」占位,
      并加了启动自检: CDN(`Vue`/`vant`/`vue2-sfc-loader`)缺失 → 「CDN 没加载成功」,
      读 `.vue` 失败 → 「界面加载失败：读取 /pages/xxx.vue 失败 — ...」,
      编译失败 → 「界面加载失败：<编译错误>」, 外加 `[boot +Nms]` 时间线三行
      (`CDN` / `开始编译` / `界面挂载完成`) 用来判断是网络慢还是编译慢。
      桌面实测挂载总耗时 ~1.2s (其中 3 个 CDN 脚本 150~400ms, 其余是编译 7 个 `.vue`)。
      四种情况 (正常 / CDN 断网 / `.vue` 读不出 / `.vue` 编译错) 已在浏览器
      用真实 `web/index.html` + 假 `$autojs` 桥逐一跑过
- [x] 回归资产 (会话工作区, 未入库): `debug-layout-sfc-test.html` 用真实 CDN 的
      `vue3-sfc-loader@0.8.4` 加载**真实** `web/main.vue` + 6 个页面做 143 条布局断言 (全通过,
      含 O 段 4 条"右侧元素垂直居中"、Q 段 18 条"框选框平移/缩放"合成 PointerEvent 断言、
      R 段 28 条"弹窗规则体检卡"断言);
      `pointer-chain-test.html` 覆盖指针链与采样逻辑 136 条 (G 段 34 条平移/缩放);
      `sample-at-test.html` 覆盖后端 `sampleAt` / `_parseRect` 252 条。再改 `debug.vue` 前先跑第一个
- [x] **截屏延时**: 调试页顶部「延时(秒)」(默认 3) → `debug-snapshot {delay}`,
      按钮文案随输入变成「截屏(3秒)」/「截屏(立即)」, 等待期间转圈 + 提示文案

### 情报任务流程 (野外 → 情报 → 英雄之旅 → 战斗 → 退出) 已完成
- [x] `framework.js` 流程引擎补齐/修 bug 四处:
      ① **`do.opt` 的 `regionRatio` 被静默忽略** —— `_execStep` 直接把 `do.opt` 丢给 finder,
      而 finder 只认 `region`(绝对像素)。现在统一走 `_findOpt()` (复用 `_resolveRegion`)
      换算, 与 `pages.js` 的 marker 写法一致;
      ② `wait` 步骤支持 `{ min, max }` 区间随机 (原来只有固定 `ms`);
      ③ 新增 **`postDelay`** (流程级 + 步骤级, 步骤覆盖流程; 支持 `{min,max}` / `{ms}` / 数字),
      动作执行完先睡一下再识别, 免得读到界面切换动画的"半路上的画面";
      ④ **`region` 语义修正 (真机崩过)**: AutoJs6 的 `region` 是 **[x, y, 宽, 高]**,
      原来按 `[左, 上, 右, 下]` 传 → `CORNER` 之类不从 (0,0) 开始的区域会抛
      `Excessive width: region [778 + 1080] > image [1080]`。现在 `_resolveRegion` 输出
      `[x, y, 宽, 高]`, 并由 `_clampRegion` 夹回屏幕、`_fitRegionToTemplate` 撑到放得下模板;
      调试页「生成 color 特征」的 `region` 片段也同步改成 `[x, y, 宽, 高]`
- [x] `framework.js` 新增 **`flow.start`** 语义: 起点界面 == 目标界面时 (野外 → … → 野外)
      必须在 `flow.start` 写明起点, 否则第一轮识别到起点就判定"已到达目标", **一步都不走**。
      写了之后: 先离开起点界面, 再回到它才算到达
- [x] `pages.js` 按**识别优先级**重排 (书写顺序 = 优先级): `VICTORY → HERO_TIP →
      HERO_MAP → TEAM_SETUP → DAILY → INTEL → WILD → HOME`;
      新增 `WILD`(野外, 标记 `主页_城镇.png`) / `HOME` 追加 `主页_野外.png` 双保险 /
      `INTEL` 的 `intel_panel.png` 改名 `情报_页面.png`; 右下角那颗按钮统一 `CORNER` 区域
- [x] `flows.js` 重写 `intelFlow`: 6 步点击链, 全程 `tapImage` (不再有 `tapText` /
      猜的比例坐标), `postDelay:{min:500,max:900}`, 战斗后 `postDelay:2000`,
      `start:'WILD'` + `goal:'WILD'`; `dailyFlow` 也补上 `start:'HOME'` (同一个坑)
- [x] **弹窗策略改版** (用户实测反馈): 原「3 张通用弹窗按钮」方案**作废** ——
      本游戏每个弹窗的按钮文案/外观都不同, 采一张"确定"套不上别的弹窗。已删除
      `pages.js` 的 `REWARD_POPUP` 界面、`intelFlow` 的兜底步、`dailyFlow` 的
      `REWARD_POPUP` 步骤; `popups.js` 改为 `rules: []` (空规则 = 清弹窗是空操作,
      不会卡死也不会误点), 文件里留了完整模板注释
- [x] `common.js` 新增 `enterWild()` 与 `ensureGame()`, `enterHome()` 改成内部共用的
      `_enterView()`: 识别到的不是目标界面时, 若是「主城 ↔ 野外」另一边就**点右下角那颗按钮切过去**
      (野外 = 点 `主页_城镇.png` 回城, 主城 = 点 `主页_野外.png` 出城), 不再干等到超时
- [x] `tasks/intel.js` 前置改用 `Common.enterWild` (任务是野外起步, 原来用 enterHome 会空转到超时)
- [x] `config.js` 删掉已被图片识别取代的 `points.intelEntry` (死配置),
      `images.intelPanel` 改名 `情报_页面.png`

### 地基阶段 (主城识别 + 弹窗引擎) 已完成
- [x] **修掉必修 bug**: `framework.js` 的 `createContext()` 只注入 `action/finder/screen/appmgr/waiter`,
      任务里用的 `ctx.recognizer` / `ctx.nav` **全是 undefined** → 真机必崩。已补
      `recognizer` / `nav` / `popup`
- [x] **识别提速**: `_identify()` 原先每个页面各截一次屏, 现在**一轮识别只截一次**, 并在
      `finally` 里 `recycle()` (避免 OOM); 新增 `_resolveRegion()` (regionRatio → 绝对像素)
      与 `_markerOpt()`, `_matchMarker` 支持按屏幕比例限定查找区域
- [x] **弹窗引擎** (`framework.js` 新增「10b. popup」整节): `popup.scan` / `popup.clear` /
      `popup.scanImage` / `popup.diagnose` / `popup.diagnoseImage`
- [x] 弹窗规则数据 `games/whiteout/popups.js`: 核心思路是**不识别"这是哪种弹窗", 只识别
      "有没有可以关它的按钮"** (按钮图本身就是特征图, 采集最省)。防死循环: 同一规则连续
      `maxFail` 次关不掉就加入 skip 并继续下一条。
      **当前 `rules` 是空的** —— 本游戏没有可复用的通用按钮, 需要按弹窗分别采
      (`common/弹窗_<来源>_<按钮>.png`) 再往 `rules` 里加一条, 模板写在文件注释里
- [x] 任务共用前置 `games/whiteout/common.js`: `enterHome()` = `ensureAuto` →
      `ensureForeground` → 循环「清弹窗 → 识别」直到 HOME (超时返回 null);
      `clearPopups()` 包一层 `ctx.popup.clear`。`tasks/daily.js` / `tasks/intel.js` 已改用它
- [x] **删掉 `pages.js` 里所有 `text` 特征** (Unity 自绘, 永远命不中, 只会白等);
      HOME/DAILY/INTEL 统一改成 `image` + `regionRatio` (按真机实测点反推)
- [x] 桥接 + 调试页: `modules/game-runner.js` 新增 `debugScanPopups` →
      `modules/bootstrap.js` 注册 `debug-scan-popups` → 调试页新增**第 6 张卡「弹窗规则体检」**。
      「延时体检」先等 N 秒让玩家切回游戏, 只报不点 (不会误触游戏);
      未命中会写清原因: 「模板图未采集」还是「图在但没匹配上(阈值/区域)」,
      点单条/「复制结果」可把结论整段贴回来

### 待办 (下一步, 按依赖顺序)
- [x] 0. **采集 11 张模板图** —— 已完成 (实际文件名与 `assets/README.md` 早期清单不同,
      以 `pages.js` / `flows.js` 里的路径为准):
      `主页/主页_野外.png`、`主页/主页_城镇.png`、`情报/情报_入口.png`、`情报/情报_页面.png`、
      `情报/情报_英雄之旅_蓝色.png`、`情报/情报_英雄之旅_弹窗.png`(备用, 未引用)、
      `情报/情报_英雄之旅_弹窗_前去查看.png`、`情报/情报_英雄之旅_探险.png`、
      `情报/情报_英雄之旅_探险_战斗_按钮.png`、`情报/情报_英雄之旅_探险_战斗_胜利.png`、
      `情报/情报_英雄之旅_探险_战斗_退出_按钮.png`
      (情报链路上每张图**既是界面标记又是点击目标**, 所以位置要准)。
      采完界面标记切到那个界面点顶部「识别界面」看「当前界面」对不对
- [x] 1. 把设备上的图同步回工作区 `assets/` (见 `assets/README.md`「采集完怎么同步回工作区」),
      再让 App 重新拉取, 否则真机跑的还是旧缓存副本
- [ ] 2. 回填 `pages.js` / `flows.js` 的 `regionRatio`: 情报链路那批图现在**故意不写区域**
      (全屏查找, 稳但慢), 真机跑通后看日志命中点再补上, 能明显提速
- [ ] 3. 真机联调 `tasks/intel.js` (脚本页看进度 + 状态日志):
      重点看 4 处 —— 野外右下角按钮的 `CORNER` 区域对不对、
      「英雄之旅」列表项是否会被翻页/滚动影响、
      战斗结算页会不会被**奖励弹窗盖住** (盖住时识别不到 `VICTORY` → 会一直重试到超时;
      这时采一张该弹窗的关闭按钮 + 往 `popups.js` 加一条规则即可, 顺便决定要不要在
      `pages.js` 给它加界面)、
      以及 `postDelay` 500~900ms 够不够 (不够就往 `flows.js` 的 `intelFlow.postDelay` 加)
- [ ] 4. 依样给 `dailyFlow` 补真实点击链 (现在 `HOME` 那步还是猜的比例坐标,
      且 DAILY 那步还是 `tapText` —— 本游戏读不到文字, 必失败), 或先删掉 daily 任务
- [ ] 5. 完善 `DAILY` 界面 markers, 补齐未识别时的兜底动作;
      弹窗规则**按需加**: 真机撞上哪个挡路弹窗就采哪个 (见待办 3)
- [ ] 6. (后续) 悬浮调试窗 / `modules/` 冗余 shim 清理;
      删死代码 `games/_framework/*`、`games/whiteout/index.js` (入口必须是 `whiteout.js`)

### 当前卡在哪
代码侧已完工 (地基 + 情报任务 16 步流程)。无障碍已实测判定不可用 (Unity 全自绘),
所以**不再走文字特征路线**, 后续全部靠「元素采样 / 框选」采 `image` / `color` 特征 + 实测坐标。
进度卡在**"真机采样素材"**这一步, 需要离开编辑器到真机上操作:
情报任务要的 11 张图 (见待办 0) 一张都还没有, 所以现在真机跑 `intelFlow` 会停在
「未识别到已知界面」然后超时 —— 这是预期状态, 不是 bug。
注意采样出的图存在手机上, 电脑仓库 `assets/` 不会自动同步 —— 要取回请看
`/sdcard/Pictures/GofPlay/` 导出的那一份。
