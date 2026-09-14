'ui';

// 注入游戏框架与注册表到 global, 供 modules/ 与 games/ 跨目录使用
// (AutoJs6 的 require 对 ../ 相对路径解析不可靠, 故统一走 global 注入)
global.__FW = require('./games/framework');
global.__Games = require('./games/registry');

require('./modules/bootstrap').run();


