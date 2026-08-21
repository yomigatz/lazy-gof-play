/**
 * 日志工具 - 控制台 + logcat + 文件日志
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 说明: 为避免与 AutoJs6 内置全局 logger/log 冲突, 本模块命名为 log-util。
 */
'ui';

const DEFAULT_LEVEL = 0; // 0=debug,1=info,2=warn,3=error
const LEVEL_NAMES = ['DEBUG', 'INFO', 'WARN', 'ERROR'];

let _level = DEFAULT_LEVEL;
let _logDir = null; // 日志目录, 由 init 设置
let _logFile = null; // 当前日志文件路径
let _maxFileSize = 200 * 1024; // 单个日志文件超过此大小则滚动
let _fileIndex = 0;

/**
 * 初始化日志系统
 * @param {Object} options { level, dir, maxFileSize }
 */
function init(options) {
    options = options || {};
    _level = (options.level != null) ? options.level : DEFAULT_LEVEL;
    _logDir = options.dir || files.path('logs');
    _maxFileSize = (options.maxFileSize != null) ? options.maxFileSize : _maxFileSize;

    // 确保日志目录存在 (Java 递归创建, 比 files.ensureDir 可靠)
    try {
        let dirFile = new java.io.File(_logDir);
        if (!dirFile.exists()) {
            dirFile.mkdirs();
        }
    } catch (e) {
        // 忽略, 写入时仍会再尝试创建
    }
    _rollIfNeeded();
}

function _setLevel(level) {
    _level = level;
}

/**
 * 写入指定级别日志
 * @private
 */
function _log(level, args) {
    if (level < _level) {
        return;
    }

    let levelName = LEVEL_NAMES[level] || 'LOG';
    let timestamp = new Date().toISOString();
    // 将参数拼接为字符串
    let parts = [];
    if (args && args.length > 0) {
        args.forEach(function (arg) {
            parts.push(_stringify(arg));
        });
    }
    let message = parts.join(' ');

    // 控制台
    let line = '[' + levelName + '] ' + message;
    if (level === 3) {
        console.error(line);
    } else if (level === 2) {
        console.warn(line);
    } else {
        console.log(line);
    }

    // 写入文件
    _writeFile(timestamp, levelName, message);
}

function _stringify(value) {
    if (typeof value === 'string') {
        return value;
    }
    if (value instanceof Error) {
        return (value && value.stack) ? value.stack : String(value);
    }
    try {
        let str = JSON.stringify(value);
        return (str === undefined) ? String(value) : str;
    } catch (e) {
        return String(value);
    }
}

function _writeFile(timestamp, levelName, message) {
    if (!_logDir) {
        return;
    }
    try {
        _rollIfNeeded();
        // 用 Java File 递归创建日志目录 (AutoJs6 files.ensureDir 在部分环境不足以保证)
        let dirFile = new java.io.File(_logDir);
        if (!dirFile.exists()) {
            dirFile.mkdirs();
        }
        let line = '[' + timestamp + '] [' + levelName + '] ' + message;
        // AutoJs6 官方推荐: open(path, 'a') 附加模式 + writeline
        let file = open(_logFile, 'a');
        try {
            file.writeline(line);
            file.flush();
        } finally {
            file.close();
        }
    } catch (e) {
        console.error('写入日志文件失败: ' + e);
    }
}

/**
 * 如果当前日志文件超过大小限制, 滚动到下一个序号
 */
function _rollIfNeeded() {
    if (!_logDir) {
        return;
    }
    if (_logFile != null && files.exists(_logFile)) {
        try {
            let size = new java.io.File(_logFile).length();
            if (size < _maxFileSize) {
                return;
            }
        } catch (e) {
            // 忽略, 继续滚动
        }
    }
    _fileIndex += 1;
    _logFile = files.join(_logDir, 'run-' + _fileIndex + '.log');
}

function debug() {
    _log(0, Array.prototype.slice.call(arguments));
}

function info() {
    _log(1, Array.prototype.slice.call(arguments));
}

function warn() {
    _log(2, Array.prototype.slice.call(arguments));
}

function error() {
    _log(3, Array.prototype.slice.call(arguments));
}

/**
 * 读取日志文件列表
 * @returns {Array} 文件名数组
 */
function listFiles() {
    if (!_logDir) {
        return [];
    }
    try {
        let list = files.listDir(_logDir, function (name) {
            return name.indexOf('.log') >= 0;
        });
        return list;
    } catch (e) {
        console.error('读取日志列表失败: ' + e);
        return [];
    }
}

/**
 * 读取日志文件内容
 * @param {String} name 文件名
 * @returns {String}
 */
function readFile(name) {
    let dir = _logDir || files.path('logs');
    let target = files.join(dir, name);
    if (files.exists(target)) {
        return files.read(target);
    }
    return null;
}

/**
 * 读取最新日志文件内容
 * @returns {String}
 */
function readLatest() {
    let names = listFiles();
    if (!names || names.length === 0) {
        return '';
    }
    // 取序号最大的文件
    let maxName = names[0];
    for (let i = 1; i < names.length; i++) {
        if (names[i] > maxName) {
            maxName = names[i];
        }
    }
    return readFile(maxName) || '';
}

/**
 * 清空所有日志文件
 */
function clearFiles() {
    let names = listFiles();
    for (let i = 0; i < names.length; i++) {
        try {
            files.remove(files.join(_logDir, names[i]));
        } catch (e) {
            // ignore
        }
    }
    _fileIndex = 0;
    _logFile = null;
}

module.exports = {
    init: init,
    setLevel: _setLevel,
    debug: debug,
    info: info,
    warn: warn,
    error: error,
    listFiles: listFiles,
    readFile: readFile,
    readLatest: readLatest,
    clearFiles: clearFiles,
};
