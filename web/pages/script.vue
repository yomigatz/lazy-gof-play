<template>
    <div>
        <van-cell-group title="脚本控制">
            <van-field :value="gameName" label="游戏" readonly/>
            <van-field
                :value="taskName"
                label="任务"
                readonly
                is-link
                @click="showTaskPicker = true"
            />
            <van-field
                :value="statusText"
                label="状态"
                readonly
                :value-style="statusStyle"
            />
            <van-row style="margin: 12px;" type="flex" justify="center">
                <van-button
                    v-if="!running"
                    type="primary"
                    style="flex: 1; margin-right: 8px;"
                    @click="onStart"
                >开始</van-button>
                <van-button
                    v-else
                    type="danger"
                    style="flex: 1; margin-right: 8px;"
                    @click="onStop"
                >停止</van-button>
                <van-button style="flex: 1;" @click="onRefresh">刷新状态</van-button>
            </van-row>
        </van-cell-group>

        <van-cell-group title="进度">
            <van-cell>
                <van-progress
                    :percentage="status.progress"
                    :show-pivot="true"
                />
            </van-cell>
            <van-cell title="当前步骤" :value="status.message || '-'"/>
        </van-cell-group>

        <van-cell-group title="运行日志">
            <van-row type="flex" justify="center" style="margin: 8px 0;">
                <van-button size="small" type="primary" plain @click="onClearLogs">清空状态日志</van-button>
            </van-row>
            <van-field
                type="textarea"
                rows="12"
                readonly
                :value="logText"
                placeholder="暂无运行日志"
                input-align="left"
                style="font-size: 12px;"
            />
        </van-cell-group>

        <van-popup v-model="showTaskPicker" position="bottom" round>
            <van-picker
                show-toolbar
                title="选择任务"
                :columns="taskColumns"
                @cancel="showTaskPicker = false"
                @confirm="onTaskConfirm"
            />
        </van-popup>
    </div>
</template>
<script>
export default {
    name: 'ScriptPage',
    data() {
        return {
            games: [],
            tasks: [],
            curGame: '',
            curTask: '',
            status: { status: 'idle', progress: 0, message: '', logs: [] },
            showTaskPicker: false,
            timer: null,
        };
    },
    computed: {
        gameName() {
            if (!this.curGame) {
                return '(无)';
            }
            const g = this.games.find((x) => x.id === this.curGame);
            return g ? g.name : this.curGame;
        },
        taskName() {
            if (!this.curTask) {
                return '(请选择)';
            }
            const t = this.tasks.find((x) => x.id === this.curTask);
            return t ? t.name : this.curTask;
        },
        running() {
            return this.status.status === 'running' || this.status.status === 'paused';
        },
        statusText() {
            const map = {
                idle: '空闲',
                running: '运行中',
                paused: '已暂停',
                stopped: '已停止',
                error: '出错',
            };
            return map[this.status.status] || this.status.status;
        },
        statusStyle() {
            if (this.status.status === 'running') return 'color:#07c160;';
            if (this.status.status === 'error') return 'color:#ee0a24;';
            return 'color:#646566;';
        },
        taskColumns() {
            return this.tasks.map((t) => ({ text: t.name, value: t.id }));
        },
        logText() {
            return (this.status.logs || []).join('\n');
        },
    },
    created() {
        this.loadGames();
        this.startPolling();
    },
    beforeDestroy() {
        this.stopPolling();
    },
    methods: {
        loadGames() {
            $autojs.invoke('game-list').then((games) => {
                this.games = games || [];
                if (this.games.length > 0 && !this.curGame) {
                    this.curGame = this.games[0].id;
                    this.loadTasks(this.curGame);
                }
            });
        },
        loadTasks(gameId) {
            $autojs.invoke('game-tasks', { game: gameId }).then((tasks) => {
                this.tasks = tasks || [];
                this.curTask = this.tasks.length > 0 ? this.tasks[0].id : '';
            });
        },
        onTaskConfirm(payload) {
            // Vant2 picker confirm 回调可能传 (value, index) 或对象
            let value = payload && payload.value != null ? payload.value : payload;
            this.curTask = value;
            this.showTaskPicker = false;
        },
        onStart() {
            if (!this.curTask) {
                $autojs.invoke('toast-log', '请先选择任务');
                return;
            }
            $autojs.invoke('game-start', { game: this.curGame, task: this.curTask }).then((res) => {
                if (res && res.ok) {
                    $autojs.invoke('toast-log', '脚本已启动');
                    this.refreshStatus();
                } else {
                    $autojs.invoke('toast-log', '启动失败: ' + (res && res.error));
                }
            });
        },
        onStop() {
            $autojs.invoke('game-stop').then((res) => {
                $autojs.invoke('toast-log', (res && res.ok) ? '已发送停止请求' : '停止失败');
                this.refreshStatus();
            });
        },
        onClearLogs() {
            $autojs.invoke('game-clear-logs').then(() => {
                this.refreshStatus();
            });
        },
        onRefresh() {
            this.refreshStatus();
        },
        refreshStatus() {
            $autojs.invoke('game-status').then((s) => {
                if (s) {
                    this.status = s;
                }
            });
        },
        startPolling() {
            this.refreshStatus();
            this.timer = setInterval(() => {
                this.refreshStatus();
            }, 1000);
        },
        stopPolling() {
            if (this.timer) {
                clearInterval(this.timer);
                this.timer = null;
            }
        },
    },
};
</script>
