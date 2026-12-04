/**
 * 无尽冬日 - 界面定义 (games/whiteout/pages.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 每个界面用"多特征"来描述 (混合识别: 图/文字/颜色/包名)。
 * 识别时: match='any' 时任一特征命中即视为在该界面; 'all' 时需全部命中。
 *
 * marker 结构:
 *   { type: 'image', value: 'whiteout/主页/主页_城镇.png', opt: { threshold, regionRatio } }  找图
 *   { type: 'text',  value: '竞技场' }                      找文字 (无障碍)
 *   { type: 'color', value: '#3a7bd5', opt: { regionRatio:[l,t,r,b] } }  找颜色
 *   { type: 'pkg',   value: 'com.gof.china' }                前台包名
 *
 * !! 本游戏是 Unity 自绘界面: 真机控件树里 0 个文字节点 (只有 SurfaceView),
 *    所以 type:'text' 的特征在这里永远命不中 —— 只能用 image / color。
 *    (设备实测: FrameLayout > SurfaceView, text 0 / desc 1 / clickable 0)
 *
 * regionRatio = [左, 上, 右, 下], 取值 0~1 的屏幕比例 (不是像素)。
 *   加了能提速 (少扫一大半画面), 也能挡掉"屏幕别处恰好有同款图标"的误判。
 *   但**写错就等于这个特征永不命中**, 所以位置不确定的图先别写, 真机看着命中点再回填。
 *   需要绝对像素时用 region, 写法是 **[x, y, 宽, 高]** (AutoJs6 images.findImage/findColor
 *   的 region 就是这个语义, 写成 [左,上,右,下] 会抛 Excessive width)。
 *   两者同时存在时 region 优先; 越界的区域会被自动夹进屏幕内。
 *
 * ★ 界面在下面的书写顺序 = 识别优先级 (identify 返回第一个命中的界面)。
 *   往上放的规则:
 *     1. 浮层 (弹窗/遮罩) 要放在被它盖住的那个界面之前, 否则永远识别不到弹窗,
 *       而且还会点到底下那个被盖住的按钮 (点下去落在弹窗上 = 误触)
 *       (英雄之旅弹窗浮在情报页上 → HERO_TIP 必须排在 INTEL 前面);
 *     2. 同一张地图上的浮层要放在底图之前
 *        (英雄之旅弹窗浮在野外地图上, 而野外右下角那颗按钮还露着 → HERO_MAP 排在 WILD 前);
 *     3. 整屏结算页要排在它盖住的地图/主城之前 (VICTORY 排在 WILD / HOME 前)。
 *
 *   注意: 本游戏**没有可复用的通用弹窗按钮** (每个弹窗的按钮文案/外观可能都不一样,
 *   采一张"确定"到处套是行不通的)。所以这里暂时**没有**"通用弹窗"界面。
 *   真机遇到会挡住流程的弹窗时, 按规则 1 给它单独加一个界面 (marker 用那个弹窗自己的按钮),
 *   放到被它盖住的界面之前; 关它的规则加在 popups.js 里。
 *
 * 【待采集清单】见 assets/README.md 「本期待采集」表。
 *   图不存在时该特征只是不命中 (不会报错), 采好放进 assets/whiteout/ 就自动生效。
 */

'ui';

// 右下角那颗"出城/回城"按钮的位置 (主城与野外各露一颗, 都在这个角上)
var CORNER = [0.72, 0.84, 1.0, 1.0];

module.exports = {
    // 其它非游戏界面 (用来判断"游戏不在前台")
    OTHER: {
        name: '其它/非游戏',
        match: 'any',
        markers: [
            // 只要不是游戏包名即算 OTHER (在识别时它应排在最后)
        ],
    },

    // 战斗胜利结算
    // 它是整屏结算, 要盖住野外/主城的角落按钮 → 排在 WILD / HOME 之前
    VICTORY: {
        name: '战斗胜利',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/情报/情报_英雄之旅_探险_战斗_胜利.png' },
            // 兜底: "胜利"那行字会被特效扫过而偶尔匹配不上, 退出按钮一直在
            { type: 'image', value: 'whiteout/情报/情报_英雄之旅_探险_战斗_退出_按钮.png' },
        ],
    },

    // 英雄之旅弹窗 (浮在情报页上, 里面是"前去查看")
    // marker 用"点它能进下一步的按钮" —— 和 popups.js 一个思路: 一张图既当识别特征又是点击目标。
    // 不用 情报_英雄之旅_弹窗.png 当标记: 那颗弹窗在"情报页上方"和"地图上"两个阶段都会出现,
    // 拿它当特征会让两个阶段互相误判。
    HERO_TIP: {
        name: '英雄之旅弹窗',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/情报/情报_英雄之旅_弹窗_前去查看.png', opt: { threshold: 0.85 } },
        ],
    },

    // 大地图上的英雄之旅弹窗 (点完"前去查看"后出现, 里面有"探险")
    HERO_MAP: {
        name: '英雄之旅(地图)',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/情报/情报_英雄之旅_探险.png', opt: { threshold: 0.85 } },
        ],
    },

    // 小队设置页面 (点"探险"后出现, 里面有"战斗")
    // 没有单独采"小队设置页"的整屏特征, 就用那颗常驻的「战斗」按钮当标记
    TEAM_SETUP: {
        name: '小队设置',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/情报/情报_英雄之旅_探险_战斗_按钮.png', opt: { threshold: 0.85 } },
        ],
    },

    // 每日奖励界面/弹窗  [待采集: whiteout/daily_panel.png]
    DAILY: {
        name: '每日奖励',
        match: 'any',
        markers: [
            {
                type: 'image',
                value: 'whiteout/daily_panel.png',
                opt: {
                    threshold: 0.85,
                    // 采集建议: 框弹窗标题那一行 (含底色的完整一行, 宽一点比高一点稳)
                    regionRatio: [0.1, 0.0, 0.9, 0.35],
                },
            },
        ],
    },

    // 情报界面
    INTEL: {
        name: '情报',
        match: 'any',
        markers: [
            {
                type: 'image',
                value: 'whiteout/情报/情报_页面.png',
                opt: {
                    threshold: 0.85,
                    regionRatio: [0.0, 0.0, 1.0, 0.35],
                },
            },
        ],
    },

    // 野外地图
    // 在野外时右下角显示的是"城镇"按钮 → 见到它 = 在野外
    WILD: {
        name: '野外',
        match: 'any',
        markers: [
            { type: 'image', value: 'whiteout/主页/主页_城镇.png', opt: { regionRatio: CORNER } },
        ],
    },

    // 主城/城镇
    // 在城镇时右下角显示的是"野外"按钮 → 见到它 = 在城镇
    HOME: {
        name: '主城',
        match: 'any',
        markers: [
            {
                type: 'image',
                value: 'whiteout/主页/主页_野外.png',
                opt: {
                    // 那颗按钮固定在右下角: 限定到这一小块, 换分辨率不用改, 也避免别处同款图标误判
                    regionRatio: CORNER,
                },
            },
        ],
    },
};
