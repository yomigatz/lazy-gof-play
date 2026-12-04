/**
 * 无尽冬日 - 情报任务
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 流程见 flows.js 的 intelFlow (野外 → 情报 → 英雄之旅 → … → 退出回野外)。
 * 起点在野外, 所以前置用 enterWild 而不是 enterHome。
 */
'ui';

const FW = global.__FW;              // 由 main.js 注入
const Flows = global.__WFlows;       // 由 whiteout.js 注入
const Common = global.__WCommon;     // 由 whiteout.js 注入

var IntelTask = FW.defineTask(function IntelTask() {
    FW.Task.call(this, {
        id: 'intel',
        name: '情报任务',
        description: '自动领情报、点英雄之旅、打完一场再回野外',
    });
});

IntelTask.prototype.run = function (ctx) {
    ctx.log('开始执行情报任务');

    // 1. 通用前置: 无障碍 → 游戏到前台 → 清掉弹窗 → 直到站在野外
    //    (已在主城的话 enterWild 会自己点右下角那颗按钮走出去)
    var wild = Common.enterWild(ctx, { timeout: 30000 });
    if (!wild) {
        throw new Error('未进入野外界面 (检查 pages.js 的 WILD/HOME 特征, 或是否有弹窗一直关不掉)');
    }

    // 2. 用状态机执行"情报"流程
    ctx.progress(40, '执行情报流程');
    var ok = ctx.nav.run(Flows.intel, ctx, { timeout: 120000, interval: 800 });
    if (!ok) {
        ctx.log('流程未在超时内完成');
    }

    // 3. 收尾: 清一轮弹窗
    //    (popups.js 的 rules 目前是空的 —— 本游戏没有可复用的通用按钮, 需要按弹窗分别采;
    //     采完加进 rules 就会自动生效, 这里不用改)
    ctx.progress(95, '清理弹窗');
    Common.clearPopups(ctx);

    ctx.progress(100, '情报任务完成');
    ctx.log('情报任务完成');
};

module.exports = new IntelTask();
