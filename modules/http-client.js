/**
 * 网络请求工具 - 统一封装 GET/POST/JSON
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 说明: 为避免与 AutoJs6 内置全局 http 冲突, 本模块命名为 http-client。
 * 统一返回结构: { ok: Boolean, statusCode: Number, body: String|Object, error: String|null }
 */
'ui';

const Log = require('./log-util');

const DEFAULT_TIMEOUT = 10000; // 默认 10 秒超时

/**
 * 发起请求
 * @param {Object} options { url, method, headers, params, data, dataType, timeout }
 * @returns {Promise<Object>}
 */
function request(options) {
    options = options || {};
    let url = options.url;
    if (!url) {
        return Promise.resolve({ ok: false, statusCode: null, body: null, error: 'url 不能为空' });
    }

    let method = (options.method || 'get').toUpperCase();
    let headers = options.headers || {};
    let params = options.params || null;
    let data = options.data;
    let dataType = options.dataType || 'form'; // form | json | binary
    let timeout = (options.timeout != null) ? options.timeout : DEFAULT_TIMEOUT;

    // 拼接 query 参数
    if (params) {
        url = _appendQuery(url, params);
    }

    return new Promise(function (resolve) {
        // 调用 AutoJs6 内置 http 全局对象
        http[method.toLowerCase()](url, data, {
            headers: headers,
            dataType: dataType,
            timeout: timeout,
        })
            .then(function (res) {
                let result = _normalize(res);
                resolve(result);
            })
            .catch(function (err) {
                Log.error('HTTP 请求失败', err);
                resolve({ ok: false, statusCode: null, body: null, error: (err && err.message) || String(err) });
            });
    });
}

/**
 * GET 请求
 */
function get(url, options) {
    options = options || {};
    options.url = url;
    options.method = 'get';
    return request(options);
}

/**
 * POST 请求 (表单)
 */
function post(url, data, options) {
    options = options || {};
    options.url = url;
    options.method = 'post';
    options.data = data;
    options.dataType = 'form';
    return request(options);
}

/**
 * POST JSON 请求
 */
function postJSON(url, data, options) {
    options = options || {};
    options.url = url;
    options.method = 'post';
    options.data = data;
    options.dataType = 'json';
    return request(options);
}

/**
 * 拼接 query 参数到 url
 * @private
 */
function _appendQuery(url, params) {
    let query = [];
    let keys = Object.keys(params);
    for (let i = 0; i < keys.length; i++) {
        let key = keys[i];
        let value = params[key];
        if (value == null) {
            continue;
        }
        query.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
    }
    if (query.length === 0) {
        return url;
    }
    let sep = url.indexOf('?') >= 0 ? '&' : '?';
    return url + sep + query.join('&');
}

/**
 * 统一规范化响应
 * @private
 */
function _normalize(res) {
    if (!res) {
        return { ok: false, statusCode: null, body: null, error: '无响应' };
    }
    let statusCode = null;
    let body = null;
    let error = null;

    try {
        statusCode = res.statusCode;
    } catch (e) {
        statusCode = null;
    }

    try {
        body = res.body;
    } catch (e) {
        body = null;
    }

    let ok = statusCode != null && statusCode >= 200 && statusCode < 300;

    // 尝试解析 JSON
    if (ok && body != null && typeof body === 'string') {
        let trimmed = body.trim();
        if (trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[') {
            try {
                body = JSON.parse(trimmed);
            } catch (e) {
                // 保持字符串
            }
        }
    }

    if (!ok && body == null) {
        error = 'HTTP ' + statusCode;
    }

    return { ok: ok, statusCode: statusCode, body: body, error: error };
}

module.exports = {
    request: request,
    get: get,
    post: post,
    postJSON: postJSON,
};

