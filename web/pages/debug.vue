<template>
  <div class="debug-page">
    <!-- 操作区 -->
    <van-cell-group inset>
      <van-field v-model="gameId" label="游戏ID" placeholder="whiteout" />
      <van-cell title="当前界面">
        <template #value>
          <span :style="{ color: identifiedId ? '#07c160' : '#969799' }">
            {{ identifiedName }}
          </span>
        </template>
      </van-cell>
      <van-cell title="图片来源">
        <template #value>
          <span>{{ sourceText }}</span>
        </template>
      </van-cell>
      <van-cell title="前台包名">
        <template #value>
          <span class="mono small">{{ foregroundPkg || '-' }}</span>
        </template>
      </van-cell>
    </van-cell-group>

    <div class="btn-row">
      <van-button type="primary" size="small" :loading="loadingShot" @click="snapshot">
        截屏
      </van-button>
      <van-button type="warning" size="small" @click="pickFile">
        上传截图
      </van-button>
      <van-button type="success" size="small" :loading="loadingIdt" @click="identify">
        识别界面
      </van-button>
      <van-button type="default" size="small" @click="clearMarks">
        清除标注
      </van-button>
    </div>
    <!-- 隐藏的文件选择 -->
    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      style="display:none"
      @change="onFileChange"
    />

    <!-- 截图预览 + 点选 -->
    <div class="shot-wrap">
      <div v-if="!currentSrc" class="shot-empty">点「截屏」抓当前屏幕，或「上传截图」选相册图片</div>
      <div
        v-else
        class="shot-box"
        ref="shotBox"
        @click="onShotClick"
      >
        <img
          :src="currentSrc"
          class="shot-img"
          ref="shotImg"
          @load="onImgLoad"
        />
        <!-- 命中特征标注 -->
        <div
          v-for="(m, i) in marks"
          :key="i"
          class="mark"
          :style="markStyle(m)"
        >{{ m.type }}</div>
        <!-- 手动点选十字 -->
        <div
          v-if="picked"
          class="picked"
          :style="pickedStyle"
        ></div>
      </div>
    </div>

    <!-- 点选结果 -->
    <van-cell-group inset v-if="picked">
      <van-cell title="点选坐标">
        <template #value>
          <span class="mono">{{ picked.x }}, {{ picked.y }}</span>
        </template>
      </van-cell>
      <van-cell title="比例坐标">
        <template #value>
          <span class="mono">{{ ratioText }}</span>
        </template>
      </van-cell>
      <div class="btn-row">
        <van-button type="warning" size="small" @click="tapPicked">点击此坐标</van-button>
        <van-button size="small" @click="copyRatio">复制比例</van-button>
      </div>
    </van-cell-group>

    <!-- 找图测试 -->
    <van-cell-group inset title="找图测试">
      <van-field v-model="testImage" label="图片路径" placeholder="whiteout/home_marker.png" />
      <van-cell title="结果">
        <template #value>
          <span :style="{ color: findResult.hit ? '#07c160' : '#ee0a24' }">
            {{ findResult.text }}
          </span>
        </template>
      </van-cell>
      <div class="btn-row">
        <van-button type="primary" size="small" :loading="loadingFind" @click="findImage">
          测试找图
        </van-button>
      </div>
    </van-cell-group>

    <div class="tip">
      用法: 在游戏里用系统截屏 → 回本页「上传截图」→「识别界面」验证 pages.js 是否准确。
      点击预览图任意位置可获取坐标; 比例坐标 (0~1) 可填到 flows.js 的 tapPoint。
    </div>
  </div>
</template>

<script>
export default {
  name: 'DebugPage',
  data() {
    return {
      gameId: 'whiteout',
      shot: null,          // 后端截屏 base64
      uploadSrc: '',       // 上传图 dataURL
      source: 'none',      // 'shot' | 'upload' | 'none'
      width: 0,
      height: 0,
      foregroundPkg: '',
      identifiedId: null,
      identifiedName: '未识别',
      marks: [],
      picked: null,
      testImage: 'whiteout/home_marker.png',
      findResult: { hit: false, text: '未测试' },
      loadingShot: false,
      loadingIdt: false,
      loadingFind: false,
    };
  },
  computed: {
    currentSrc() {
      if (this.source === 'upload') return this.uploadSrc;
      return this.shot ? 'data:image/png;base64,' + this.shot : '';
    },
    sourceText() {
      if (this.source === 'upload') return '上传图片';
      if (this.source === 'shot') return '实时截屏';
      return '无';
    },
    ratioText() {
      if (!this.picked || !this.width || !this.height) return '-';
      const rx = (this.picked.x / this.width).toFixed(3);
      const ry = (this.picked.y / this.height).toFixed(3);
      return rx + ', ' + ry;
    },
  },
  methods: {
    async invoke(name, args) {
      if (typeof $autojs !== 'undefined') {
        return await $autojs.invoke(name, args);
      }
      return null;
    },
    async snapshot() {
      this.loadingShot = true;
      try {
        const r = await this.invoke('debug-snapshot');
        if (r && r.image) {
          this.shot = r.image;
          this.width = r.width;
          this.height = r.height;
          this.foregroundPkg = r.package || '';
          this.source = 'shot';
          this.picked = null;
        }
      } finally {
        this.loadingShot = false;
      }
    },
    pickFile() {
      this.$refs.fileInput.click();
    },
    onFileChange(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this.uploadSrc = reader.result;   // dataURL
        this.source = 'upload';
        this.picked = null;
        this.marks = [];
        this.identifiedId = null;
        this.identifiedName = '未识别';
      };
      reader.readAsDataURL(file);
      e.target.value = '';   // 允许重复选同一文件
    },
    onImgLoad() {
      const img = this.$refs.shotImg;
      if (!img) return;
      // 上传图用图片自身尺寸; 截屏图用后端给的尺寸
      if (this.source === 'upload') {
        this.width = img.naturalWidth;
        this.height = img.naturalHeight;
      }
    },
    async identify() {
      this.loadingIdt = true;
      try {
        let r;
        if (this.source === 'upload') {
          r = await this.invoke('debug-identify-base64', {
            game: this.gameId,
            image: this.uploadSrc,
          });
        } else {
          // 先自动截屏以匹配识别
          await this.snapshot();
          r = await this.invoke('debug-identify', { game: this.gameId });
        }
        if (r) {
          this.identifiedId = r.id;
          this.identifiedName = r.name || '未知';
          this.marks = r.hits || [];
          if (r.width && r.height) {
            this.width = r.width;
            this.height = r.height;
          }
        }
      } finally {
        this.loadingIdt = false;
      }
    },
    clearMarks() {
      this.marks = [];
      this.picked = null;
      this.identifiedId = null;
      this.identifiedName = '未识别';
    },
    onShotClick(e) {
      const img = this.$refs.shotImg;
      if (!img || !this.width) return;
      const imgRect = img.getBoundingClientRect();
      const dispX = e.clientX - imgRect.left;
      const dispY = e.clientY - imgRect.top;
      if (dispX < 0 || dispY < 0 || dispX > imgRect.width || dispY > imgRect.height) return;
      const realX = Math.round(dispX / imgRect.width * this.width);
      const realY = Math.round(dispY / imgRect.height * this.height);
      this.picked = { x: realX, y: realY, dispX, dispY };
    },
    markStyle(m) {
      const img = this.$refs.shotImg;
      if (!img || !this.width) return { display: 'none' };
      const imgRect = img.getBoundingClientRect();
      const x = m.x / this.width * imgRect.width;
      const y = m.y / this.height * imgRect.height;
      return {
        left: x + 'px',
        top: y + 'px',
      };
    },
    pickedStyle() {
      if (!this.picked) return { display: 'none' };
      return {
        left: this.picked.dispX + 'px',
        top: this.picked.dispY + 'px',
      };
    },
    async tapPicked() {
      if (!this.picked) return;
      await this.invoke('debug-tap', { x: this.picked.x, y: this.picked.y });
    },
    copyRatio() {
      if (!this.ratioText || this.ratioText === '-') return;
      const text = this.ratioText;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text);
      }
    },
    async findImage() {
      this.loadingFind = true;
      try {
        const r = await this.invoke('debug-find-image', {
          path: this.testImage,
          threshold: 0.8,
        });
        if (r && r.hit) {
          this.findResult = { hit: true, text: '命中 (' + r.point.x + ', ' + r.point.y + ')' };
        } else {
          this.findResult = { hit: false, text: '未命中' };
        }
      } finally {
        this.loadingFind = false;
      }
    },
  },
};
</script>

<style scoped>
.debug-page {
  padding-bottom: 24px;
}
.btn-row {
  display: flex;
  gap: 8px;
  padding: 10px 16px;
  flex-wrap: wrap;
}
.shot-wrap {
  margin: 8px 16px;
}
.shot-empty {
  height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #969799;
  background: #f7f8fa;
  border-radius: 8px;
  font-size: 13px;
  padding: 0 16px;
  text-align: center;
}
.shot-box {
  position: relative;
  line-height: 0;
  cursor: crosshair;
}
.shot-img {
  width: 100%;
  display: block;
  border-radius: 4px;
  border: 1px solid #ebedf0;
}
.mark {
  position: absolute;
  transform: translate(-50%, -50%);
  background: rgba(7, 193, 96, 0.85);
  color: #fff;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 8px;
  pointer-events: none;
}
.picked {
  position: absolute;
  width: 20px;
  height: 20px;
  transform: translate(-50%, -50%);
  border: 2px solid #ee0a24;
  border-radius: 50%;
  pointer-events: none;
}
.picked::before,
.picked::after {
  content: '';
  position: absolute;
  background: #ee0a24;
}
.picked::before {
  left: 8px; top: -6px; width: 2px; height: 28px;
}
.picked::after {
  top: 8px; left: -6px; height: 2px; width: 28px;
}
.mono {
  font-family: monospace;
}
.small {
  font-size: 12px;
}
.tip {
  margin: 12px 16px 0;
  font-size: 12px;
  color: #969799;
  line-height: 1.5;
}
</style>
