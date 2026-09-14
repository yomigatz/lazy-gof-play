/**
 * 框架统一出口 (_framework)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 用法 (在具体游戏的 index.js 中):
 *   const FW = require('../_framework');
 *   class MyTask extends FW.Task { run(ctx){ ... } }
 */
'ui';

const _action = require('./action');
const _finder = require('./finder');
const _emitter = require('./emitter');
const _task = require('./task');
const _runner = require('./state-machine');

module.exports = {
    // 工具
    action: _action,
    finder: _finder,
    emitter: _emitter,
    runner: _runner,
    // 基类/工厂
    Task: _task.Task,
    createContext: _task.createContext,
    STATUS: _emitter.STATUS,
};
