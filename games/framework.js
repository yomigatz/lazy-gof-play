/**
 * 游戏脚本通用框架 (games/framework.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 说明:
 *  - 本文件将原本拆分在 _framework/ 下的多个模块合并为单文件。
 *    原因: AutoJs6 的 jvm-npm 会把每个模块的 basename 作为全局变量缓存,
 *    当一个模块被多处 require 时会产生 "变量 X 重复声明 (已存在 var X)"。
 *    合并为单文件后, 内部无需互相 require, 彻底规避该问题。
 *
 * 对外导出:
 *  - action   : 无障碍操作 (点击/滑动/输入)
 *  - finder   : 找图/找色/等待控件
 *  - emitter  : 运行状态中枢 (前端轮询用)
 *  - runner   : 主循环 / 子线程 / 停止控制
 *  - Task     : 任务基类
 *  - STATUS   : 状态常量
 */

'ui';

// ============================================================
// 1. emitter - 运行状态中枢
// ============================================================

var STATUS = {
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
    STOPPED: 'stopped',
    ERROR: 'error',
};

var _state = _createState();
var MAX_LOGS = 100;

function _createState() {
    return {
        status: STATUS.IDLE,
        game: null,
        task: null,
        progress: 0,
        message: '',
        error: null,
        startedAt: 0,
        updatedAt: 0,
        logs: [],
    };
}

function _now() {
    var d = new Date();
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

var emitter = {
    STATUS: STATUS,

    reset: function () {
        _state = _createState();
        _state.updatedAt = Date.now();
    },

    setStatus: function (status) {
        _state.status = status;
        _state.updatedAt = Date.now();
        if (status === STATUS.RUNNING && !_state.startedAt) {
            _state.startedAt = Date.now();
        }
    },

    setContext: function (game, task) {
        _state.game = game;
        _state.task = task;
        _state.updatedAt = Date.now();
    },

    setProgress: function (progress, message) {
        var p = Number(progress);
        if (isNaN(p)) { p = 0; }
        if (p < 0) { p = 0; }
        if (p > 100) { p = 100; }
        _state.progress = p;
        if (message != null) {
            _state.message = String(message);
        }
        _state.updatedAt = Date.now();
    },

    setError: function (err) {
        _state.error = (err && err.message) ? err.message : String(err);
        _state.status = STATUS.ERROR;
        _state.updatedAt = Date.now();
    },

    log: function (msg) {
        var line = '[' + _now() + '] ' + msg;
        _state.logs.push(line);
        if (_state.logs.length > MAX_LOGS) {
            _state.logs.splice(0, _state.logs.length - MAX_LOGS);
        }
        _state.updatedAt = Date.now();
    },

    snapshot: function () {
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
    },
};

// ============================================================
// 2. action - 无障碍/手势动作
// ============================================================

var _minDelay = 120;
var _maxDelay = 320;

function _randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function _sleepRandom(min, max) {
    var a = (min != null) ? min : _minDelay;
    var b = (max != null) ? max : _maxDelay;
    if (b < a) { b = a; }
    sleep(_randomInt(a, b));
}

var action = {
    setDelayRange: function (min, max) {
        if (min != null) { _minDelay = min; }
        if (max != null) { _maxDelay = max; }
    },

    randomInt: _randomInt,
    sleepRandom: _sleepRandom,

    tap: function (x, y, offset) {
        var o = (offset != null) ? offset : 6;
        var rx = x + _randomInt(-o, o);
        var ry = y + _randomInt(-o, o);
        click(rx, ry);
        _sleepRandom();
        return true;
    },

    longTap: function (x, y, duration) {
        var d = (duration != null) ? duration : _randomInt(600, 900);
        longClick(x, y, d);
        _sleepRandom();
        return true;
    },

    swipeXY: function (x1, y1, x2, y2, duration) {
        var d = (duration != null) ? duration : _randomInt(300, 500);
        swipe(x1, y1, x2, y2, d);
        _sleepRandom();
        return true;
    },

    tapText: function (text, timeout) {
        var c = textContains(text).findOne((timeout != null) ? timeout : 3000);
        if (!c) { return false; }
        var b = c.bounds();
        if (!b) { return false; }
        return action.tap(Math.floor((b.left + b.right) / 2), Math.floor((b.top + b.bottom) / 2));
    },

    input: function (ctrl, text) {
        if (!ctrl) { return false; }
        ctrl.setText(text);
        _sleepRandom();
        return true;
    },

    goBack: function () {
        global.back();
        _sleepRandom();
        return true;
    },

    goHome: function () {
        global.home();
        _sleepRandom();
        return true;
    },

    ensureAuto: function () {
        if (!auto || !auto.isRunning || !auto.isRunning()) {
            throw new Error('无障碍服务未启用, 请在设置中开启 AutoJs6 的无障碍服务');
        }
        return true;
    },
};

// ============================================================
// 3. finder - 找图/找色/等待控件
// ============================================================

var _assetRoot = null;

function _assetPath(relPath) {
    if (!_assetRoot) {
        _assetRoot = files.join(files.path(''), 'assets');
    }
    if (relPath.charAt(0) === '/') {
        return relPath;
    }
    return files.join(_assetRoot, relPath);
}

/**
 * 在给定"屏幕图"中查找模板图
 * @param {Image} screenImg
 * @param {Image} tmplImg
 * @param {Number} threshold
 * @param {Object} opt { region }
 */
function _findImageIn(screenImg, tmplImg, threshold, opt) {
    opt = opt || {};
    var p;
    if (opt.region) {
        var r = opt.region;
        p = images.findImage(screenImg, tmplImg, {
            threshold: threshold,
            region: [r[0], r[1], r[2], r[3]],
        });
    } else {
        p = images.findImage(screenImg, tmplImg, { threshold: threshold });
    }
    if (!p) { return null; }
    return { x: p.x, y: p.y, similarity: threshold };
}

/**
 * 在给定"屏幕图"中查找颜色
 * @param {Image} screenImg
 * @param {String} colorHex
 * @param {Object} opt { threshold, region }
 */
function _findColorIn(screenImg, colorHex, opt) {
    opt = opt || {};
    var color = colors.parseColor(colorHex);
    var findOpt = { threshold: (opt.threshold != null) ? opt.threshold : 4 };
    if (opt.region) {
        var r = opt.region;
        findOpt.region = [r[0], r[1], r[2], r[3]];
    }
    var p = images.findColor(screenImg, color, findOpt);
    if (!p) { return null; }
    return { x: p.x, y: p.y };
}

var finder = {
    init: function (dir) {
        _assetRoot = dir || files.join(files.path(''), 'assets');
    },
    assetPath: _assetPath,

    findImage: function (relPath, opt) {
        opt = opt || {};
        var threshold = (opt.threshold != null) ? opt.threshold : 0.8;
        var img = images.read(_assetPath(relPath));
        if (!img) { return null; }
        try {
            var screenImg = captureScreen();
            return _findImageIn(screenImg, img, threshold, opt);
        } finally {
            img.recycle();
        }
    },

    /**
     * 在指定图片中找图 (用于调试: 用上传的截图匹配)
     * @param {Image} screenImg 作为"屏幕"的图片
     * @param {String} relPath 模板相对路径
     */
    findImageIn: function (screenImg, relPath, opt) {
        opt = opt || {};
        var threshold = (opt.threshold != null) ? opt.threshold : 0.8;
        var img = images.read(_assetPath(relPath));
        if (!img) { return null; }
        try {
            return _findImageIn(screenImg, img, threshold, opt);
        } finally {
            img.recycle();
        }
    },

    waitImage: function (relPath, timeout, opt) {
        var total = (timeout != null) ? timeout : 5000;
        var step = 400;
        var elapsed = 0;
        while (elapsed < total) {
            var p = finder.findImage(relPath, opt);
            if (p) { return p; }
            sleep(step);
            elapsed += step;
        }
        return null;
    },

    tapImage: function (relPath, timeout, opt) {
        var p = finder.waitImage(relPath, timeout, opt);
        if (!p) { return false; }
        return action.tap(p.x, p.y);
    },

    findColor: function (colorHex, opt) {
        opt = opt || {};
        var img = captureScreen();
        return _findColorIn(img, colorHex, opt);
    },

    /**
     * 在指定图片中找色 (用于调试)
     */
    findColorIn: function (screenImg, colorHex, opt) {
        return _findColorIn(screenImg, colorHex, opt);
    },

    waitColor: function (colorHex, timeout, opt) {
        var total = (timeout != null) ? timeout : 5000;
        var step = 400;
        var elapsed = 0;
        while (elapsed < total) {
            var p = finder.findColor(colorHex, opt);
            if (p) { return p; }
            sleep(step);
            elapsed += step;
        }
        return null;
    },

    matchColor: function (x, y, colorHex, threshold) {
        var th = (threshold != null) ? threshold : 4;
        var img = captureScreen();
        var c = images.pixel(img, x, y);
        var target = colors.parseColor(colorHex);
        var diff = Math.abs(colors.red(c) - colors.red(target))
            + Math.abs(colors.green(c) - colors.green(target))
            + Math.abs(colors.blue(c) - colors.blue(target));
        return diff <= th * 3;
    },

    waitText: function (text, timeout) {
        return textContains(text).findOne((timeout != null) ? timeout : 3000);
    },

    waitOnce: function (selector, timeout) {
        return selector.findOne((timeout != null) ? timeout : 3000);
    },

    exists: function (selector) {
        return selector.exists();
    },
};

// ============================================================
// 4. task - 任务基类 + 运行上下文
// ============================================================

function createContext(options) {
    options = options || {};
    var _cancelled = false;

    var ctx = {
        action: action,
        finder: finder,
        screen: screen,
        appmgr: appmgr,
        waiter: waiter,
        game: options.game || '',
        task: options.task || '',

        log: function (msg) {
            emitter.log('[' + (options.task || '') + '] ' + msg);
        },
        progress: function (p, msg) {
            emitter.setProgress(p, msg);
        },
        isCancelled: function () {
            return _cancelled;
        },
        checkCancelled: function () {
            if (_cancelled) {
                throw new Error('__CANCELLED__');
            }
        },
        sleep: function (ms) {
            var remain = ms;
            var slice = 200;
            while (remain > 0) {
                ctx.checkCancelled();
                var s = (remain < slice) ? remain : slice;
                sleep(s);
                remain -= s;
            }
        },
        _cancel: function () {
            _cancelled = true;
        },
    };
    return ctx;
}

/**
 * 任务基类 (ES5 原型式, 因 Rhino 不支持 ES6 class 语法)
 * @param {Object} def { id, name, description }
 */
function Task(def) {
    def = def || {};
    this.id = def.id || 'task';
    this.name = def.name || this.id;
    this.description = def.description || '';
}

Task.prototype.run = function (ctx) {
    throw new Error('Task.run(ctx) 未实现: ' + this.id);
};

/**
 * 创建一个继承自 Task 的子类构造函数 (ES5 继承辅助)
 * 用法:
 *   var MyTask = FW.defineTask(function MyTask() {
 *       FW.Task.call(this, { id: 'x', name: 'X' });
 *   });
 *   MyTask.prototype.run = function (ctx) { ... };
 * @param {Function} ctor 子类构造函数 (内部需调用 FW.Task.call(this, def))
 */
function defineTask(ctor) {
    ctor.prototype = Object.create(Task.prototype);
    ctor.prototype.constructor = ctor;
    return ctor;
}

// ============================================================
// 5. runner - 主循环 / 子线程 / 停止控制
// ============================================================

var _thread = null;
var _ctx = null;

function _isRunning() {
    return _thread != null && emitter.snapshot().status === emitter.STATUS.RUNNING;
}

var runner = {
    isRunning: _isRunning,

    start: function (options) {
        options = options || {};
        if (_isRunning()) {
            emitter.log('已有任务在运行, 忽略本次启动');
            return false;
        }

        var instance = options.instance;
        if (!instance || typeof instance.run !== 'function') {
            emitter.setError(new Error('无效的任务实例'));
            return false;
        }

        emitter.reset();
        emitter.setContext(options.game || '', options.task || instance.id || '');
        _ctx = createContext({ game: options.game, task: emitter.snapshot().task });
        emitter.setStatus(emitter.STATUS.RUNNING);
        emitter.log('开始任务: ' + (options.game || '-') + ' / ' + (emitter.snapshot().task));

        _thread = threads.start(function () {
            try {
                instance.run(_ctx);
                if (emitter.snapshot().status === emitter.STATUS.RUNNING) {
                    emitter.setProgress(100, '任务完成');
                    emitter.setStatus(emitter.STATUS.STOPPED);
                    emitter.log('任务结束');
                }
            } catch (e) {
                if (e && e.message === '__CANCELLED__') {
                    emitter.setStatus(emitter.STATUS.STOPPED);
                    emitter.log('任务已被用户停止');
                } else {
                    emitter.setError(e);
                    emitter.log('任务异常: ' + ((e && e.message) ? e.message : e));
                }
            } finally {
                _thread = null;
                _ctx = null;
                if (typeof options.onDone === 'function') {
                    try {
                        options.onDone(emitter.snapshot());
                    } catch (err) {
                        // ignore
                    }
                }
            }
        });

        return true;
    },

    stop: function () {
        if (!_thread) {
            return false;
        }
        emitter.setStatus(emitter.STATUS.STOPPED);
        emitter.log('收到停止请求, 等待任务响应...');
        if (_ctx) {
            _ctx._cancel();
        }
        return true;
    },

    pause: function () {
        if (_isRunning()) {
            emitter.setStatus(emitter.STATUS.PAUSED);
            emitter.log('任务已暂停');
        }
        return true;
    },

    resume: function () {
        var s = emitter.snapshot();
        if (s.status === emitter.STATUS.PAUSED) {
            emitter.setStatus(emitter.STATUS.RUNNING);
            emitter.log('任务已恢复');
        }
        return true;
    },
};

// ============================================================
// 6. screen - 屏幕尺寸 / 坐标换算
// ============================================================

var screen = {
    width: function () {
        return device.width;
    },
    height: function () {
        return device.height;
    },
    /**
     * 按"设计分辨率"把比例坐标换算成当前设备实际坐标
     * @param {Number} rx 0~1 之间的横向比例
     * @param {Number} ry 0~1 之间的纵向比例
     */
    byRatio: function (rx, ry) {
        return {
            x: Math.round(device.width * rx),
            y: Math.round(device.height * ry),
        };
    },
    /** 百分比 (0~100) 坐标 */
    byPercent: function (px, py) {
        return {
            x: Math.round(device.width * px / 100),
            y: Math.round(device.height * py / 100),
        };
    },
};

// ============================================================
// 7. appmgr - 应用/前台管理
// ============================================================

var appmgr = {
    /** 当前前台包名 */
    current: function () {
        return currentPackage();
    },

    /** 指定包名是否在前台 */
    isForeground: function (pkg) {
        return currentPackage() === pkg;
    },

    /** 拉起应用 (若已启动则切回前台) */
    launch: function (pkg) {
        app.launchPackage(pkg);
        return true;
    },

    /**
     * 确保应用在前台: 不在则拉起, 并等待到前台
     * @param {String} pkg 包名
     * @param {Object} opt { timeout, interval }
     * @returns {Boolean}
     */
    ensureForeground: function (pkg, opt) {
        opt = opt || {};
        var timeout = (opt.timeout != null) ? opt.timeout : 20000;
        var interval = (opt.interval != null) ? opt.interval : 500;
        if (appmgr.isForeground(pkg)) {
            return true;
        }
        appmgr.launch(pkg);
        var elapsed = 0;
        while (elapsed < timeout) {
            if (appmgr.isForeground(pkg)) {
                return true;
            }
            sleep(interval);
            elapsed += interval;
        }
        return appmgr.isForeground(pkg);
    },

    /** 回到桌面 */
    home: function () {
        home();
        return true;
    },

    /** 返回键 */
    back: function () {
        back();
        return true;
    },
};

// ============================================================
// 8. await - 轮询等待 (可被"停止"打断)
// ============================================================

/**
 * 通用轮询等待
 * @param {Function} condFn 返回真值即结束
 * @param {Object} opt { timeout, interval, ctx, desc }
 * @returns 条件函数的返回值 (或 null)
 */
function _waitFor(condFn, opt) {
    opt = opt || {};
    var timeout = (opt.timeout != null) ? opt.timeout : 5000;
    var interval = (opt.interval != null) ? opt.interval : 300;
    var ctx = opt.ctx || null;
    var elapsed = 0;
    while (true) {
        if (ctx && ctx.isCancelled && ctx.isCancelled()) {
            return null;
        }
        var r = condFn();
        if (r) {
            return r;
        }
        if (elapsed >= timeout) {
            return null;
        }
        sleep(interval);
        elapsed += interval;
    }
}

var waiter = {
    waitFor: _waitFor,

    /** 等待图片出现, 返回 {x, y} */
    image: function (relPath, opt) {
        opt = opt || {};
        return _waitFor(function () {
            return finder.findImage(relPath, opt);
        }, opt);
    },

    /** 等待文字出现, 返回控件 */
    text: function (text, opt) {
        opt = opt || {};
        return _waitFor(function () {
            return textContains(text).findOnce();
        }, opt);
    },

    /** 等待颜色出现, 返回 {x, y} */
    color: function (colorHex, opt) {
        opt = opt || {};
        return _waitFor(function () {
            return finder.findColor(colorHex, opt);
        }, opt);
    },

    /** 等待包名到前台 */
    foreground: function (pkg, opt) {
        opt = opt || {};
        return _waitFor(function () {
            return appmgr.isForeground(pkg) ? true : null;
        }, opt);
    },

    /** 等待任意条件成立 */
    until: function (condFn, opt) {
        return _waitFor(condFn, opt);
    },
};

// ============================================================
// 9. recognizer - 多特征界面识别 (混合: 图/文字/色/包名)
// ============================================================

/**
 * 检测单个特征是否命中
 * @param {Object} marker { type:'image'|'text'|'color'|'pkg', value, opt }
 * @param {Image} screenImg 可选: 在指定静态图上匹配 (调试用); 不传则用实时屏幕
 * @returns {Object|null} 命中信息
 */
function _matchMarker(marker, screenImg) {
    var type = marker.type;
    var value = marker.value;
    var opt = marker.opt || {};
    if (type === 'image') {
        var p = screenImg ? finder.findImageIn(screenImg, value, opt) : finder.findImage(value, opt);
        return p ? { type: type, point: p, value: value } : null;
    }
    if (type === 'text') {
        // 文字识别依赖无障碍, 只能对实时屏幕; 静态图上无法识别
        if (screenImg) { return null; }
        var c = textContains(value).findOnce();
        if (!c) { return null; }
        var b = c.bounds();
        var cx = b ? Math.floor((b.left + b.right) / 2) : 0;
        var cy = b ? Math.floor((b.top + b.bottom) / 2) : 0;
        return { type: type, point: { x: cx, y: cy }, value: value, control: c };
    }
    if (type === 'color') {
        var cp = screenImg ? finder.findColorIn(screenImg, value, opt) : finder.findColor(value, opt);
        return cp ? { type: type, point: cp, value: value } : null;
    }
    if (type === 'pkg') {
        if (screenImg) { return null; }
        return appmgr.isForeground(value) ? { type: type, value: value } : null;
    }
    return null;
}

/**
 * 识别当前处于哪个界面
 * @param {Object} pages 界面定义表 { ID: { name, markers, match } }
 * @param {Image} screenImg 可选: 在指定静态图上识别 (调试用)
 * @returns {Object|null} { id, name, hits } 或 null
 */
function _identify(pages, screenImg) {
    var ids = Object.keys(pages);
    for (var i = 0; i < ids.length; i++) {
        var id = ids[i];
        var page = pages[id];
        var markers = page.markers || [];
        var matchAll = (page.match === 'all');
        var hits = [];
        var allHit = true;
        for (var j = 0; j < markers.length; j++) {
            var r = _matchMarker(markers[j], screenImg);
            if (r) {
                hits.push(r);
            } else {
                allHit = false;
            }
        }
        if (markers.length === 0) { continue; }
        if (matchAll ? allHit : (hits.length > 0)) {
            return { id: id, name: page.name || id, hits: hits };
        }
    }
    return null;
}

var recognizer = {
    matchMarker: _matchMarker,
    identify: _identify,

    /**
     * 持续识别直到目标界面出现
     * @param {Object} pages
     * @param {String|Array} targetIds 目标界面 id (可多个)
     * @param {Object} opt { timeout, interval, ctx }
     */
    waitPage: function (pages, targetIds, opt) {
        opt = opt || {};
        var ids = (targetIds instanceof Array) ? targetIds : [targetIds];
        var r = _waitFor(function () {
            var cur = _identify(pages);
            if (cur && ids.indexOf(cur.id) >= 0) {
                return cur;
            }
            return null;
        }, opt);
        return r;
    },
};

// ============================================================
// 10. nav - 状态机导航 (按流程配置自动跑)
// ============================================================

/**
 * 执行一个动作步骤
 * @param {Object} doStep 动作描述
 * @param {Object} ctx 运行上下文
 * @returns {Boolean} 是否成功
 */
function _execStep(doStep, ctx) {
    var type = doStep.type;
    var opt = doStep.opt || {};

    if (type === 'tapImage') {
        return ctx.finder.tapImage(doStep.target, doStep.timeout || 5000, opt);
    }
    if (type === 'tapText') {
        return ctx.action.tapText(doStep.target, doStep.timeout || 3000);
    }
    if (type === 'tapPoint') {
        var pt = doStep.target;
        var x, y;
        if (pt.x != null && pt.y != null && (pt.x > 1 || pt.y > 1)) {
            x = pt.x; y = pt.y;
        } else {
            // 比例坐标 (0~1)
            var s = ctx.screen.byRatio(pt.x, pt.y);
            x = s.x; y = s.y;
        }
        return ctx.action.tap(x, y);
    }
    if (type === 'tapColor') {
        var cp = ctx.finder.waitColor(doStep.target, doStep.timeout || 5000, opt);
        if (!cp) { return false; }
        return ctx.action.tap(cp.x, cp.y);
    }
    if (type === 'swipe') {
        ctx.action.swipeXY(doStep.x1, doStep.y1, doStep.x2, doStep.y2, doStep.duration);
        return true;
    }
    if (type === 'wait') {
        ctx.sleep(doStep.ms || 500);
        return true;
    }
    if (type === 'back') {
        ctx.action.goBack();
        return true;
    }
    if (type === 'home') {
        ctx.action.goHome();
        return true;
    }
    if (type === 'launch') {
        ctx.appmgr.launch(doStep.target);
        return true;
    }
    if (type === 'ensureForeground') {
        return ctx.appmgr.ensureForeground(doStep.target, opt);
    }
    if (type === 'progress') {
        ctx.progress(doStep.value || 0, doStep.message || '');
        return true;
    }
    return false;
}

/**
 * 运行一条流程
 * @param {Object} flow {
 *    pages: <界面定义>,
 *    start: <起始界面id 可选>,
 *    steps: [ { page:<当前界面id>, do:{...}, goto:<下一个界面id> } ],
 *    goal: <目标界面id>,
 *    unknownRetry: { do:{...} }  可选, 识别不到界面时执行
 * }
 * @param {Object} ctx
 * @param {Object} opt { timeout, interval, maxUnknown }
 * @returns {Boolean} 是否到达 goal
 */
function _runFlow(flow, ctx, opt) {
    opt = opt || {};
    var timeout = (opt.timeout != null) ? opt.timeout : 180000;
    var interval = (opt.interval != null) ? opt.interval : 800;
    var maxUnknown = (opt.maxUnknown != null) ? opt.maxUnknown : 15;

    var pages = flow.pages;
    var steps = flow.steps || [];
    var goal = flow.goal;
    var elapsed = 0;
    var unknownCount = 0;

    while (elapsed < timeout) {
        ctx.checkCancelled();

        var cur = recognizer.identify(pages);
        if (!cur) {
            unknownCount++;
            ctx.log('未识别到已知界面 (' + unknownCount + '/' + maxUnknown + ')');
            if (unknownCount >= maxUnknown) {
                ctx.log('连续多次无法识别界面, 中止');
                return false;
            }
            if (flow.unknownRetry && flow.unknownRetry.do) {
                _execStep(flow.unknownRetry.do, ctx);
            } else {
                ctx.sleep(interval);
            }
            elapsed += interval;
            continue;
        }

        unknownCount = 0;

        // 到达目标?
        var goalIds = (goal instanceof Array) ? goal : [goal];
        if (goalIds.indexOf(cur.id) >= 0) {
            ctx.log('已到达目标界面: ' + cur.name);
            return true;
        }

        // 找到当前界面对应的步骤
        var step = null;
        for (var i = 0; i < steps.length; i++) {
            if (steps[i].page === cur.id) {
                step = steps[i];
                break;
            }
        }

        if (!step) {
            ctx.log('界面「' + cur.name + '」无对应步骤, 等待中...');
            ctx.sleep(interval);
            elapsed += interval;
            continue;
        }

        ctx.log('界面「' + cur.name + '」→ 执行: ' + (step.do.type || '?'));

        // 若有 goto, 执行后等待到达 goto 界面 (增强鲁棒性)
        if (step.progress != null) {
            ctx.progress(step.progress, step.do.message || '');
        }
        var ok = _execStep(step.do, ctx);
        if (!ok) {
            ctx.log('步骤执行失败, 重试');
        }

        // 等待离开当前界面 (最多等 goto 界面出现)
        if (step.goto) {
            var arrived = recognizer.waitPage(pages, step.goto, {
                timeout: (step.timeout != null) ? step.timeout : 8000,
                interval: interval,
                ctx: ctx,
            });
            if (!arrived) {
                ctx.log('等待界面「' + step.goto + '」超时, 重新识别');
            }
        } else {
            ctx.sleep(interval);
        }

        elapsed += interval;
    }

    ctx.log('流程超时, 未到达目标');
    return false;
}

var nav = {
    execStep: _execStep,
    run: _runFlow,
};

// ============================================================
// 11. debug - 调试辅助 (截图 / 识别 / 标注)
// ============================================================

var debug = {
    /** 截屏并返回 base64 (PNG)，用于前端预览 */
    capture: function (opt) {
        opt = opt || {};
        var img = captureScreen();
        var b64 = images.toBase64(img, 'png', (opt.quality != null ? opt.quality : 100));
        return {
            image: b64,
            width: device.width,
            height: device.height,
            package: currentPackage(),
        };
    },

    /** 识别当前界面, 返回命中信息 (供前端标注) */
    identify: function (pages) {
        return _debugIdentify(pages, null);
    },

    /**
     * 识别指定 base64 图片中的界面 (调试: 用上传的静态截图匹配)
     * @param {Object} pages
     * @param {String} b64 base64 图片 (可含 data:image/...;base64, 前缀)
     */
    identifyBase64: function (pages, b64) {
        var pure = _stripDataUrl(b64);
        var img = images.fromBase64(pure);
        if (!img) {
            return { id: null, name: '图片解码失败', hits: [] };
        }
        try {
            var r = _debugIdentify(pages, img);
            r.width = img.getWidth();
            r.height = img.getHeight();
            return r;
        } finally {
            img.recycle();
        }
    },
};

/** 去掉 data:image/...;base64, 前缀 */
function _stripDataUrl(b64) {
    if (!b64) { return b64; }
    var idx = b64.indexOf('base64,');
    if (idx >= 0) {
        return b64.substring(idx + 7);
    }
    return b64;
}

function _debugIdentify(pages, screenImg) {
    var cur = recognizer.identify(pages, screenImg);
    if (!cur) {
        return { id: null, name: '未知', hits: [] };
    }
    var marks = [];
    for (var i = 0; i < cur.hits.length; i++) {
        var h = cur.hits[i];
        var pt = h.point || { x: 0, y: 0 };
        marks.push({ type: h.type, value: h.value, x: pt.x, y: pt.y });
    }
    return { id: cur.id, name: cur.name, hits: marks };
}

// ============================================================
// 导出
// ============================================================

module.exports = {
    action: action,
    finder: finder,
    emitter: emitter,
    runner: runner,
    screen: screen,
    appmgr: appmgr,
    waiter: waiter,
    recognizer: recognizer,
    nav: nav,
    debug: debug,
    Task: Task,
    defineTask: defineTask,
    createContext: createContext,
    STATUS: STATUS,
};
