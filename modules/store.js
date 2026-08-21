/**
 * 存储工具 - KV 键值对持久化封装
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 说明: 为避免与 AutoJs6 内置全局 storages 混淆, 本模块命名为 store。
 */
'ui';

const Log = require('./log-util');

const DEFAULT_NAME = 'gof-play';

let _store = null;
let _storeName = DEFAULT_NAME;

/**
 * 初始化存储, 指定存储名称
 * @param {String} name 存储名称
 */
function init(name) {
    _storeName = name || DEFAULT_NAME;
    _open();
}

function _open() {
    try {
        _store = storages.create(_storeName);
    } catch (e) {
        Log.error('打开存储失败', e);
        _store = null;
    }
}

function _ensure() {
    if (!_store) {
        _open();
    }
    return _store;
}

/**
 * 设置键值
 * @param {String} key
 * @param {*} value 可 JSON 序列化的值
 */
function set(key, value) {
    _ensure();
    _store.put(key, value);
}

/**
 * 获取值
 * @param {String} key
 * @param {*} defaultValue 默认值
 */
function get(key, defaultValue) {
    _ensure();
    return _store.get(key, defaultValue);
}

/**
 * 移除键
 * @param {String} key
 */
function remove(key) {
    _ensure();
    _store.remove(key);
}

/**
 * 是否包含某键
 * @param {String} key
 */
function contains(key) {
    _ensure();
    return _store.contains(key);
}

/**
 * 清空所有键值
 */
function clear() {
    _ensure();
    _store.clear();
}

/**
 * 当前存储名称
 */
function storeName() {
    return _storeName;
}

/**
 * 获取设置的键列表
 */
function keys() {
    _ensure();
    let result = [];
    try {
        let all = _store.keys();
        if (all) {
            for (let i = 0; i < all.length; i++) {
                result.push(all[i]);
            }
        }
    } catch (e) {
        Log.error('获取存储键列表失败', e);
    }
    return result;
}

module.exports = {
    init: init,
    set: set,
    get: get,
    remove: remove,
    contains: contains,
    clear: clear,
    storeName: storeName,
    keys: keys,
};
