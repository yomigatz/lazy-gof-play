/**
 * 运行调度 (_framework) - 脚本主循环 / 线程 / 停止控制
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 设计:
 *  - start(): 在子线程启动, 依次执行任务的 run(ctx)
 *  - stop():  协作式取消 (通过 ctx._cancel, 任务需定期 checkCancelled)
 *  - 状态通过 emitter 上报, 前端轮询 game-status 获取
 */
'ui';

const Emitter = require('./emitter');
const TaskModule = require('./task');

// 当前运行线程与上下文
let _thread = null;
let _ctx = null;

/**
 * 是否正在运行
 */
function isRunning() {
    return _thread != null && Emitter.snapshot().status === Emitter.STATUS.RUNNING;
}

/**
 * 启动任务
 * @param {Object} options { game, task, instance: Task, onDone: fn }
 * @returns {Boolean}
 */
function start(options) {
    options = options || {};
    if (isRunning()) {
        Emitter.log('已有任务在运行, 忽略本次启动');
        return false;
    }

    let instance = options.instance;
    if (!instance || typeof instance.run !== 'function') {
        Emitter.setError(new Error('无效的任务实例'));
        return false;
    }

    Emitter.reset();
    Emitter.setContext(options.game || '', options.task || instance.id || '');
    _ctx = TaskModule.createContext({ game: options.game, task: Emitter.snapshot().task });
    Emitter.setStatus(Emitter.STATUS.RUNNING);
    Emitter.log('开始任务: ' + (options.game || '-') + ' / ' + (Emitter.snapshot().task));

    _thread = threads.start(function () {
        try {
            instance.run(_ctx);
            // 若任务内部未主动停止, 这里标记为完成
            if (Emitter.snapshot().status === Emitter.STATUS.RUNNING) {
                Emitter.setProgress(100, '任务完成');
                Emitter.setStatus(Emitter.STATUS.STOPPED);
                Emitter.log('任务结束');
            }
        } catch (e) {
            if (e && e.message === '__CANCELLED__') {
                Emitter.setStatus(Emitter.STATUS.STOPPED);
                Emitter.log('任务已被用户停止');
            } else {
                Emitter.setError(e);
                Emitter.log('任务异常: ' + ((e && e.message) ? e.message : e));
            }
        } finally {
            _thread = null;
            _ctx = null;
            if (typeof options.onDone === 'function') {
                try {
                    options.onDone(Emitter.snapshot());
                } catch (err) {
                    // ignore
                }
            }
        }
    });

    return true;
}

/**
 * 请求停止当前任务 (协作式)
 * @returns {Boolean} 是否有任务被请求停止
 */
function stop() {
    if (!_thread) {
        return false;
    }
    Emitter.setStatus(Emitter.STATUS.STOPPED);
    Emitter.log('收到停止请求, 等待任务响应...');
    if (_ctx) {
        _ctx._cancel();
    }
    return true;
}

/**
 * 暂停 (协作式, 需要任务轮询)
 */
function pause() {
    if (isRunning()) {
        Emitter.setStatus(Emitter.STATUS.PAUSED);
        Emitter.log('任务已暂停');
    }
    return true;
}

/**
 * 恢复
 */
function resume() {
    let s = Emitter.snapshot();
    if (s.status === Emitter.STATUS.PAUSED) {
        Emitter.setStatus(Emitter.STATUS.RUNNING);
        Emitter.log('任务已恢复');
    }
    return true;
}

module.exports = {
    isRunning: isRunning,
    start: start,
    stop: stop,
    pause: pause,
    resume: resume,
};
