/**
 * 无尽冬日 - 每日奖励任务 (示例)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 */
'ui';

const FW = global.__FW;              // 由 main.js 注入
const Config = global.__WConfig;     // 由 whiteout.js 注入
const Pages = global.__WPages;       // 由 whiteout.js 注入
const Flows = global.__WFlows;       // 由 whiteout.js 注入

var DailyTask = FW.defineTask(function DailyTask() {
    FW.Task.call(this, {
        id: 'daily',
        name: '每日奖励',
        description: '领取每日登录奖励',
    });
});

/**
 * @param {Object} ctx 运行上下文
 */
DailyTask.prototype.run = function (ctx) {
    ctx.log('开始执行每日奖励');
    ctx.progress(0, '检查无障碍服务');
    ctx.action.ensureAuto();

    // 1. 确保游戏在前台 (不在则自动拉起并等待)
    ctx.progress(5, '打开游戏');
    ctx.log('确保游戏在前台: ' + Config.packageName);
    var fg = ctx.appmgr.ensureForeground(Config.packageName, { timeout: 20000 });
    if (!fg) {
        throw new Error('无法将游戏切换到前台, 请确认包名: ' + Config.packageName);
    }

    // 2. 持续检测直到识别到主城界面
    ctx.progress(20, '等待主城界面');
    var home = ctx.recognizer.waitPage(Pages, 'HOME', {
        timeout: 30000,
        interval: 800,
        ctx: ctx,
    });
    if (!home) {
        throw new Error('未检测到主城界面 (请检查 pages.js 的 HOME 特征)');
    }
    ctx.log('已进入主城界面');

    // 3. 用状态机执行"每日奖励"流程
    ctx.progress(40, '执行每日奖励流程');
    var ok = ctx.nav.run(Flows.daily, ctx, { timeout: 120000, interval: 800 });
    if (!ok) {
        ctx.log('流程未在超时内完成');
    }

    ctx.progress(100, '每日奖励完成');
    ctx.log('每日奖励任务完成');
};

module.exports = new DailyTask();
