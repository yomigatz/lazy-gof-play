/**
 * 任务基类 (_framework)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 每个具体任务继承 Task, 实现 run(ctx) 方法。
 * ctx 提供: 日志 / 进度 / 停止检查 / 框架工具 (action/finder)
 */
'ui';

const Emitter = require('./emitter');
const Action = require('./action');
const Finder = require('./finder');

/**
 * 运行上下文 (传给任务的 run 方法)
 * 任务通过 ctx 与外界交互, 不直接依赖 UI。
 */
function createContext(options) {
    
    options = options || {};
    let _cancelled = false;

    let ctx = {
        // 共享工具
        action: Action,
        finder: Finder,
        game: options.game || '',
        task: options.task || '',

        /** 日志 (写到状态中枢) */
        log: function (msg) {
            Emitter.log('[' + (options.task || '') + '] ' + msg);
        },
        /** 更新进度 0~100 */
        progress: function (p, msg) {
            Emitter.setProgress(p, msg);
        },
        /** 检查是否应停止 (任务应定期调用) */
        isCancelled: function () {
            return _cancelled;
        },
        /** 检查停止并抛异常 (便捷版) */
        checkCancelled: function () {
            if (_cancelled) {
                throw new Error('__CANCELLED__');
            }
        },
        /** 拟人化休眠 (可分片以响应取消) */
        sleep: function (ms) {
            let remain = ms;
            let slice = 200;
            while (remain > 0) {
                ctx.checkCancelled();
                let s = (remain < slice) ? remain : slice;
                sleep(s);
                remain -= s;
            }
        },
        /** 内部: 标记取消 */
        _cancel: function () {
            _cancelled = true;
        },
    };
    return ctx;
}

/**
 * 任务基类
 */
class Task {
    /**
     * @param {Object} def { id, name, description }
     */
    constructor(def) {
        def = def || {};
        this.id = def.id || 'task';
        this.name = def.name || this.id;
        this.description = def.description || '';
    }

    /**
     * 子类必须覆写: 执行任务逻辑
     * @param {Object} ctx 上下文
     */
    run(ctx) {
        throw new Error('Task.run(ctx) 未实现: ' + this.id);
    }
}

module.exports = {
    Task: Task,
    createContext: createContext,
};
