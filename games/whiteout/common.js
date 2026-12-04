/**
 * 无尽冬日 - 任务共用前置 (games/whiteout/common.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 所有任务开头都做同样几件事: 开无障碍 → 把游戏拉到前台 → 关掉路上的弹窗 → 站到该站的界面。
 * 这段逻辑放这里, 免得每个任务各写一遍 (也会越写越不一致)。
 *
 *   enterHome(ctx)  回主城 (野外也能自己走回来)
 *   enterWild(ctx)  到野外 (主城也能自己走出去)
 *   clearPopups(ctx) 只清弹窗
 *
 * 依赖 whiteout.js 注入的 global: __WConfig / __WPages / __WPopups
 */

'ui';

const Config = global.__WConfig;
const Pages = global.__WPages;
const Popups = global.__WPopups;

// 「主城 ↔ 野外」互切: 在 A 视图里点右下角那颗按钮就去 B 视图。
// 注意按钮图是"当前所在视图"那一边的: 在野外看到的是「城镇」, 在城镇看到的是「野外」。
// 这两张图同时也是 pages.js 里 HOME / WILD 的标记图, 所以只维护一套路径。
var VIEW_CORNER = [0.72, 0.84, 1.0, 1.0];       // 那颗按钮都在右下角
var VIEW_SWITCH = {
    HOME: { target: 'WILD', image: 'whiteout/主页/主页_野外.png' },
    WILD: { target: 'HOME', image: 'whiteout/主页/主页_城镇.png' },
};

/**
 * 清一轮弹窗 (关不掉会自动跳过, 不会卡死)
 * @param {Object} ctx
 * @param {Object} opt { maxRound }
 * @returns {Object} { closed: [ruleId...], rounds }
 */
function clearPopups(ctx, opt) {
    opt = opt || {};
    return ctx.popup.clear(Popups.rules, ctx, {
        maxRound: (opt.maxRound != null) ? opt.maxRound : Popups.opt.maxRound,
        interval: Popups.opt.interval,
        maxFail: Popups.opt.maxFail,
        pages: Pages,
    });
}

/**
 * 开无障碍 + 把游戏拉到前台 (enterHome / enterWild 的公共前置)
 * @param {Object} ctx
 * @param {Object} opt { launchTimeout }
 */
function ensureGame(ctx, opt) {
    opt = opt || {};
    ctx.progress(0, '检查无障碍服务');
    ctx.action.ensureAuto();

    ctx.progress(5, '打开游戏');
    ctx.log('确保游戏在前台: ' + Config.packageName);
    var fg = ctx.appmgr.ensureForeground(Config.packageName, {
        timeout: (opt.launchTimeout != null) ? opt.launchTimeout : 20000,
    });
    if (!fg) {
        throw new Error('无法把游戏切到前台, 请确认包名: ' + Config.packageName);
    }
}

/**
 * 把游戏弄到指定界面 (只支持主城 HOME / 野外 WILD)
 *
 * 流程: 检查无障碍 → 拉起游戏 → 循环[ 清弹窗 → 识别 → 不对就切视图 ] 直到命中。
 * "切视图" = 在另一边点右下角那颗按钮 (主城点了去野外, 野外点了回主城),
 * 否则只能干等到超时。
 *
 * @param {Object} ctx
 * @param {String} targetId 目标界面 id: 'HOME' 或 'WILD'
 * @param {Object} opt {
 *     timeout:       总超时 (默认 30000)
 *     launchTimeout: 拉起游戏的超时 (默认 20000)
 *     interval:      每轮重试间隔 (默认 1200)
 *     onUnknown:     可选回调 (ctx, page) => Boolean
 *                    识别到的不是目标界面时调用; 返回 true 表示"已处理, 重试", false 表示放弃
 * }
 * @returns {Object|null} 识别到的界面信息 { id, name, hits }, 失败返回 null
 */
function _enterView(ctx, targetId, opt) {
    opt = opt || {};
    var timeout = (opt.timeout != null) ? opt.timeout : 30000;
    var interval = (opt.interval != null) ? opt.interval : 1200;

    var target = Pages[targetId];
    if (!target) {
        throw new Error('pages.js 里没有这个界面: ' + targetId);
    }

    ensureGame(ctx, opt);

    ctx.progress(15, '清理弹窗');
    var elapsed = 0;
    while (elapsed < timeout) {
        ctx.checkCancelled();
        clearPopups(ctx, { maxRound: 3 });

        var cur = ctx.recognizer.identify(Pages);
        if (cur && cur.id === targetId) {
            ctx.log('已进入' + target.name);
            return cur;
        }

        var sw = cur ? VIEW_SWITCH[cur.id] : null;
        if (sw && sw.target === targetId) {
            ctx.log('当前在' + Pages[cur.id].name + ', 点右下角「' + sw.image + '」切过去');
            ctx.finder.tapImage(sw.image, 5000, { regionRatio: VIEW_CORNER });
        } else {
            ctx.log('当前界面: ' + (cur ? (cur.name + '(' + cur.id + ')') : '识别不到')
                + ', 继续清理并重试');
        }

        if (cur && opt.onUnknown) {
            if (opt.onUnknown(ctx, cur) === false) {
                return null;
            }
        }
        ctx.sleep(interval);
        elapsed += interval;
    }
    ctx.log('等待' + target.name + '超时 (' + timeout + 'ms)');
    return null;
}

/**
 * 把游戏弄到"主城可操作"状态 (识别为主城, 或者已在野外时自己走回主城)
 * @returns {Object|null} 识别到的主城信息 { id, name, hits }, 失败返回 null
 */
function enterHome(ctx, opt) {
    return _enterView(ctx, 'HOME', opt);
}

/**
 * 把游戏弄到"野外可操作"状态 (识别为野外, 或者已在主城时自己出城)
 * @returns {Object|null} 识别到的野外信息 { id, name, hits }, 失败返回 null
 */
function enterWild(ctx, opt) {
    return _enterView(ctx, 'WILD', opt);
}

module.exports = {
    ensureGame: ensureGame,
    enterHome: enterHome,
    enterWild: enterWild,
    clearPopups: clearPopups,
};
