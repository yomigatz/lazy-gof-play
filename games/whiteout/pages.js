/**
 * 无尽冬日 - 界面定义 (games/whiteout/pages.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 每个界面用"多特征"来描述 (混合识别: 图/文字/颜色/包名)。
 * 识别时: match='any' 时任一特征命中即视为在该界面; 'all' 时需全部命中。
 *
 * marker 结构:
 *   { type: 'image', value: 'whiteout/home_marker.png' }   找图
 *   { type: 'text',  value: '竞技场' }                      找文字 (无障碍)
 *   { type: 'color', value: '#3a7bd5', opt: { region:[x1,y1,x2,y2] } }  找颜色
 *   { type: 'pkg',   value: 'com.gof.china' }                前台包名
 *
 * 说明: 下面的图片名/文字都是示例, 需按你的设备实际界面调整。
 *       调试面板可实时告诉你"当前识别到哪个界面"以及命中的特征坐标。
 */

'ui';

module.exports = {
    // 其它非游戏界面 (用来判断"游戏不在前台")
    OTHER: {
        name: '其它/非游戏',
        match: 'any',
        markers: [
            // 只要不是游戏包名即算 OTHER (在识别时它应排在最后)
        ],
    },

    // 主城
    HOME: {
        name: '主城',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/home_marker.png' },
            { type: 'text', value: '联盟' },
            { type: 'text', value: '统帅' },
        ],
    },

    // 每日奖励入口/弹窗
    DAILY: {
        name: '每日奖励',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/daily_panel.png' },
            { type: 'text', value: '每日奖励' },
        ],
    },

    // 情报界面
    INTEL: {
        name: '情报',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/intel_panel.png' },
            { type: 'text', value: '情报' },
        ],
    },

    // 通用奖励弹窗 (很多操作后都会弹)
    REWARD_POPUP: {
        name: '奖励弹窗',
        match: 'any',
        markers: [
            { type: 'text', value: '领取' },
            { type: 'text', value: '确定' },
        ],
    },
};
