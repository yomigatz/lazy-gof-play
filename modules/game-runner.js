/**
 * 游戏脚本运行调度器 (modules/game-runner.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 作用: 作为 bootstrap 的 handler 与 games/ 框架之间的桥接层。
 *  - 列出游戏/任务
 *  - 启动/停止任务
 *  - 查询运行状态 (前端轮询)
 */
'ui';

const Log = require('./log-util');
// 框架与游戏注册表由 main.js 注入 global (避免跨目录 ../ require)
// 在函数内懒取, 保证 main.js 已完成注入
function _fw() { return global.__FW; }
function _registry() { return global.__Games; }

let _inited = false;

/**
 * 初始化 (只执行一次)
 */
function init() {
    if (_inited) {
        return;
    }
    // 资源根目录: <脚本目录>/assets
    _fw().finder.init(files.join(files.path(''), 'assets'));
    _inited = true;
    Log.info('game-runner 初始化完成');
}

/**
 * 列出所有游戏
 */
function listGames() {
    init();
    return _registry().listGames();
}

/**
 * 列出某游戏的任务
 */
function listTasks(gameId) {
    init();
    return _registry().listTasks(gameId);
}

/**
 * 启动任务
 * @param {Object} args { game, task }
 * @returns {Object} { ok, error }
 */
function start(args) {
    init();
    args = args || {};
    let game = _registry().getGame(args.game);
    if (!game) {
        return { ok: false, error: '未找到游戏: ' + args.game };
    }
    let instance = game.getTask(args.task);
    if (!instance) {
        return { ok: false, error: '未找到任务: ' + args.task };
    }
    let ok = _fw().runner.start({ game: args.game, task: args.task, instance: instance });
    return { ok: ok, error: ok ? null : '启动失败 (可能有任务在运行)' };
}

/**
 * 停止任务
 */
function stop() {
    let ok = _fw().runner.stop();
    return { ok: ok, error: ok ? null : '当前没有运行中的任务' };
}

/**
 * 暂停/恢复
 */
function pause() {
    _fw().runner.pause();
    return { ok: true };
}

function resume() {
    _fw().runner.resume();
    return { ok: true };
}

/**
 * 获取状态快照 (前端轮询)
 */
function status() {
    return _fw().emitter.snapshot();
}

/**
 * 清空状态日志
 */
function clearLogs() {
    _fw().emitter.reset();
    return { ok: true };
}

/**
 * 调试: 截屏 (返回 base64 与尺寸/当前包名)
 */
function debugSnapshot() {
    init();
    return _fw().debug.capture();
}

/**
 * 调试: 识别当前界面 (用指定游戏的 pages 定义)
 * @param {String} gameId
 */
function debugIdentify(gameId) {
    init();
    let game = _registry().getGame(gameId);
    if (!game) {
        return { id: null, name: '未知(游戏未找到)', hits: [] };
    }
    return _fw().debug.identify(game.pages);
}

/**
 * 调试: 识别指定 base64 图片中的界面 (用指定游戏的 pages 定义)
 * @param {String} gameId
 * @param {String} image base64
 */
function debugIdentifyBase64(gameId, image) {
    init();
    let game = _registry().getGame(gameId);
    if (!game) {
        return { id: null, name: '未知(游戏未找到)', hits: [] };
    }
    return _fw().debug.identifyBase64(game.pages, image);
}

/**
 * 调试: 点击指定坐标
 * @param {Object} args { x, y }
 */
function debugTap(args) {
    init();
    args = args || {};
    _fw().action.tap(args.x || 0, args.y || 0, 0);
    return { ok: true };
}

/**
 * 调试: 测试找图 (返回是否命中与坐标)
 * @param {Object} args { path, threshold }
 */
function debugFindImage(args) {
    init();
    args = args || {};
    let p = _fw().finder.findImage(args.path, { threshold: args.threshold });
    return { hit: !!p, point: p };
}

module.exports = {
    init: init,
    listGames: listGames,
    listTasks: listTasks,
    start: start,
    stop: stop,
    pause: pause,
    resume: resume,
    status: status,
    clearLogs: clearLogs,
    debugSnapshot: debugSnapshot,
    debugIdentify: debugIdentify,
    debugIdentifyBase64: debugIdentifyBase64,
    debugTap: debugTap,
    debugFindImage: debugFindImage,
};
