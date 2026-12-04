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

/**
 * 把日志同步打到 AutoJs6 控制台 (远程运行时 = 编辑器控制台)
 * 控制台在个别环境下不可用, 这里失败也只当"没这一路输出", 绝不能让任务挂掉
 * @param {String} level 'log' | 'warn' | 'error'
 */
function _toConsole(level, line) {
    try {
        if (typeof console === 'undefined' || !console) {
            return;
        }
        if (level === 'error' && typeof console.error === 'function') {
            console.error(line);
        } else if (level === 'warn' && typeof console.warn === 'function') {
            console.warn(line);
        } else if (typeof console.log === 'function') {
            console.log(line);
        }
    } catch (e) {
        // 忽略: 控制台输出不能影响任务执行
    }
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
        // 进度只在界面状态条上显示, 这里同步一份到编辑器控制台 (方便远程看着跑)
        _toConsole('log', '[' + _now() + '] [进度 ' + p + '%] ' + _state.message);
    },

    setError: function (err) {
        _state.error = (err && err.message) ? err.message : String(err);
        _state.status = STATUS.ERROR;
        _state.updatedAt = Date.now();
        _toConsole('error', '[' + _now() + '] ' + _state.error);
    },

    log: function (msg) {
        var line = '[' + _now() + '] ' + msg;
        _state.logs.push(line);
        if (_state.logs.length > MAX_LOGS) {
            _state.logs.splice(0, _state.logs.length - MAX_LOGS);
        }
        _state.updatedAt = Date.now();
        // 界面日志面板 + 编辑器控制台 双写
        _toConsole('log', line);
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
 * @param {Object} opt { region }  region 为 [x, y, 宽, 高]
 */
function _findImageIn(screenImg, tmplImg, threshold, opt) {
    opt = opt || {};
    var findOpt = { threshold: threshold };
    var sw = screenImg.getWidth();
    var sh = screenImg.getHeight();
    var region = _fitRegionToTemplate(_clampRegion(opt.region, sw, sh),
        tmplImg.getWidth(), tmplImg.getHeight(), sw, sh);
    if (region) { findOpt.region = region; }
    var p = images.findImage(screenImg, tmplImg, findOpt);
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
    var region = _clampRegion(opt.region, screenImg.getWidth(), screenImg.getHeight());
    if (region) { findOpt.region = region; }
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
        recognizer: recognizer,
        nav: nav,
        popup: popup,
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
 * 区域比模板图还小时, 底层 matchTemplate 会因为"模板放不进 ROI"报错 ——
 * 这里把区域以原中心为基准撑到刚好放下模板, 再夹回图内。
 * 只是把"必崩"变成"照常找", 不会让本来命不中的图命中。
 *
 * @param {Array|null} region [x, y, 宽, 高] (已夹进图内的)
 * @param {Number} tw 模板宽
 * @param {Number} th 模板高
 * @returns {Array|null}
 */
function _fitRegionToTemplate(region, tw, th, width, height) {
    if (!region) { return null; }
    if (tw > width || th > height) { return null; }   // 模板比屏幕还大, 限定区域没意义
    var x = region[0], y = region[1], w = region[2], h = region[3];
    if (w < tw) {
        x = Math.max(0, Math.round(x - (tw - w) / 2));
        w = tw;
        if (x + w > width) { x = width - w; }
    }
    if (h < th) {
        y = Math.max(0, Math.round(y - (th - h) / 2));
        h = th;
        if (y + h > height) { y = height - h; }
    }
    return [x, y, w, h];
}

/**
 * 把区域夹进图片范围, 保证传给 images.findImage / images.findColor 不越界。
 *
 * !! AutoJs6 的 region 是 **[x, y, 宽, 高]**, 不是 [左, 上, 右, 下] ——
 *    传错会在真机上直接抛 "Excessive width: region [x + w] > image [w]"。
 *
 * @param {Array} region [x, y, 宽, 高]
 * @param {Number} width 图片宽
 * @param {Number} height 图片高
 * @returns {Array|null} 夹好后的 [x, y, 宽, 高]; 完全出界/非法时返回 null (调用方退回全屏查找)
 */
function _clampRegion(region, width, height) {
    if (!region || region.length < 4) { return null; }
    var x = Number(region[0]);
    var y = Number(region[1]);
    var w = Number(region[2]);
    var h = Number(region[3]);
    if (!(isFinite(x) && isFinite(y) && isFinite(w) && isFinite(h))) { return null; }
    if (w < 0) { x += w; w = -w; }   // 容忍传成 [右, 下, 左, 上]
    if (h < 0) { y += h; h = -h; }
    var x1 = Math.max(0, Math.round(x));
    var y1 = Math.max(0, Math.round(y));
    var x2 = Math.min(width, Math.round(x + w));
    var y2 = Math.min(height, Math.round(y + h));
    if (x2 - x1 < 1 || y2 - y1 < 1) { return null; }
    return [x1, y1, x2 - x1, y2 - y1];
}

/**
 * 把特征上的 opt 规整成 finder 能吃的形式, 并换算比例区域。
 *
 * opt 支持两种区域写法 (都按 AutoJs6 的 [x, y, 宽, 高] 语义):
 *   region:      [x, y, 宽, 高] 绝对像素 (实测这个界面时用)
 *   regionRatio: [左, 上, 右, 下] 0~1 比例 (推荐: 换设备分辨率不用改数据)
 * 限定区域能显著提速, 也能避免"主城里恰好也有同款图标"导致的误判。
 */
function _resolveRegion(opt) {
    if (!opt) { return null; }
    var w = device.width;
    var h = device.height;
    if (opt.region) {
        return _clampRegion(opt.region, w, h);
    }
    if (!opt.regionRatio) { return null; }
    var r = opt.regionRatio;
    var left = Math.round(r[0] * w);
    var top = Math.round(r[1] * h);
    var right = Math.round(r[2] * w);
    var bottom = Math.round(r[3] * h);
    return _clampRegion([left, top, right - left, bottom - top], w, h);
}

/** 取 marker.opt 里 finder 关心的字段 (threshold / region) */
function _markerOpt(marker) {
    return _findOpt(marker.opt);
}

/**
 * 取 opt 里 finder 关心的字段 (threshold / region), 并把 regionRatio 换算成绝对像素。
 * 流程步骤 (flows.js 的 do.opt) 与界面特征 (pages.js 的 marker.opt) 共用同一套写法。
 */
function _findOpt(rawOpt) {
    var raw = rawOpt || {};
    return { threshold: raw.threshold, region: _resolveRegion(raw) };
}

/**
 * 检测单个特征是否命中
 * @param {Object} marker { type:'image'|'text'|'color'|'pkg', value, opt }
 * @param {Image} screenImg 可选: 在指定静态图上匹配 (调试用); 不传则用实时屏幕
 * @returns {Object|null} 命中信息
 */
function _matchMarker(marker, screenImg) {
    var type = marker.type;
    var value = marker.value;
    var opt = _markerOpt(marker);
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
    // 一轮识别只截一次屏: 否则每个特征各截一次 (慢, 且各特征看到的是不同瞬间的画面)
    var ownsImg = false;
    if (!screenImg) {
        screenImg = captureScreen();
        ownsImg = true;
    }
    try {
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
    } finally {
        if (ownsImg && screenImg) { screenImg.recycle(); }
    }
}

/**
 * 算单个 image 特征的**最佳相似度** (只用于诊断, 不参与日常识别)
 *
 * findImage 只告诉你"成没成", 排查"为什么不成"时必须看到真实分数:
 *   0.92 而阈值 0.95 → 只是阈值卡太紧;
 *   0.5 左右          → 模板尺度/内容不对 (多半是采图时缩放或包含了会动的像素);
 *   reason='模板图读不到' → 素材没同步到手机 / 路径写错。
 *
 * @param {Image} screenImg
 * @param {String} relPath
 * @param {Object} opt { region } 上限定的区域 [x, y, 宽, 高]
 * @returns {Object} { ok, sim, x, y, tw, th, reason }
 */
function _matchScore(screenImg, relPath, opt) {
    opt = opt || {};
    var out = { ok: false, sim: null, x: 0, y: 0, tw: 0, th: 0, reason: '' };
    var abs = _assetPath(relPath);
    var tmpl = images.read(abs);
    if (!tmpl) {
        out.reason = '模板图读不到: ' + abs;
        return out;
    }
    try {
        var sw = screenImg.getWidth();
        var sh = screenImg.getHeight();
        out.tw = tmpl.getWidth();
        out.th = tmpl.getHeight();
        if (out.tw > sw || out.th > sh) {
            out.reason = '模板比屏幕还大 (' + out.tw + 'x' + out.th + ' vs ' + sw + 'x' + sh + ')';
            return out;
        }
        var region = _fitRegionToTemplate(_clampRegion(opt.region, sw, sh), out.tw, out.th, sw, sh);
        var mo = { threshold: 0.05, max: 1 };
        if (region) { mo.region = region; }
        var res = null;
        try {
            res = images.matchTemplate(screenImg, tmpl, mo);
        } catch (e1) {
            // 老版本可能不认 region / 小阈值: 退回默认参数, 至少拿到一个分数
            try {
                res = images.matchTemplate(screenImg, tmpl);
            } catch (e2) {
                res = null;
            }
            if (!res) {
                out.reason = 'matchTemplate 失败: ' + ((e1 && e1.message) ? e1.message : e1);
                return out;
            }
        }
        var ms = (res && res.matches) ? res.matches : [];
        if (!ms.length) {
            out.reason = '无候选 (相似度低于 0.05)';
            return out;
        }
        var m = ms[0];
        out.sim = (m.similarity != null) ? m.similarity : null;
        var pt = m.point || m;
        out.x = pt.x || 0;
        out.y = pt.y || 0;
        out.ok = true;
        return out;
    } finally {
        tmpl.recycle();
    }
}

/**
 * 特征体检: 逐个界面、逐个特征给出命中情况和最佳相似度
 *
 * 排查"识别不出来"专用 —— identify 只返回第一个命中的界面, 一个都不命中时信息量为 0。
 * 这张表能直接看出是「模板图没同步到手机」还是「差一点点阈值」还是「尺度不对」。
 * 成本: 每个 image 特征多跑一次 matchTemplate, 只适合调试页点按, 别放进流程里。
 *
 * @param {Object} pages
 * @param {Image} screenImg 传了就在这张图上体检
 * @returns {Array} [{ page, pageName, type, value, hit, threshold, sim, x, y, tw, th, reason }]
 */
function _reportMarkers(pages, screenImg) {
    var items = [];
    var ids = Object.keys(pages || {});
    for (var i = 0; i < ids.length; i++) {
        var id = ids[i];
        var page = pages[id] || {};
        var markers = page.markers || [];
        for (var j = 0; j < markers.length; j++) {
            var mk = markers[j] || {};
            var rawOpt = mk.opt || {};
            var threshold = (rawOpt.threshold != null) ? rawOpt.threshold : null;
            var it = {
                page: id,
                pageName: page.name || id,
                type: mk.type || '?',
                value: String(mk.value == null ? '' : mk.value),
                hit: false,
                threshold: threshold,
                sim: null,
                x: 0,
                y: 0,
                tw: 0,
                th: 0,
                reason: '',
            };
            try {
                it.hit = !!_matchMarker(mk, screenImg);
            } catch (e) {
                it.reason = '匹配报错: ' + ((e && e.message) ? e.message : e);
                items.push(it);
                continue;
            }
            if (mk.type === 'image' && screenImg) {
                var sc = _matchScore(screenImg, mk.value, _markerOpt(mk));
                it.sim = sc.sim;
                it.x = sc.x;
                it.y = sc.y;
                it.tw = sc.tw;
                it.th = sc.th;
                it.reason = sc.reason;
                if (sc.ok && !it.hit && sc.sim != null) {
                    var t = (threshold != null) ? threshold : 0.8;
                    if (sc.sim < t) {
                        it.reason = '相似度 ' + sc.sim + ' 低于阈值 ' + t;
                    }
                }
            } else if (!it.hit) {
                it.reason = (mk.type === 'text')
                    ? '文字控件未命中 (Unity 界面读不到文字)'
                    : '未命中';
            }
            items.push(it);
        }
    }
    return items;
}

var recognizer = {
    matchMarker: _matchMarker,
    identify: _identify,
    report: _reportMarkers,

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
 *
 * doStep.opt 里的查找选项会换算后传给 finder (image/color 类动作生效):
 *   threshold:   0~1, 默认 0.8
 *   regionRatio: [左, 上, 右, 下] 0~1 比例 (推荐)
 *   region:      [x, y, 宽, 高] 绝对像素 (AutoJs6 的 region 就是这个语义)
 * 限定区域能显著提速, 也能防止点到同名/同款图标。
 */
function _execStep(doStep, ctx) {
    var type = doStep.type;
    var opt = _findOpt(doStep.opt);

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
        // wait: { ms: 500 } 固定等待 / { min: 500, max: 900 } 随机等待 (模拟人手速)
        if (doStep.min != null || doStep.max != null) {
            ctx.action.sleepRandom(doStep.min, doStep.max);
        } else {
            ctx.sleep(doStep.ms || 500);
        }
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
        return ctx.appmgr.ensureForeground(doStep.target, doStep.opt || {});
    }
    if (type === 'progress') {
        ctx.progress(doStep.value || 0, doStep.message || '');
        return true;
    }
    return false;
}

/**
 * 执行一次"等一会儿" (postDelay 配置)
 * @param {Number|Object} delay
 *   数字          → 固定毫秒
 *   { ms: 800 }   → 固定毫秒
 *   { min: 500, max: 900 } → 区间内随机 (模拟人手速, 每步都不一样)
 * @param {Object} ctx
 */
function _applyDelay(delay, ctx) {
    if (delay == null) { return; }
    if (typeof delay === 'number') {
        ctx.sleep(delay);
        return;
    }
    if (delay.min != null || delay.max != null) {
        ctx.action.sleepRandom(delay.min, delay.max);
        return;
    }
    if (delay.ms != null) { ctx.sleep(delay.ms); }
}

/**
 * 运行一条流程
 * @param {Object} flow {
 *    pages: <界面定义>,
 *    start: <起始界面id 可选>,
 *    steps: [ { page:<当前界面id>, do:{...}, goto:<下一个界面id>, postDelay?:<见下> } ],
 *    goal: <目标界面id>,
 *    postDelay: <动作后统一等待, 见下>  可选,
 *    unknownRetry: { do:{...} }  可选, 识别不到界面时执行
 * }
 *
 * start: 从哪张界面开始的。**当目标界面就是起始界面时 (例: 野外 → … → 野外) 必须写**,
 *   否则流程第一轮就会"到达目标"直接结束。写了之后: 先离开过起始界面, 再回到它才算到达。
 *
 * postDelay: 动作执行完先睡一会儿再识别下一个界面 —— 界面切换有动画,
 *   点完立刻识别容易读到"半路上的画面"而误判。
 *   写法: { min: 500, max: 900 } (区间随机) / { ms: 800 } (固定) / 800 (固定)
 *   步骤级 postDelay 覆盖流程级。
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
    var startId = flow.start || null;
    var progressed = false;         // 是否已经离开过起始界面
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
        // 起始界面 == 目标界面时 (野外 → … → 野外), 必须真正离开过起点才算到达,
        // 否则第一轮就"已完成", 一步都不会走。
        if (startId && cur.id !== startId) { progressed = true; }
        var goalIds = (goal instanceof Array) ? goal : [goal];
        if (goalIds.indexOf(cur.id) >= 0 && (progressed || cur.id !== startId)) {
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

        // 界面切换动画期间先别识别, 否则容易读到"半路上的画面"
        _applyDelay((step.postDelay != null) ? step.postDelay : flow.postDelay, ctx);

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
// 10b. popup - 通用弹窗/遮罩处理
// ============================================================
//
// 弹窗规则是"数据", 放在各游戏的 popups.js 里; 这里只负责跑规则。
//
// 规则结构:
//   {
//     id:    'confirm',            // 唯一 id
//     name:  '确认类弹窗',          // 日志里显示的名字
//     match: 'any' | 'all',        // 默认 any
//     markers: [ { type:'image', value:'whiteout/common/btn_confirm.png', opt:{...} } ],
//     close: { type:'tapHit' }     // 点命中点本身 (按钮图 = 特征图时最省事)
//           | { type:'tapPoint', target:{x:0.5, y:0.83} }   // 比例坐标, 按钮外形会变时用
//           | { type:'back' } | { type:'tapImage', target:'...' }
//           | { type:'wait', ms:500 },
//     notPages: ['HOME'],          // 可选: 已识别为这些界面时跳过本规则 (防误点)
//     maxFail:  2,                 // 可选: 连续关不掉几次后放弃本规则
//     enabled:  false,             // 可选: 临时停用
//   }
//
// 用法 (在任务里):
//   ctx.popup.clear(Popups.rules, ctx, { pages: Pages, interval: 700 });

/** 取命中特征里第一个可点的坐标 */
function _hitPoint(hits, index) {
    var ordered = (index != null) ? [hits[index]] : hits;
    for (var k = 0; k < ordered.length; k++) {
        var h = ordered[k];
        if (h && h.point) { return h.point; }
    }
    return null;
}

/** 执行一条规则的关闭动作 */
function _closePopup(rule, found, ctx) {
    var close = rule.close || { type: 'back' };
    if (close.type === 'tapHit') {
        var p = _hitPoint(found.hits, close.index);
        if (!p) { return false; }
        return ctx.action.tap(p.x, p.y);
    }
    return _execStep(close, ctx);
}

/**
 * 在"同一张截图"上依次匹配规则, 返回首个命中 (只截一次屏是关键: 弹窗扫描要够快)
 * @param {Array} defs 规则数组 (按优先级)
 * @param {Image} screenImg 屏幕图 (调用方负责 recycle)
 * @param {Object} skip { ruleId: true } 本轮要跳过的规则
 * @param {Object} pages 可选: 界面定义, 用于 notPages 判断
 * @param {Function} log 可选: 日志回调
 */
function _scanPopup(defs, screenImg, skip, pages, log) {
    var pageId = null;
    var pageDone = false;
    for (var i = 0; i < defs.length; i++) {
        var def = defs[i];
        if (!def || !def.id || def.enabled === false || skip[def.id]) { continue; }
        if (def.notPages && def.notPages.length && pages) {
            if (!pageDone) {
                var cur = _identify(pages, screenImg);
                pageId = cur ? cur.id : null;
                pageDone = true;
            }
            if (pageId && def.notPages.indexOf(pageId) >= 0) {
                if (log) { log('弹窗规则「' + def.name + '」因当前是 ' + pageId + ' 而跳过'); }
                continue;
            }
        }
        var markers = def.markers || [];
        if (!markers.length) { continue; }
        var matchAll = (def.match === 'all');
        var hits = [];
        var allHit = true;
        for (var j = 0; j < markers.length; j++) {
            var hit = _matchMarker(markers[j], screenImg);
            if (hit) { hits.push(hit); } else { allHit = false; }
        }
        if (matchAll ? allHit : (hits.length > 0)) {
            return { rule: def, hits: hits };
        }
    }
    return null;
}

/**
 * 取一张"屏幕图"跑 fn: 传了 opt.image 就用它 (base64 或 Image), 否则实时截屏。
 * 自己截的屏由本函数负责回收; 传进来的 Image 由调用方负责。
 * @param {Object} opt { image }
 * @param {Function} fn (img) => 结果
 */
function _withScreenImage(opt, fn) {
    var raw = opt ? opt.image : null;
    if (raw) {
        var own = (typeof raw === 'string');
        var img = own ? images.fromBase64(_stripDataUrl(raw)) : raw;
        if (!img) { return fn(null); }
        try {
            return fn(img);
        } finally {
            if (own) { img.recycle(); }
        }
    }
    var screenImg = captureScreen();
    try {
        return fn(screenImg);
    } finally {
        screenImg.recycle();
    }
}

/**
 * 扫描一次弹窗 (只截一次屏)
 * @param {Array} defs 规则数组
 * @param {Object} opt { skip, pages, log, image }
 * @returns {Object|null} { rule, hits, point }
 */
function _scanPopupOnce(defs, opt) {
    opt = opt || {};
    return _withScreenImage(opt, function (img) {
        if (!img) { return null; }
        var found = _scanPopup(defs, img, opt.skip || {}, opt.pages, opt.log);
        if (!found) { return null; }
        return { rule: found.rule, hits: found.hits, point: _hitPoint(found.hits) };
    });
}

/** 没命中时给一句话原因, 方便在调试页直接看出"是图没采还是阈值不对" */
function _missReason(markers) {
    var missing = [];
    var blocked = [];
    for (var i = 0; i < markers.length; i++) {
        var m = markers[i];
        if (m.type === 'image' && m.exists === false) { missing.push(m.value); }
        else if (m.hit === false) { blocked.push(m.value || m.type); }
    }
    if (missing.length) { return '模板图未采集: ' + missing.join(', '); }
    if (blocked.length) { return '图已存在但未命中 (阈值/区域/画面不符): ' + blocked.join(', '); }
    return '未命中';
}

/**
 * 逐条规则体检 (调试用): 什么都不点, 只报告每条规则为什么命中/没命中。
 * 采完一张按钮图后用它验证, 比真跑一次任务快得多。
 * @param {Array} defs 规则数组
 * @param {Object} opt { image, skip, pages, log }
 * @returns {Array} 每条规则一项, 见下方 item 字段
 */
function _diagnosePopups(defs, opt) {
    opt = opt || {};
    defs = defs || [];
    var out = _withScreenImage(opt, function (img) {
        if (!img) { return null; }
        var list = [];
        var pageId = null;
        var pageDone = false;
        for (var i = 0; i < defs.length; i++) {
            var def = defs[i] || {};
            var item = {
                id: def.id,
                name: def.name || def.id,
                matched: false,
                point: null,
                reason: '',
                markers: [],
            };
            if (!def.id) { item.reason = '规则缺少 id'; list.push(item); continue; }
            if (def.enabled === false) { item.reason = '已停用 (enabled: false)'; list.push(item); continue; }
            if (def.notPages && def.notPages.length && opt.pages) {
                if (!pageDone) {
                    var cur = _identify(opt.pages, img);
                    pageId = cur ? cur.id : null;
                    pageDone = true;
                }
                if (pageId && def.notPages.indexOf(pageId) >= 0) {
                    item.reason = '当前界面 ' + pageId + ' 在 notPages 里, 按设计跳过';
                    list.push(item);
                    continue;
                }
            }
            var markers = def.markers || [];
            if (!markers.length) { item.reason = '规则没有 markers'; list.push(item); continue; }
            var matchAll = (def.match === 'all');
            var hits = [];
            var allHit = true;
            for (var j = 0; j < markers.length; j++) {
                var marker = markers[j];
                var m = {
                    type: marker.type,
                    value: marker.value || '',
                    exists: null,
                    hit: false,
                    point: null,
                };
                if (marker.type === 'image' && marker.value) {
                    m.exists = files.exists(_assetPath(marker.value));
                }
                var r = _matchMarker(marker, img);
                if (r) {
                    m.hit = true;
                    m.point = r.point || null;
                    hits.push(r);
                } else {
                    allHit = false;
                }
                item.markers.push(m);
            }
            item.matched = hits.length > 0 && (matchAll ? allHit : true);
            item.point = _hitPoint(hits);
            if (!item.matched) {
                item.reason = _missReason(item.markers);
            }
            list.push(item);
        }
        return list;
    });
    return out || [];
}

var popup = {
    scan: _scanPopupOnce,

    /**
     * 在指定静态图 (base64) 上扫描, 其余同 scan()
     * @param {Array} defs
     * @param {String} b64
     * @param {Object} opt { skip, pages, log }
     */
    scanImage: function (defs, b64, opt) {
        var o = {};
        var k;
        for (k in (opt || {})) {
            if (Object.prototype.hasOwnProperty.call(opt, k)) { o[k] = opt[k]; }
        }
        o.image = b64;
        return _scanPopupOnce(defs, o);
    },

    /** 逐条规则体检 (不点击), 返回数组; 详见 _diagnosePopups */
    diagnose: _diagnosePopups,

    /** 在指定静态图 (base64) 上做规则体检 */
    diagnoseImage: function (defs, b64, opt) {
        var o = {};
        var k;
        for (k in (opt || {})) {
            if (Object.prototype.hasOwnProperty.call(opt, k)) { o[k] = opt[k]; }
        }
        o.image = b64;
        return _diagnosePopups(defs, o);
    },


    /**
     * 反复扫描并关闭弹窗, 直到没有弹窗或达到上限
     * @param {Array} defs 规则数组 (按优先级从高到低)
     * @param {Object} ctx 运行上下文
     * @param {Object} opt { maxRound, interval, maxFail, pages }
     * @returns {Object} { closed: [ruleId...], rounds }
     */
    clear: function (defs, ctx, opt) {
        defs = defs || [];
        opt = opt || {};
        var maxRound = (opt.maxRound != null) ? opt.maxRound : 6;
        var interval = (opt.interval != null) ? opt.interval : 700;
        var skip = {};
        var fails = {};
        var closed = [];
        var rounds = 0;
        var lastId = null;

        while (rounds < maxRound) {
            if (ctx && ctx.checkCancelled) { ctx.checkCancelled(); }
            var found = _scanPopupOnce(defs, { skip: skip, pages: opt.pages, log: ctx ? ctx.log : null });
            if (!found) { break; }
            var rule = found.rule;

            if (lastId === rule.id) {
                // 上一轮处理的就是它 → 没能关掉: 累计失败, 超过上限就放弃这条规则, 避免死循环
                fails[rule.id] = (fails[rule.id] || 0) + 1;
                var maxFail = (rule.maxFail != null) ? rule.maxFail
                    : ((opt.maxFail != null) ? opt.maxFail : 2);
                if (fails[rule.id] >= maxFail) {
                    skip[rule.id] = true;
                    if (ctx) { ctx.log('弹窗「' + rule.name + '」处理 ' + fails[rule.id] + ' 次仍未消失, 跳过'); }
                    continue;
                }
            } else {
                fails[rule.id] = 0;
            }
            lastId = rule.id;

            var ok = _closePopup(rule, found, ctx);
            rounds++;
            closed.push(rule.id);
            if (ctx) {
                ctx.log('处理弹窗「' + rule.name + '」' + (ok ? '' : '(动作未生效) ')
                    + '(' + rounds + '/' + maxRound + ')');
            }
            if (ctx && ctx.sleep) { ctx.sleep(interval); } else { sleep(interval); }
        }
        return { closed: closed, rounds: rounds };
    },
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
     * 枚举当前屏幕的无障碍控件树 (调试: 判断游戏 UI 是否暴露文字)
     *
     * 用途: text 特征 (pages.js 的 { type:'text' }) 与 action.tapText 都依赖无障碍,
     * 而 Unity/自绘引擎常把整个画面画进一个 SurfaceView, 控件树里没有任何文字。
     * 先跑一次本方法即可确定文字特征是否可用, 避免白写 pages/flows。
     *
     * 注意: 无障碍只能读**当前前台窗口**。面板自身就是 AutoJs6 的前台窗口,
     * 所以要用 opt.delay 让脚本先睡若干毫秒, 期间玩家切回游戏。
     *
     * @param {Object} opt { delay, all, limit, collect, maxDepth }
     *   delay: 先等待的毫秒数 (0~20000), 用于切回游戏
     *   all: true 时连同"无文字但可点击"的节点一起返回
     *   limit: 遍历节点数上限 (默认 5000, 防超大控件树卡死)
     *   collect: 最多返回的节点条数 (默认 300, 防 base64 之外的 bridge 负载过大)
     *   maxDepth: 最大遍历深度 (默认 60)
     * @returns {Object} { ok, rootClass, rootPkg, total, textCount, descCount,
     *                     clickableCount, maxDepth, packages, nodes, truncated, hint }
     */
    dumpNodes: function (opt) {
        opt = opt || {};
        var delay = Number(opt.delay);
        if (!isNaN(delay) && delay > 0) {
            var d = Math.min(delay, 20000);
            log('等待 ' + d + 'ms 后读取控件树 (请切回游戏)');
            sleep(d);
        }
        if (!auto || !auto.isRunning || !auto.isRunning()) {
            return _dumpEmpty('无障碍服务未启用',
                '无障碍服务未开启: 无法读取控件树, text 特征不可用');
        }
        var root = _rootNode();
        if (!root) {
            return _dumpEmpty('未获取到控件树根节点',
                '控件树根节点为空: 当前界面未暴露无障碍节点, text 特征不可用');
        }
        var o = {
            all: !!opt.all,
            limit: (opt.limit > 0) ? opt.limit : 5000,
            collect: (opt.collect > 0) ? opt.collect : 300,
            maxDepth: (opt.maxDepth > 0) ? opt.maxDepth : 60,
        };
        var out = {
            total: 0, textCount: 0, descCount: 0,
            clickableCount: 0, maxDepth: 0, packages: [], nodes: [],
        };
        _walkNodeTree(root, 0, o, out);
        out.nodes.sort(function (a, b) {
            if (a.y !== b.y) { return a.y - b.y; }
            return a.x - b.x;
        });
        return {
            ok: true,
            rootClass: _nodeVal(root, 'className') || '',
            rootPkg: _nodeVal(root, 'packageName') || '',
            total: out.total,
            textCount: out.textCount,
            descCount: out.descCount,
            clickableCount: out.clickableCount,
            maxDepth: out.maxDepth,
            packages: out.packages,
            nodes: out.nodes,
            truncated: out.total >= o.limit,
            hint: _dumpHint(out),
        };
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

    /**
     * 从一张图里裁剪出选区并存为标记图 (调试: 采集 assets 模板图)
     * @param {String} b64 base64 图片 (可含 data:image/...;base64, 前缀)
     * @param {Object} rect { x, y, w, h } 绝对像素坐标 (相对原图左上角)
     * @param {String} relPath 相对 assets/ 的保存路径, 如 'whiteout/主页/主页_城镇.png'
     * @returns {Object} { ok:true, path, relPath, width, height } 或 { ok:false, error }
     */
    cropSave: function (b64, rect, relPath) {
        rect = rect || {};
        var pure = _stripDataUrl(b64);
        if (!pure) {
            return { ok: false, error: '缺少图片数据' };
        }
        var rel = _normalizeAssetRelPath(relPath);
        if (!rel) {
            return { ok: false, error: '文件名不合法' };
        }
        var img = images.fromBase64(pure);
        if (!img) {
            return { ok: false, error: '图片解码失败' };
        }
        try {
            return _saveClip(img, rect, rel);
        } finally {
            img.recycle();
        }
    },

    /**
     * 元素采样: 给一个像素坐标, 一次算出该元素的 color 特征 + 建议裁剪框
     *
     * 背景: Unity/自绘游戏读不到无障碍节点 (见 dumpNodes), 只能靠 image / color 特征定位元素,
     * 而逐个元素"截图→传电脑→裁剪→取色"非常繁琐。本方法把这几步合并成一次点击:
     *   - 取点周围 pad 半径内的主色 (众数色, 抵抗抗锯齿/噪声), 并给出该色在全图的命中数
     *     (命中数太多 = 颜色不唯一, 这种 color 特征不可用)
     *   - 以点为中心裁 size×size 的小图, 可选直接存成 assets 模板图
     * 返回的 crop 框同时是 color 特征建议的 opt.region (同一块区域, 便于两个特征共用)
     *
     * @param {Object} opt {
     *   image: base64 图片 (可含 data:image/...;base64, 前缀),
     *   x, y: 采样点 (原图像素坐标),
     *   pad: 取色半径, 默认 4,
     *   size: 裁剪边长 (只在"点一下"时生效), 默认 96,
     *   rect: 可选, 前端拖出来的框 [x, y, w, h] 或 {x,y,w,h};
     *         给了就用它当裁剪区域, 取色点自动取框中心 (框会钳制到图内)
     *   tolerance: 全图找色容差 (与 finder 一致: 逐通道差之和 <= tolerance*3), 默认 4,
     *   relPath: 可选, 给了就把裁剪图存到 assets/<relPath>
     * }
     * @returns {Object} { ok, width, height, point, manualRect, color, scan, crop, saved, hint }
     */
    sampleAt: function (opt) {
        opt = opt || {};
        var pure = _stripDataUrl(opt.image);
        if (!pure) {
            return _sampleFail('缺少图片数据');
        }
        var img = images.fromBase64(pure);
        if (!img) {
            return _sampleFail('图片解码失败');
        }
        try {
            var w = img.getWidth();
            var h = img.getHeight();
            var pad = _clampInt(opt.pad, 4, 0, 64);
            var size = _clampInt(opt.size, 96, 4, Math.max(4, Math.min(w, h)));
            var tol = _clampInt(opt.tolerance, 4, 0, 255);

            // 手动框选: 用框中心当取色点, 整框当裁剪区域
            var manual = _parseRect(opt.rect, w, h);
            var rect = manual;
            var x, y;
            if (manual) {
                x = manual.x + Math.floor(manual.w / 2);
                y = manual.y + Math.floor(manual.h / 2);
            } else {
                x = Math.round(opt.x);
                y = Math.round(opt.y);
                if (isNaN(x) || isNaN(y) || x < 0 || y < 0 || x >= w || y >= h) {
                    return _sampleFail('采样点超出图片范围: (' + opt.x + ', ' + opt.y + ')'
                        + ', 图片 ' + w + 'x' + h, w, h);
                }
                rect = _centerRect(x, y, size, w, h);
            }

            var color = _sampleColorAt(img, x, y, pad, w, h);
            color.tolerance = tol;
            var out = {
                ok: true,
                width: w, height: h,
                point: { x: x, y: y },
                manualRect: !!manual,
                color: color,
                scan: _scanColorInImage(img, color.hex, tol, w, h),
                crop: { x: rect.x, y: rect.y, w: rect.w, h: rect.h, preview: _clipPreview(img, rect) },
                saved: null,
                hint: '',
            };
            if (opt.relPath) {
                out.saved = _saveClip(img, rect, opt.relPath);
            }
            out.hint = _sampleHint(out);
            return out;
        } finally {
            img.recycle();
        }
    },
};

// 采样时用的脚本目录是手机内部存储的应用私有目录 (VS Code 远程运行 = cache/remote_project/<hash>),
// 电脑项目的 assets/ 里不会出现, 手机文件管理器也进不去 —— 所以额外往公共目录导出一份。
var _exportRoot = null;

/** @returns {String} 公共导出根目录 (拿不到存储路径时返回 '') */
function _exportRootPath() {
    if (_exportRoot !== null) {
        return _exportRoot;
    }
    var sd = '';
    try {
        if (typeof files.getSdcardPath === 'function') {
            sd = files.getSdcardPath();
        }
    } catch (e) {
        sd = '';
    }
    _exportRoot = sd ? files.join(files.join(sd, 'Pictures'), 'GofPlay') : '';
    return _exportRoot;
}

/**
 * 把已保存的资产复制一份到公共目录, 便于取回电脑 (失败不影响主保存)
 * @returns {Object} { path } 或 { error }
 */
function _exportAsset(srcPath, relPath) {
    var root = _exportRootPath();
    if (!root) {
        return { error: '拿不到手机存储路径, 跳过导出' };
    }
    try {
        var dst = files.join(root, relPath);
        var df = new java.io.File(dst);
        var parent = df.getParentFile();
        if (parent && !parent.exists()) {
            parent.mkdirs();
        }
        if (df.exists() && !df.delete()) {
            return { error: '无法覆盖同名文件: ' + dst };
        }
        files.copy(srcPath, dst);
        if (!files.exists(dst)) {
            return { error: '复制未生效: ' + dst };
        }
        try {
            if (typeof media !== 'undefined' && media.scanFile) {
                media.scanFile(dst);
            }
        } catch (e) {
            // 媒体扫描失败只是相册里不出现, 不影响文件本身
        }
        return { path: dst };
    } catch (e) {
        return { error: '' + (e && e.message ? e.message : e) };
    }
}

/**
 * 把 img (已解码, 调用方负责 recycle) 的矩形区域裁成 PNG 存进 assets/<relPath>
 * @returns {Object} { ok:true, path, relPath, width, height, overwritten, exportPath, exportError }
 *                   或 { ok:false, error }
 */
function _saveClip(img, rect, relPath) {
    rect = rect || {};
    var rel = _normalizeAssetRelPath(relPath);
    if (!rel) {
        return { ok: false, error: '文件名不合法' };
    }
    var sub = null;
    try {
        var iw = img.getWidth();
        var ih = img.getHeight();
        var x = Math.max(0, Math.round(rect.x || 0));
        var y = Math.max(0, Math.round(rect.y || 0));
        var w = Math.round(rect.w || 0);
        var h = Math.round(rect.h || 0);
        if (w < 1 || h < 1) {
            return { ok: false, error: '选区太小: ' + w + 'x' + h };
        }
        if (x >= iw || y >= ih) {
            return { ok: false, error: '选区超出图片范围: 图片 ' + iw + 'x' + ih
                + ', 选区起点 (' + x + ', ' + y + ')' };
        }
        if (x + w > iw) { w = iw - x; }
        if (y + h > ih) { h = ih - y; }

        var target = _assetPath(rel);
        // 目录创建/覆盖删除都用 Java File (与 modules/file-util.js 保持一致, 更可靠)
        var tf = new java.io.File(target);
        if (tf.exists() && tf.isDirectory()) {
            return { ok: false, error: '目标是一个目录: ' + target };
        }
        var parent = tf.getParentFile();
        if (parent && !parent.exists()) {
            parent.mkdirs();
        }
        var overwritten = tf.exists();
        if (overwritten && !tf.delete()) {
            return { ok: false, error: '无法覆盖已有文件: ' + target };
        }
        sub = images.clip(img, x, y, w, h);
        var saved = images.save(sub, target, 'png');
        if (saved === false || !files.exists(target)) {
            return { ok: false, error: '写入失败: ' + target };
        }
        var exported = _exportAsset(target, rel);
        return {
            ok: true, path: target, relPath: rel,
            width: w, height: h, overwritten: overwritten,
            exportPath: exported.path || '',
            exportError: exported.error || '',
        };
    } finally {
        if (sub) { sub.recycle(); }
    }
}

// ============================================================
// 11b. debug - 无障碍控件树遍历 (dumpNodes 辅助)
// ============================================================

/**
 * 读 UiObject 的属性值, 同时兼容 方法式 (node.text()) 与 属性式 (node.text)
 * 属性读取可能因节点失效而抛异常, 一律吞掉返回 null
 */
function _nodeVal(node, name) {
    try {
        var v = node[name];
        if (typeof v === 'function') {
            return v.call(node);
        }
        return (v == null) ? null : v;
    } catch (e) {
        return null;
    }
}

/** 把 childCount / collection.size() 之类的返回值转成数字, 失败返回 -1 */
function _toCount(v) {
    if (v == null) { return -1; }
    var n = parseInt(v, 10);
    return isNaN(n) ? -1 : n;
}

/** 取子控件数组 (优先 childCount/child(i), 回退 children()) */
function _nodeChildren(node) {
    var list = [];
    var n = _toCount(_nodeVal(node, 'childCount'));
    if (n >= 0) {
        for (var i = 0; i < n; i++) {
            var ch = null;
            try {
                ch = node.child(i);
            } catch (e) {
                ch = null;
            }
            if (ch) { list.push(ch); }
        }
        return list;
    }
    var kids = null;
    try {
        kids = node.children;
        if (typeof kids === 'function') { kids = kids.call(node); }
    } catch (e) {
        kids = null;
    }
    if (!kids) { return list; }
    var size = _toCount(_nodeVal(kids, 'size'));
    if (size < 0) { size = _toCount(_nodeVal(kids, 'length')); }
    for (var j = 0; j < size; j++) {
        var c = null;
        try {
            c = kids[j];
        } catch (e) {
            c = null;
        }
        if (!c) {
            // 集合可能只提供 get(i) 而不支持下标
            try {
                c = (typeof kids.get === 'function') ? kids.get(j) : null;
            } catch (e2) {
                c = null;
            }
        }
        if (c) { list.push(c); }
    }
    return list;
}

/** 取当前活动窗口的根控件 (不同版本属性名不一致, 逐个尝试) */
function _rootNode() {
    var names = ['root', 'rootInActiveWindow'];
    for (var i = 0; i < names.length; i++) {
        try {
            var r = auto[names[i]];
            if (typeof r === 'function') { r = r.call(auto); }
            if (r) { return r; }
        } catch (e) {
            // 该属性不存在或读取失败, 试下一个
        }
    }
    // 最后兜底: 从窗口列表里取第一个窗口的根控件
    try {
        var ws = auto.windows;
        if (ws && ws.length) {
            var w0 = ws[0];
            var wr = (typeof w0.root === 'function') ? w0.root() : w0.root;
            if (wr) { return wr; }
        }
    } catch (e2) {
        // 无窗口列表, 放弃
    }
    return null;
}

/** 递归遍历控件树, 收集有文字/描述的节点, 并统计规模 */
function _walkNodeTree(node, depth, opt, out) {
    if (!node || depth > opt.maxDepth || out.total >= opt.limit) { return; }
    out.total++;
    if (depth > out.maxDepth) { out.maxDepth = depth; }

    var text = _nodeVal(node, 'text');
    var desc = _nodeVal(node, 'desc');
    var hasText = !!(text && ('' + text).replace(/^\s+|\s+$/g, '').length);
    var hasDesc = !!(desc && ('' + desc).replace(/^\s+|\s+$/g, '').length);
    var clickable = !!_nodeVal(node, 'clickable');
    if (hasText) { out.textCount++; }
    if (hasDesc) { out.descCount++; }
    if (clickable) { out.clickableCount++; }
    var pkg = _nodeVal(node, 'packageName');
    if (pkg && out.packages.indexOf('' + pkg) < 0) { out.packages.push('' + pkg); }

    if ((hasText || hasDesc || (opt.all && clickable)) && out.nodes.length < opt.collect) {
        var b = null;
        try {
            b = node.bounds();
        } catch (e) {
            b = null;
        }
        out.nodes.push({
            text: hasText ? ('' + text) : '',
            desc: hasDesc ? ('' + desc) : '',
            id: ('' + (_nodeVal(node, 'id') || '')),
            cls: ('' + (_nodeVal(node, 'className') || '')),
            clickable: clickable,
            depth: depth,
            x: b ? b.left : 0,
            y: b ? b.top : 0,
            w: b ? (b.right - b.left) : 0,
            h: b ? (b.bottom - b.top) : 0,
        });
    }

    var kids = _nodeChildren(node);
    for (var i = 0; i < kids.length; i++) {
        _walkNodeTree(kids[i], depth + 1, opt, out);
    }
}

/** dumpNodes 的失败结果 (字段保持与成功时一致, 便于前端统一渲染) */
function _dumpEmpty(reason, hint) {
    return {
        ok: false, error: reason, hint: hint,
        rootClass: '', rootPkg: '',
        total: 0, textCount: 0, descCount: 0, clickableCount: 0,
        maxDepth: 0, packages: [], nodes: [], truncated: false,
    };
}

/** 根据控件树统计给出"文字特征能否用"的结论 */
function _dumpHint(out) {
    if (out.total <= 0) {
        return '控件树为空: 游戏未暴露无障碍节点, text 特征不可用, 请改用 image / color 特征';
    }
    if (out.textCount > 0) {
        return '读到 ' + out.textCount + ' 个文字节点'
            + (out.descCount ? ('、' + out.descCount + ' 个描述节点') : '')
            + ': text 特征可用';
    }
    // 只有 contentDescription 时不能算可用: contentDescription 常是容器/视图名 (如 "Game view"),
    // 而且 tapText 走的是 textContains, 读不到 desc
    if (out.descCount > 0) {
        return '读到 ' + out.total + ' 个控件但没有 text, 只有 ' + out.descCount
            + ' 个 contentDescription (通常只是容器描述): tapText / textContains 均不可用, '
            + 'text 特征不可用, 请改用 image / color 特征';
    }
    return '读到 ' + out.total + ' 个控件但均无文字/描述 (自绘引擎典型): '
        + 'text 特征不可用, 请改用 image / color 特征';
}

// ============================================================
// 11c. debug - 元素采样 (sampleAt 辅助)
// ============================================================

/** sampleAt 的失败结果 (字段与成功时一致, 便于前端统一渲染) */
function _sampleFail(reason, w, h) {
    return {
        ok: false, error: reason, hint: reason,
        width: w || 0, height: h || 0,
        point: null, color: null, scan: null, crop: null, saved: null,
    };
}

/** 读整数参数并钳制到 [min, max]; 缺省/非法时用 dflt */
function _clampInt(v, dflt, min, max) {
    var n = (v == null || v === '') ? dflt : parseInt(v, 10);
    if (isNaN(n)) { n = dflt; }
    return Math.max(min, Math.min(max, n));
}

function _hex2(n) {
    var s = (n & 0xff).toString(16);
    return s.length < 2 ? ('0' + s) : s;
}

/** 格式化成 '#rrggbb' (不用 colors.toString: 它带 alpha, 会输出 8 位) */
function _hex6(r, g, b) {
    return '#' + _hex2(r) + _hex2(g) + _hex2(b);
}

/**
 * 取 (x, y) 周围 pad 半径内的"主色"
 *
 * 做法: 邻域像素按每通道高 4 位量化分桶 → 取像素最多的桶 → 对该桶求平均色。
 * 比直接读中心像素抗噪 (抗锯齿边缘、JPEG 噪点会落到别的桶里)。
 * 平票时以"点中像素所在的桶"为准, 保证点到什么就取到什么。
 *
 * @returns {Object} { hex, rgb, pointHex, region, radius, samples, purity, uniform }
 *   region: [x, y, 宽, 高] 建议的 opt.region (与 AutoJs6 的 region 语义一致)
 *   purity: 主色像素占邻域的比例 (1 = 纯色); uniform: purity >= 0.9
 */
function _sampleColorAt(img, x, y, pad, w, h) {
    var x1 = Math.max(0, x - pad);
    var x2 = Math.min(w - 1, x + pad);
    var y1 = Math.max(0, y - pad);
    var y2 = Math.min(h - 1, y + pad);
    var buckets = {};
    var keys = [];          // 保留首次出现顺序, 保证同一张图结果稳定 (平票不抖动)
    var centerKey = null;
    var total = 0;
    for (var j = y1; j <= y2; j++) {
        for (var i = x1; i <= x2; i++) {
            var c = images.pixel(img, i, j);
            var key = '' + (((c >> 12) & 0xf00) | ((c >> 8) & 0xf0) | ((c >> 4) & 0xf));
            var bk = buckets[key];
            if (!bk) {
                bk = { n: 0, r: 0, g: 0, b: 0 };
                buckets[key] = bk;
                keys.push(key);
            }
            bk.n++;
            bk.r += (c >> 16) & 0xff;
            bk.g += (c >> 8) & 0xff;
            bk.b += c & 0xff;
            total++;
            if (i === x && j === y) { centerKey = key; }
        }
    }
    var bestKey = keys[0];
    var best = buckets[bestKey];
    for (var k = 0; k < keys.length; k++) {
        if (buckets[keys[k]].n > best.n) {
            bestKey = keys[k];
            best = buckets[bestKey];
        }
    }
    if (centerKey && buckets[centerKey].n === best.n) { best = buckets[centerKey]; }

    var r = Math.round(best.r / best.n);
    var g = Math.round(best.g / best.n);
    var b = Math.round(best.b / best.n);
    var pc = images.pixel(img, x, y);
    var ratio = best.n / total;
    return {
        hex: _hex6(r, g, b),
        rgb: [r, g, b],
        pointHex: _hex6((pc >> 16) & 0xff, (pc >> 8) & 0xff, pc & 0xff),
        region: [x1, y1, x2 - x1 + 1, y2 - y1 + 1],
        radius: pad,
        samples: total,
        purity: Math.round(ratio * 100) / 100,
        uniform: ratio >= 0.9,
    };
}

/**
 * 统计某颜色在全图出现的"密度", 用来判断这个 color 特征有没有区分度
 *
 * 按 step 步长抽样全图 (只采样 1/step² 的像素, 所以是近似计数), 容差与 finder 一致:
 * 逐通道差之和 <= tolerance * 3。命中数越少越有用; 全屏都是这个颜色就没法定位。
 *
 * @returns {Object} { step, hits, capped, samples, ratio, spread:[w,h] }
 */
function _scanColorInImage(img, hex, tolerance, w, h) {
    var target = colors.parseColor(hex);
    var tr = colors.red(target);
    var tg = colors.green(target);
    var tb = colors.blue(target);
    var limit = tolerance * 3;
    var step = Math.max(8, Math.round(Math.min(w, h) / 90));
    var hits = 0;
    var samples = 0;
    var capped = false;
    var minX = -1;
    var minY = -1;
    var maxX = 0;
    var maxY = 0;
    for (var gy = 0; gy < h; gy += step) {
        for (var gx = 0; gx < w; gx += step) {
            samples++;
            var c = images.pixel(img, gx, gy);
            var d = Math.abs(((c >> 16) & 0xff) - tr)
                + Math.abs(((c >> 8) & 0xff) - tg)
                + Math.abs((c & 0xff) - tb);
            if (d > limit) { continue; }
            hits++;
            if (minX < 0) { minX = gx; minY = gy; }
            maxX = gx;
            maxY = gy;
            if (hits >= 500) { capped = true; gy = h; break; }
        }
    }
    return {
        step: step,
        hits: hits,
        capped: capped,
        samples: samples,
        ratio: samples ? (Math.round(hits / samples * 1000) / 1000) : 0,
        spread: (minX < 0) ? [0, 0] : [(maxX - minX + step), (maxY - minY + step)],
    };
}

/** 以 (x, y) 为中心取 size×size 的框, 贴边时整体平移到图内 (不缩小) */
function _centerRect(x, y, size, w, h) {
    var cw = Math.min(size, w);
    var ch = Math.min(size, h);
    var cx = Math.max(0, Math.min(x - Math.floor(cw / 2), w - cw));
    var cy = Math.max(0, Math.min(y - Math.floor(ch / 2), h - ch));
    return { x: cx, y: cy, w: cw, h: ch };
}

/**
 * 解析前端拖出来的框 (数组 [x,y,w,h] 或对象 {x,y,w,h}) 并钳制到图内
 * 超出图边界的部分按 x0+rw 与图边界取小值截断 (不是把整框收缩进图内)
 * @returns {Object|null} { x, y, w, h }; 缺字段/宽高非正/非数字时返回 null (调用方回退到居中框)
 */
function _parseRect(v, w, h) {
    if (!v) { return null; }
    var r = v;
    if (Object.prototype.toString.call(v) === '[object Array]') {
        r = { x: v[0], y: v[1], w: v[2], h: v[3] };
    }
    var rx = Math.round(r.x);
    var ry = Math.round(r.y);
    var rw = Math.round(r.w);
    var rh = Math.round(r.h);
    if (isNaN(rx) || isNaN(ry) || isNaN(rw) || isNaN(rh)) { return null; }
    if (rw < 1 || rh < 1) { return null; }
    var x0 = Math.max(0, Math.min(rx, w - 1));
    var y0 = Math.max(0, Math.min(ry, h - 1));
    var x1 = Math.max(x0 + 1, Math.min(x0 + rw, w));
    var y1 = Math.max(y0 + 1, Math.min(y0 + rh, h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** 裁剪区域的 PNG base64 (前端用来"先看再存") */
function _clipPreview(img, rect) {
    var sub = null;
    try {
        sub = images.clip(img, rect.x, rect.y, rect.w, rect.h);
        return images.toBase64(sub, 'png', 100);
    } catch (e) {
        return '';
    } finally {
        if (sub) { sub.recycle(); }
    }
}

/** 根据采样结果给出"这个特征能不能用"的结论 */
function _sampleHint(out) {
    var c = out.color;
    var s = out.scan;
    var parts = [];
    if (!c.uniform) {
        parts.push('点周围颜色不纯 (主色只占 ' + Math.round(c.purity * 100) + '%): '
            + '可能点到了文字/图标边缘/渐变, color 特征容易失配 → 建议加大裁剪范围改用 image 特征, '
            + '或挪几像素点在纯色背景上重采');
    } else if (s.hits > 1) {
        parts.push('主色 ' + c.hex + ' 全图约有 ' + (s.capped ? '500+' : s.hits)
            + ' 处命中 (每 ' + s.step + 'px 抽样一次): 颜色不唯一 → '
            + '建议改用 image 特征, 或把 region 收到这一小块并接受先命中者的风险');
    } else if (s.hits === 1) {
        parts.push('主色 ' + c.hex + ' 全图只有 1 处命中: color 特征区分度好, 可直接用');
    } else {
        // 抽样是带步长的近似统计, 小块颜色可能刚好被跳过; 0 命中说明确实稀有, 同样能用
        parts.push('主色 ' + c.hex + ' 抽样 0 命中 (每 ' + s.step + 'px 抽样一次): '
            + '该颜色在图上很稀有, color 特征区分度好, 可直接用');
    }
    if (c.pointHex !== c.hex) {
        parts.push('点中的像素是 ' + c.pointHex + ', 与邻域主色 ' + c.hex + ' 不同 (已按主色采纳)');
    }
    parts.push('裁剪框 ' + out.crop.w + 'x' + out.crop.h + ' @(' + out.crop.x + ', ' + out.crop.y
        + (out.manualRect ? ', 来自你手动框选的区域, 取色点取了框中心)'
            : '), 找图命中点会落在这个框的左上角'));
    var sv = out.saved;
    if (sv && sv.ok) {
        parts.push('已存 assets/' + sv.relPath + ' (' + sv.width + 'x' + sv.height + ')'
            + (sv.overwritten ? ' [覆盖了同名文件]' : ''));
    } else if (sv) {
        parts.push('裁剪图保存失败: ' + sv.error);
    }
    return parts.join('; ');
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

/**
 * 规范化标记图相对路径 (相对 assets/):
 *  - 去掉开头的 '/'
 *  - 去掉 '..' / ':' 等危险片段 (防目录穿越)
 *  - 无扩展名时补 '.png'
 * @returns {String} 合法路径, 不合法返回 ''
 */
function _normalizeAssetRelPath(relPath) {
    if (!relPath) { return ''; }
    var rel = ('' + relPath).replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (!rel || rel.indexOf('..') >= 0 || rel.indexOf(':') >= 0) {
        return '';
    }
    var parts = rel.split('/');
    var segs = [];
    for (var i = 0; i < parts.length; i++) {
        var seg = parts[i].trim();
        if (!seg || seg === '.') { continue; }
        segs.push(seg);
    }
    if (!segs.length) { return ''; }
    rel = segs.join('/');
    if (!/\.(png|jpg|jpeg|webp)$/i.test(rel)) {
        rel += '.png';
    }
    return rel;
}

function _debugIdentify(pages, screenImg, opt) {
    opt = opt || {};
    var owns = false;
    if (!screenImg) {
        screenImg = captureScreen();
        owns = true;
    }
    try {
        var cur = recognizer.identify(pages, screenImg);
        var marks = [];
        var out = { id: null, name: '未知', hits: marks };
        if (cur) {
            for (var i = 0; i < cur.hits.length; i++) {
                var h = cur.hits[i];
                var pt = h.point || { x: 0, y: 0 };
                marks.push({ type: h.type, value: h.value, x: pt.x, y: pt.y });
            }
            out.id = cur.id;
            out.name = cur.name;
        }
        // 识别不出来时最需要的就是"每个特征差多少", 体检表一并返回
        if (opt.report !== false && screenImg) {
            out.report = _reportMarkers(pages, screenImg);
        }
        return out;
    } finally {
        if (owns && screenImg) { screenImg.recycle(); }
    }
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
    popup: popup,
    debug: debug,
    Task: Task,
    defineTask: defineTask,
    createContext: createContext,
    STATUS: STATUS,
};
