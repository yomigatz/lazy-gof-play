/**
 * 无尽冬日 - 状态机流程定义 (games/whiteout/flows.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 流程结构:
 *   {
 *     pages: <界面定义> (通常是 pages.js),
 *     start: <起始界面id> (可选, 目标界面就是起始界面时必须写),
 *     steps: [ { page: <当前界面id>, do: <动作>, goto: <期望到的下一界面id>, postDelay: <动作后等待> } ],
 *     goal: <目标界面id 或 [id,...]>,
 *     postDelay: <所有步骤统一的动作后等待>,
 *     unknownRetry: { do: <识别不到界面时执行的动作> }
 *   }
 *
 * 动作 (do) 支持的类型:
 *   { type:'tapImage',  target:'xxx.png', timeout:5000, opt:{regionRatio:[l,t,r,b]} }
 *   { type:'tapText',   target:'确定', timeout:3000 }   // 本游戏读不到文字, 用不了
 *   { type:'tapPoint',  target:{x,y} }   // x/y>1 为绝对坐标; 0~1 为比例
 *   { type:'tapColor',  target:'#ff0000', opt:{...} }
 *   { type:'swipe', x1,y1,x2,y2,duration }
 *   { type:'wait',      ms:500 } / { type:'wait', min:500, max:900 }
 *   { type:'back' } / { type:'home' }
 *   { type:'launch',    target:'包名' }
 *   { type:'ensureForeground', target:'包名', opt:{timeout} }
 *
 * 状态机特性: 每轮重新识别"当前界面", 只关心"我在哪个界面该干什么",
 *             不依赖固定 sleep; 弹窗/卡顿可自愈。
 *             步骤里的 goto 会真的等目标界面出现 (不是死等固定时间)。
 */

'ui';

// 由 whiteout.js 注入到 global, 避免 pages 被多次 require (jvm-npm basename 冲突)
var _pages = global.__WPages;

// ---- 每日奖励流程: 主城 -> 每日奖励 -> (领奖) -> 返回主城 ----
// 起点终点都是主城 → 必须写 start, 否则第一轮就判定"已到达目标"(一步都不走)
var dailyFlow = {
    pages: _pages,
    start: 'HOME',
    goal: 'HOME',
    steps: [
        {
            page: 'DAILY',
            do: { type: 'tapText', target: '领取', timeout: 3000 },
            goto: 'HOME',
            timeout: 5000,
        },
        // 在主城: 点击每日奖励入口 (示例用比例坐标, 需实测)
        {
            page: 'HOME',
            do: { type: 'tapPoint', target: { x: 0.9, y: 0.2 } },
            goto: 'DAILY',
        },
    ],
};

// ---- 情报流程: 野外 → 情报 → 英雄之旅 → 地图 → 小队设置 → 战斗 → 胜利 → 退出 → 野外 ----
//
//   1. 在野外时右下角显示「城镇」按钮, 脚下那颗「情报」入口点开就是情报页
//   2. 情报页里点一条「英雄之旅」→ 弹窗浮起来
//   3. 弹窗里点「前去查看」→ 大地图上出现英雄之旅弹窗
//   4. 弹窗里点「探险」→ 小队设置页面
//   5. 点「战斗」→ 打完看结算 (战斗有演出, 这里先给 2s)
//   6. 结算点「退出」→ 回到野外, 一趟结束
//
// postDelay 500~900ms 随机: 界面切换有动画, 点完立刻识别容易读到"半路上的画面";
// 随机区间比固定值更像人手速, 也不容易踩到固定的动画帧。
var intelFlow = {
    pages: _pages,
    // 起点和终点都是野外, **必须写 start**, 否则第一轮就判定"已到达目标"
    start: 'WILD',
    goal: 'WILD',
    postDelay: { min: 500, max: 900 },
    steps: [
        {
            page: 'WILD',
            do: { type: 'tapImage', target: 'whiteout/情报/情报_入口.png' },
            goto: 'INTEL',
            timeout: 10000,
        },
        {
            page: 'INTEL',
            do: { type: 'tapImage', target: 'whiteout/情报/情报_英雄之旅_蓝色.png' },
            goto: 'HERO_TIP',
            timeout: 10000,
        },
        {
            page: 'HERO_TIP',
            do: { type: 'tapImage', target: 'whiteout/情报/情报_英雄之旅_弹窗_前去查看.png' },
            goto: 'HERO_MAP',
            timeout: 10000,
        },
        {
            page: 'HERO_MAP',
            do: { type: 'tapImage', target: 'whiteout/情报/情报_英雄之旅_探险.png' },
            goto: 'TEAM_SETUP',
            timeout: 10000,
        },
        {
            page: 'TEAM_SETUP',
            do: { type: 'tapImage', target: 'whiteout/情报/情报_英雄之旅_探险_战斗_按钮.png' },
            goto: 'VICTORY',
            timeout: 20000,
            postDelay: 2000,      // 等战斗结果 (覆盖流程级的 500~900)
        },
        {
            page: 'VICTORY',
            do: { type: 'tapImage', target: 'whiteout/情报/情报_英雄之旅_探险_战斗_退出_按钮.png' },
            goto: 'WILD',
            timeout: 20000,
        },
    ],
};

module.exports = {
    daily: dailyFlow,
    intel: intelFlow,
};
