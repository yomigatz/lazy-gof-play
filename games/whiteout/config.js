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

    // 通用前置: 从拉起游戏到"站在主城"的总超时 (ms), 见 tasks 与 common.js
    homeTimeout: 30000,

    // 坐标 (可选): 只在"找不到合适模板图"时才用, 主路径都走图片识别。
    // 提示: 值 > 1 视为绝对像素, <= 1 视为屏幕比例
    // (原 intelEntry 已删除: 情报入口改为识别 情报_入口.png, 见 pages.js / flows.js)
    points: {
        // 主城界面: 每日奖励入口 (dailyFlow 目前还是硬编码比例坐标, 实测后可挪这里)
        dailyEntry: { x: 0, y: 0 },
    },

    // 图片模板 (相对于 assetDir; 保留备用)
    // 注意: 界面/弹窗实际使用的路径以 pages.js / popups.js 里的为准, 改图名时先改那边
    images: {
        // 是否处于主城 (城镇时右下角显示「野外」按钮, 所以见到它就是在主城)
        inHome: '主页/主页_野外.png',
        // 情报界面标记
        intelPanel: '情报/情报_页面.png',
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
