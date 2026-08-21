<template>
    <div>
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

        <van-cell-group title="关于">
            <van-cell title="运行环境" :value="deviceText" label="AutoJs6 + WebView + Vant"/>
        </van-cell-group>
    </div>
</template>
<script>
export default {
    name: 'HomePage',
    data() {
        return {
            deviceText: 'AutoJs6',
            greeting: '',
        };
    },
    created() {
        $autojs.invoke('get-device-info').then((info) => {
            this.deviceText = info ? `AutoJs6 ${info.appVersion}` : 'AutoJs6';
        });
        $autojs.invoke('storage-get', { key: 'greeting', defaultValue: '' }).then((value) => {
            this.greeting = value || '';
        });
    },
    methods: {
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
    },
};
</script>


