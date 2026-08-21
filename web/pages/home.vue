<template>
    <div>
        <!-- 简单按钮面板 -->
        <van-cell-group title="功能按钮">
            <van-button block type="primary" icon="chat-o" style="margin-bottom: 10px;" @click="onWriteLog">写一条日志</van-button>
            <van-button block type="info" icon="notes-o" style="margin-bottom: 10px;" @click="onOpenConsole">打开日志控制台</van-button>
            <van-button block type="success" icon="inbox-o" style="margin-bottom: 10px;" @click="onDeviceInfo">读取设备信息</van-button>
            <van-button block type="warning" icon="star-o" style="margin-bottom: 10px;" @click="onSave">保存问候语</van-button>
            <van-button block type="danger" icon="gift-o" style="margin-bottom: 10px;" @click="onLoad">读取问候语</van-button>
        </van-cell-group>

        <van-cell-group title="存储示例">
            <van-field v-model="greeting" label="问候语" placeholder="请输入内容" clearable/>
            <van-row type="flex" justify="center" style="margin: 12px 0;">
                <van-button size="small" type="primary" style="margin-right: 12px;" @click="onSave">保存</van-button>
                <van-button size="small" @click="onLoad">读取</van-button>
            </van-row>
        </van-cell-group>

        <van-cell-group title="更多页面">
            <van-cell title="网络请求" label="调用外部 HTTP API" icon="exchange" is-link @click="goNetwork"/>
            <van-cell title="日志查看" label="查看/清空运行日志" icon="notes-o" is-link @click="goLog"/>
            <van-cell title="本地资源" label="文件/目录管理" icon="folder-o" is-link @click="goFiles"/>
        </van-cell-group>

        <van-cell-group title="关于">
            <van-cell title="运行环境" :value="deviceText" label="AutoJs6 + WebView + Vant"/>
        </van-cell-group>
    </div>
</template>

<script>
const router = window.appRouter;
const bridge = window.bridge;

export default {
    name: 'HomePage',
    data() {
        return {
            deviceText: '',
            greeting: '',
        };
    },
    created() {
        bridge.app.deviceInfo().then((info) => {
            this.deviceText = info ? `AutoJs6 ${info.appVersion}` : 'AutoJs6';
        });
        bridge.store.get('greeting', '').then((value) => {
            this.greeting = value || '';
        });
    },
    methods: {
        goNetwork() {
            router.go('network');
        },
        goLog() {
            router.go('log');
        },
        goFiles() {
            router.go('files');
        },
        onWriteLog() {
            bridge.log.info('首页示例日志 ' + new Date().toLocaleString());
            bridge.app.toast('已写入一条 INFO 日志');
        },
        onOpenConsole() {
            bridge.log.openConsole();
        },
        onDeviceInfo() {
            bridge.app.deviceInfo().then((info) => {
                const text = info ? `AutoJs6 ${info.appVersion}, Android ${info.android}` : '无设备信息';
                bridge.app.toast(text);
            });
        },
        onSave() {
            bridge.store.set('greeting', this.greeting).then(() => {
                bridge.app.toast('已保存问候语');
            });
        },
        onLoad() {
            bridge.store.get('greeting', '').then((value) => {
                this.greeting = value || '';
                bridge.app.toast(`已读取问候语: ${value || '(空)'}`);
            });
        },
    },
};
</script>


