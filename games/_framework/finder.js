/**
 * 查找封装 (_framework) - 找图 / 找色 / 等待控件
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 依赖 AutoJs6 全局: images / colors / 选择器 (text/desc/id/...)
 * 图片资源目录约定: assets/<game>/xxx.png (相对于脚本根目录)
 */
'ui';

const Action = require('./action');

/** 资源根目录 (之后由 init 设置, 默认脚本目录下的 assets) */
let _assetRoot = null;

/**
 * 初始化资源根目录
 * @param {String} dir 例如 files.join(files.path(''), 'assets')
 */
function init(dir) {
    _assetRoot = dir || files.join(files.path(''), 'assets');
}

function _assetPath(relPath) {
    if (!_assetRoot) {
        init(null);
    }
    if (relPath.charAt(0) === '/') {
        return relPath;
    }
    return files.join(_assetRoot, relPath);
}

// ============================================================
// 找图
// ============================================================

/**
 * 在屏幕中查找图片, 返回中心点坐标或 null
 * @param {String} relPath 图片相对 assets 的路径, 如 'whiteout/daily.png'
 * @param {Object} opt { threshold: 0.8, region: [l,t,r,b] }
 * @returns {Object|null} { x, y, similarity }
 */
function findImage(relPath, opt) {
    opt = opt || {};
    let threshold = (opt.threshold != null) ? opt.threshold : 0.8;
    let img = images.read(_assetPath(relPath));
    if (!img) {
        return null;
    }
    try {
        let screenImg = captureScreen();
        let p;
        if (opt.region) {
            let r = opt.region;
            p = images.findImage(screenImg, img, {
                threshold: threshold,
                region: [r[0], r[1], r[2], r[3]],
            });
        } else {
            p = images.findImage(screenImg, img, { threshold: threshold });
        }
        if (!p) {
            return null;
        }
        return { x: p.x, y: p.y, similarity: threshold };
    } finally {
        img.recycle();
    }
}

/**
 * 循环等待图片出现, 超时返回 null
 * @param {String} relPath
 * @param {Number} timeout ms
 * @param {Object} opt
 */
function waitImage(relPath, timeout, opt) {
    let total = (timeout != null) ? timeout : 5000;
    let step = 400;
    let elapsed = 0;
    while (elapsed < total) {
        let p = findImage(relPath, opt);
        if (p) {
            return p;
        }
        sleep(step);
        elapsed += step;
    }
    return null;
}

/**
 * 查找图片并点击
 * @returns {Boolean}
 */
function tapImage(relPath, timeout, opt) {
    let p = waitImage(relPath, timeout, opt);
    if (!p) {
        return false;
    }
    return Action.tap(p.x, p.y);
}

// ============================================================
// 找色
// ============================================================

/**
 * 在指定区域内找颜色
 * @param {String} colorHex 如 '#ff0000'
 * @param {Object} opt { region: [l,t,r,b], threshold: 4 }
 * @returns {Object|null} { x, y }
 */
function findColor(colorHex, opt) {
    opt = opt || {};
    let threshold = (opt.threshold != null) ? opt.threshold : 4;
    let color = colors.parseColor(colorHex);
    let p;
    if (opt.region) {
        let r = opt.region;
        p = colors.findColorEquals(color, threshold, [r[0], r[1], r[2], r[3]]);
    } else {
        p = colors.findColorEquals(color, threshold);
    }
    if (!p) {
        return null;
    }
    return { x: p.x, y: p.y };
}

/**
 * 循环等待颜色出现
 */
function waitColor(colorHex, timeout, opt) {
    let total = (timeout != null) ? timeout : 5000;
    let step = 400;
    let elapsed = 0;
    while (elapsed < total) {
        let p = findColor(colorHex, opt);
        if (p) {
            return p;
        }
        sleep(step);
        elapsed += step;
    }
    return null;
}

/**
 * 比较某坐标颜色是否接近指定颜色
 * @param {Number} x
 * @param {Number} y
 * @param {String} colorHex
 * @param {Number} threshold
 */
function matchColor(x, y, colorHex, threshold) {
    let th = (threshold != null) ? threshold : 4;
    let img = captureScreen();
    let c = images.pixel(img, x, y);
    let target = colors.parseColor(colorHex);
    let diff = Math.abs(colors.red(c) - colors.red(target))
        + Math.abs(colors.green(c) - colors.green(target))
        + Math.abs(colors.blue(c) - colors.blue(target));
    return diff <= th * 3;
}

// ============================================================
// 等待控件 (无障碍)
// ============================================================

/**
 * 等待文本控件出现
 * @param {String} text
 * @param {Number} timeout
 */
function waitText(text, timeout) {
    return textContains(text).findOne((timeout != null) ? timeout : 3000);
}

/**
 * 等待控件存在 (使用选择器)
 */
function waitOnce(selector, timeout) {
    return selector.findOne((timeout != null) ? timeout : 3000);
}

/**
 * 判断控件是否存在于当前界面 (瞬时)
 */
function exists(selector) {
    return selector.exists();
}

module.exports = {
    init: init,
    assetPath: _assetPath,
    findImage: findImage,
    waitImage: waitImage,
    tapImage: tapImage,
    findColor: findColor,
    waitColor: waitColor,
    matchColor: matchColor,
    waitText: waitText,
    waitOnce: waitOnce,
    exists: exists,
};
