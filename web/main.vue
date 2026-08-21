<template>
    <van-row>
        <van-nav-bar title="Gof-play 脚手架"/>

        <van-tabs v-model="activeTab">
            <!-- 首页 -->
            <van-tab title="首页">
                <van-cell-group title="功能按钮">
                    <van-button block type="primary" style="margin: 10px 0;" @click="onWriteLog">写一条日志</van-button>
                    <van-button block type="info" style="margin-bottom: 10px;" @click="onOpenConsole">打开日志控制台</van-button>
                    <van-button block type="success" style="margin-bottom: 10px;" @click="onDeviceInfo">读取设备信息</van-button>
                </van-cell-group>

                <van-cell-group title="存储示例">
                    <van-field v-model="greeting" label="问候语" placeholder="请输入内容" clearable/>
                    <van-row type="flex" justify="center" style="margin: 12px 0;">
                        <van-button size="small" type="primary" style="margin-right: 12px;" @click="onSave">保存</van-button>
                        <van-button size="small" @click="onLoad">读取</van-button>
                    </van-row>
                </van-cell-group>
            </van-tab>

            <!-- 网络请求 -->
            <van-tab title="网络">
                <van-cell-group title="HTTP 请求">
                    <van-field v-model="httpUrl" label="URL" placeholder="https://api.example.com"/>
                    <van-row type="flex" justify="center" style="margin: 12px 0;">
                        <van-button size="small" type="primary" style="margin-right: 12px;" @click="onHttpRequest">发送请求</van-button>
                    </van-row>
                </van-cell-group>
                <van-cell-group title="结果">
                    <van-field v-model="httpResult" label="响应" type="textarea" rows="8" readonly/>
                </van-cell-group>
            </van-tab>

            <!-- 日志 -->
            <van-tab title="日志">
                <van-cell-group title="日志操作">
                    <van-row type="flex" justify="center" style="margin: 12px 0;">
                        <van-button size="small" type="primary" style="margin-right: 12px;" @click="onLogRead">读取日志</van-button>
                        <van-button size="small" @click="onLogClear">清空日志</van-button>
                    </van-row>
                </van-cell-group>
                <van-cell-group title="内容">
                    <van-field v-model="logContent" type="textarea" rows="12" readonly/>
                </van-cell-group>
            </van-tab>

            <!-- 本地资源 -->
            <van-tab title="资源">
                <van-cell-group title="文件操作">
                    <van-field v-model="fsPath" label="路径" placeholder="data 或 data/a.txt"/>
                    <van-row type="flex" justify="center" style="margin: 12px 0;">
                        <van-button size="small" type="primary" style="margin-right: 12px;" @click="onFsList">列目录</van-button>
                        <van-button size="small" style="margin-right: 12px;" @click="onFsRead">读取</van-button>
                        <van-button size="small" @click="onFsWrite">写入</van-button>
                    </van-row>
                    <van-field v-model="fsContent" label="内容" type="textarea" rows="6"/>
                </van-cell-group>
                <van-cell-group title="输出">
                    <van-field v-model="fsOutput" type="textarea" rows="10" readonly/>
                </van-cell-group>
            </van-tab>
        </van-tabs>
    </van-row>
            </template>
<script>
export default {
    data() {
        return {
            activeTab: 0,
            greeting: '',
            httpUrl: '',
            httpResult: '',
            logContent: '',
            fsPath: 'data',
            fsContent: '',
            fsOutput: '',
        };
    },
    methods: {
        // ---- 首页 ----
        onWriteLog() {
            $autojs.invoke('log-custom', { level: 1, message: '首页示例日志 ' + new Date().toLocaleString() })
                .then(() => $autojs.invoke('toast-log', '已写入一条 INFO 日志'));
        },
        onOpenConsole() {
            $autojs.invoke('open-log-console');
        },
        onDeviceInfo() {
            $autojs.invoke('get-device-info').then((info) => {
                const text = info ? `AutoJs6 ${info.appVersion}, Android ${info.android}` : '无设备信息';
                $autojs.invoke('toast-log', text);
            });
        },
        onSave() {
            $autojs.invoke('storage-set', { key: 'greeting', value: this.greeting }).then(() => {
                $autojs.invoke('toast-log', '已保存问候语');
            });
        },
        onLoad() {
            $autojs.invoke('storage-get', { key: 'greeting', defaultValue: '' }).then((value) => {
                this.greeting = value || '';
                $autojs.invoke('toast-log', '已读取问候语: ' + (this.greeting || '(空)'));
            });
        },
        // ---- 网络 ----
        onHttpRequest() {
            let args = { url: this.httpUrl, method: 'get' };
            this.httpResult = '请求中...';
            $autojs.invoke('http-request', args).then((res) => {
                this.httpResult = JSON.stringify(res, null, 2);
            }).catch((err) => {
                this.httpResult = '请求失败: ' + err;
            });
        },
        // ---- 日志 ----
        onLogRead() {
            $autojs.invoke('log-read', null).then((content) => {
                this.logContent = content || '';
            });
        },
        onLogClear() {
            $autojs.invoke('log-clear').then(() => {
                this.logContent = '';
                $autojs.invoke('toast-log', '日志已清空');
            });
        },
        // ---- 资源 ----
        onFsList() {
            $autojs.invoke('fs-list', { path: this.fsPath }).then((list) => {
                if (!list || list.length === 0) {
                    this.fsOutput = '(空)';
                    return;
                }
                let lines = [];
                for (let i = 0; i < list.length; i++) {
                    let it = list[i];
                    lines.push((it.isDir ? '[D] ' : '    ') + it.name);
                }
                this.fsOutput = lines.join('\n');
            });
        },
        onFsRead() {
            $autojs.invoke('fs-read', { path: this.fsPath }).then((content) => {
                this.fsOutput = (content == null) ? '(文件不存在)' : content;
            });
        },
        onFsWrite() {
            $autojs.invoke('fs-write', { path: this.fsPath, content: this.fsContent }).then((ok) => {
                $autojs.invoke('toast-log', ok ? '写入成功' : '写入失败');
            });
        },
    },
};
</script>

