<template>
    <div>
        <van-cell-group title="路径">
            <van-field v-model="currentPath" label="目录" placeholder="留空为根目录" readonly>
                <template #button>
                    <van-icon name="arrow-up" size="18" @click="goUp"/>
                </template>
            </van-field>
            <van-button size="small" type="primary" plain block style="margin: 8px 0;" @click="refreshList">刷新列表</van-button>
        </van-cell-group>

        <van-cell-group title="新建文件">
            <van-field v-model="newFileName" label="文件名" placeholder="例如: test.txt"/>
            <van-field v-model="newFileContent" label="内容" type="textarea" rows="2" placeholder="写入的文本内容"/>
            <van-button size="small" type="primary" block style="margin: 8px 0;" @click="createFile">创建文件</van-button>
        </van-cell-group>

        <van-cell-group title="目录内容">
            <van-cell
                v-for="item in items"
                :key="item.path"
                :title="item.name"
                :label="itemLabel(item)"
                @click="onItemClick(item)"
            >
                <template #icon>
                    <van-icon :name="item.isDir ? 'folder' : 'description'" style="margin-right: 6px;"/>
                </template>
                <template #right-icon>
                    <van-icon name="delete-o" color="#ee0a24" style="margin-right: 16px;" @click.stop="removeItem(item)"/>
                </template>
            </van-cell>
            <van-empty v-if="!loading && items.length === 0" description="目录为空"/>
        </van-cell-group>

        <van-dialog
            v-model="showContentDialog"
            title="文件内容"
            show-cancel-button
            confirm-button-text="关闭"
            @confirm="showContentDialog = false"
        >
            <textarea class="content-preview" readonly :value="fileContent"/>
        </van-dialog>
    </div>
</template>
<script>
export default {
    name: 'FilesPage',
    data() {
        return {
            currentPath: '',
            items: [],
            loading: false,
            newFileName: '',
            newFileContent: '',
            showContentDialog: false,
            fileContent: '',
        };
    },
    created() {
        this.refreshList();
    },
    methods: {
        itemLabel(item) {
            if (item.isDir) {
                return '目录';
            }
            const size = item.size != null ? formatSize(item.size) : '';
            return size ? `文件 · ${size}` : '文件';
        },
        refreshList() {
            this.loading = true;
            $autojs.invoke('fs-list', { path: this.currentPath }).then((items) => {
                this.items = items || [];
            }).catch(() => {
                this.items = [];
            }).then(() => {
                this.loading = false;
            });
        },
        onItemClick(item) {
            if (item.isDir) {
                this.currentPath = item.path;
                this.refreshList();
            } else {
                $autojs.invoke('fs-read', { path: item.path }).then((content) => {
                    this.fileContent = content != null ? content : '无法读取 (可能是二进制文件)';
                    this.showContentDialog = true;
                });
            }
        },
        goUp() {
            const idx = this.currentPath.lastIndexOf('/');
            this.currentPath = (idx <= 0) ? '' : this.currentPath.substring(0, idx);
            this.refreshList();
        },
        createFile() {
            if (!this.newFileName) {
                $autojs.invoke('toast-log', '请输入文件名');
                return;
            }
            const target = this.currentPath
                ? `${this.currentPath}/${this.newFileName}`
                : this.newFileName;
            $autojs.invoke('fs-write', { path: target, content: this.newFileContent }).then((ok) => {
                $autojs.invoke('toast-log', ok ? '文件已创建' : '创建失败');
                if (ok) {
                    this.newFileName = '';
                    this.newFileContent = '';
                    this.refreshList();
                }
            });
        },
        removeItem(item) {
            $autojs.invoke('fs-remove', { path: item.path }).then((ok) => {
                $autojs.invoke('toast-log', ok ? `已删除 ${item.name}` : '删除失败');
                this.refreshList();
            });
        },
    },
};

function formatSize(bytes) {
    if (bytes == null) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}
</script>
<style>
.content-preview {
    width: 90%;
    min-height: 120px;
    margin: 8px auto;
    padding: 8px;
    border: 1px solid #eee;
    font-size: 12px;
    font-family: monospace;
    box-sizing: border-box;
}
</style>
