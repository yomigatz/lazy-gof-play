/**
 * 游戏注册表 (games/registry.js)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 作用: 集中登记所有游戏脚本, 供 game-runner / bootstrap 按 id 查找。
 * 新增游戏: require 其入口, 加入 _games 即可。
 */
'ui';

// 已登记的游戏 (id -> 游戏入口模块)
// 注意: 入口文件名不带 index, 以避免 jvm-npm 的 basename 全局缓存冲突
let _games = {
    whiteout: require('./whiteout/whiteout'),
};

/**
 * 列出所有游戏 (元信息)
 */
function listGames() {
    let ids = Object.keys(_games);
    let list = [];
    for (let i = 0; i < ids.length; i++) {
        let g = _games[ids[i]];
        list.push(g.meta);
    }
    return list;
}

/**
 * 获取游戏入口模块
 */
function getGame(id) {
    return _games[id] || null;
}

/**
 * 列出某游戏的任务
 */
function listTasks(gameId) {
    let g = getGame(gameId);
    return g ? g.tasks() : [];
}

module.exports = {
    listGames: listGames,
    getGame: getGame,
    listTasks: listTasks,
};
