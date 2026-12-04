/**
 * 无尽冬日 - 游戏入口 (games/whiteout/whiteout.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 命名说明: 入口文件不使用 index.js, 因为 jvm-npm 会以 basename 作为全局缓存键,
 * 多个游戏的 index.js 会互相冲突 ("变量 index 重复声明")。
 * 故每个游戏入口以其游戏 id 命名, 保证全项目 basename 唯一。
 *
 * 对外暴露:
 *   meta    - 游戏元信息 (id/name)
 *   tasks() - 返回任务列表 [{ id, name, description }]
 *   getTask(id) - 返回任务实例
 */

'ui';

const _config = require('./config');
// 注入 global, 供 tasks/ 使用, 避免跨目录 (../) require 的不确定性
global.__WConfig = _config;

// 先加载并注入 pages, 再加载 flows (flows 依赖 global.__WPages)
const _pages = require('./pages');
global.__WPages = _pages;

const _flows = require('./flows');
global.__WFlows = _flows;

const _popups = require('./popups');
global.__WPopups = _popups;

// 任务共用前置 (读取上面的 global, 必须在它们注入之后 require)
const _common = require('./common');
global.__WCommon = _common;

const _daily = require('./tasks/daily');
const _intel = require('./tasks/intel');

// 任务实例表
let _tasks = {
    daily: _daily,
    intel: _intel,
};

module.exports = {
    meta: {
        id: _config.id,
        name: _config.name,
        packageName: _config.packageName,
    },

    // 界面定义 (供调试面板识别使用)
    pages: _pages,
    // 流程定义
    flows: _flows,
    // 弹窗规则 (供调试面板扫描 / 任务清理使用)
    popups: _popups,

    /**
     * 返回任务清单 (用于前端展示)
     */
    tasks: function () {
        let ids = Object.keys(_tasks);
        let list = [];
        for (let i = 0; i < ids.length; i++) {
            let t = _tasks[ids[i]];
            list.push({
                id: t.id,
                name: t.name,
                description: t.description,
            });
        }
        return list;
    },

    /**
     * 按 id 获取任务实例
     */
    getTask: function (id) {
        return _tasks[id] || null;
    },

    config: _config,
};
