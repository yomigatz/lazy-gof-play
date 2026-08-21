<template>
    <div>
        <van-cell-group title="请求配置">
            <van-field v-model="url" label="URL" placeholder="https://example.com/api" input-align="left"/>

            <van-cell title="请求方法">
                <template #right-icon>
                    <van-radio-group v-model="method" direction="horizontal" @change="onMethodChange">
                        <van-radio name="get" style="margin-right: 12px;">GET</van-radio>
                        <van-radio name="post" style="margin-right: 12px;">POST(表单)</van-radio>
                        <van-radio name="postJSON">POST(JSON)</van-radio>
                    </van-radio-group>
                </template>
            </van-cell>

            <van-field v-model="body" label="请求体" type="textarea" rows="3"
                       placeholder="JSON 或表单内容 (POST 时使用)" input-align="left"/>
        </van-cell-group>

        <van-row type="flex" justify="center" style="margin: 16px 0;">
            <van-button type="primary" block :loading="loading" @click="doRequest">发送请求</van-button>
        </van-row>

        <van-cell-group title="响应结果">
            <van-cell v-if="!result" title="尚未发起请求"/>
            <template v-else>
                <van-cell :title="'状态码: ' + result.statusCode"
                          :value="result.ok ? '成功' : '失败'"
                          :value-style="result.ok ? 'color:#07c160;' : 'color:#ee0a24;'"/>
                <van-field label="body" type="textarea" rows="8" readonly :value="bodyText"/>
                <van-cell v-if="result.error" :title="'错误: ' + result.error"/>
            </template>
        </van-cell-group>
    </div>
</template>

<script>
const bridge = window.bridge;

export default {
    name: 'NetworkPage',
    data() {
        return {
            url: 'https://httpbin.org/get',
            method: 'get',
            body: '',
            loading: false,
            result: null,
            bodyText: '',
        };
    },
    methods: {
        onMethodChange(value) {
            this.method = value;
        },
        async doRequest() {
            if (!this.url) {
                bridge.app.toast('请输入 URL');
                return;
            }
            this.loading = true;
            this.result = null;
            try {
                let res;
                if (this.method === 'get') {
                    res = await bridge.httpClient.get(this.url);
                } else if (this.method === 'post') {
                    let formData = this.body;
                    // 允许输入 JSON 字符串, 自动解析为表单对象
                    if (typeof formData === 'string' && formData.trim().charAt(0) === '{') {
                        try {
                            formData = JSON.parse(formData);
                        } catch (e) {
                            /* 保持字符串 */
                        }
                    }
                    res = await bridge.httpClient.post(this.url, formData);
                } else {
                    let jsonBody;
                    try {
                        jsonBody = this.body ? JSON.parse(this.body) : {};
                    } catch (e) {
                        jsonBody = this.body;
                    }
                    res = await bridge.httpClient.postJSON(this.url, jsonBody);
                }
                this.result = res;
                this.bodyText = typeof res.body === 'string' ? res.body : JSON.stringify(res.body, null, 2);
                bridge.log.info(`HTTP ${this.method} ${this.url} -> ${res.statusCode}`);
            } catch (e) {
                this.result = { ok: false, statusCode: null, body: null, error: String(e) };
                this.bodyText = '';
            } finally {
                this.loading = false;
            }
        },
    },
};
</script>

