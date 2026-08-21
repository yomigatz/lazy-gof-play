<template>
    <div>
        <van-cell-group title="日志操作">
            <van-row type="flex" justify="center" style="margin: 12px 0;">
                <van-button size="small" type="primary" style="margin-right: 12px;" @click="refresh">刷新</van-button>
                <van-button size="small" style="margin-right: 12px;" @click="openConsole">控制台</van-button>
                <van-button size="small" type="danger" plain @click="clearAll">清空</van-button>
            </van-row>
        </van-cell-group>

        <van-cell-group title="日志文件">
            <van-cell
                v-for="name in logFiles"
                :key="name"
                :title="name"
                is-link
                @click="readFile(name)"
            />
        </van-cell-group>

        <van-cell-group title="日志内容">
            <van-field
                label="日志"
                type="textarea"
                rows="12"
                readonly
                :value="logContent"
                placeholder="点击上方文件查看日志"
                input-align="left"
                style="font-size: 12px;"
            />
        </van-cell-group>
    </div>
</template>
<script>
export default {
    name: 'LogPage',
    data() {
        return {
            logFiles: [],
            logContent: '',
        };
    },
    created() {
        this.refresh();
    },
    methods: {
        refresh() {
            $autojs.invoke('log-list').then((files) => {
                this.logFiles = files || [];
                return $autojs.invoke('log-read', null);
            }).then((content) => {
                this.logContent = content || '';
            });
        },
        openConsole() {
            $autojs.invoke('open-log-console');
        },
        readFile(name) {
            $autojs.invoke('log-read', name).then((content) => {
                this.logContent = content || '';
            });
        },
        clearAll() {
            $autojs.invoke('log-clear').then(() => {
                this.logContent = '';
                this.logFiles = [];
                $autojs.invoke('toast-log', '日志已清空');
            });
        },
    },
};
</script>
