/**
 * 操作封装 (_framework) - 无障碍/手势动作
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 依赖 AutoJs6 全局: auto / click / longClick / swipe / press / gesture / setText / back 等
 * 说明: 所有动作带随机延迟 (humanize), 降低被检测概率, 也更接近真人节奏。
 */
'ui';

/** 默认最小/最大随机延迟 (毫秒) */
let _minDelay = 120;
let _maxDelay = 320;

/**
 * 配置随机延迟区间
 */
function setDelayRange(min, max) {
    if (min != null) _minDelay = min;
    if (max != null) _maxDelay = max;
}

/** 生成区间内随机整数 */
function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** 拟人化休眠 (随机器区间) */
function sleepRandom(min, max) {
    let a = (min != null) ? min : _minDelay;
    let b = (max != null) ? max : _maxDelay;
    if (b < a) b = a;
    sleep(randomInt(a, b));
}

/**
 * 点击坐标 (带随机偏移 + 随机延迟)
 * @param {Number} x
 * @param {Number} y
 * @param {Number} offset 坐标随机偏移像素
 */
function tap(x, y, offset) {
    let o = (offset != null) ? offset : 6;
    let rx = x + randomInt(-o, o);
    let ry = y + randomInt(-o, o);
    click(rx, ry);
    sleepRandom();
    return true;
}

/**
 * 长按坐标
 */
function longTap(x, y, duration) {
    let d = (duration != null) ? duration : randomInt(600, 900);
    longClick(x, y, d);
    sleepRandom();
    return true;
}

/**
 * 滑动 (坐标)
 */
function swipeXY(x1, y1, x2, y2, duration) {
    let d = (duration != null) ? duration : randomInt(300, 500);
    swipe(x1, y1, x2, y2, d);
    sleepRandom();
    return true;
}

/**
 * 点击控件 (text 包含匹配)
 * @param {String} text
 * @param {Number} timeout 查找超时 (ms)
 * @returns {Boolean}
 */
function tapText(text, timeout) {
    let c = textContains(text).findOne((timeout != null) ? timeout : 3000);
    if (!c) {
        return false;
    }
    let b = c.bounds();
    if (!b) {
        return false;
    }
    return tap(Math.floor((b.left + b.right) / 2), Math.floor((b.top + b.bottom) / 2));
}

/**
 * 在指定输入框写入文本
 * @param {Object} ctrl 控件
 * @param {String} text
 */
function input(ctrl, text) {
    if (!ctrl) return false;
    ctrl.setText(text);
    sleepRandom();
    return true;
}

/**
 * 返回键 (调用 AutoJs6 全局 back)
 */
function goBack() {
    global.back();
    sleepRandom();
    return true;
}

/** 返回桌面 (调用 AutoJs6 全局 home) */
function goHome() {
    global.home();
    sleepRandom();
    return true;
}

/**
 * 判断无障碍服务是否可用
 */
function ensureAuto() {
    if (!auto || !auto.isRunning || !auto.isRunning()) {
        throw new Error('无障碍服务未启用, 请在设置中开启 AutoJs6 的无障碍服务');
    }
    return true;
}

module.exports = {
    setDelayRange: setDelayRange,
    randomInt: randomInt,
    sleepRandom: sleepRandom,
    tap: tap,
    longTap: longTap,
    swipeXY: swipeXY,
    tapText: tapText,
    input: input,
    goBack: goBack,
    goHome: goHome,
    ensureAuto: ensureAuto,
};
