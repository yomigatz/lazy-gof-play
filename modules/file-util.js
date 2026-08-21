/**
 * 本地资源管理工具 - 文件/目录操作封装
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 说明: 为避免与 AutoJs6 内置全局 files 混淆, 本模块命名为 file-util。
 * 所有路径默认基于脚本目录或指定根目录
 */
'ui';

const Log = require('./log-util');

let _root = null; // 根目录, 默认 files.path('')

/**
 * 初始化, 设置资源根目录
 * @param {String} rootDir 根目录路径
 */
function init(rootDir) {
    _root = rootDir || files.path('');
    try {
        let rf = new java.io.File(_root);
        if (!rf.exists()) {
            rf.mkdirs();
        }
    } catch (e) {
        // ignore
    }
}

function _ensureRoot() {
    if (!_root) {
        init(null);
    }
    return _root;
}

/**
 * 将路径规范化为相对于根目录的完整路径
 * @private
 */
function _resolve(relativePath) {
    let root = _ensureRoot();
    if (!relativePath) {
        return root;
    }
    // 绝对路径直接使用
    if (typeof relativePath === 'string' && relativePath.startsWith('/')) {
        return relativePath;
    }
    return files.join(root, relativePath);
}

/**
 * 列出目录内容
 * @param {String} dirPath 相对路径或绝对路径
 * @returns {Array} [{ name, isFile, isDir, size, modifiedTime }]
 */
function list(dirPath) {
    let target = _resolve(dirPath);
    try {
        let entries = files.listDir(target);
        if (!entries) {
            return [];
        }
        let result = [];
        for (let i = 0; i < entries.length; i++) {
            let name = entries[i];
            let full = files.join(target, name);
            let item = {
                name: name,
                path: full,
                isFile: files.isFile(full),
                isDir: files.isDir(full),
                size: 0,
                modifiedTime: null,
            };
            if (item.isFile) {
                try {
                    item.size = new java.io.File(full).length();
                } catch (e) {
                    // ignore
                }
            }
            try {
                item.modifiedTime = new java.io.File(full).lastModified();
            } catch (e) {
                // ignore
            }
            result.push(item);
        }
        // 目录在前, 文件在后, 各自按名称排序
        result.sort(function (a, b) {
            if (a.isDir !== b.isDir) {
                return a.isDir ? -1 : 1;
            }
            return a.name.localeCompare(b.name);
        });
        return result;
    } catch (e) {
        Log.error('列出目录失败: ' + target, e);
        return [];
    }
}

/**
 * 读取文件文本内容
 * @param {String} relativePath
 * @returns {String|null}
 */
function readText(relativePath) {
    let target = _resolve(relativePath);
    try {
        if (!files.exists(target)) {
            return null;
        }
        return files.read(target);
    } catch (e) {
        Log.error('读取文件失败: ' + target, e);
        return null;
    }
}

/**
 * 读取文件为字节数组 (Base64 字符串)
 * @param {String} relativePath
 * @returns {String|null}
 */
function readBase64(relativePath) {
    let target = _resolve(relativePath);
    try {
        if (!files.exists(target)) {
            return null;
        }
        let bytes = files.readBytes(target);
        return java.util.Base64.getEncoder().encodeToString(bytes);
    } catch (e) {
        Log.error('读取文件(二进制)失败: ' + target, e);
        return null;
    }
}

/**
 * 写入文本内容
 * @param {String} relativePath
 * @param {String} content
 * @returns {Boolean}
 */
function writeText(relativePath, content) {
    let target = _resolve(relativePath);
    try {
        // 用 Java 判断目标是否为目录
        let tf = new java.io.File(target);
        if (tf.exists() && tf.isDirectory()) {
            Log.warn('写入失败: 目标为目录: ' + target + ' (应填写具体文件名)');
            return false;
        }
        // 确保父目录存在
        let parent = tf.getParentFile();
        if (parent && !parent.exists()) {
            parent.mkdirs();
        }
        // AutoJs6 官方推荐: open(path, 'w') 写入模式
        let file = open(target, 'w');
        try {
            file.write(content);
        } finally {
            file.close();
        }
        return true;
    } catch (e) {
        Log.error('写入文件失败: ' + target, e);
        return false;
    }
}

/**
 * 追加文本内容
 * @param {String} relativePath
 * @param {String} content
 * @returns {Boolean}
 */
function appendText(relativePath, content) {
    let target = _resolve(relativePath);
    try {
        let tf = new java.io.File(target);
        if (tf.exists() && tf.isDirectory()) {
            Log.warn('追加失败: 目标为目录: ' + target + ' (应填写具体文件名)');
            return false;
        }
        let parent = tf.getParentFile();
        if (parent && !parent.exists()) {
            parent.mkdirs();
        }
        // AutoJs6 官方推荐: open(path, 'a') 附加模式
        let file = open(target, 'a');
        try {
            file.write(content);
        } finally {
            file.close();
        }
        return true;
    } catch (e) {
        Log.error('追加文件失败: ' + target, e);
        return false;
    }
}

/**
 * 创建目录
 * @param {String} dirPath
 * @returns {Boolean}
 */
function mkdir(dirPath) {
    let target = _resolve(dirPath);
    try {
        let tf = new java.io.File(target);
        if (!tf.exists()) {
            return tf.mkdirs();
        }
        return true;
    } catch (e) {
        Log.error('创建目录失败: ' + target, e);
        return false;
    }
}

/**
 * 删除文件或目录
 * @param {String} targetPath
 * @returns {Boolean}
 */
function remove(targetPath) {
    let target = _resolve(targetPath);
    try {
        if (files.exists(target)) {
            return files.remove(target);
        }
        return false;
    } catch (e) {
        Log.error('删除失败: ' + target, e);
        return false;
    }
}

/**
 * 判断路径是否存在
 */
function exists(targetPath) {
    return files.exists(_resolve(targetPath));
}

/**
 * 判断是否为文件
 */
function isFile(targetPath) {
    return files.isFile(_resolve(targetPath));
}

/**
 * 判断是否为目录
 */
function isDir(targetPath) {
    return files.isDir(_resolve(targetPath));
}

/**
 * 获取绝对路径
 * @param {String} relativePath
 */
function path(relativePath) {
    return _resolve(relativePath);
}

module.exports = {
    init: init,
    list: list,
    readText: readText,
    readBase64: readBase64,
    writeText: writeText,
    appendText: appendText,
    mkdir: mkdir,
    remove: remove,
    exists: exists,
    isFile: isFile,
    isDir: isDir,
    path: path,
};
