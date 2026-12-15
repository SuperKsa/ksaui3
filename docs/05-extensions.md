# 05 · 扩展模块与第三方资源

`module/` 下除 `ksaui.js` 外还有按需引入的扩展。它们不属于核心渲染引擎；本文用文件、全局函数和配置项建立索引，不使用易过期的总行数或源码行号。

| 文件 | 依赖 | 作用 |
| --- | --- | --- |
| `table.js` | `KSA` + `ksaui` + Vue 2 | 接口驱动的 `$.table` 数据表格 |
| `admin.js` | `KSA` + `ksaui` + `admin.css` | 后台多 iframe 页签框架 |
| `player.js` | `KSA`；`$.player` 可被 Dialog 使用 | WebAudio 音频预加载与播放 |
| `recorder.js` | 无 KSA 依赖 | 麦克风录音、降采样与 WAV 编码 |
| `wss.js` | 浏览器 WebSocket；可选使用 `$` / `$.Dialog` | 带心跳、重连和全局 `$.WSSClient` 工厂的客户端 |
| `ui.js` | `$` + pywebview | 桌面壳标题栏与窗口控制 |
| `echarts.min.js` | 无 | 第三方 ECharts |
| `quill/*` | 无 | 第三方富文本编辑器 |
| `remixicon/*`、`icon.css`、`font/*` | 无 | 图标字体、展示页与字体资源 |

---

## 1. 数据表格 `$.table(options)`

`table.js` 在 `ksaui.js` 之后、Vue 2 之后加载。它通过 `$.API` 拉取数据，再用 `$.tpl` 渲染行、分页、工具栏和选择列。

### 1.1 最小示例

```js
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
        edit: {
            text: '编辑', icon: 'edit',
            event: function (row, el, table) { /* ... */ }
        },
        del: {
            text: '删除', color: 'red',
            event: function (row, el, table) {
                $.API('/api/user/delete', {id: row.id}, function () {
                    table.refresh();
                });
            }
        }
    },
    lineSelect: {field: 'id'},
    toolBtn: {
        left: {
            add: {text: '新增', icon: 'add', event: function () { /* ... */ }}
        }
    }
});
```

### 1.2 配置项

| 参数 | 说明 |
| --- | --- |
| `el` | 挂载容器选择器 |
| `listAPI` | 列表接口；`$.API` 默认以 POST 提交，并自动追加 `ajax=1` |
| `post` | 固定请求参数 |
| `search` | 搜索表单选择器；提交/查询时合并其 `formData()`，并回到第 1 页 |
| `colData` | `{字段: {name,width,style,class,show,type,...}}` 列定义 |
| `lineBtn` | 行按钮对象或 HTML；对象项支持 `text/icon/color/size/style/if/disabled/event/menu` |
| `lineSelect` | `{field}` 开启选择列；`field` 为行主键字段，也可配置 `event` |
| `lineClick` / `lineDblclick` | 为真时绑定行单击/双击，经 `btnEvent('lineClick'/'lineDblclick', row)` 调用 |
| `toolBtn` | `{left:{...}, right:{...}}` 或 HTML |
| `fixedHeight` | true 生成 `fixed-height`；数字生成 `fixed-height="<数字>"`，并启用表格区域高度布局 |
| `data` | 可选自定义响应式初始数据；未提供时使用内部默认结构 |
| `render(table, data)` | 每次数据写回后的业务回调 |
| `endFun` | 模板渲染结束回调 |
| `debug` | 传给 `$.tpl` 的调试选项 |

列 `type` 支持 `price`、`tag`、`switch`、`option` 等内置渲染；其他配置按模板与 `createBtn()` 逻辑处理。`if` 可为行数据函数，`menu` 可配置点击后展开的次级操作。

### 1.3 响应数据位置

默认 `options.data`：

```js
{
    ksauiLoading: 1,
    limit: 0,
    page: 1,
    list: [],
    count: 0,
    maxpage: 0,
    url: ''
}
```

`get(page)` 请求后遍历 **`$.API` 回调的 `result`**，把其中每个键通过 `$.tplSet` 写入 `$data`；若 `result.page` 存在，还同步当前页。因此典型业务对象是：

```json
{
  "list": [],
  "count": 0,
  "page": 1,
  "maxpage": 0
}
```

这是 `$.table` 的组件约定，不是 HTTP 响应顶层规范：上述字段应位于 `raw.result` 内。`maxpage > 1` 时显示 `<ks-page>`，并把 `page` 作为当前页、`maxpage` 作为 total 传入。接口若直接返回数组、`{data:{list}}` 或其他位置，需要先适配，不能期望表格自动识别。

### 1.4 返回对象

`$.table()` 返回执行 `init()` 后的 render 对象：

| 成员 | 说明 |
| --- | --- |
| `el` | 当前容器的 `$` 对象；Vue 挂载后会更新 |
| `$data` | 响应式表格数据 |
| `options` / `post` | 原始配置与当前搜索参数 |
| `page` | 当前页码 |
| `get(page, cb)` | 请求指定页；会合并 `post`、搜索表单和 `{page}` |
| `refresh()` | 刷新当前页 |
| `getSelect()` | 返回 `{行索引: 行数据}`；从 `$data.list` 按 `data-key` 取值，不是数组 |
| `tplObj` | `$.tpl` 返回的 Vue 实例/适配对象 |

---

## 2. 后台框架 `admin.js`

`admin.js` 实现“左侧菜单 + 顶部任务栏 + 多 iframe 页签”，依赖 `admin.css` 的 `.ks-sidebar`、`.ks-admin-taskbar`、`#content` 等结构。

### 2.1 全局 API

| API | 说明 |
| --- | --- |
| `$.KSAadminIframe(homeUrl)` | 初始化后台框架并返回控制器 `R`；homeUrl 可省略并从首页 `.ks-admin-taskbar-home` 的 `data-url` 读取 |
| `$.adminUrl(url)` | 用 `$.urlAdd` 追加 `_adminiframe_=1` |
| `$.adminiframeWin(title, url, cb)` | 以 90% 宽高 layer 打开 iframe，关闭时调用 cb |
| `$.adminAjaxSubmit(form)` | 历史后台表单提交辅助；当前实现调用 `$.ajaxSubmit`，但本仓库未定义该函数，不能视为可用的 `formSubmit` 别名 |
| `$.adminOpen(url, param, title)` | 调用 `window.parent.Admins.open(url, 1, title, param)`，要求父窗口暴露 `Admins` |

文件开头的 `$.AddTags` 是历史标签名列表；`$.layerHideBackEvent = false` 用于关闭相应后退行为。

### 2.2 DOM 结构与控制器

典型结构：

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
        <div class="ks-admin-taskbar"><div class="ks-admin-taskbar-c"><ul></ul></div></div>
      </header>
      <div id="content"></div>
    </ks-content>
  </ks>
</div>
```

初始化会绑定侧栏展开和 `[data-url]` 打开页签，读取 `$.Cache('adminframe')` 恢复缓存，创建任务栏滚动按钮与右键菜单，并创建/激活首页 iframe。

控制器 `R` 的主要方法：

| 方法 | 说明 |
| --- | --- |
| `open(url, isShow, title, param)` | 打开或复用页签；param 拼入 URL |
| `change(url, param)` | 切换页签/iframe 并更新导航 |
| `close(url, isForce)` | 关闭页签；iframe 内存在 layer 时可能先确认 |
| `closeAll()` | 关闭全部并回到首页 |
| `createIframe()` / `createTaskbar()` | 创建或复用 iframe 与任务栏项 |
| `taskbarMove(action)` | 任务栏左右滚动 |
| `muChange(url)` | 左侧菜单高亮与面包屑更新 |

页签状态通过 `$.Cache('adminframe', cache)` 保存，结构为 `{url: {title,url,isOpen}}`。

边界：跨域 iframe 无法由父页面读取内部 DOM；`adminOpen` 依赖父窗口 `Admins`；`$.adminAjaxSubmit` 依赖缺失的历史 `$.ajaxSubmit`。新页面可直接使用 `$.plugin.formSubmit`，但两者不是同一函数。

---

## 3. 音频 `player.js`

### 3.1 `$.playerClass` 与 `$.playerInit`

```js
const player = $.playerInit({
    warning: '/audio/warning.mp3',
    warning2: '/audio/error.mp3'
}, function () {
    // 全部加载完成
}, function () {
    // 加载失败
});

player.play('warning', -1); // -1 循环
player.pause('warning');
player.resume('warning');
player.stop('warning');
```

`$.playerClass` 使用 `fetch` 与 `decodeAudioData` 预加载媒体；`createPlayer(buffer, loopCount, onEnded)` 创建 BufferSource 播放实例。`play(key, loopCount, newPlay, call)` 可复用或续播，`newPlay=true` 强制重新开始。

`$.playerInit()` 创建 `$.player`，并在首次 `document.click` 后把 `permission` 置真，以适应浏览器自动播放策略。未获得交互授权时不会直接发声。`$.Dialog('warning'/'error')` 检测到 `$.player` 后会播放对应音效并在关闭时停止。

### 3.2 `$.playerBuffer`

```js
$.playerBuffer(buffer, 1, function (self) {
    // init：可在这里调用 self.play()
}, function (self) {
    // 播完
});
```

提供 `play(fromTime, cb)`、`pause()`、`resume()`、`stop()`，通过 `requestAnimationFrame` 更新 `currentTime`，并按 `loopCount` 重建 source。当前实现已在 source 的 `onended` 中使用局部 `src`、在停止时操作 `this.loopCounter`；旧文档中“引用未定义 source / loopCounter 未加 this”的描述已不适用。

---

## 4. 录音 `recorder.js`

`Recorder` 是独立构造函数，不依赖 `$`：

```js
navigator.mediaDevices.getUserMedia({audio: true}).then(function (stream) {
    const rec = new Recorder(stream, {sampleRate: 16000, sampleBits: 16});
    rec.start();
    setTimeout(function () {
        const blob = rec.getBlob(); // 停止并返回 audio/wav Blob
        rec.play(document.querySelector('audio'));
    }, 3000);
});
```

实现包括：

- `createScriptProcessor` / `createJavaScriptNode` 采集 PCM；
- `audioData.compress()` 按输入/输出采样率比例降采样；
- `encodeWAV()` 写 44 字节 WAV 头并编码 8/16 位样本；
- `start()`、`stop()`、`getBlob()`、`play(audio)`；回放使用 `URL.createObjectURL`。

需要安全上下文和麦克风权限；具体浏览器支持取决于 WebAudio 与 `getUserMedia`。

---

## 5. WebSocket `wss.js`

当前文件定义全局 `WSSClient` 类，并在末尾提供 `$.WSSClient(...args)` 工厂。它不是 ES Module 导出。

```js
const ws = $.WSSClient('wss://example.com/ws', 5); // heartTime=5 秒
ws.onConnect(function () { console.log('已连接'); });
ws.onMessage(function (msg) { console.log('收到 JSON', msg); });
ws.onClose(function () { console.log('已断开'); });
ws.connect();
ws.send({type: 'ping'});
// ws.close(); // 主动关闭并停止自动重连
```

| 能力 | 当前实现 |
| --- | --- |
| 心跳 | 连接成功后启动定时器；按 `pingIntervalTime` 发送文本 `Ping`，收到文本 `Pong` 更新时间；超过约 5 个心跳周期未收到 Pong 则关闭当前 socket |
| 重连 | 非主动 `closed` 状态下，onclose 后约 1 秒调用 `connect()`；以待执行的 `reconnectTimer` 防止重复调度 |
| 消息 | `Pong` 单独处理；其他消息按 JSON 解析后依次通知 `messageCallback`，非 JSON 文本不会作为消息对象分发 |
| 发送 | 仅在 `readyState === WebSocket.OPEN` 时 `JSON.stringify` 后发送；未打开只输出警告，**不会自动排队或分片** |
| 事件注册 | `onConnect`、`onClose`、`onMessage` 均支持多个回调 |
| 主动关闭 | `close()` 设置 `closed=true`、清理重连和心跳并关闭 socket；再次 `connect()` 会把 `closed` 重置为 false |
| UI 耦合 | 若存在 `$` / `$.Dialog`，异常断开时显示 `.ks-Dialog_warning`，重连后尝试关闭；无 KSA 时仍可使用核心连接逻辑，但保留了可选 UI 分支 |

`SendQueue` 字段虽存在，当前 `send()` 并未使用它。业务请求与响应关联、超时、重连后重发等应由业务层或独立协议处理，不能假定该类提供 RPC。

---

## 6. 桌面壳 `ui.js`

`ui.js` 用于 pywebview，不是浏览器 Demo 的必需资源。它先建立：

```js
window.KSAUI = {UI__: {title: '凯撒UI2.0_cr', progress: 0, progressText: ''}};
```

随后 `KSAUI_frame_init()` 轮询等待 `<header>`，绑定：

- header 上的 mousedown/mousemove/mouseup/mouseout，拖动时调用 `pywebview.api.windowMove(mx, my)`；
- 双击 header 调用 `windowAction('fullscreen')`，再次操作切换 `fullscreen-exit`；
- `.win_header_btn > span[data-type]` 点击调用 `windowAction(mode)`；
- 全屏按钮在 `ri-fullscreen-exit` 与 `ri-aspect-ratio` 间切换。

它直接使用 `$('header')` 和 KSA 事件方法，因此页面仍需先加载 KSA；在普通浏览器中没有 `pywebview.api`，不应把它当作通用页面脚本引入。

---

## 7. 第三方资源与示例

| 资源 | 位置/版本 | 用途与边界 |
| --- | --- | --- |
| Vue 2 | `module/vue_2.7.14.js`、`module/vue.2.6.12.js` | `$.tpl`、`$.table`、`$.Viewer`；使用 Vue 2 API |
| Vue 3 ESM | `module/vue_3.5.47.esm-browser.js` | 额外资源；当前 `$.tpl` 不是 Vue 3 适配，不能据此宣称兼容 Vue 3 |
| Remix Icon | `module/icon.css` + `module/remixicon/` | 图标字体与检索页；`[icon]` 自动补类 |
| ECharts | `module/echarts.min.js` | 按需引入，未与 KSA 组件强制绑定 |
| Quill | `module/quill/` | 富文本编辑器资源，需自行初始化和同步内容 |
| 字体 | `module/font/` | `ksaui.less` / CSS 的字体资源 |
| highlight.js | 示例页通过 jsDelivr 引入 | 只用于 Demo 代码高亮，不是 KSAUI 运行依赖 |

Quill 接入：

```html
<link rel="stylesheet" href="/module/quill/quill.snow.css">
<script src="/module/quill/quill.min.js"></script>
<div id="editor"></div>
<script>
const quill = new Quill('#editor', {theme: 'snow'});
// 提交时使用 quill.root.innerHTML
</script>
```

ECharts 接入：

```html
<script src="/module/echarts.min.js"></script>
<div id="chart" style="height:300px"></div>
<script>
const chart = echarts.init(document.getElementById('chart'));
chart.setOption({xAxis: {data: ['A', 'B']}, yAxis: {}, series: [{type: 'bar', data: [1, 2]}]});
$.resize(function () { chart.resize(); });
</script>
```

---

## 8. 子模块 `ksaui2`

`.gitmodules` 声明了 `ksaui2` 子模块：

```ini
[submodule "ksaui2"]
    path = ksaui2
    url = https://gitee.com/ksaos/ksaui2.git
```

该目录可能未随工作区检出。它指向另一仓库版本；当前可直接使用的核心源码仍是本目录的 `ksa.js`、`module/ksaui.js` 与各样式/扩展文件。
