/**
 * 应用启动模块 (main.js 入口调用)
 * 运行环境: AutoJs6 (Rhino) - 仅使用 Rhino 兼容语法
 *
 * 说明: 所有 require 与模块变量都在本模块的函数/模块作用域内,
 * 避免在 main.js 顶层作用域与 jvm-npm 模块绑定产生"重复声明"冲突。
 */
'ui';

const Log = require('./log-util');
const Store = require('./store');
const FileUtil = require('./file-util');
const HttpClient = require('./http-client');
const GameRunner = require('./game-runner');

function run() {
    // 初始化后端工具
    Log.init({ level: 0 });
    Store.init('gof-play');
    FileUtil.init(files.path(''));

    // 启动 WebView 界面
    ui.layout(
        <vertical>
            <webview id="web" url="web/index.html" w="*" h="*"/>
        </vertical>,
    );

    ui.statusBarColor('#ffffff');

    let web = ui.web;

    // 监听 WebView 控制台消息
    web.events.on('console_message', (event, msg) => {
        Log.debug(`${files.getName(msg.sourceId())}:${msg.lineNumber()}: ${msg.message()}`);
    });

    // ---------------- jsBridge 处理器 ----------------
    web.jsBridge
        // 读取本地 web 资源 (vue 文件等)
        .handle('fetch', (event, args) => {
            return files.read(files.join(files.path('web'), args.path));
        })
        // ---------------- 日志 ----------------
        .handle('log-level', (event, level) => {
            Log.setLevel(level);
            return true;
        })
        .handle('log-list', (event) => {
            return Log.listFiles();
        })
        .handle('log-read', (event, name) => {
            return name ? Log.readFile(name) : Log.readLatest();
        })
        .handle('log-clear', (event) => {
            Log.clearFiles();
            return true;
        })
        .handle('log-custom', (event, args) => {
            let level = args && args.level != null ? args.level : 1;
            let message = args ? args.message : '';
            if (level === 0) Log.debug(message);
            else if (level === 2) Log.warn(message);
            else if (level === 3) Log.error(message);
            else Log.info(message);
            return true;
        })
        // ---------------- 网络请求 ----------------
        .handle('http-request', (event, args) => {
            return HttpClient.request(args);
        })
        // ---------------- 本地资源管理 ----------------
        .handle('fs-list', (event, args) => {
            return FileUtil.list(args && args.path);
        })
        .handle('fs-read', (event, args) => {
            return FileUtil.readText(args && args.path);
        })
        .handle('fs-write', (event, args) => {
            return FileUtil.writeText(args && args.path, args && args.content);
        })
        .handle('fs-append', (event, args) => {
            return FileUtil.appendText(args && args.path, args && args.content);
        })
        .handle('fs-mkdir', (event, args) => {
            return FileUtil.mkdir(args && args.path);
        })
        .handle('fs-remove', (event, args) => {
            return FileUtil.remove(args && args.path);
        })
        // ---------------- 存储 ----------------
        .handle('storage-get', (event, args) => {
            return Store.get(args && args.key, args && args.defaultValue);
        })
        .handle('storage-set', (event, args) => {
            Store.set(args && args.key, args && args.value);
            return true;
        })
        .handle('storage-remove', (event, key) => {
            Store.remove(key);
            return true;
        })
        .handle('storage-keys', (event) => {
            return Store.keys();
        })
        // ---------------- 游戏脚本控制 ----------------
        .handle('game-list', (event) => {
            return GameRunner.listGames();
        })
        .handle('game-tasks', (event, args) => {
            return GameRunner.listTasks(args && args.game);
        })
        .handle('game-start', (event, args) => {
            return GameRunner.start(args);
        })
        .handle('game-stop', (event) => {
            return GameRunner.stop();
        })
        .handle('game-pause', (event) => {
            return GameRunner.pause();
        })
        .handle('game-resume', (event) => {
            return GameRunner.resume();
        })
        .handle('game-status', (event) => {
            return GameRunner.status();
        })
        .handle('game-clear-logs', (event) => {
            return GameRunner.clearLogs();
        })
        // ---------------- 调试面板 ----------------
        .handle('debug-snapshot', (event, args) => {
            return GameRunner.debugSnapshot(args);
        })
        .handle('debug-identify', (event, args) => {
            return GameRunner.debugIdentify(args && args.game);
        })
        .handle('debug-identify-base64', (event, args) => {
            return GameRunner.debugIdentifyBase64(args && args.game, args && args.image);
        })
        .handle('debug-tap', (event, args) => {
            return GameRunner.debugTap(args);
        })
        .handle('debug-find-image', (event, args) => {
            return GameRunner.debugFindImage(args);
        })
        .handle('debug-crop-save', (event, args) => {
            return GameRunner.debugCropSave(args);
        })
        .handle('debug-dump-nodes', (event, args) => {
            return GameRunner.debugDumpNodes(args);
        })
        .handle('debug-sample-at', (event, args) => {
            return GameRunner.debugSampleAt(args);
        })
        .handle('debug-scan-popups', (event, args) => {
            return GameRunner.debugScanPopups(args);
        })
        // ---------------- 其它 ----------------
        .handle('open-log-console', (event) => {
            app.startActivity('console');
        })
        .handle('get-device-info', (event) => {
            return {
                appVersion: app.autojs.versionName,
                android: device.release ? device.release : device.buildId,
            };
        })
        .handle('toast-log', (event, msg) => {
            toastLog(msg);
        })
        .on('open-url', (event, url) => {
            app.openUrl(url);
        });
}

module.exports = {
    run: run,
};
