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
 * @param {Object} [args] {delay} 截屏前先等待的毫秒数 (留时间切到目标页面)
 */
function debugSnapshot(args) {
    init();
    var delay = Number(args && args.delay);
    if (isNaN(delay) || delay < 0) { delay = 0; }
    if (delay > 20000) { delay = 20000; }
    Log.info('[debug] snapshot: 开始截屏'
        + (delay > 0 ? (', 先等待 ' + delay + 'ms (请切到目标页面)') : ', 立即 (当前屏幕)'));
    if (delay > 0) {
        sleep(delay);
    }
    try {
        var r = _fw().debug.capture();
        if (r && r.image) {
            Log.info('[debug] snapshot: 成功, 尺寸 ' + r.width + 'x' + r.height
                + ', 包名 ' + r.package
                + ', base64 长度 ' + (r.image ? r.image.length : 0));
        } else {
            Log.warn('[debug] snapshot: 返回为空');
        }
        return r;
    } catch (e) {
        Log.error('[debug] snapshot 失败: ' + ((e && e.message) ? e.message : e));
        throw e;
    }
}

/**
 * 把特征体检表打到日志 (识别不出来时最有用的那几行)
 * @param {String} tag
 * @param {Object} r debug.identify 的返回值
 */
function _logMarkerReport(tag, r) {
    var rows = (r && r.report) ? r.report : null;
    if (!rows || !rows.length) { return; }
    Log.info(tag + ' 特征体检: ' + rows.length + ' 条');
    for (var i = 0; i < rows.length; i++) {
        var it = rows[i];
        var line = tag + '  ' + it.page + ' | ' + it.type + ' ' + it.value
            + ' | ' + (it.hit ? '命中' : '未命中');
        if (it.sim != null) {
            line += ' | 相似度 ' + it.sim + (it.threshold != null ? (' / 阈值 ' + it.threshold) : '');
            line += ' | 位置 (' + it.x + ', ' + it.y + ')';
            line += ' | 模板 ' + it.tw + 'x' + it.th;
        }
        if (it.reason) { line += ' | ' + it.reason; }
        if (it.hit) {
            Log.info(line);
        } else {
            Log.warn(line);
        }
    }
}

/**
 * 调试: 识别当前界面 (用指定游戏的 pages 定义)
 * @param {String} gameId
 */
function debugIdentify(gameId) {
    init();
    Log.info('[debug] identify: game=' + gameId + ' (实时屏幕)');
    let game = _registry().getGame(gameId);
    if (!game) {
        Log.warn('[debug] identify: 未找到游戏 ' + gameId);
        return { id: null, name: '未知(游戏未找到)', hits: [] };
    }
    try {
        var r = _fw().debug.identify(game.pages);
        Log.info('[debug] identify 结果: id=' + r.id + ', name=' + r.name
            + ', 命中特征数=' + ((r.hits && r.hits.length) || 0));
        _logMarkerReport('[debug]', r);
        return r;
    } catch (e) {
        Log.error('[debug] identify 失败: ' + ((e && e.message) ? e.message : e));
        throw e;
    }
}

/**
 * 调试: 识别指定 base64 图片中的界面 (用指定游戏的 pages 定义)
 * @param {String} gameId
 * @param {String} image base64
 */
function debugIdentifyBase64(gameId, image) {
    init();
    Log.info('[debug] identifyBase64: game=' + gameId
        + ', base64 长度=' + (image ? image.length : 0));
    let game = _registry().getGame(gameId);
    if (!game) {
        Log.warn('[debug] identifyBase64: 未找到游戏 ' + gameId);
        return { id: null, name: '未知(游戏未找到)', hits: [] };
    }
    try {
        var r = _fw().debug.identifyBase64(game.pages, image);
        Log.info('[debug] identifyBase64 结果: id=' + r.id + ', name=' + r.name
            + ', 尺寸=' + r.width + 'x' + r.height
            + ', 命中特征数=' + ((r.hits && r.hits.length) || 0));
        _logMarkerReport('[debug]', r);
        return r;
    } catch (e) {
        Log.error('[debug] identifyBase64 失败: ' + ((e && e.message) ? e.message : e));
        throw e;
    }
}

/**
 * 调试: 点击指定坐标
 * @param {Object} args { x, y }
 */
function debugTap(args) {
    init();
    args = args || {};
    Log.info('[debug] tap: (' + args.x + ', ' + args.y + ')');
    _fw().action.tap(args.x || 0, args.y || 0, 0);
    return { ok: true };
}

/**
 * 调试: 测试找图 (返回是否命中与坐标)
 * @param {Object} args { path, threshold, image(可选,base64) }
 *   不带 image: 在当前实时屏幕上找图;
 *   带 image: 在指定的上传截图上找图。
 */
function debugFindImage(args) {
    init();
    args = args || {};
    var threshold = (args.threshold != null) ? args.threshold : 0.8;
    var onUpload = !!args.image;
    Log.info('[debug] findImage: path=' + args.path
        + ', threshold=' + threshold
        + ', 范围=' + (onUpload ? '上传的截图(base64 长度 ' + args.image.length + ')' : '实时屏幕'));

    if (onUpload) {
        var b64 = _stripDataUrl(args.image);
        var img = images.fromBase64(b64);
        if (!img) {
            Log.error('[debug] findImage: 上传图片解码失败');
            return { hit: false, point: null, error: '图片解码失败' };
        }
        try {
            Log.info('[debug] findImage: 被查找图尺寸 ' + img.getWidth() + 'x' + img.getHeight());
            // 打印模板图是否可读取
            var tp = _fw().finder.assetPath(args.path);
            Log.info('[debug] findImage: 模板路径=' + tp + ', 存在=' + files.exists(tp));
            var p = _fw().finder.findImageIn(img, args.path, { threshold: threshold });
            Log.info('[debug] findImage 结果: ' + (p ? ('命中 (' + p.x + ', ' + p.y + ')') : '未命中'));
            return { hit: !!p, point: p };
        } catch (e) {
            Log.error('[debug] findImage 失败: ' + ((e && e.message) ? e.message : e));
            throw e;
        } finally {
            img.recycle();
        }
    }

    try {
        var tp2 = _fw().finder.assetPath(args.path);
        Log.info('[debug] findImage: 模板路径=' + tp2 + ', 存在=' + files.exists(tp2));
        var p2 = _fw().finder.findImage(args.path, { threshold: threshold });
        Log.info('[debug] findImage 结果: ' + (p2 ? ('命中 (' + p2.x + ', ' + p2.y + ')') : '未命中'));
        return { hit: !!p2, point: p2 };
    } catch (e) {
        Log.error('[debug] findImage(实时屏) 失败: ' + ((e && e.message) ? e.message : e));
        throw e;
    }
}

/**
 * 调试: 用当前游戏的弹窗规则扫描屏幕 (只扫不点, 安全)
 * @param {Object} args { game, image(可选, base64), delay(可选, ms) }
 *   不带 image: 扫实时屏幕 (可先 delay 几秒切回游戏);
 *   带 image: 扫指定的上传截图。
 * @returns {Object} { ok, mode, hit, rule, point, rules, items }
 *   items: 每条规则的体检结果 (命中/未命中 + 原因) —— 用来回答"图到底采到没、为什么没命中"
 */
function debugScanPopups(args) {
    init();
    args = args || {};
    let game = _registry().getGame(args.game);
    if (!game) {
        Log.warn('[debug] scanPopups: 未找到游戏 ' + args.game);
        return { ok: false, error: '未找到游戏: ' + args.game };
    }
    let defs = (game.popups && game.popups.rules) ? game.popups.rules : [];
    if (!defs.length) {
        Log.warn('[debug] scanPopups: 该游戏没有弹窗规则');
        return { ok: false, error: '该游戏没有弹窗规则 (games/' + args.game + '/popups.js)' };
    }

    // 给一个"切回游戏"的缓冲时间 (与控件树调试同一做法)
    let delay = Number(args.delay);
    if (!isNaN(delay) && delay > 0) {
        let d = Math.min(delay, 20000);
        Log.info('[debug] scanPopups: 等待 ' + d + 'ms 后扫描 (请切回游戏)');
        sleep(d);
    }

    let onUpload = !!args.image;
    Log.info('[debug] scanPopups: 规则 ' + defs.length + ' 条, 范围='
        + (onUpload ? '上传的截图(base64 长度 ' + args.image.length + ')' : '实时屏幕'));

    let logFn = function (m) { Log.info('[debug] scanPopups: ' + m); };
    let items;
    try {
        // diagnose 一次截屏就把每条规则的命中情况全算出来, 命中项从中取即可 (不重复截屏)
        if (onUpload) {
            items = _fw().popup.diagnoseImage(defs, args.image, { pages: game.pages, log: logFn });
            if (!items.length) {
                Log.error('[debug] scanPopups: 上传图片解码失败');
                return { ok: false, error: '图片解码失败' };
            }
        } else {
            items = _fw().popup.diagnose(defs, { pages: game.pages, log: logFn });
        }
    } catch (e) {
        Log.error('[debug] scanPopups 失败: ' + ((e && e.message) ? e.message : e));
        throw e;
    }

    let hitItem = null;
    for (let i = 0; i < items.length; i++) {
        let it = items[i];
        Log.info('[debug] scanPopups: [' + (it.matched ? '命中' : '未命中') + '] '
            + it.name + (it.point ? ' @(' + it.point.x + ', ' + it.point.y + ')' : '')
            + (it.reason ? ' - ' + it.reason : ''));
        if (!hitItem && it.matched) { hitItem = it; }
    }
    Log.info('[debug] scanPopups 结论: ' + (hitItem
        ? ('命中规则「' + hitItem.name + '」, 点击点 (' + hitItem.point.x + ', ' + hitItem.point.y + ')')
        : '当前没有可处理的弹窗'));

    return {
        ok: true,
        mode: onUpload ? 'upload' : 'screen',
        hit: !!hitItem,
        rule: hitItem ? { id: hitItem.id, name: hitItem.name } : null,
        point: hitItem ? hitItem.point : null,
        rules: defs.length,
        items: items,
    };
}

/**
 * 调试: 裁剪选区并存为标记图 (保存到 assets/<游戏 assetDir>/)
 * @param {Object} args { game, name, image(base64), x, y, w, h }
 */
function debugCropSave(args) {
    init();
    args = args || {};
    var game = _registry().getGame(args.game);
    if (!game) {
        Log.warn('[debug] cropSave: 未找到游戏 ' + args.game);
        return { ok: false, error: '未找到游戏: ' + args.game };
    }
    var assetDir = (game.config && game.config.assetDir) ? game.config.assetDir : '';
    if (!args.name) {
        Log.warn('[debug] cropSave: 未提供文件名');
        return { ok: false, error: '未提供文件名' };
    }
    var rel = assetDir ? (assetDir + '/' + args.name) : ('' + args.name);
    Log.info('[debug] cropSave: name=' + args.name
        + ', 选区=(' + args.x + ', ' + args.y + ') ' + args.w + 'x' + args.h
        + ', base64 长度=' + (args.image ? args.image.length : 0));
    var r = _fw().debug.cropSave(args.image, { x: args.x, y: args.y, w: args.w, h: args.h }, rel);
    if (r && r.ok) {
        Log.info('[debug] cropSave 成功: ' + r.path + ' (' + r.width + 'x' + r.height + ')'
            + (r.overwritten ? ' [覆盖同名文件]' : ''));
    } else {
        Log.error('[debug] cropSave 失败: ' + ((r && r.error) ? r.error : '未知错误'));
    }
    return r;
}

/**
 * 调试: 枚举当前屏幕的无障碍控件树 (判断 text 特征 / tapText 能否用)
 * @param {Object} args { game, delay(ms, 先等待以便切回游戏), all }
 */
function debugDumpNodes(args) {
    init();
    args = args || {};
    var delay = Number(args.delay);
    if (isNaN(delay) || delay < 0) { delay = 0; }
    Log.info('[debug] dumpNodes: 开始枚举控件树'
        + (delay > 0 ? (', 先等待 ' + delay + 'ms (请切回游戏)') : ', 立即 (当前前台窗口)'));

    var game = _registry().getGame(args.game);
    var pkg = (game && game.config && game.config.packageName) ? game.config.packageName : '';

    var r;
    try {
        r = _fw().debug.dumpNodes({ delay: delay, all: !!args.all });
    } catch (e) {
        Log.error('[debug] dumpNodes 失败: ' + ((e && e.message) ? e.message : e));
        throw e;
    }

    if (!r || r.ok === false) {
        Log.warn('[debug] dumpNodes: ' + ((r && r.error) ? r.error : '失败')
            + ' | ' + ((r && r.hint) ? r.hint : ''));
        return r;
    }

    Log.info('[debug] dumpNodes: 根控件=' + r.rootClass
        + ', 共 ' + r.total + ' 个控件 (文字 ' + r.textCount
        + ', 描述 ' + r.descCount + ', 可点击 ' + r.clickableCount
        + ', 最大深度 ' + r.maxDepth + ')'
        + (r.truncated ? ' [已达遍历上限, 结果不完整]' : ''));
    Log.info('[debug] dumpNodes: 包名=' + (r.packages.length ? r.packages.join(', ') : '-'));

    // 面板自己就是 AutoJs6 的前台窗口, 忘了切回游戏时会拿到 AutoJs6 自己的控件树
    if (pkg && r.packages.length && r.packages.indexOf(pkg) < 0) {
        r.warning = '控件树里没有 ' + pkg + ', 当前前台窗口不是游戏 (可能是 AutoJs6 自己), '
            + '请用「延时扫描」并在这段时间切回游戏';
        Log.warn('[debug] dumpNodes: ' + r.warning);
    }

    var list = r.nodes || [];
    var show = list.length > 30 ? 30 : list.length;
    for (var i = 0; i < show; i++) {
        var n = list[i];
        Log.info('[debug]   #' + i + ' "' + (n.text || n.desc) + '"'
            + ' @(' + n.x + ', ' + n.y + ') ' + n.w + 'x' + n.h
            + (n.clickable ? ' [可点击]' : '') + ' <' + n.cls + '>');
    }
    if (list.length > show) {
        Log.info('[debug]   ... 其余 ' + (list.length - show) + ' 个节点见调试面板');
    }
    Log.info('[debug] dumpNodes 结论: ' + r.hint);
    return r;
}

/**
 * 调试: 元素采样 (一次点击同时拿到 color 特征 + 裁好的标记图)
 * @param {Object} args { game, image(base64), x, y, pad, size, tolerance, name, save }
 *   save=true 时用 name 存到 assets/<assetDir>/<name>
 */
function debugSampleAt(args) {
    init();
    args = args || {};
    var game = _registry().getGame(args.game);
    if (!game) {
        Log.warn('[debug] sampleAt: 未找到游戏 ' + args.game);
        return { ok: false, error: '未找到游戏: ' + args.game };
    }
    var assetDir = (game.config && game.config.assetDir) ? game.config.assetDir : '';
    var relPath = null;
    if (args.save) {
        if (!args.name) {
            Log.warn('[debug] sampleAt: 勾了自动保存但没给文件名');
            return { ok: false, error: '未提供文件名' };
        }
        relPath = assetDir ? (assetDir + '/' + args.name) : ('' + args.name);
    }
    Log.info('[debug] sampleAt: 点=(' + args.x + ', ' + args.y + ')'
        + (args.rect ? ', 手动框=' + args.rect : '')
        + ', pad=' + args.pad + ', size=' + args.size + ', tolerance=' + args.tolerance
        + ', 保存=' + (relPath ? relPath : '否')
        + ', base64 长度=' + (args.image ? args.image.length : 0));

    var r;
    try {
        r = _fw().debug.sampleAt({
            image: args.image,
            x: args.x,
            y: args.y,
            rect: args.rect,
            pad: args.pad,
            size: args.size,
            tolerance: args.tolerance,
            relPath: relPath,
        });
    } catch (e) {
        Log.error('[debug] sampleAt 失败: ' + ((e && e.message) ? e.message : e));
        throw e;
    }

    if (!r || r.ok === false) {
        Log.warn('[debug] sampleAt: ' + ((r && r.error) ? r.error : '失败'));
        return r;
    }
    Log.info('[debug] sampleAt: 点色=' + r.color.pointHex + ', 邻域主色=' + r.color.hex
        + ' (纯度 ' + Math.round(r.color.purity * 100) + '%'
        + (r.color.uniform ? '' : ', 不纯') + ')');
    Log.info('[debug] sampleAt: 全图命中≈' + (r.scan.capped ? '500+' : r.scan.hits)
        + ' 处 / 抽样 ' + r.scan.samples + ' 点 (步长 ' + r.scan.step + 'px), 分布范围 '
        + r.scan.spread[0] + 'x' + r.scan.spread[1]);
    Log.info('[debug] sampleAt 结论: ' + r.hint);
    return r;
}

/** 去掉 data:image/...;base64, 前缀 */
function _stripDataUrl(b64) {
    if (!b64) { return b64; }
    var idx = b64.indexOf('base64,');
    if (idx >= 0) {
        return b64.substring(idx + 7);
    }
    return b64;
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
    debugCropSave: debugCropSave,
    debugDumpNodes: debugDumpNodes,
    debugSampleAt: debugSampleAt,
    debugScanPopups: debugScanPopups,
};
