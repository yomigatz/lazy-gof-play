/**
 * 无尽冬日 - 游戏入口
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 对外暴露:
 *   meta    - 游戏元信息 (id/name)
 *   tasks() - 返回任务列表 [{ id, name, description }]
 *   getTask(id) - 返回任务实例
 */
'ui';

const Config = require('./config');
// 注入 global, 供 tasks/ 使用, 避免跨目录 (../) require 的不确定性
global.__WConfig = Config;

const _daily = require('./tasks/daily');
const _intel = require('./tasks/intel');

// 任务实例表
let _tasks = {
    daily: _daily,
    intel: _intel,
};

module.exports = {
    meta: {
        id: Config.id,
        name: Config.name,
        packageName: Config.packageName,
    },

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

    config: Config,
};
