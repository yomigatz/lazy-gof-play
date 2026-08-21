<template>
    <div>
        <van-cell-group title="请求配置">
            <van-field v-model="url" label="URL" placeholder="https://example.com/api" input-align="left"/>

            <van-cell title="请求方法">
                <template #right-icon>
                    <van-radio-group v-model="method" direction="horizontal">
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
                <van-field label="body" type="textarea" rows="10" readonly :value="bodyText"/>
                <van-cell v-if="result.error" :title="'错误: ' + result.error"/>
            </template>
        </van-cell-group>
    </div>
</template>
<script>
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
        doRequest() {
            if (!this.url) {
                $autojs.invoke('toast-log', '请输入 URL');
                return;
            }
            this.loading = true;
            this.result = null;
            this.bodyText = '';

            let args = { url: this.url, method: this.method };
            if (this.method === 'get') {
                // GET: 可选 query 参数
                if (this.body) {
                    try {
                        args.params = JSON.parse(this.body);
                    } catch (e) {
                        $autojs.invoke('toast-log', 'GET 参数需为 JSON 对象');
                        this.loading = false;
                        return;
                    }
                }
            } else if (this.method === 'post') {
                args.data = this.body || {};
                args.dataType = 'form';
                this._tryParseData(args);
            } else {
                args.data = this.body || {};
                args.dataType = 'json';
                this._tryParseData(args);
            }

            $autojs.invoke('http-request', args).then((res) => {
                this.result = res;
                this.bodyText = (typeof res.body === 'string')
                    ? res.body
                    : JSON.stringify(res.body, null, 2);
            }).catch((err) => {
                this.result = { ok: false, statusCode: null, body: null, error: String(err) };
                this.bodyText = '';
            }).then(() => {
                this.loading = false;
            });
        },
        // 若请求体是 JSON 字符串则解析为对象
        _tryParseData(args) {
            if (typeof args.data === 'string' && args.data.trim().charAt(0) === '{') {
                try {
                    args.data = JSON.parse(args.data);
                } catch (e) {
                    // 保持字符串
                }
            }
        },
    },
};
</script>

