# 05 · 扩展模块与第三方资源

`module/` 下除 `ksaui.js` 外还有若干可独立引入的扩展模块。它们不是核心渲染管线的一部分，按需加载即可。

| 文件 | 依赖 | 作用 |
| --- | --- | --- |
| `table.js` | `KSA` + `ksaui` + `Vue` | 数据表格 `$.table` |
| `admin.js` | `KSA` + `ksaui` + `admin.css` | 后台多标签 iframe 框架 |
| `player.js` | `KSA`（`$.player` 被 Dialog 引用） | WebAudio 音频播放 |
| `recorder.js` | 无 | 麦克风录音 → WAV |
| `wss.js` | `KSA` + `ksaui`（断线弹窗） | 带心跳/重连的 WebSocket 客户端 |
| `ui.js` | `KSA` + pywebview | 桌面壳窗口控制 |
| `echarts.min.js` | 无 | 第三方图表库（按需） |
| `quill/*` | 无 | 第三方富文本编辑器（按需） |
| `remixicon/*`、`icon.css`、`font/*` | 无 | 图标字体与展示页 |

---

## 1. 数据表格 `$.table(options)`

`module/table.js`（366 行）在 `ksaui` 之上提供一个**接口驱动、模板渲染**的表格组件：拉取数据 → 交给 `$.tpl`（Vue）渲染 → 绑定分页、全选、行操作。

### 1.1 最小示例

```html
<div id="userTable"></div>
<script>
$.table({
    el: '#userTable',
    listAPI: '/api/user/list',
    post: {status: 1},
    colData: {
        id:     {name: 'ID', width: 80},
        name:   {name: '姓名'},
        price:  {name: '余额', type: 'price', unit: '¥'},
        status: {name: '状态', type: 'tag', color: 'primary'}
    },
    lineBtn: {
        edit: {text: '编辑', icon: 'edit', event: function (row, el, table) {
            $.Dialog('form', '编辑', {field: []}, function (data) { /* ... */ });
        }},
        del: {text: '删除', color: 'red', event: function (row, el, table) {
            $.API('/api/user/delete', {id: row.id}, function () { table.refresh(); });
        }}
    },
    lineSelect: {field: 'id'},
    toolBtn: {
        left: {
            add: {text: '新增', icon: 'add', event: function () { /* ... */ }}
        }
    }
});
</script>
```

### 1.2 配置项

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `el` | selector | 挂载容器 |
| `listAPI` | url | 列表接口，参数 = `post` + 搜索表单 + `{page}` |
| `post` | object | 固定请求参数 |
| `search` | selector | 搜索表单；提交时重新从第 1 页请求，表单数据自动合并进 `post` |
| `colData` | object | 列定义：`{字段: {name, width, style, class, show, type, ...}}` |
| `lineBtn` | object/string | 行操作按钮配置或直接 HTML |
| `lineSelect` | `{field}` | 开启复选框列，`field` 为行数据主键 |
| `lineClick` / `lineDblclick` | bool | 行单击/双击回调（触发 `btnEvent('lineClick'/'lineDblclick', row)`） |
| `toolBtn` | object/string | `{left: {...}, right: {...}}` 或 HTML |
| `fixedHeight` | bool/number | 固定表头；数字表示表体最大高度 |
| `render` | function(table, data) | 数据渲染后回调 |
| `endFun` | function | 模板渲染结束回调 |
| `debug` | bool | 输出调试日志 |

列 `type` 支持：

| type | 渲染 |
| --- | --- |
| `price` | `<ks-price>`（支持 `unit`、`color`） |
| `tag` | `<ks-tag>` |
| `switch` | `<input type="ks-switch">`（值 > 0 或 `true` 为开） |
| `option` | 通过 `options("colData", key, "option", value)` 取显示文本 |

按钮配置支持 `text`、`icon`、`color`、`size`、`style`、`if`、`disabled`、`event`、`menu`（点击后弹出下拉操作菜单，见 24-73 行）。

### 1.3 数据结构

默认 `options.data`（7-17 行）：

```js
{
    ksauiLoading: 0,
    limit: 0,
    page: 1,
    list: [],
    count: 0,
    maxpage: 0,
    url: ''
}
```

接口返回的字段会通过 `$.tplSet` 写回 `$data`（204-207），因此 `list`、`count`、`maxpage`、`page` 必须由后端提供；`maxpage > 1` 时自动渲染 `<ks-page>`（352）。

### 1.4 返回对象

`$.table()` 返回 `render` 对象：

| 方法/属性 | 说明 |
| --- | --- |
| `el` | 当前容器 `$` 对象 |
| `$data` | 响应式数据 |
| `page` | 当前页 |
| `get(page, cb)` | 拉取指定页 |
| `refresh()` | 刷新当前页 |
| `getSelect()` | 返回已勾选行数据 `{行索引: 行数据}` |
| `tplObj` | `$.tpl` 返回的 Vue 实例 |

### 1.5 模板机制

`createHtml()`（268-355）生成模板字符串，其中：

- `{{if ksauiLoading}}` 显示 loading 遮罩；
- `{{if !count}}` 显示 `<ks-empty>暂无数据</ks-empty>`；
- `{{loop list key value}}` 渲染行；
- `@click`、`:data-key` 等为 Vue 指令，事件统一走 `methods.btnEvent(key, row)`；
- 行按钮的 `key` 形如 `lineBtn.edit`，`btnEvent` 会沿路径取到配置并执行 `event`。

> 因为依赖 Vue，`table.js` 必须在 Vue 之后、`ksaui.js` 之后加载。

---

## 2. 后台框架 `admin.js`

`module/admin.js`（412 行）实现“左侧菜单 + 顶部任务栏 + 多 iframe 页签”的后台布局，样式在 `module/admin.css`。

### 2.1 API

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.KSAadminIframe(homeUrl)` | 47 | 初始化后台框架，返回控制器 `R` |
| `$.adminUrl(url)` | 12 | 给 URL 追加 `_adminiframe_=1`，供后端识别 iframe 请求 |
| `$.adminiframeWin(title, url, cb)` | 17 | 以 90% 尺寸 layer + iframe 打开页面 |
| `$.adminAjaxSubmit(form)` | 36 | 后台表单提交，成功后 1.6 秒关闭当前 iframe layer |
| `$.adminOpen(url, param, title)` | 409 | 在父窗口框架中打开页面：`window.parent.Admins.open(...)` |

### 2.2 约定的 DOM 结构

```html
<div id="ksaosbox">
  <ks>
    <ks-side>
      <div class="ks-sidebar">
        <div class="ks-sidebar_box">
          <dl>
            <dt class="ks-sidebar_title">系统</dt>
            <dd><p data-url="/user/list"><span>用户管理</span></p></dd>
          </dl>
        </div>
      </div>
    </ks-side>
    <ks-content>
      <header class="ks-admin-header">
        <ks-navaction></ks-navaction>
        <div class="ks-admin-taskbar">
          <div class="ks-admin-taskbar-c"><ul></ul></div>
          <span class="ks-admin-taskbar-prev"></span>
          <span class="ks-admin-taskbar-next"></span>
        </div>
      </header>
      <div id="content"></div>
    </ks-content>
  </ks>
</div>
```

初始化时会：

1. 绑定侧边栏 `dl` 展开/收起、`[data-url]` 点击打开页签（73-90）；
2. 读取 `$.Cache('adminframe')` 恢复上次打开的标签（91-98）；
3. 创建任务栏左右滚动按钮及右键菜单（`showMenu`，100-132）；
4. `createIframe` + `change` 激活首页（134-135）。

### 2.3 控制器 `R`

| 方法 | 说明 |
| --- | --- |
| `open(url, isShow, title, param)` | 打开页签；`param` 会拼到 iframe URL |
| `change(url, param)` | 切换页签与 iframe，更新导航面包屑 |
| `close(url, isForce)` | 关闭页签；iframe 内存在 layer 时先确认 |
| `closeAll()` | 关闭全部页签并回到首页 |
| `createIframe/createTaskbar` | 创建/复用 iframe 与任务栏项 |
| `taskbarMove(action)` | 任务栏滚动（`left`/`right`） |
| `muChange(url)` | 左侧菜单高亮与面包屑 |

状态缓存：`$.Cache('adminframe', cache)` 保存 `{url: {title, url, isOpen}}`（240-259）。

### 2.4 已知限制

- `adminOpen` 依赖父窗口暴露 `Admins`（`window.parent.Admins.open`），需要在后台首页自行赋值；
- `close()` 通过 iframe 内部 DOM 判断是否存在弹层，跨域 iframe 会抛错；
- `$.AddTags`（第 5 行）声明了一组历史标签名，当前逻辑未直接使用。

---

## 3. 音频播放 `player.js`

`module/player.js` 基于 Web Audio API，提供两类播放器。

### 3.1 `$.playerClass`（7-146）

```js
var player = $.playerInit({
    warning: '/audio/warning.mp3',
    warning2: '/audio/error.mp3'
}, function () { /* 全部加载完成 */ }, function () { /* 加载失败 */ });

player.play('warning', -1);      // 循环播放
player.pause('warning');
player.resume('warning');
player.stop('warning');
```

| 成员 | 说明 |
| --- | --- |
| `constructor(mediaMap, loadCall, errCall)` | `fetch` + `decodeAudioData` 预加载全部音频 |
| `createPlayer(buffer, loopCount, onEnded)` | 创建 BufferSource，返回 `{play, pause, resume, stop}` |
| `play(key, loopCount, newPlay, call)` | `loopCount=-1` 无限循环；`newPlay=true` 强制重新播放；否则复用/续播 |
| `pause/resume/stop(key)` | 控制指定音频 |
| `permission` | 是否已获得用户交互授权 |

`$.playerInit`（148-154）会监听一次 `document.click` 把 `permission` 置真——这是浏览器自动播放策略的要求。因此：

- 页面加载后未点击过时，`play()` 不会发声（98-101）；
- `$.Dialog('warning'/'error')` 在 `$.player` 存在时会自动播放告警音（ksaui.js:815-833）。

### 3.2 `$.playerBuffer(buffer, loopCount, initFunc, endCallback)`（164-236）

直接以 AudioBuffer 创建可定位播放的实例：

```js
$.playerBuffer(buffer, 1, function (self) {
    // self.play(fromTimeSeconds)
}, function (self) { /* 播完 */ });
```

提供 `play(fromTime, cb)`、`pause()`、`resume()`、`stop()`，并通过 `requestAnimationFrame` 维护 `currentTime`。

> 注意：该实现中 `createSource()` 的 `onended` 回调引用了未定义的 `source`（180-186），`stop()` 里的 `loopCounter` 也未加 `this`（223）。循环播放场景建议优先使用 `$.playerClass`。

---

## 4. 录音 `recorder.js`

独立构造函数，无外部依赖：

```js
navigator.mediaDevices.getUserMedia({audio: true}).then(function (stream) {
    var rec = new Recorder(stream, {sampleRate: 16000, sampleBits: 16});
    rec.start();                      // 开始
    setTimeout(function () {
        var blob = rec.getBlob();     // 停止并返回 audio/wav Blob
        rec.play(document.querySelector('audio'));   // 回放
    }, 3000);
});
```

实现要点：

- `createScriptProcessor(4096, 1, 1)` 采集 PCM（9）；
- `audioData.compress()` 按输入/输出采样率比例降采样（22-43）；
- `encodeWAV()` 手写 44 字节 WAV 头并写入 8/16 位样本（44-119）；
- `start` 重置缓存并连接处理器；`stop` 断开；`getBlob` 停止并编码；`play` 用 `URL.createObjectURL` 回放（123-151）。

---

## 5. WebSocket `wss.js`

`module/wss.js` 导出全局 `WSSClient` 类（未挂到 `$`）。

```js
var ws = new WSSClient('wss://example.com/ws', 5); // 心跳超时 5 秒
ws.onConnect(function () { console.log('已连接'); });
ws.onMessage(function (msg) { console.log('收到', msg); });
ws.onClose(function () { console.log('已断开'); });
ws.connect();
ws.send({type: 'ping'});
```

| 能力 | 实现 |
| --- | --- |
| 心跳 | 每秒检查：超过 `heartTime` 发送 `'Ping'`；超过 5 倍心跳时间未收到 `'Pong'` 主动 `close()`（98-112） |
| 断线重连 | `onclose` 后延时 1 秒重连（`reconnect`，84-93） |
| 消息分发 | `onmessage` 解析 JSON 后依次调用 `messageCallback`；`'Pong'` 单独处理（60-78） |
| 发送 | 连接打开时 `JSON.stringify`，按 65535 字符分片发送（134-155） |
| 断线提示 | 依赖 `$.Dialog('warning', ...)` 与 `.ks-Dialog_warning`；重连成功后自动关闭提示（32-35、49-51） |

> 该类在创建时就与 `$` / `$.Dialog` 耦合；如需在无 ksaui 的环境使用，需替换掉 `onclose` 中的弹窗逻辑。

---

## 6. 桌面壳 `ui.js`

`ui.js`（57 行）用于 **pywebview** 桌面应用，不是浏览器 Demo 的一部分：

```js
window.KSAUI = {UI__: {title: '凯撒UI2.0_cr', progress: 0, progressText: ''}};
function KSAUI_frame_init() { ... }
KSAUI_frame_init();
```

- 轮询等待 `<header>` 出现（每 500ms 重试，1-7 行）；
- 绑定 `mousedown/mousemove/mouseup`，拖动标题栏时调用 `pywebview.api.windowMove(mx, my)`（15-31、48）；
- 双击标题栏切换全屏（50-52）；
- `.win_header_btn > span[data-type]` 点击调用 `pywebview.api.windowAction(mode)`，模式包括 `fullscreen`/`fullscreen-exit`/最小化/关闭等（33-45、53-55）；
- 同步按钮图标类（`ri-fullscreen-exit` / `ri-aspect-ratio`）。

由于依赖 jQuery 风格的 `$`（`ui.js` 中直接使用 `$('header')`），桌面工程需同时加载 KSA（或 jQuery）。

---

## 7. 第三方资源

| 资源 | 版本/位置 | 用途 |
| --- | --- | --- |
| Vue | `module/vue_2.7.14.js`（也有 `vue.2.6.12.js`） | `$.tpl`、`$.table`、`$.Viewer` |
| Remix Icon | `module/icon.css` + `module/remixicon/`（v3.5.0） | `icon="名称"` 图标；`remixicon/index.html` 为图标检索页 |
| ECharts | `module/echarts.min.js` | 图表；Demo 未使用，按需引入 |
| Quill | `module/quill/`（`quill.js`、`snow/bubble/core` 主题、示例） | 富文本编辑器；未与 ksaui 做封装，需要自行初始化 |
| 阿里妈妈方圆体 | `module/font/`（ttf/woff/woff2） | `ksaui.less` 通过 `@font-face` 引入 |
| highlight.js | Demo 通过 jsDelivr 加载 | 文档代码高亮 |

### 7.1 Quill 接入示例

```html
<link rel="stylesheet" href="/module/quill/quill.snow.css">
<script src="/module/quill/quill.min.js"></script>
<div id="editor"></div>
<script>
var quill = new Quill('#editor', {theme: 'snow', placeholder: '请输入内容'});
// 提交时：
// data.content = quill.root.innerHTML;
</script>
```

### 7.2 ECharts 接入示例

```html
<script src="/module/echarts.min.js"></script>
<div id="chart" style="height:300px"></div>
<script>
var chart = echarts.init(document.getElementById('chart'));
chart.setOption({xAxis: {data: ['A', 'B']}, yAxis: {}, series: [{type: 'bar', data: [1, 2]}]});
$.resize(function () { chart.resize(); });
</script>
```

---

## 8. 子模块 `ksaui2`

`.gitmodules` 声明：

```ini
[submodule "ksaui2"]
    path = ksaui2
    url = https://gitee.com/ksaos/ksaui2.git
```

当前工作区未检出该目录。它指向 KSAUI 的另一个仓库版本；主仓库的 `ksa.js` / `module/ksaui.js` 已是可直接使用的源码。
