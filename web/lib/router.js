/**
 * 前端页面路由器 (全局注入)
 * 基于 vue2-sfc-loader 异步加载 .vue 页面并切换
 * 通过 window.appRouter 访问
 *
 * 注意: 此文件运行在 WebView (浏览器) 中, 支持现代 JS 语法
 * 此文件作为普通全局脚本加载, 不使用模块语法
 */
(function () {
    'use strict';

const options = window.__sfcOptions;
const loadModule = window.__loadModule;

    const routes = {};       // name -> { path, title, component }
    const historyStack = []; // 路由历史栈

let currentName = null;
    let currentParams = {};
let listener = null;

/**
 * 注册一个路由页面
     * @param {String} name 路由名称
     * @param {Object} def { path, title }
 */
function register(name, def) {
    routes[name] = def;
}

/**
     * 异步加载并返回组件
 */
async function _loader(name) {
    const route = routes[name];
    if (!route) {
        throw new Error('未注册的路由: ' + name);
    }
    if (route.component) {
        return route.component;
    }
    const component = await loadModule(route.path, options);
    route.component = component;
    return component;
}

    async function _emit(name, params) {
    const component = await _loader(name);
    currentName = name;
        currentParams = params || {};
    if (listener) {
            listener({ name, component, params: currentParams });
    }
}

/**
     * 跳转到指定页面
 */
    async function go(name, params) {
    if (!routes[name]) {
        throw new Error('未注册的路由: ' + name);
    }
        historyStack.push({ name: currentName, params: currentParams });
        await _emit(name, params);
    }
/**
     * 返回上一页
 */
    async function back() {
        if (historyStack.length === 0) {
            return false;
}
        const prev = historyStack.pop();
        if (!prev || !prev.name) {
            return false;
        }
        await _emit(prev.name, prev.params);
        return true;
    }

/**
     * 替换当前页 (不产生历史记录)
 */
    async function replace(name, params) {
        if (!routes[name]) {
            throw new Error('未注册的路由: ' + name);
}
        await _emit(name, params);
    }

/**
     * 订阅路由变化, 返回取消函数
 */
    function onChange(cb) {
        listener = cb;
        return () => { listener = null; };
}

    function current() {
        return currentName;
    }

    function params() {
        return currentParams;
    }

    function has(name) {
        return !!routes[name];
    }

    // 记录页面名对应的 tab 索引 (用于底部导航同步)
    const tabMap = {};
    function mapTab(name, index) {
        tabMap[name] = index;
    }
    function tabFor(name) {
        return (name in tabMap) ? tabMap[name] : 0;
    }

    window.appRouter = {
    register,
    go,
    back,
    replace,
    onChange,
    current,
    params,
        has,
        mapTab,
        tabFor,
};
})();

