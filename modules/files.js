/**
 * 本地资源管理工具 - 文件/目录操作封装
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 所有路径默认基于脚本目录或指定根目录
 */
'ui';

const logger = require('./logger');

/**
 * [已废弃] 请使用 modules/file-util.js
 * 为避免与 AutoJs6 内置全局 files 混淆, 此文件重命名为 file-util。
 * 此处仅作兼容转发。
 */
module.exports = require('./file-util');

