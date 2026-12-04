/**
 * 无尽冬日 - 每日奖励任务 (示例)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 */
'ui';

const FW = global.__FW;              // 由 main.js 注入
const Flows = global.__WFlows;       // 由 whiteout.js 注入
const Common = global.__WCommon;     // 由 whiteout.js 注入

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

    // 1. 通用前置: 无障碍 → 游戏到前台 → 清掉弹窗 → 直到站在主城
    var home = Common.enterHome(ctx, { timeout: 30000 });
    if (!home) {
        throw new Error('未进入主城界面 (检查 pages.js 的 HOME 特征, 或是否有弹窗一直关不掉)');
    }

    // 2. 用状态机执行"每日奖励"流程
    ctx.progress(40, '执行每日奖励流程');
    var ok = ctx.nav.run(Flows.daily, ctx, { timeout: 120000, interval: 800 });
    if (!ok) {
        ctx.log('流程未在超时内完成');
    }

    // 3. 收尾: 关掉流程里弹出来的奖励窗
    ctx.progress(95, '清理弹窗');
    Common.clearPopups(ctx);

    ctx.progress(100, '每日奖励完成');
    ctx.log('每日奖励任务完成');
};

module.exports = new DailyTask();
