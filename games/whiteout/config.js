/**
 * 无尽冬日 (Whiteout Survival) - 游戏配置
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 说明: 这里放与"像素/坐标/图片名/开关"相关的常量。
 * 坐标与图片需按你的设备分辨率实际测量后填写。
 */
'ui';

module.exports = {
    id: 'whiteout',
    name: '无尽冬日',

    // 包名 (用于检测游戏是否在前台 / 启动游戏)
    packageName: 'com.gof.china',

    // 图片资源相对于 assets/ 的目录
    assetDir: 'whiteout',

    // 坐标 (示例, 需按设备实测)
    points: {
        // 主城界面: 情报按钮
        intelEntry: { x: 0, y: 0 },
        // 主城界面: 每日奖励入口
        dailyEntry: { x: 0, y: 0 },
    },

    // 图片模板 (相对于 assetDir)
    images: {
        // 是否处于主城 (用于判断界面)
        inHome: 'home_marker.png',
        // 情报界面标记
        intelPanel: 'intel_panel.png',
    },

    // 找图阈值
    threshold: 0.8,

    // 拟人化延迟区间 (ms)
    delay: { min: 150, max: 400 },

    // 任务开关 (可被 UI 覆盖并持久化)
    tasks: {
        daily: true,
        intel: true,
    },
};
