/**
 * 脚本运行状态中枢 (后端内存态)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 作用:
 *  - 保存当前脚本的运行状态 (idle / running / paused / stopped / error)
 *  - 保存进度 (0~100)、当前任务、最近日志行
 *  - 前端通过 $autojs.invoke('game-status') 轮询拉取 (避免依赖双向事件推送)
 */
'ui';

// 运行状态常量
const STATUS = {
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
    STOPPED: 'stopped',
    ERROR: 'error',
};

// 全局单例状态
let _state = _createState();

function _createState() {
    return {
        status: STATUS.IDLE,
        game: null,          // 当前游戏 id
        task: null,          // 当前任务 id
        progress: 0,         // 0 ~ 100
        message: '',         // 当前步骤描述
        error: null,         // 错误信息
        startedAt: 0,        // 开始时间戳
        updatedAt: 0,        // 最后更新时间戳
        logs: [],            // 最近日志 (环形缓冲)
    };
}

const MAX_LOGS = 100;

/**
 * 重置为新状态
 */
function reset() {
    _state = _createState();
    _state.updatedAt = Date.now();
}

/**
 * 设置整体状态
 * @param {String} status STATUS 之一
 */
function setStatus(status) {
    _state.status = status;
    _state.updatedAt = Date.now();
    if (status === STATUS.RUNNING && !_state.startedAt) {
        _state.startedAt = Date.now();
    }
}

/**
 * 设置当前游戏/任务
 */
function setContext(game, task) {
    _state.game = game;
    _state.task = task;
    _state.updatedAt = Date.now();
}

/**
 * 更新进度
 * @param {Number} progress 0 ~ 100
 * @param {String} message 可选描述
 */
function setProgress(progress, message) {
    let p = Number(progress);
    if (isNaN(p)) {
        p = 0;
    }
    if (p < 0) p = 0;
    if (p > 100) p = 100;
    _state.progress = p;
    if (message != null) {
        _state.message = String(message);
    }
    _state.updatedAt = Date.now();
}

/**
 * 设置错误
 */
function setError(err) {
    _state.error = (err && err.message) ? err.message : String(err);
    _state.status = STATUS.ERROR;
    _state.updatedAt = Date.now();
}

/**
 * 追加一条运行日志 (环形缓冲, 最多 MAX_LOGS 条)
 * @param {String} msg
 */
function log(msg) {
    let line = '[' + _now() + '] ' + msg;
    _state.logs.push(line);
    if (_state.logs.length > MAX_LOGS) {
        _state.logs.splice(0, _state.logs.length - MAX_LOGS);
    }
    _state.updatedAt = Date.now();
}

function _now() {
    let d = new Date();
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

/**
 * 获取状态快照 (供前端轮询, 返回纯数据, 可 JSON 序列化)
 */
function snapshot() {
    return {
        status: _state.status,
        game: _state.game,
        task: _state.task,
        progress: _state.progress,
        message: _state.message,
        error: _state.error,
        startedAt: _state.startedAt,
        updatedAt: _state.updatedAt,
        logs: _state.logs.slice(0),
    };
}

module.exports = {
    STATUS: STATUS,
    reset: reset,
    setStatus: setStatus,
    setContext: setContext,
    setProgress: setProgress,
    setError: setError,
    log: log,
    snapshot: snapshot,
};
