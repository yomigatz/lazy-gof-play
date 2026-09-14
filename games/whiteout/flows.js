/**
 * 无尽冬日 - 状态机流程定义 (games/whiteout/flows.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 流程结构:
 *   {
 *     pages: <界面定义> (通常是 pages.js),
 *     steps: [ { page: <当前界面id>, do: <动作>, goto: <期望到的下一界面id> } ],
 *     goal: <目标界面id 或 [id,...]>,
 *     unknownRetry: { do: <识别不到界面时执行的动作> }
 *   }
 *
 * 动作 (do) 支持的类型:
 *   { type:'tapImage',  target:'xxx.png', timeout:5000 }
 *   { type:'tapText',   target:'确定', timeout:3000 }
 *   { type:'tapPoint',  target:{x,y} }   // x/y>1 为绝对坐标; 0~1 为比例
 *   { type:'tapColor',  target:'#ff0000', opt:{...} }
 *   { type:'swipe', x1,y1,x2,y2,duration }
 *   { type:'wait',      ms:500 }
 *   { type:'back' } / { type:'home' }
 *   { type:'launch',    target:'包名' }
 *   { type:'ensureForeground', target:'包名', opt:{timeout} }
 *
 * 状态机特性: 每轮重新识别"当前界面", 只关心"我在哪个界面该干什么",
 *             不依赖固定 sleep; 弹窗/卡顿可自愈。
 */

'ui';

// 由 whiteout.js 注入到 global, 避免 pages 被多次 require (jvm-npm basename 冲突)
var _pages = global.__WPages;

// ---- 每日奖励流程: 主城 -> 每日奖励 -> (领奖) -> 返回主城 ----
var dailyFlow = {
    pages: _pages,
    goal: 'HOME',
    steps: [
        {
            page: 'DAILY',
            do: { type: 'tapText', target: '领取', timeout: 3000 },
            goto: 'REWARD_POPUP',
            timeout: 5000,
        },
        {
            page: 'REWARD_POPUP',
            do: { type: 'tapText', target: '确定', timeout: 3000 },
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

// ---- 情报流程: 主城 -> 情报 -> 处理 -> 返回主城 ----
var intelFlow = {
    pages: _pages,
    goal: 'HOME',
    steps: [
        {
            page: 'INTEL',
            do: { type: 'tapText', target: '领取', timeout: 3000 },
            goto: 'REWARD_POPUP',
            timeout: 5000,
        },
        {
            page: 'REWARD_POPUP',
            do: { type: 'tapText', target: '确定', timeout: 3000 },
            goto: 'INTEL',
            timeout: 5000,
        },
        {
            page: 'HOME',
            do: { type: 'tapPoint', target: { x: 0.1, y: 0.2 } },
            goto: 'INTEL',
        },
    ],
};

module.exports = {
    daily: dailyFlow,
    intel: intelFlow,
};
