/**
 * 前端 jsBridge 封装 (全局注入)
 * 提供后端调用 ($autojs.invoke / $autojs.send) 的便捷封装
 * 通过 window.bridge 访问
 */

(function () {
    'use strict';
    /**
 * 调用后端处理器 (请求-响应)
 */
function invoke(handler, args) {
    return $autojs.invoke(handler, args);
}

/**
 * 发送广播事件
 */
function send(event, data) {
    $autojs.send(event, data);
}

// ---- 日志 ----
const log = {
    debug(msg) { return invoke('log-custom', { level: 0, message: msg }); },
    info(msg) { return invoke('log-custom', { level: 1, message: msg }); },
    warn(msg) { return invoke('log-custom', { level: 2, message: msg }); },
    error(msg) { return invoke('log-custom', { level: 3, message: msg }); },
    list() { return invoke('log-list'); },
    read(name) { return invoke('log-read', name); },
    clear() { return invoke('log-clear'); },
    openConsole() { return invoke('open-log-console'); },
};

// ---- 网络请求 ----
    const httpClient = {
    request(args) { return invoke('http-request', args); },
    get(url, params) {
        return invoke('http-request', { url, method: 'get', params });
    },
    post(url, data) {
        return invoke('http-request', { url, method: 'post', data, dataType: 'form' });
    },
    postJSON(url, data) {
        return invoke('http-request', { url, method: 'post', data, dataType: 'json' });
    },
};

// ---- 本地资源管理 ----
    const fileUtil = {
    list(path) { return invoke('fs-list', { path }); },
    read(path) { return invoke('fs-read', { path }); },
    write(path, content) { return invoke('fs-write', { path, content }); },
    append(path, content) { return invoke('fs-append', { path, content }); },
    mkdir(path) { return invoke('fs-mkdir', { path }); },
    remove(path) { return invoke('fs-remove', { path }); },
};

// ---- 存储 ----
    const store = {
    get(key, defaultValue) { return invoke('storage-get', { key, defaultValue }); },
    set(key, value) { return invoke('storage-set', { key, value }); },
    remove(key) { return invoke('storage-remove', key); },
    keys() { return invoke('storage-keys'); },
};

// ---- 其它 ----
const app = {
    deviceInfo() { return invoke('get-device-info'); },
    toast(msg) { return invoke('toast-log', msg); },
    openUrl(url) { send('open-url', url); },
};

    window.bridge = {
    invoke,
    send,
    log,
        httpClient,
        fileUtil,
        store,
    app,
};
})();

