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

### 规则 4: 别改 simple/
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
> - 关键约束见本文件第 5 节 (Rhino 不支持 class/for...of 等; basename 唯一; global 注入)
> 下一步: 往 `assets/whiteout/` 放真实标记图, 调 `pages.js` 识别, 填 `flows.js` 坐标。

---

## 7. 当前进度 & 待办

### 已完成
- [x] 六 Tab 界面骨架
- [x] 状态机脚本框架 (action/finder/screen/appmgr/waiter/recognizer/nav/debug)
- [x] 无尽冬日示例目录 (config/pages/flows/tasks)
- [x] 调试面板 (截屏/上传截图/识别/点选/找图测试)
- [x] 包名更新为 `com.gof.china`

### 待办 (下一步)
- [ ] 往 `assets/whiteout/` 放入各界面**标记图** (先做"主城")
- [ ] 用调试面板「上传截图 → 识别」验证 `pages.js` 的 `HOME` 特征
- [ ] 依次完善 `DAILY` / `INTEL` / `REWARD_POPUP` 界面的 markers
- [ ] 用调试面板「点选坐标」获取各入口按钮坐标, 填入 `flows.js`
- [ ] 真机联调 `tasks/daily.js`、`tasks/intel.js`
- [ ] (后续) 悬浮调试窗 / 延迟截屏等调试增强
