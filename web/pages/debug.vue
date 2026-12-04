<template>
  <div class="debug-page">
    <!-- 操作区 -->
    <van-cell-group inset>
      <van-field v-model="gameId" label="游戏ID" placeholder="whiteout" />
      <van-cell title="当前界面">
        <span :style="{ color: identifiedId ? '#07c160' : '#969799' }">
          {{ identifiedName }}
        </span>
      </van-cell>
      <van-field v-model="shotDelay" label="延时(秒)" type="number" placeholder="3">
        <template #button>
          <span class="small" style="color:#969799">截屏前先等待, 用于切到目标页面</span>
        </template>
      </van-field>
    </van-cell-group>

    <div class="btn-row">
      <van-button type="primary" size="small" :loading="loadingShot" @click="snapshot()">
        截屏{{ shotSuffix }}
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
    <div v-if="shotMsg" class="crop-msg">{{ shotMsg }}</div>

    <!-- 特征体检: 识别不出来时看这张表 (每个界面每个特征的命中 / 相似度) -->
    <div v-if="report.length" class="report-box">
      <div class="report-head">特征体检 · {{ reportHits }} / {{ report.length }} 命中</div>
      <div
        v-for="(it, i) in report"
        :key="i"
        class="report-row"
        :class="{ 'report-hit': it.hit }"
      >
        <span class="report-page">{{ it.page }}</span>
        <span class="report-val">{{ shortVal(it) }}</span>
        <span class="report-sim">{{ reportText(it) }}</span>
      </div>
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
        :class="{ 'shot-select': cropMode || sampleMode }"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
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
        <!-- 框选裁剪区域 (采样模式下只在拖拽过程中显示, 松手后由橙色的采样框接管) -->
        <div
          v-if="sel && (cropMode || dragging)"
          class="sel-box"
          :style="selStyle"
        >
          <!-- 8 个缩放手柄 (4 角 + 4 边): 纯视觉, 命中判定在 onPointerDown 里按几何距离算 -->
          <template v-if="cropMode">
            <i
              v-for="h in ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']"
              :key="h"
              class="sel-h"
              :class="'sel-h-' + h"
            ></i>
          </template>
        </div>
        <!-- 采样裁剪框 (后端实际会裁的区域) -->
        <div
          v-if="sampleCropStyle"
          class="sample-box"
          :style="sampleCropStyle"
        ></div>
      </div>
    </div>
    <div class="meta-line">
      {{ sourceText }}<template v-if="width"> · {{ width }} × {{ height }}</template><template v-if="foregroundPkg"> · {{ foregroundPkg }}</template>
    </div>

    <!-- 图上模式提示: 说明预览图为什么能拖, 并提供一键退出 -->
    <div v-if="cropMode || sampleMode" class="mode-bar">
      <i class="mode-dot" :class="cropMode ? 'dot-crop' : 'dot-sample'"></i>
      <span class="mode-text">{{ modeBarText }}</span>
      <span class="mode-close" @click="exitModes">关闭</span>
    </div>

    <!-- ===== 功能卡片: 点标题展开详情 (可同时展开多个) ===== -->

    <van-cell-group inset class="panel">
      <van-cell class="panel-head" title="点选坐标" @click="togglePanel('pick')">
        <span class="mono small head-val">{{ pickSummary }}</span>
        <template #right-icon>
          <i class="caret" :class="{ 'caret-open': openPanels.pick }"></i>
        </template>
      </van-cell>
      <template v-if="openPanels.pick">
        <van-cell
          v-if="!picked"
          title="未点选"
          label="关闭「框选/采样模式」后在预览图上点一下, 即可得到绝对坐标与比例坐标"
        />
        <template v-else>
          <van-cell title="点选坐标(绝对)">
            <span class="mono">{{ picked.x }}, {{ picked.y }}</span>
          </van-cell>
          <van-cell title="比例坐标(0~1)">
            <span class="mono">{{ ratioText }}</span>
          </van-cell>
          <van-cell title="所属界面">
            <span class="mono">{{ identifiedId || '(未识别)' }}</span>
          </van-cell>
        </template>
        <div class="btn-row">
          <van-button type="warning" size="small" :disabled="!picked" @click="tapPicked">
            点击此坐标
          </van-button>
          <van-button size="small" :disabled="!picked" @click="copyRatio">复制比例</van-button>
          <van-button
            type="primary"
            size="small"
            :disabled="!picked"
            @click="copyFlowSnippet"
          >复制 flows 片段</van-button>
        </div>
        <van-cell v-if="picked" title="flows 片段">
          <template #label>
            <pre class="snippet">{{ flowSnippet }}</pre>
          </template>
        </van-cell>
        <div class="tip">
          用法: 游戏里系统截屏 → 回本页「上传截图」→「识别界面」验证 pages.js 是否准确。
          点预览图任意位置得到坐标, 比例坐标 (0~1) 可填到 flows.js 的 tapPoint。
          注意框选/采样模式开着时, 点图会走那两个功能, 想单纯取坐标先关掉它们。
        </div>
      </template>
    </van-cell-group>

    <!-- 无障碍控件树 (判断游戏是否暴露文字, 决定 text 特征/tapText 能否用) -->
    <van-cell-group inset class="panel">
      <van-cell class="panel-head" title="无障碍控件树" @click="togglePanel('nodes')">
        <span class="small head-val" :style="{ color: nodeColor }">{{ nodeSummaryShort }}</span>
        <template #right-icon>
          <i class="caret" :class="{ 'caret-open': openPanels.nodes }"></i>
        </template>
      </van-cell>
      <template v-if="openPanels.nodes">
      <van-cell title="结论">
        <span class="node-badge" :style="{ color: nodeColor }">{{ nodeResult.text }}</span>
      </van-cell>
      <van-cell v-if="nodeWarning" title="注意">
        <template #label>
          <span class="crop-err-text">{{ nodeWarning }}</span>
        </template>
      </van-cell>
      <van-cell v-if="nodeStats" title="统计">
        <template #label>
          <pre class="snippet">{{ nodeSummary }}</pre>
        </template>
      </van-cell>
      <div v-if="nodeList.length" class="node-list">
        <div
          v-for="(n, i) in nodeList"
          :key="i"
          class="node-item"
          :class="{ 'node-click': !!n.text }"
          @click="copyNodeMarker(n)"
        >
          <span class="node-text">{{ n.text || n.desc }}</span>
          <span v-if="!n.text" class="node-tag">desc</span>
          <span class="node-pos mono">{{ n.x }},{{ n.y }} {{ n.w }}×{{ n.h }}</span>
        </div>
      </div>
      <div v-if="nodeMsg" class="crop-msg">{{ nodeMsg }}</div>
      <van-field v-model="nodeDelay" label="延时(秒)" type="number" placeholder="5">
        <template #button>
          <span class="small" style="color:#969799">扫描前先等待, 用于切回游戏</span>
        </template>
      </van-field>
      <van-cell title="含无文字节点" label="读不到文字时打开, 看游戏是否至少暴露了可点击区域">
        <template #right-icon>
          <van-switch v-model="nodeAll" size="20" />
        </template>
      </van-cell>
      <div class="btn-row">
        <van-button
          type="primary"
          size="small"
          :loading="loadingNodes"
          @click="scanNodes(true)"
        >延时扫描控件树</van-button>
        <van-button size="small" :loading="loadingNodes" @click="scanNodes(false)">
          立即扫描
        </van-button>
        <van-button v-if="nodeList.length" size="small" @click="copyNodes">复制清单</van-button>
      </div>
        <div class="tip">
          先点「延时扫描控件树」(默认 5 秒) → 切回游戏等结果。结论若为「text 特征可用」,
          则点任一节点即可复制 { type: 'text', value: '...' } 片段, 无需采图;
          若为空/无文字, 说明是自绘引擎, 只能用 image / color 特征 (flows 里的 tapText 也会失效);
          读不到文字时打开「含无文字节点」再扫一次, 若连可点击节点都没有, 就是整块 SurfaceView。
          注意无障碍只能读前台窗口, 「立即扫描」读到的通常是 AutoJs6 自己。
        </div>
      </template>
    </van-cell-group>

    <!-- 元素采样: 点一下同时得到 color 特征 + image 标记图 -->
    <van-cell-group inset class="panel">
      <van-cell class="panel-head" title="元素采样" @click="togglePanel('sample')">
        <span class="mono small head-val">{{ sampleSummary }}</span>
        <template #right-icon>
          <i class="caret" :class="{ 'caret-open': openPanels.sample }"></i>
        </template>
      </van-cell>
      <template v-if="openPanels.sample">
      <van-cell
        title="采样模式"
        label="点一下 = 按「裁剪边长」取居中框; 直接在图上拖一个框 = 用你框出的区域采样"
      >
        <template #right-icon>
          <van-switch v-model="sampleMode" size="20" />
        </template>
      </van-cell>
      <van-cell title="采样点">
        <span class="mono small">{{ samplePointText }}</span>
      </van-cell>
      <van-cell v-if="sampleRectText" title="采样区域" label="你手动框选的范围 (取色点取了框中心)">
        <span class="mono small">{{ sampleRectText }}</span>
      </van-cell>
      <van-cell v-if="sampleResult" title="邻域主色" :label="sampleColorLabel">
        <span class="color-cell">
          <i class="color-chip" :style="{ background: sampleResult.color.hex }"></i>
          <span class="mono">{{ sampleResult.color.hex }}</span>
        </span>
      </van-cell>
      <van-cell v-if="sampleResult" title="裁剪框">
        <span class="mono small">{{ sampleCropText }}</span>
      </van-cell>
      <img
        v-if="samplePreview"
        :src="samplePreview"
        class="crop-thumb"
        alt="裁剪预览"
      />
      <van-field
        v-model="sampleSize"
        label="裁剪边长"
        type="number"
        placeholder="96"
        @change="resampleIfAny"
      >
        <template #button>
          <span class="small" style="color:#969799">只在「点一下」时生效</span>
        </template>
      </van-field>
      <van-field
        v-model="samplePad"
        label="取色半径"
        type="number"
        placeholder="4"
        @change="resampleIfAny"
      />
      <van-field
        v-model="sampleTolerance"
        label="找色容差"
        type="number"
        placeholder="4"
        @change="resampleIfAny"
      />
      <van-field v-model="sampleName" label="文件名" placeholder="留空 = 页面_坐标" />
      <van-cell title="自动保存裁图" label="省一次点击; 关掉就只出 color 特征">
        <template #right-icon>
          <van-switch v-model="sampleAutoSave" size="20" />
        </template>
      </van-cell>
      <van-cell title="保存到 (手机内)" label="图存在手机上运行的脚本目录, 不会自动出现在电脑项目里">
        <span class="mono small">{{ sampleTarget }}</span>
      </van-cell>
      <van-cell
        v-if="sampleSavedPath"
        title="实际路径"
        label="手机上运行时的绝对路径"
        is-link
        @click="copySamplePath(sampleSavedPath)"
      >
        <span class="mono small">{{ sampleSavedPath }}</span>
      </van-cell>
      <van-cell
        v-if="sampleExportPath"
        title="已导出一份到"
        label="手机公共存储, 可用文件管理器/相册取回电脑"
        is-link
        @click="copySamplePath(sampleExportPath)"
      >
        <span class="mono small">{{ sampleExportPath }}</span>
      </van-cell>
      <div v-if="sampleExportError" class="crop-msg crop-err">导出到公共目录失败: {{ sampleExportError }}</div>
      <div class="btn-row">
        <van-button
          type="primary"
          size="small"
          :loading="sampleSaving"
          :disabled="!canSample"
          @click="samplePicked"
        >重新采样</van-button>
        <van-button
          type="success"
          size="small"
          :disabled="!sampleSnippetImage"
          @click="copySampleImage"
        >复制 image 特征</van-button>
        <van-button
          type="warning"
          size="small"
          :disabled="!sampleSnippetColor"
          @click="copySampleColor"
        >复制 color 特征</van-button>
      </div>
      <div v-if="sampleMsg" class="crop-msg" :class="{ 'crop-err': sampleErr }">{{ sampleMsg }}</div>
      <van-cell v-if="sampleSnippetColor" title="color 特征">
        <template #label>
          <pre class="snippet">{{ sampleSnippetColor }}</pre>
        </template>
      </van-cell>
      <van-cell v-if="sampleSnippetImage" title="image 特征">
        <template #label>
          <pre class="snippet">{{ sampleSnippetImage }}</pre>
        </template>
      </van-cell>
        <div class="tip">
          最省事的一条路: 点一下要点的按钮/图标, 一次同时得到两样东西 ——
          邻域主色 (可直接复制 color 特征) 和裁剪图 (自动存进 assets/&lt;游戏&gt;/, 可直接复制 image 特征)。
          两者共用同一块裁剪框当范围, 选哪条都能用; 自绘引擎用 image 更稳, 纯色按钮用 color 更轻。
          面板会给出「颜色是否均匀 / 全图有多少处命中」, 命中 1 处说明区分度好,
          命中几百处说明这个颜色到处都是 (该改用 image 特征)。
          要点的目标不在框中心时, 直接在图上拖一个框, 用拖出的区域采样 (取色点自动取框中心)。
          保存后「找图测试」的图片路径会自动指向该图。
        </div>
      </template>
    </van-cell-group>

    <!-- 标记图裁剪 (采集 assets 模板图) -->
    <van-cell-group inset class="panel">
      <van-cell class="panel-head" title="裁剪标记图" @click="togglePanel('crop')">
        <span class="mono small head-val">{{ cropSummary }}</span>
        <template #right-icon>
          <i class="caret" :class="{ 'caret-open': openPanels.crop }"></i>
        </template>
      </van-cell>
      <template v-if="openPanels.crop">
      <van-cell title="框选模式" label="拖拽框选; 已框好可拖框内平移、拖角/边缩放">
        <template #right-icon>
          <van-switch v-model="cropMode" size="20" />
        </template>
      </van-cell>
      <van-field v-model="cropName" label="文件名" placeholder="daily_panel.png" />
      <van-cell title="选区(绝对)">
        <span class="mono small">{{ selText }}</span>
      </van-cell>
      <van-cell title="保存到">
        <span class="mono small">{{ cropTarget }}</span>
      </van-cell>
      <div class="btn-row">
        <van-button
          type="primary"
          size="small"
          :loading="cropSaving"
          :disabled="!canCrop"
          @click="saveCrop"
        >保存为标记图</van-button>
        <van-button size="small" @click="clearSel">清除选区</van-button>
      </div>
      <div v-if="cropMsg" class="crop-msg" :class="{ 'crop-err': cropErr }">{{ cropMsg }}</div>
        <div class="tip">
          采集标记图: 打开「框选模式」→ 在预览图上拖拽框住特征区域 → 填文件名 →「保存为标记图」,
          即写入 assets/&lt;游戏&gt;/ 并可直接用于 pages.js 的 markers (无需再传到电脑裁剪)。
          框不用重画: 拖框内可整体平移, 拖四个角/四条边可缩放, 拖框外空白处才是重画。
          保存后「找图测试」的图片路径会自动指向该图, 可立刻验证命中率。
        </div>
      </template>
    </van-cell-group>

    <!-- 找图测试 -->
    <van-cell-group inset class="panel">
      <van-cell class="panel-head" title="找图测试" @click="togglePanel('find')">
        <span class="small head-val" :class="findResult.hit ? 'find-ok' : ''">{{ findSummary }}</span>
        <template #right-icon>
          <i class="caret" :class="{ 'caret-open': openPanels.find }"></i>
        </template>
      </van-cell>
      <template v-if="openPanels.find">
      <van-field v-model="testImage" label="图片路径" placeholder="whiteout/home_marker.png" />
      <van-field v-model="testThreshold" label="阈值" type="number" placeholder="0.8">
        <template #button>
          <span class="small" style="color:#969799">可用 0.8 / 0.7 / 0.6</span>
        </template>
      </van-field>
      <van-cell title="范围">
        <span>{{ source === 'upload' ? '上传的截图' : '实时屏幕' }}</span>
      </van-cell>
      <van-cell title="结果">
        <span
          class="find-badge"
          :class="findResult.hit ? 'find-ok' : (findResult.tested ? 'find-fail' : '')"
        >
          {{ findResult.text }}
        </span>
      </van-cell>
      <div class="btn-row">
        <van-button type="primary" size="small" :loading="loadingFind" @click="findImage">
          测试找图
        </van-button>
      </div>
        <div class="tip">
          用当前预览图 (上传的截图) 或实时屏幕去匹配「图片路径」这张模板图。
          保存标记图 / 采样图后这里会自动指向新图, 可立刻验证命中率。
          阈值 0.8 偏严, 命中率低就降到 0.7 / 0.6。
        </div>
      </template>
    </van-cell-group>

    <!-- 弹窗规则体检: 采完关闭按钮后验证 popups.js 的规则能不能命中 (只扫不点) -->
    <van-cell-group inset class="panel">
      <van-cell class="panel-head" title="弹窗规则体检" @click="togglePanel('popup')">
        <span class="small head-val" :style="{ color: popupColor }">{{ popupSummary }}</span>
        <template #right-icon>
          <i class="caret" :class="{ 'caret-open': openPanels.popup }"></i>
        </template>
      </van-cell>
      <template v-if="openPanels.popup">
      <van-cell title="范围">
        <span>{{ source === 'upload' ? '上传的截图' : '实时屏幕' }}</span>
      </van-cell>
      <van-cell title="规则数">
        <span class="mono small">{{ popupItems.length }} 条</span>
      </van-cell>
      <div v-if="popupItems.length" class="node-list">
        <div
          v-for="(it, i) in popupItems"
          :key="i"
          class="node-item"
          @click="copyPopupItem(it)"
        >
          <span class="node-text">{{ it.name }}</span>
          <span class="node-tag" :style="{ color: it.matched ? '#07c160' : '#969799' }">
            {{ it.matched ? '命中' : '未命中' }}
          </span>
          <span class="node-pos mono">{{ it.point ? (it.point.x + ',' + it.point.y) : it.reason }}</span>
        </div>
      </div>
      <div v-if="popupMsg" class="crop-msg" :class="{ 'crop-err-text': popupErr }">{{ popupMsg }}</div>
      <van-field v-model="popupDelay" label="延时(秒)" type="number" placeholder="5">
        <template #button>
          <span class="small" style="color:#969799">扫描前先等待, 用于切回游戏</span>
        </template>
      </van-field>
      <div class="btn-row">
        <van-button
          type="primary"
          size="small"
          :loading="loadingPopups"
          @click="scanPopups(true)"
        >延时体检</van-button>
        <van-button size="small" :loading="loadingPopups" @click="scanPopups(false)">
          立即体检
        </van-button>
        <van-button v-if="popupItems.length" size="small" @click="copyPopupResult">
          复制结果
        </van-button>
      </div>
        <div class="tip">
          按 games/&lt;游戏&gt;/popups.js 的规则扫一遍当前画面, 只报告不点击 (不会误触游戏)。
          「未命中」会写清原因: 模板图还没采到 / 图在但没匹配上 (阈值或区域不对)。
          采完一张按钮图后先在这里「延时体检」+ 切回游戏确认命中, 再去跑任务。
          点某一条可复制该条的结论。
        </div>
      </template>
    </van-cell-group>
  </div>
</template>

<script>
// JSON 字符串化辅助 (截断长字符串如 base64)
function safeJson(v) {
  try {
    const s = JSON.stringify(v);
    if (!s) return String(v);
    return s.length > 300 ? (s.slice(0, 300) + '...(' + s.length + ')') : s;
  } catch (e) {
    return String(v);
  }
}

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
      report: [],          // 特征体检表: [{ page, type, value, hit, sim, threshold, reason }]
      picked: null,
      // 功能卡片(faq accordion)的展开状态: 一张卡一个功能, 点标题行展开详情, 可同时展开多张
      openPanels: { pick: false, sample: false, crop: false, nodes: false, find: false, popup: false },
      testImage: 'whiteout/home_marker.png',
      testThreshold: '0.8',
      findResult: { hit: false, tested: false, text: '未测试' },
      cropMode: false,          // 框选裁剪模式
      cropName: '',             // 标记图文件名 (留空: 防止误覆盖已有图)
      sel: null,                // 选区 { x,y,w,h,dx,dy,dw,dh }
      cropMsg: '',
      cropErr: false,
      cropSaving: false,
      dragStart: null,
      dragging: false,
      dragKind: '',             // ''=没在拖; 'new'=拖新框, 'move'=平移已有选区, 'resize'=拖角/边缩放
      dragEdge: '',             // resize 拖的是哪个角/边: nw / n / ne / e / se / s / sw / w
      dragBase: null,           // 平移/缩放的起始选区 (原图坐标), 全程以它为基准, 免得累积漂移
      dragGrab: null,           // 平移时指针相对选区左上角的偏移 (原图坐标), 保证框跟手
      sampleMode: false,        // 采样模式 (与框选模式互斥)
      samplePad: '4',           // 取色半径 (像素)
      sampleSize: '96',         // 裁剪边长 (像素)
      sampleTolerance: '4',     // 找色容差 (与 finder 默认一致)
      sampleName: '',           // 裁剪图文件名 (留空 = 自动命名)
      sampleAutoSave: true,     // 采样后自动把裁剪框存成 assets 标记图
      sampleResult: null,       // 后端采样结果
      sampleBox: null,          // 采样裁剪框的显示坐标 (dx/dy/dw/dh)
      sampleRect: null,         // 手动框选的范围 (原图绝对坐标), null = 用居中框
      sampleSaving: false,
      sampleMsg: '',
      sampleErr: false,
      loadingNodes: false,
      nodeDelay: '5',           // 扫描控件树前的等待秒数 (用于切回游戏)
      nodeAll: false,           // 控件树是否连同「无文字但可点击」的节点一起返回
      nodeList: [],             // 无障碍节点清单
      nodeStats: null,          // 后端返回的统计 (total/textCount/...)
      nodeResult: { tested: false, error: false, text: '未扫描' },
      nodeWarning: '',
      nodeMsg: '',
      loadingShot: false,
      shotDelay: '3',           // 截屏前的等待秒数 (用于切到目标页面)
      shotMsg: '',              // 等待截屏时的提示文案
      loadingIdt: false,
      loadingFind: false,
      // 弹窗规则体检 (debug-scan-popups)
      popupDelay: '5',          // 体检前的等待秒数 (用于切回游戏)
      popupItems: [],           // 每条规则的体检结果
      popupResult: { tested: false, error: false, text: '未体检' },
      popupMsg: '',
      popupErr: false,
      loadingPopups: false,
    };
  },
  computed: {
    /** 特征体检表里命中的条数 (识别不出来时看这个就知道是全灭还是只差一条) */
    reportHits() {
      let n = 0;
      for (let i = 0; i < this.report.length; i++) {
        if (this.report[i].hit) n++;
      }
      return n;
    },
    currentSrc() {
      if (this.source === 'upload') return this.uploadSrc;
      return this.shot ? 'data:image/png;base64,' + this.shot : '';
    },
    /**
     * 截屏按钮后缀: 把「延时」写在按钮上, 免得忘了自己设的是几秒
     */
    shotSuffix() {
      const sec = parseFloat(this.shotDelay);
      const s = isNaN(sec) ? 3 : sec;
      return s > 0 ? ('(' + s + '秒)') : '(立即)';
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
    flowSnippet() {
      if (!this.picked || !this.width || !this.height) return '';
      const rx = (this.picked.x / this.width).toFixed(3);
      const ry = (this.picked.y / this.height).toFixed(3);
      const page = this.identifiedId || 'HOME';
      return "{ page: '" + page + "', do: { type: 'tapPoint', target: { x: " + rx + ", y: " + ry + " } } },";
    },
    selText() {
      if (!this.sel) return '打开「框选模式」或「采样模式」后在图上拖拽';
      return this.sel.x + ', ' + this.sel.y + '  ' + this.sel.w + ' × ' + this.sel.h;
    },
    cropTarget() {
      const name = this.normCropName();
      if (!name) return '-';
      return 'assets/' + this.gameId + '/' + name;
    },
    canCrop() {
      return !!(this.sel && this.normCropName() && this.currentSrc);
    },
    samplePointText() {
      if (!this.sampleResult) return '打开采样模式后点图, 或直接拖一个框';
      const p = this.sampleResult.point;
      return p.x + ', ' + p.y;
    },
    /** 手动框选的范围 (没拖框时为空 → 模板里整块不显示) */
    sampleRectText() {
      const r = this.sampleRect;
      if (!r) return '';
      return r.x + ', ' + r.y + '  ' + r.w + ' × ' + r.h;
    },
    sampleColorLabel() {
      const r = this.sampleResult;
      if (!r || !r.color || !r.scan) return '';
      const c = r.color;
      let hits;
      if (r.scan.capped) hits = '抽样 ≈500+ 处命中 (到处都是)';
      else if (r.scan.hits === 0) hits = '抽样 0 处命中 (很稀有)';
      else hits = '抽样 ' + r.scan.hits + ' 处命中 (每 ' + r.scan.step + 'px 一点)';
      const parts = [
        '纯度 ' + Math.round(c.purity * 100) + '%',
        c.uniform ? '颜色均匀' : '颜色不纯',
        hits,
      ];
      if (c.pointHex !== c.hex) parts.push('点中像素 ' + c.pointHex);
      return parts.join(' · ');
    },
    sampleCropText() {
      const r = this.sampleResult;
      if (!r || !r.crop) return '-';
      return r.crop.x + ', ' + r.crop.y + '  ' + r.crop.w + ' × ' + r.crop.h;
    },
    samplePreview() {
      const r = this.sampleResult;
      const b64 = (r && r.crop) ? r.crop.preview : '';
      return b64 ? ('data:image/png;base64,' + b64) : '';
    },
    sampleCropStyle() {
      const b = this.sampleBox;
      if (!b) return null;
      return {
        left: b.dx + 'px',
        top: b.dy + 'px',
        width: b.dw + 'px',
        height: b.dh + 'px',
      };
    },
    /** 用裁剪框当 region: 色块和标记图共用同一块区域, 便于二选一 */
    sampleSnippetColor() {
      const r = this.sampleResult;
      if (!r || r.ok === false) return '';
      const c = r.crop;
      // AutoJs6 的 region 是 [x, y, 宽, 高]
      return "{ type: 'color', value: '" + r.color.hex + "', opt: { region: ["
        + c.x + ', ' + c.y + ', ' + c.w + ', ' + c.h + "] } },";
    },
    sampleSnippetImage() {
      const r = this.sampleResult;
      if (!r || !r.saved || !r.saved.ok) return '';
      return "{ type: 'image', value: '" + r.saved.relPath + "' },";
    },
    sampleTarget() {
      const name = this.normSampleName();
      if (!name) return '-';
      return 'assets/' + this.gameId + '/' + name;
    },
    /** 后端回报的真实绝对路径 (手机内部存储, 电脑上看不到) */
    sampleSavedPath() {
      const s = this.sampleResult && this.sampleResult.saved;
      return (s && s.ok && s.path) ? s.path : '';
    },
    /** 额外复制到手机公共存储的那一份 (可取出回电脑) */
    sampleExportPath() {
      const s = this.sampleResult && this.sampleResult.saved;
      return (s && s.exportPath) ? s.exportPath : '';
    },
    sampleExportError() {
      const s = this.sampleResult && this.sampleResult.saved;
      return (s && s.exportError) ? s.exportError : '';
    },
    canSample() {
      return !!this.currentSrc && !this.sampleSaving;
    },
    selStyle() {
      if (!this.sel) return { display: 'none' };
      return {
        left: this.sel.dx + 'px',
        top: this.sel.dy + 'px',
        width: this.sel.dw + 'px',
        height: this.sel.dh + 'px',
      };
    },
    /** 结论文案的颜色: 红=出错, 绿=读到了 text, 橙=有控件树但没有可用的 text */
    nodeColor() {
      if (this.loadingNodes || !this.nodeResult.tested) return '#969799';
      if (this.nodeResult.error) return '#ee0a24';
      const s = this.nodeStats;
      if (s && (s.textCount || 0) > 0) return '#07c160';
      return '#ff976a';
    },
    /** 卡片标题右侧的摘要: 卡片收起时也能看到该功能的最新状态 */
    pickSummary() {
      if (!this.picked) return '未点选';
      return this.picked.x + ', ' + this.picked.y;
    },
    sampleSummary() {
      const r = this.sampleResult;
      if (r && r.color) return r.color.hex + ' @ ' + r.point.x + ', ' + r.point.y;
      return this.sampleMode ? '等待点选...' : '未采样';
    },
    cropSummary() {
      if (this.sel) return this.sel.w + ' × ' + this.sel.h;
      return this.cropMode ? '拖动框选' : '未框选';
    },
    nodeSummaryShort() {
      return this.nodeResult.tested ? this.nodeResult.text : '未扫描';
    },
    findSummary() {
      return this.findResult.text;
    },
    popupSummary() {
      return this.popupResult.text;
    },
    /** 体检结论颜色: 绿=有规则命中, 橙=扫到了但都没命中, 红=出错 */
    popupColor() {
      if (this.loadingPopups || !this.popupResult.tested) return '#969799';
      if (this.popupResult.error) return '#ee0a24';
      for (let i = 0; i < this.popupItems.length; i++) {
        if (this.popupItems[i].matched) return '#07c160';
      }
      return '#ff976a';
    },
    /** 预览图上当前生效的模式提示 (说明"图为什么能拖") */
    modeBarText() {
      if (this.cropMode) {
        return this.sel
          ? '框选模式: 拖框内平移, 拖框的角/边缩放, 拖空白处重画; 然后到「裁剪标记图」保存'
          : '框选模式: 在预览图上拖拽框选, 然后到「裁剪标记图」保存';
      }
      return '采样模式: 在预览图上点一下取居中框, 或直接拖一个框采样';
    },
    nodeSummary() {
      const s = this.nodeStats;
      if (!s) return '';
      let t = '控件总数: ' + s.total + (s.truncated ? '  (已达遍历上限, 不完整)' : '') + '\n'
        + '有文字: ' + s.textCount + '   有描述: ' + s.descCount
        + '   可点击: ' + s.clickableCount + '\n'
        + '最大深度: ' + s.maxDepth + '\n'
        + '根控件: ' + (s.rootClass || '-') + '\n'
        + '包名: ' + ((s.packages && s.packages.length) ? s.packages.join(', ') : '-');
      if (s.hint) t += '\n结论: ' + s.hint;
      return t;
    },
  },
  watch: {
    // 采样模式与框选模式互斥 (两者共用预览图上的指针事件); 打开时自动展开对应卡片
    sampleMode(v) {
      if (v) {
        this.cropMode = false;
        this.openPanel('sample');
      } else {
        this.sampleMsg = '';
      }
    },
    cropMode(v) {
      if (v) {
        this.sampleMode = false;
        this.openPanel('crop');
      }
    },
  },
  methods: {
    async invoke(name, args) {
      console.log('[debug.vue] invoke -> ' + name + ' ' + safeJson(args));
      if (typeof $autojs !== 'undefined') {
        try {
          const r = await $autojs.invoke(name, args);
          console.log('[debug.vue] invoke <- ' + name + ' ' + safeJson(r));
          return r;
        } catch (e) {
          console.log('[debug.vue] invoke !! ' + name + ' 出错: ' + (e && e.message ? e.message : e));
          throw e;
        }
      }
      console.log('[debug.vue] $autojs 不存在, 返回 null');
      return null;
    },
    /**
     * 截屏, 先按「延时(秒)」等待再抓屏 (留时间切到目标页面); 填 0 立即截屏
     */
    async snapshot() {
      const sec = parseFloat(this.shotDelay);
      const delay = Math.max(0, Math.round((isNaN(sec) ? 3 : sec) * 1000));
      console.log('[debug.vue] snapshot: 开始, delay=' + delay + 'ms');
      this.loadingShot = true;
      this.shotMsg = delay > 0 ? ('延时 ' + (delay / 1000) + ' 秒截屏, 快切到目标页面…') : '';
      try {
        const r = await this.invoke('debug-snapshot', { delay });
        if (r && r.image) {
          this.shot = r.image;
          this.width = r.width;
          this.height = r.height;
          this.foregroundPkg = r.package || '';
          this.source = 'shot';
          this.picked = null;
          this.sel = null;
          this.report = [];       // 新截图 → 上一张的体检表作废
          this.clearSample();
          console.log('[debug.vue] snapshot: 成功 ' + r.width + 'x' + r.height);
        } else {
          console.log('[debug.vue] snapshot: 返回空');
        }
      } finally {
        this.loadingShot = false;
        this.shotMsg = '';
      }
    },
    pickFile() {
      console.log('[debug.vue] pickFile: 打开文件选择');
      this.$refs.fileInput.click();
    },
    onFileChange(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) {
        console.log('[debug.vue] onFileChange: 未选择文件');
        return;
      }
      console.log('[debug.vue] onFileChange: ' + file.name + ' size=' + file.size);
      const reader = new FileReader();
      reader.onload = () => {
        this.uploadSrc = reader.result;   // dataURL
        this.source = 'upload';
        this.picked = null;
        this.sel = null;
        this.clearSample();
        this.marks = [];
        this.report = [];
        this.identifiedId = null;
        this.identifiedName = '未识别';
        console.log('[debug.vue] onFileChange: 已加载 dataURL 长度=' + (this.uploadSrc ? this.uploadSrc.length : 0));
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
      console.log('[debug.vue] identify: 开始, source=' + this.source);
      this.loadingIdt = true;
      try {
        let r;
        if (this.source === 'upload') {
          r = await this.invoke('debug-identify-base64', {
            game: this.gameId,
            image: this.uploadSrc,
          });
        } else {
          // 先自动截屏以匹配识别 (走 snapshot, 所以也会先等「延时(秒)」)
          await this.snapshot();
          // 在刚拍到的那张图上识别: 标记框与体检表必须和用户看到的画面是同一帧,
          // 否则两次截图之间画面一动, 体检表就"解释不了"眼前为什么没识别出来
          r = null;
          if (this.shot) {
            try {
              r = await this.invoke('debug-identify-base64', {
                game: this.gameId,
                image: 'data:image/png;base64,' + this.shot,
              });
            } catch (e) {
              console.log('[debug.vue] identify: 用截图识别失败, 退回实时屏幕识别: '
                + (e && e.message ? e.message : e));
              r = null;
            }
          }
          if (!r) {
            r = await this.invoke('debug-identify', { game: this.gameId });
          }
        }
        if (r) {
          this.identifiedId = r.id;
          this.identifiedName = r.name || '未知';
          this.marks = r.hits || [];
          this.report = r.report || [];
          if (r.width && r.height) {
            this.width = r.width;
            this.height = r.height;
          }
          console.log('[debug.vue] identify 结果: id=' + r.id + ' name=' + r.name
            + ' hits=' + (this.marks.length) + ' report=' + this.report.length);
        }
      } catch (e) {
        console.log('[debug.vue] identify 出错: ' + (e && e.message ? e.message : e));
        this.identifiedName = '识别出错';
      } finally {
        this.loadingIdt = false;
      }
    },
    clearMarks() {
      this.marks = [];
      this.report = [];
      this.picked = null;
      this.identifiedId = null;
      this.identifiedName = '未识别';
    },

    /**
     * 体检表一行的结论文字: 命中就显示相似度, 没命中就说明原因 (读不到模板 / 低于阈值 / 无候选)
     */
    reportText(it) {
      if (it.hit) {
        return it.sim != null ? ('命中 ' + it.sim) : '命中';
      }
      if (it.reason) return it.reason;
      return it.sim != null ? ('相似度 ' + it.sim) : '未命中';
    },
    // 列里只放"目录/文件名", 长路径留给日志, 否则一行放不下会把结论挤到下一行
    shortVal(it) {
      const parts = String(it.value || '').split('/');
      return parts.slice(-2).join('/');
    },

    // ---- 功能卡片: 点标题展开详情 ----

    /** 展开/收起一张功能卡片 (可同时展开多张) */
    togglePanel(name) {
      this.openPanels[name] = !this.openPanels[name];
    },

    /** 强制展开某张卡片: 操作发生后自动把相关详情摊开给用户看 */
    openPanel(name) {
      if (!this.openPanels[name]) this.openPanels[name] = true;
    },

    /** 一键退出预览图上的两个模式 (提示条上的「关闭」) */
    exitModes() {
      this.cropMode = false;
      this.sampleMode = false;
    },
    // ---- 预览图交互: 框选裁剪 / 点选坐标 ----

    onPointerDown(e) {
      // 采样模式也允许拖拽 (拖出框 = 用自己框的区域采样); 不拖就是点一下
      if (!this.cropMode && !this.sampleMode) return;
      if (e.button !== undefined && e.button !== 0) return;   // 只响应左键/触摸
      const img = this.$refs.shotImg;
      if (!img || !this.width) return;
      const p = this.toImagePoint(e, img.getBoundingClientRect());
      if (!p) return;
      // 已有选区时: 拖框内 = 整体平移, 拖角/边 = 缩放; 落在框外才是拖出新框
      const hit = this.hitSelArea(p);
      if (hit) {
        this.dragKind = hit === 'move' ? 'move' : 'resize';
        this.dragEdge = hit === 'move' ? '' : hit;
        this.dragBase = { x: this.sel.x, y: this.sel.y, w: this.sel.w, h: this.sel.h };
        this.dragGrab = { x: p.x - this.sel.x, y: p.y - this.sel.y };
        this.dragStart = null;
        this.dragging = true;
        this.cropMsg = '';
        this.capturePointer(e);
        console.log('[debug.vue] 选区' + (hit === 'move' ? '平移' : '缩放(' + hit + ')')
          + '开始: (' + p.x + ', ' + p.y + ')');
        return;
      }
      this.dragKind = 'new';
      this.dragEdge = '';
      this.dragBase = null;
      this.dragGrab = null;
      this.dragStart = p;
      this.sel = null;
      this.cropMsg = '';
      this.dragging = true;
      this.capturePointer(e);
      console.log('[debug.vue] ' + (this.cropMode ? '框选' : '采样框选')
        + '开始: (' + p.x + ', ' + p.y + ')');
    },

    onPointerMove(e) {
      if (!this.dragging) return;
      const img = this.$refs.shotImg;
      if (!img) return;
      const rect = img.getBoundingClientRect();
      if (this.dragKind === 'move' && this.sel && this.dragGrab) {
        this.sel = this.moveSel(this.clampPoint(e, rect));
        return;
      }
      if (this.dragKind === 'resize' && this.sel && this.dragBase) {
        this.sel = this.resizeSel(this.clampPoint(e, rect));
        return;
      }
      if (!this.dragStart) return;
      this.sel = this.buildSel(this.dragStart, this.clampPoint(e, rect));
    },

    onPointerUp(e) {
      if (this.dragging) {
        const kind = this.dragKind;
        this.dragging = false;
        this.dragKind = '';
        this.dragEdge = '';
        this.dragStart = null;
        this.dragBase = null;
        this.dragGrab = null;
        // 平移/缩放: 框是用户刚调好的, 不做「手指抖动 = 误触」判定, 原样保留
        if (kind === 'move' || kind === 'resize') {
          if (this.sel) console.log('[debug.vue] 选区: ' + this.selText);
          return;
        }
        const s = this.sel;
        // 手指抖动也走拖拽路径: 显示坐标不足 8px (或原图不足 4px) 一律算误触 → 当成"点一下"
        if (s && (s.w < 4 || s.h < 4 || s.dw < 8 || s.dh < 8)) {
          this.sel = null;
        } else if (s) {
          console.log('[debug.vue] 选区: ' + this.selText);
        }
        if (this.cropMode) return;   // 框选模式: 只留选区, 等用户点「保存为标记图」
        if (this.sel) {
          // 采样模式拖出了框: 用框中心当取色点, 整个框当裁剪区域
          this.picked = {
            x: this.sel.x + Math.floor(this.sel.w / 2),
            y: this.sel.y + Math.floor(this.sel.h / 2),
            dispX: this.sel.dx + this.sel.dw / 2,
            dispY: this.sel.dy + this.sel.dh / 2,
          };
          this.doSample(this.picked.x, this.picked.y, this.sel);
          return;
        }
        // 框太小 → 当成"点一下", 落到下面走 96px 居中框
      }
      if (this.cropMode) return;
      this.pickAt(e);
    },

    pickAt(e) {
      const img = this.$refs.shotImg;
      if (!img || !this.width) return;
      const p = this.toImagePoint(e, img.getBoundingClientRect());
      if (!p) return;
      this.picked = { x: p.x, y: p.y, dispX: p.dx, dispY: p.dy };
      if (this.sampleMode) {
        this.doSample(p.x, p.y);
      } else {
        this.openPanel('pick');   // 单纯点选坐标 → 自动摊开坐标详情
      }
    },

    /** 把事件坐标换算成原图绝对坐标 (超出图片范围返回 null) */
    toImagePoint(e, rect) {
      const dx = e.clientX - rect.left;
      const dy = e.clientY - rect.top;
      if (dx < 0 || dy < 0 || dx > rect.width || dy > rect.height) return null;
      return {
        x: Math.round(dx / rect.width * this.width),
        y: Math.round(dy / rect.height * this.height),
        dx: dx,
        dy: dy,
      };
    },

    /**
     * 同 toImagePoint, 但不因指针滑出图片而作废 (坐标钳到图片边上)。
     * 平移/缩放时手指很容易滑出图外, 那时还得继续跟手
     */
    clampPoint(e, rect) {
      const dx = Math.min(Math.max(e.clientX - rect.left, 0), rect.width);
      const dy = Math.min(Math.max(e.clientY - rect.top, 0), rect.height);
      return {
        x: Math.round(dx / rect.width * this.width),
        y: Math.round(dy / rect.height * this.height),
        dx: dx,
        dy: dy,
      };
    },

    /** 原图坐标的选区 → 补齐显示坐标 (dx/dy/dw/dh), 供 .sel-box 定位 */
    withDisplay(r) {
      const img = this.$refs.shotImg;
      const rect = img ? img.getBoundingClientRect() : null;
      const kx = (rect && rect.width && this.width) ? rect.width / this.width : 1;
      const ky = (rect && rect.height && this.height) ? rect.height / this.height : 1;
      return {
        x: r.x,
        y: r.y,
        w: r.w,
        h: r.h,
        dx: r.x * kx,
        dy: r.y * ky,
        dw: r.w * kx,
        dh: r.h * ky,
      };
    },

    /**
     * 指针落在选区的哪儿: 'nw'/'n'/... = 拖这个角/边缩放, 'move' = 框内平移, '' = 框外(拖出新框)。
     * 容差按显示像素算 (手指够得着), 并随选区缩小而收窄, 免得小框只剩手柄、中间没地方拖平移
     */
    hitSelArea(p) {
      const s = this.sel;
      if (!s || !this.cropMode) return '';   // 采样模式的框松手即走, 不给它手柄
      const tol = Math.max(6, Math.min(16, Math.min(s.dw, s.dh) / 3));
      const inX = p.dx >= s.dx - tol && p.dx <= s.dx + s.dw + tol;
      const inY = p.dy >= s.dy - tol && p.dy <= s.dy + s.dh + tol;
      if (!inX || !inY) return '';
      const nearL = Math.abs(p.dx - s.dx) <= tol;
      const nearR = Math.abs(p.dx - (s.dx + s.dw)) <= tol;
      const nearT = Math.abs(p.dy - s.dy) <= tol;
      const nearB = Math.abs(p.dy - (s.dy + s.dh)) <= tol;
      if (nearT && nearL) return 'nw';   // 角优先: 角上两条边同时成立
      if (nearT && nearR) return 'ne';
      if (nearB && nearR) return 'se';
      if (nearB && nearL) return 'sw';
      if (nearT) return 'n';
      if (nearB) return 's';
      if (nearL) return 'w';
      if (nearR) return 'e';
      return 'move';
    },

    /** 平移选区: 指针与框的相对位置保持不变, 整框钳在图片范围内 */
    moveSel(p) {
      const s = this.sel;
      const g = this.dragGrab || { x: 0, y: 0 };
      const x = Math.min(Math.max(p.x - g.x, 0), Math.max(this.width - s.w, 0));
      const y = Math.min(Math.max(p.y - g.y, 0), Math.max(this.height - s.h, 0));
      return this.withDisplay({ x: x, y: y, w: s.w, h: s.h });
    },

    /** 拖角/边缩放: 只动被拖的那条边, 越过对边就翻转; 边长不小于 4 原图像素 */
    resizeSel(p) {
      const b = this.dragBase || this.sel;
      const e = this.dragEdge;
      let l = b.x;
      let t = b.y;
      let r = b.x + b.w;
      let bo = b.y + b.h;
      if (e.indexOf('w') >= 0) l = p.x;
      if (e.indexOf('e') >= 0) r = p.x;
      if (e.indexOf('n') >= 0) t = p.y;
      if (e.indexOf('s') >= 0) bo = p.y;
      l = Math.min(Math.max(l, 0), this.width);
      r = Math.min(Math.max(r, 0), this.width);
      t = Math.min(Math.max(t, 0), this.height);
      bo = Math.min(Math.max(bo, 0), this.height);
      const w = Math.max(Math.abs(r - l), 4);
      const h = Math.max(Math.abs(bo - t), 4);
      // 小框钳进图片: 免得拖到边上时 x + w 越界, 存出图外的裁剪框
      return this.withDisplay({
        x: Math.min(Math.min(l, r), this.width - w),
        y: Math.min(Math.min(t, bo), this.height - h),
        w: w,
        h: h,
      });
    },

    /** 捕获指针: 拖出图片范围也能继续收 move/up (pointerup 时自动释放) */
    capturePointer(e) {
      const box = this.$refs.shotBox;
      if (box && box.setPointerCapture) {
        try { box.setPointerCapture(e.pointerId); } catch (err) { /* 无捕获能力则忽略 */ }
      }
    },

    buildSel(a, b) {
      return {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        w: Math.abs(a.x - b.x),
        h: Math.abs(a.y - b.y),
        dx: Math.min(a.dx, b.dx),
        dy: Math.min(a.dy, b.dy),
        dw: Math.abs(a.dx - b.dx),
        dh: Math.abs(a.dy - b.dy),
      };
    },

    clearSel() {
      this.sel = null;
      this.cropMsg = '';
      this.cropErr = false;
    },

    /**
     * 归一化资产文件名 (与后端 _normalizeAssetRelPath 规则一致, 仅用于「保存到」预览,
     * 保证"看到的路径"就是"最终写盘的路径")
     */
    normAssetName(raw) {
      let name = (raw || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
      if (!name || name.indexOf('..') >= 0 || name.indexOf(':') >= 0) return '';
      if (!/\.(png|jpe?g|webp)$/i.test(name)) name += '.png';
      return name;
    },

    normCropName() {
      return this.normAssetName(this.cropName);
    },

    /** 采样图名: 手填优先, 留空则用「页面ID_坐标」自动命名 (不同点不会互相覆盖) */
    normSampleName() {
      const raw = (this.sampleName || '').trim();
      if (raw) return this.normAssetName(raw);
      if (!this.picked) return '';
      const id = String(this.identifiedId || 'mark').toLowerCase();
      return this.normAssetName(id + '_' + this.picked.x + '_' + this.picked.y);
    },

    toInt(v, dflt) {
      const n = parseInt(v, 10);
      return isNaN(n) ? dflt : n;
    },

    async saveCrop() {
      if (!this.canCrop) return;
      this.cropSaving = true;
      this.cropMsg = '';
      this.cropErr = false;
      try {
        // 用当前预览图裁剪, 保证"看到的"和"裁的"是同一张
        const r = await this.invoke('debug-crop-save', {
          game: this.gameId,
          name: this.normCropName(),
          image: this.currentSrc,
          x: this.sel.x,
          y: this.sel.y,
          w: this.sel.w,
          h: this.sel.h,
        });
        if (r && r.ok) {
          this.cropMsg = '已保存 ' + r.relPath + ' (' + r.width + '×' + r.height + ')'
            + (r.overwritten ? '  [覆盖了同名文件]' : '')
            + '\n手机上: ' + r.path
            + (r.exportPath ? ('\n已导出到: ' + r.exportPath) : '')
            + (r.exportError ? ('\n导出失败: ' + r.exportError) : '');
          // 顺手把「找图测试」的路径指向刚保存的图, 可直接点「测试找图」验证
          this.testImage = r.relPath;
          console.log('[debug.vue] 标记图已保存: ' + r.path
            + ' 导出=' + (r.exportPath || r.exportError || '-'));
        } else {
          this.cropMsg = '保存失败: ' + ((r && r.error) || '未知错误');
          this.cropErr = true;
        }
      } catch (e) {
        this.cropMsg = '保存出错: ' + (e && e.message ? e.message : e);
        this.cropErr = true;
      } finally {
        this.cropSaving = false;
      }
    },
    // ---- 元素采样 (点一下同时得到 color 特征 + image 标记图) ----

    clearSample() {
      this.sampleResult = null;
      this.sampleBox = null;
      this.sampleRect = null;
      this.sampleMsg = '';
      this.sampleErr = false;
    },

    /** 「重新采样」按钮: 用最后点过的位置按当前参数再采一次 (手动框选的区域会一起带上) */
    samplePicked() {
      if (!this.picked) {
        this.sampleMsg = '先打开「采样模式」并在预览图上点一下或拖一个框';
        this.sampleErr = true;
        return;
      }
      this.doSample(this.picked.x, this.picked.y, this.sampleRect);
    },

    /** 改了半径/边长/容差后自动重采, 避免前端重复实现后端的坐标钳制逻辑 */
    resampleIfAny() {
      if (this.sampleResult && this.picked) {
        this.doSample(this.picked.x, this.picked.y, this.sampleRect);
      }
    },

    /**
     * 采样一次: 后端同时给出邻域主色 (color 特征) 和裁剪框 (image 标记图)
     * @param {Number} x 原图绝对坐标 (手动框选时传框中心)
     * @param {Number} y
     * @param {Object} [rect] 手动框选的原图矩形 { x, y, w, h }; 不传 = 后端按 size 取居中框
     */
    async doSample(x, y, rect) {
      if (!this.currentSrc) return;
      this.openPanel('sample');   // 采样结果自动摊开
      const name = this.normSampleName();
      const sel = rect || null;
      const args = {
        game: this.gameId,
        image: this.currentSrc,
        x: x,
        y: y,
        rect: sel ? [sel.x, sel.y, sel.w, sel.h] : null,
        pad: this.toInt(this.samplePad, 4),
        size: this.toInt(this.sampleSize, 96),
        tolerance: this.toInt(this.sampleTolerance, 4),
        save: this.sampleAutoSave && !!name,
        name: name,
      };
      this.sampleRect = sel ? { x: sel.x, y: sel.y, w: sel.w, h: sel.h } : null;
      console.log('[debug.vue] doSample: 点=(' + x + ', ' + y + ') size=' + args.size
        + ' pad=' + args.pad + ' tol=' + args.tolerance
        + (sel ? ' 手动框=' + (sel.x + ',' + sel.y + ',' + sel.w + ',' + sel.h) : ' 居中框')
        + ' save=' + args.save + ' name=' + name);
      this.sampleSaving = true;
      this.sampleMsg = '';
      this.sampleErr = false;
      try {
        const r = await this.invoke('debug-sample-at', args);
        if (!r || r.ok === false) {
          this.sampleResult = null;
          this.sampleBox = null;
          this.sampleMsg = '采样失败: ' + ((r && r.error) || '未知错误');
          this.sampleErr = true;
          return;
        }
        this.sampleResult = r;
        this.sampleBox = this.imageRectToDisplay(r.crop);
        this.sampleMsg = r.hint || '';
        this.sampleErr = !!(r.saved && r.saved.ok === false);
        if (r.saved && r.saved.ok) {
          // 顺手指向刚存的图, 可直接点「测试找图」验证命中率
          this.testImage = r.saved.relPath;
        }
        console.log('[debug.vue] doSample 结果: ' + r.color.hex
          + ' 纯度=' + r.color.purity + ' 全图命中≈' + r.scan.hits
          + (r.saved && r.saved.ok ? (' 已存 ' + r.saved.relPath) : ' (未保存)'));
      } catch (e) {
        this.sampleResult = null;
        this.sampleBox = null;
        this.sampleMsg = '采样出错: ' + (e && e.message ? e.message : e);
        this.sampleErr = true;
      } finally {
        this.sampleSaving = false;
      }
    },

    /** 原图矩形 → 预览图显示坐标 (用当前 DOM 尺寸换算, 与 toImagePoint 反向) */
    imageRectToDisplay(rect) {
      const img = this.$refs.shotImg;
      if (!img || !this.width) return null;
      const r = img.getBoundingClientRect();
      if (!r.width) return null;
      const k = r.width / this.width;
      return { dx: rect.x * k, dy: rect.y * k, dw: rect.w * k, dh: rect.h * k };
    },

    copySampleColor() {
      if (!this.sampleSnippetColor) return;
      this.sampleMsg = '已复制: ' + this.sampleSnippetColor;
      this.doCopy(this.sampleSnippetColor, '已复制 color 特征');
    },

    copySampleImage() {
      if (!this.sampleSnippetImage) return;
      this.sampleMsg = '已复制: ' + this.sampleSnippetImage;
      this.doCopy(this.sampleSnippetImage, '已复制 image 特征');
    },

    copySamplePath(p) {
      if (!p) return;
      this.sampleMsg = '已复制路径: ' + p;
      this.doCopy(p, '已复制保存路径');
    },
    // ---- 弹窗规则体检 (games/<游戏>/popups.js) ----

    /**
     * 扫一遍弹窗规则, 只报告不点击 (不会误触游戏)
     * @param {Boolean} delayed true 时先等 popupDelay 秒 (给玩家切回游戏的时间)
     */
    async scanPopups(delayed) {
      const sec = parseFloat(this.popupDelay);
      const delay = delayed ? Math.max(0, Math.round((isNaN(sec) ? 5 : sec) * 1000)) : 0;
      console.log('[debug.vue] scanPopups: 开始, delay=' + delay + 'ms');
      this.openPanel('popup');
      this.loadingPopups = true;
      this.popupMsg = '';
      this.popupErr = false;
      try {
        const args = { game: this.gameId, delay: delay };
        // 有上传截图就体检它, 省得每次都切回游戏
        if (this.source === 'upload' && this.uploadSrc) args.image = this.uploadSrc;
        const r = await this.invoke('debug-scan-popups', args);
        if (!r || r.ok === false) {
          this.popupItems = [];
          this.popupResult = { tested: true, error: true, text: '体检失败' };
          this.popupMsg = '体检失败: ' + ((r && r.error) || '未知错误');
          this.popupErr = true;
          return;
        }
        this.popupItems = r.items || [];
        const hit = this.popupItems.filter(it => it.matched)[0];
        this.popupResult = {
          tested: true,
          error: false,
          text: hit ? ('命中 ' + hit.name) : ('未命中 / 共 ' + this.popupItems.length + ' 条'),
        };
        // 汇总信息: 命中点 + 还没采集的模板图 (直接告诉用户下一步采什么)
        const missing = [];
        for (let i = 0; i < this.popupItems.length; i++) {
          const ms = this.popupItems[i].markers || [];
          for (let j = 0; j < ms.length; j++) {
            if (ms[j].type === 'image' && ms[j].exists === false
              && missing.indexOf(ms[j].value) < 0) {
              missing.push(ms[j].value);
            }
          }
        }
        let msg = (r.mode === 'upload' ? '上传截图' : '实时屏幕') + ': 共 ' + this.popupItems.length + ' 条规则';
        if (hit) msg += '; 命中「' + hit.name + '」→ (' + hit.point.x + ', ' + hit.point.y + ')';
        if (missing.length) msg += '; 待采集: ' + missing.join(', ');
        this.popupMsg = msg;
        console.log('[debug.vue] scanPopups 结果: ' + this.popupResult.text + ' | ' + msg);
      } catch (e) {
        this.popupItems = [];
        this.popupResult = { tested: true, error: true, text: '体检出错' };
        this.popupMsg = '体检出错: ' + (e && e.message ? e.message : e);
        this.popupErr = true;
      } finally {
        this.loadingPopups = false;
      }
    },

    /** 复制单条规则的体检结论 */
    copyPopupItem(it) {
      if (!it) return;
      const t = it.id + ' ' + (it.matched ? '命中' : '未命中')
        + (it.point ? ' @(' + it.point.x + ', ' + it.point.y + ')' : '')
        + (it.reason ? ' (' + it.reason + ')' : '');
      this.popupMsg = '已复制: ' + t;
      this.doCopy(t, '已复制该条体检结论');
    },

    /** 复制全部规则的体检结论 (贴给我看用) */
    copyPopupResult() {
      if (!this.popupItems.length) return;
      const lines = [];
      for (let i = 0; i < this.popupItems.length; i++) {
        const it = this.popupItems[i];
        lines.push(it.id + ' ' + (it.matched ? '命中' : '未命中')
          + (it.point ? ' @(' + it.point.x + ', ' + it.point.y + ')' : '')
          + (it.reason ? ' (' + it.reason + ')' : ''));
      }
      this.popupMsg = '已复制 ' + lines.length + ' 条体检结论';
      this.doCopy(lines.join('\n'), '已复制全部体检结论');
    },

    // ---- 无障碍控件树扫描 (判断能否用 text 特征) ----

    /**
     * 扫描无障碍控件树
     * @param {Boolean} delayed true 时先等 nodeDelay 秒 (给玩家切回游戏的时间)
     */
    async scanNodes(delayed) {
      const sec = parseFloat(this.nodeDelay);
      const delay = delayed ? Math.max(0, Math.round((isNaN(sec) ? 5 : sec) * 1000)) : 0;
      console.log('[debug.vue] scanNodes: 开始, delay=' + delay + 'ms');
      this.openPanel('nodes');
      this.loadingNodes = true;
      this.nodeMsg = '';
      this.nodeWarning = '';
      this.nodeStats = null;
      this.nodeResult = { tested: true, error: false, text: '扫描中...' };
      try {
        const r = await this.invoke('debug-dump-nodes', {
          game: this.gameId,
          delay,
          all: this.nodeAll,
        });
        if (!r || r.ok === false) {
          this.nodeList = [];
          this.nodeStats = null;
          this.nodeResult = {
            tested: true,
            error: true,
            text: '✗ ' + ((r && r.error) || '扫描失败'),
          };
          console.log('[debug.vue] scanNodes: ' + ((r && r.hint) || ''));
        } else {
          this.nodeList = r.nodes || [];
          this.nodeStats = r;
          this.nodeWarning = r.warning || '';
          const texts = r.textCount || 0;
          const descs = r.descCount || 0;
          // 只有 contentDescription 不算可用 (它是容器描述, 且 tapText 读不到 desc)
          let verdict;
          if (texts > 0) {
            verdict = '✓ 可读文字 ' + texts + ' 个 → text 特征可用';
          } else if (descs > 0) {
            verdict = '✗ 无 text, 仅 ' + descs + ' 个描述 → text 特征不可用';
          } else {
            verdict = '✗ 无文字节点 (控件 ' + r.total + ' 个) → text 特征不可用';
          }
          this.nodeResult = { tested: true, error: false, text: verdict };
          console.log('[debug.vue] scanNodes: 控件 ' + r.total + ' 个, 文字 ' + r.textCount
            + ', 描述 ' + r.descCount + ' | ' + r.hint);
        }
      } catch (e) {
        this.nodeList = [];
        this.nodeStats = null;
        this.nodeResult = {
          tested: true,
          error: true,
          text: '✗ 出错: ' + (e && e.message ? e.message : e),
        };
      } finally {
        this.loadingNodes = false;
      }
    },

    /** 点一个带文字的节点 → 复制可直接粘进 pages.js 的 text 特征 */
    copyNodeMarker(n) {
      if (!n || !n.text) return;
      const snippet = "{ type: 'text', value: '" + n.text + "' },";
      this.nodeMsg = '已复制: ' + snippet;
      this.doCopy(snippet, '已复制 text 特征');
    },

    copyNodes() {
      if (!this.nodeList.length) return;
      const lines = [];
      for (let i = 0; i < this.nodeList.length; i++) {
        const n = this.nodeList[i];
        const label = [];
        if (n.text) label.push('text="' + n.text + '"');
        if (n.desc) label.push('desc="' + n.desc + '"');
        lines.push((i + 1) + '. ' + label.join(' ') + ' @(' + n.x + ', ' + n.y + ') '
          + n.w + 'x' + n.h + (n.clickable ? ' [可点击]' : '') + ' <' + (n.cls || '') + '>');
      }
      this.doCopy(lines.join('\n'), '已复制节点清单');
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
      this.doCopy(this.ratioText, '已复制比例坐标');
    },
    copyFlowSnippet() {
      if (!this.flowSnippet) return;
      this.doCopy(this.flowSnippet, '已复制 flows 片段');
    },
    doCopy(text, tip) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
        console.log('[debug.vue] ' + tip + ': ' + text);
      } else {
        console.log('[debug.vue] 剪贴板不可用, 内容: ' + text);
      }
    },
    async findImage() {
      this.openPanel('find');
      this.loadingFind = true;
      this.findResult = { hit: false, tested: true, text: '查询中...' };
      try {
        const th = parseFloat(this.testThreshold);
        const args = {
          path: this.testImage,
          threshold: isNaN(th) ? 0.8 : th,
        };
        // 若当前是上传的截图, 则在该图上找图; 否则在实时屏幕上找
        if (this.source === 'upload' && this.uploadSrc) {
          args.image = this.uploadSrc;
        }
        const r = await this.invoke('debug-find-image', args);
        if (r && r.error) {
          this.findResult = { hit: false, tested: true, text: '✗ ' + r.error };
        } else if (r && r.hit) {
          this.findResult = { hit: true, tested: true, text: '✓ 命中 (' + r.point.x + ', ' + r.point.y + ')' };
        } else {
          this.findResult = { hit: false, tested: true, text: '✗ 未命中, 试试降低阈值' };
        }
      } catch (e) {
        this.findResult = { hit: false, tested: true, text: '✗ 出错: ' + (e && e.message ? e.message : e) };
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
  overflow-x: hidden;
}
.btn-row {
  display: flex;
  gap: 8px;
  padding: 10px 16px;
  flex-wrap: wrap;
}
.shot-wrap {
  margin: 8px 16px;
  width: calc(100% - 32px);
  box-sizing: border-box;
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
  width: 100%;
  box-sizing: border-box;
}
/* 框选模式: 禁止页面滚动/选中, 保证拖拽框选可用 */
.shot-select {
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  cursor: crosshair;
}
.sel-box {
  position: absolute;
  border: 1px solid #1989fa;
  background: rgba(25, 137, 250, 0.18);
  box-sizing: border-box;
  pointer-events: none;
}
/* 选区手柄 (4 角方块 + 4 边小条): 拖动它们缩放选区。
   命中的是「指针到边/角的距离」(见 onPointerDown), 不是这些元素本身, 所以这里不吃指针事件 */
.sel-h {
  position: absolute;
  box-sizing: border-box;
  background: #1989fa;
  border: 1px solid #fff;
  border-radius: 2px;
  pointer-events: none;
}
.sel-h-nw,
.sel-h-ne,
.sel-h-se,
.sel-h-sw {
  width: 12px;
  height: 12px;
  margin: -6px;
}
.sel-h-n,
.sel-h-s {
  width: 16px;
  height: 6px;
  margin: -3px -8px;
}
.sel-h-e,
.sel-h-w {
  width: 6px;
  height: 16px;
  margin: -8px -3px;
}
.sel-h-nw { left: 0; top: 0; }
.sel-h-n { left: 50%; top: 0; }
.sel-h-ne { left: 100%; top: 0; }
.sel-h-e { left: 100%; top: 50%; }
.sel-h-se { left: 100%; top: 100%; }
.sel-h-s { left: 50%; top: 100%; }
.sel-h-sw { left: 0; top: 100%; }
.sel-h-w { left: 0; top: 50%; }
/* 采样框: 后端真正会裁的区域 */
.sample-box {
  position: absolute;
  border: 1px dashed #ff976a;
  background: rgba(255, 151, 106, 0.16);
  box-sizing: border-box;
  pointer-events: none;
}
.color-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.color-chip {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 1px solid #dcdee0;
  border-radius: 3px;
}
.crop-thumb {
  display: block;
  margin: 8px 16px;
  max-width: 144px;
  background: #f7f8fa;
  border-radius: 4px;
  /* 模板图通常只有几十像素, 放大后会糊; pixelated 便于肉眼核对图案细节 */
  image-rendering: pixelated;
}
.shot-img {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
  /* 用 box-shadow 代替 border: 边框会算进 getBoundingClientRect(),
     使「显示 px -> 原图 px」的换算产生 原图宽/预览宽 的偏差 (1080 宽图约 3px) */
  box-shadow: 0 0 0 1px #ebedf0;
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
.find-badge {
  font-size: 13px;
  font-weight: bold;
  color: #969799;
}
.find-badge.find-ok {
  color: #07c160;
}
.find-badge.find-fail {
  color: #ee0a24;
}
.snippet {
  margin: 4px 0 0;
  padding: 8px;
  background: #f7f8fa;
  border-radius: 6px;
  font-family: monospace;
  font-size: 12px;
  color: #323233;
  white-space: pre-wrap;
  word-break: break-all;
  line-height: 1.5;
}
.tip {
  margin: 12px 16px 0;
  font-size: 12px;
  color: #969799;
  line-height: 1.5;
}
/* ===== 常驻区: 图片来源/尺寸/包名压成一行, 不再占两行 cell ===== */
.meta-line {
  margin: 6px 16px 0;
  font-size: 12px;
  color: #969799;
  word-break: break-all;
}
/* ===== 模式提示条: 说明预览图为什么能拖, 并给一键退出 ===== */
.mode-bar {
  display: flex;
  align-items: center;
  margin: 8px 16px 0;
  padding: 6px 10px;
  background: #fff7e8;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.4;
  color: #ed6a0c;
}
.mode-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 6px;
}
.dot-sample {
  background: #ff976a;
}
.dot-crop {
  background: #1989fa;
}
.mode-text {
  flex: 1;
}
.mode-close {
  flex: none;
  margin-left: 8px;
  color: #969799;
  text-decoration: underline;
  cursor: pointer;
}
/* ===== 功能卡片: 标题行可点, 展开详情 ===== */
/* Vant 2 的 .van-cell 是 flex 行但没有 align-items: center,
   cell 高度大于内容时右侧元素(折叠箭头 / 开关 / 箭头图标)会被拉到顶部 → 这里补居中。
   排除 van-field, 免得动到输入框自己的行内布局 */
.panel .van-cell:not(.van-field) {
  align-items: center;
}
.panel-head {
  cursor: pointer;
}
.panel-head:active {
  background: #f7f8fa;
}
/* 标题行与详情之间的分隔线沿用 vant 自带规则:
   vant 只给「非最后一行」的 cell 画底线, 所以收起时(标题是末行)不会多一条线 */
.head-val {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 折叠箭头: 收起指右, 展开指下 */
.caret {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-right: 1px solid #c8c9cc;
  border-bottom: 1px solid #c8c9cc;
  transform: rotate(-45deg);
  transition: transform 0.2s;
}
.caret-open {
  transform: rotate(45deg);
}
.crop-msg {
  margin: 8px 16px 12px;
  font-size: 12px;
  color: #07c160;
  line-height: 1.5;
  word-break: break-all;
  white-space: pre-line;
}
.crop-msg.crop-err {
  color: #ee0a24;
}
/* ===== 特征体检表 (识别不出来时的诊断) ===== */
.report-box {
  margin: 4px 16px 12px;
  border: 1px solid #ebedf0;
  border-radius: 6px;
  overflow: hidden auto;
  max-height: 340px;
}
.report-head {
  padding: 6px 8px;
  font-size: 12px;
  color: #646566;
  background: #f7f8fa;
  border-bottom: 1px solid #ebedf0;
  position: sticky;
  top: 0;
}
.report-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  padding: 5px 8px;
  font-size: 12px;
  color: #ee0a24;
  border-bottom: 1px solid #f2f3f5;
}
.report-row:last-child {
  border-bottom: none;
}
.report-row.report-hit {
  color: #07c160;
}
.report-page {
  flex: none;
  width: 78px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: bold;
}
.report-val {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #323233;
}
/* 未命中时 reason 可能是一整条绝对路径, 允许换行并独占一行, 别截断掉关键信息 */
.report-sim {
  flex: 0 1 auto;
  margin-left: auto;
  text-align: right;
  word-break: break-all;
}
.crop-err-text {
  color: #ee0a24;
  font-size: 12px;
  line-height: 1.5;
}
.node-badge {
  font-size: 12px;
  font-weight: bold;
}
.node-list {
  max-height: 300px;
  overflow-y: auto;
  margin: 4px 16px 0;
  border: 1px solid #ebedf0;
  border-radius: 6px;
}
.node-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  font-size: 12px;
  border-bottom: 1px solid #f2f3f5;
}
.node-item:last-child {
  border-bottom: none;
}
.node-click {
  cursor: pointer;
}
.node-click:active {
  background: #f7f8fa;
}
.node-text {
  flex: 1;
  color: #323233;
  word-break: break-all;
}
.node-tag {
  flex: none;
  font-size: 10px;
  color: #969799;
  border: 1px solid #ebedf0;
  border-radius: 4px;
  padding: 0 3px;
}
.node-pos {
  flex: none;
  font-size: 11px;
  color: #969799;
}
</style>
