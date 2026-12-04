<template>
    <div class="app-shell">
        <van-nav-bar title="Gof-play 脚手架"/>

        <van-tabs v-model="activeTab">
            <van-tab title="脚本">
                <script-page/>
            </van-tab>
            <van-tab title="调试">
                <debug-page/>
            </van-tab>
            <van-tab title="首页">
                <home-page/>
            </van-tab>
            <van-tab title="网络">
                <network-page/>
            </van-tab>
            <van-tab title="日志">
                <log-page/>
            </van-tab>
            <van-tab title="资源">
                <files-page/>
            </van-tab>
        </van-tabs>
    </div>
</template>
<script>
// 页面组件由 vue2-sfc-loader 递归加载
import HomePage from './pages/home.vue';
import NetworkPage from './pages/network.vue';
import LogPage from './pages/log.vue';
import FilesPage from './pages/files.vue';
import ScriptPage from './pages/script.vue';
import DebugPage from './pages/debug.vue';

export default {
    name: 'AppShell',
    data() {
        return {
            activeTab: 0,
        };
    },
    components: {
        HomePage,
        NetworkPage,
        LogPage,
        FilesPage,
        ScriptPage,
        DebugPage,
    },
};
</script>

<style>
.app-shell {
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
}
/* 防止 Vant 组件内容把页面撑宽 */
.app-shell .van-tabs,
.app-shell .van-tab__pane,
.app-shell .van-nav-bar {
    max-width: 100%;
}
.app-shell .van-tab__pane {
    overflow-x: hidden;
}
</style>

