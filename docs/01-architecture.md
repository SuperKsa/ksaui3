# 01 · 整体架构与渲染机制

本文说明 KSAUI 的分层结构、脚本加载顺序、声明式渲染管线、状态同步机制、与 Vue 的协作方式以及样式体系。所有结论均来自源码：`ksa.js`、`module/ksaui.js`，行号以当前仓库为准。

---

## 1. 分层架构

KSAUI 采用四层结构，上层只通过全局对象 `$`（即 `KSA`）访问下层：

```text
┌─────────────────────────────────────────────────────────────┐
│ 业务/页面层                                                   │
│   example/index.html、业务 HTML、Vue 模板片段                 │
├─────────────────────────────────────────────────────────────┤
│ 扩展模块层                                                    │
│   table.js  admin.js  player.js  recorder.js  wss.js  ui.js  │
├─────────────────────────────────────────────────────────────┤
│ 组件库层  module/ksaui.js                                     │
│   ├─ 声明式组件注册表（ks-card / ks-form / ks-tab ...）        │
│   ├─ 命令式 UI（$.layer / $.Dialog / $.toast）                │
│   ├─ 交互插件（$.plugin.showSelect / area / slide ...）        │
│   └─ 工具函数（日期、颜色、上传、API ...）                      │
├─────────────────────────────────────────────────────────────┤
│ 底层驱动层  ksa.js                                            │
│   选择器 $() / 链式 DOM API / 事件委托 / AJAX / 模板 / 工具函数 │
└─────────────────────────────────────────────────────────────┘
            样式：ksaui.less → ksaui.css（CSS 变量 + 组件类）
```

- **底层驱动**不关心 UI，只提供 DOM 与工具能力；`window.KSA = window.$ = $`（`ksa.js:3302`）。
- **组件库**把 `$` 当作命名空间挂载（`$.layer`、`$.Dialog`…），并通过 `$.render()` 注册“选择器 → 渲染函数”的映射。
- **扩展模块**在加载时校验 `KSA` 是否存在，例如 `admin.js:1-3`、`table.js:1-3`，缺失时直接抛错。
- **页面层**只写 HTML 标签和少量初始化脚本。

---

## 2. 脚本加载与初始化流程

```mermaid
sequenceDiagram
    participant P as 页面
    participant K as ksa.js
    participant R as $.require
    participant U as ksaui.js
    participant M as MutationObserver

    P->>K: <script src="ksa.js" module="icon.css ksaui.css">
    K->>K: 建立 $ / KSA，检测设备与 IE
    K->>R: 解析 module 属性
    R->>R: CSS → 插入 <link>
    R->>R: JS → 同步 AJAX 拉取并内联执行
    P->>U: <script src="ksaui.js">
    U->>U: 设置全局状态(ZINDEX/W/H/device)
    U->>U: 遍历注册表，扫描文档中已有节点并渲染
    U->>M: 监听 document 的 childList / attributes
    M-->>U: 新增节点或属性变化时重新渲染匹配元素
    P->>U: 业务调用 $.Dialog / $.API / 组件事件
```

### 2.1 `ksa.js` 的模块自动加载

`ksa.js:3304-3354`：

```js
var requireScript = document.currentScript || document.scripts[document.scripts.length - 1];
var requireDir = requireScript.src.substr(0, requireScript.src.lastIndexOf('/') + 1);
$.requireDir = requireDir;
$.require = function (srcs, refresh) { /* ... */ };
$.require(requireScript.getAttribute('module'), requireScript.getAttribute('refresh') !== undefined);
```

- 目录基准 `requireDir` 取自 `ksa.js` 自身 URL，因此资源路径始终相对 `module/`。
- CSS 用 `<link>`（`ksa.js:3332-3336`）；JS 用 `$.ajax`（`async:false`）拉取源码后写入 `<script>` 并立即移除节点（`ksa.js:3338-3350`），从而保证顺序与同步执行。
- `module` 属性支持空格分隔多个文件；无扩展名默认补 `.js`。

> 注意：同步 XHR 在现代浏览器中已被标记为不推荐，且在 `file://` 协议下可能失败。正式项目建议使用 HTTP 服务，或直接显式引入脚本。

### 2.2 `ksaui.js` 的启动

`module/ksaui.js` 整体是 `(function ($) { ... })(KSA)`（首行 18、末尾 5368），启动时：

1. 初始化全局状态（19-64 行）：`$.ZINDEX = 999`、`$.WINID`、`$.W/$.H`、`$.device`、`$.isMobile`、`$.isWechat`、`$.IE`。
2. 定义渲染引擎 `_KSArenderStart()`（71-141）并暴露 `$.render`（143-159）。
3. 定义全部组件与函数。
4. IIFE 内批量注册组件（3998-5363）。
5. 最后调用 `_KSArenderStart()`（5366）开启首次扫描与 DOM 监听。

---

## 3. 声明式渲染管线（核心机制）

这是 KSAUI 最关键的机制：**用 `$.render(选择器, 渲染函数, 监听属性)` 注册组件，组件库自动对文档中匹配的元素执行一次增强渲染，并在节点新增或指定属性变化时再次渲染。**

### 3.1 注册表

`ksaui.js:66,143-159`：

```js
$.ksauiRenderTree = {};               // { selector: { callback, monitor } }

$.render = function (selector, func, monitor) {
    var newMonitor = [];               // monitor 用空格分隔，如 'attr.value html'
    // ...
    $.ksauiRenderTree[selector] = { callback: func, monitor: newMonitor };
};
// 也支持对象批量注册：$.render({ 'ks-a': fnA, 'ks-b': fnB })
```

`monitor` 取值约定（见 `_documentRenderFun`，`ksaui.js:73-95`）：

| monitor 值 | 触发条件 |
| --- | --- |
| `attr.<name>` | 目标元素的该属性被修改（`attributes` 变更） |
| `html` | 元素子节点变化（`childList`） |
| 空 | 只在元素首次渲染时执行 |

示例：分页器 `$.render('ks-page', fn, 'attr.total attr.current')`（5083），进度条 `$.render('ks-progress', fn, 'attr.value')`（5315）。

### 3.2 首次渲染与幂等保护

```js
function _documentRenderFun(option, ele, selector, update) {
    if (!ele._KSAUIRENDER_) ele._KSAUIRENDER_ = {};
    // 1) 属性监听：属性名匹配 monitor 时回调（第 3 个参数为 true 表示“属性更新”）
    if (option.monitor.length) { /* ... option.callback.call(ele, ele, true, val) */ }
    // 2) 首次渲染：同一元素 + 同一选择器只执行一次
    if (!ele._KSAUIRENDER_[selector]) {
        ele._KSAUIRENDER_[selector] = true;
        option.callback && option.callback.call(ele, ele);
    }
}
```

- 渲染标记挂在 DOM 元素上（`ele._KSAUIRENDER_[selector]`），避免重复包裹/插入导致的 DOM 膨胀。
- 回调签名：`callback(ele, isMonitor, monitorType)`。第二次及以后调用时 `isMonitor` 为真，组件可据此走“增量更新”分支而不是重建 DOM（如 `ks-card` 4912-4954、`select` 4018-4099）。

### 3.3 DOM 变化监听

`_KSArenderStart`（`ksaui.js:71-141`）创建 `MutationObserver` 并监听整个 `document`：

```js
observer.observe(document, {
    characterDataOldValue: true,
    attributeOldValue: true,
    attributes: true,   // 属性变化
    childList: true,    // 子节点增删
    subtree: true       // 整个子树
});
```

处理逻辑：

- `childList`：对变化目标、所有新增/移除的元素节点调用 `_documentRender`；只处理仍在文档中的元素（`$.isIndom`，避免已移除节点重复渲染）。
- `attributes`：对属性变化的目标调用 `_documentRender`，交给各组件 `monitor` 决定是否响应。

`_documentRender` 会对注册表中每个选择器执行 `ele.find(selector)` 与 `ele.filter(selector)`，即**同时覆盖后代与自身**。因此动态 `append`/`innerHTML` 出来的 `<ks-card>`、`<input type="ks-date">` 都会自动初始化。

### 3.4 选择器回退

`ksa.js:241-251` 的 `selectorAll` 在 `querySelectorAll` 无结果且选择器不含属性选择器时，会回退查找 `[ks-selector="选择器"]`：

```js
if (!ele.length && selector.indexOf('[') === -1) {
    ele = dom.querySelectorAll('[ks-selector="' + selector + '"]');
}
```

因此 `$('#userList')` 也能命中 `<div ks-selector="#userList">`，便于在无法修改结构的模板中使用。

---

## 4. 状态同步机制

### 4.1 属性与原生属性的统一读写

`ksa.js` 重写了属性/状态操作，并在写入时广播内部事件：

- `K.attr(key, value)`（636）：读取模式 / 写入模式 / 删除模式（`null` 或 `''` 删除）。
- `K.prop(key, value)`（501）：写原生 property 并触发 `KSADOMchange`。
- `K.checked/selected/disabled/active`（611-624）：布尔属性代理。
- 所有写入最终通过 `$(ele).trigger('KSADOMchange', ['attr.' + key, newValue, oldValue])` 通知监听者（`ksa.js:516,605`）。

### 4.2 `DOMchange`：组件级属性订阅

`K.DOMchange(action, Callback)`（`ksa.js:326-356`）把回调登记到元素的 `KSADOMchangeEvent` 上，监听内部事件 `KSADOMchange`，并按动作名分发。典型用法：

```js
// 复选框状态变化 → 触发原生 change
t.DOMchange('attr.checked', function () { $(this).trigger('change'); });   // ksaui.js:4145
// 下拉框 val 变化 → 更新显示文字并触发 change
t.DOMchange('val', function () { /* ... */ t.trigger('change'); });        // ksaui.js:4091
```

`K.val(value)`（893）在写入时会触发 `KSADOMchange` 的 `val` 动作（配合 `trigger('val')` 使用，见 4048）。

### 4.3 数据驱动：`$.tpl` 与 Vue

`$.tpl(Config)`（`ksa.js:2787-2893`）将模板字符串包装为一个**隐藏的 Vue 实例**：

- 首次调用时设置 `Vue.config.ignoredElements`（注册常用 `ks-*` 自定义标签，避免 Vue 警告），并注册全局指令 `v-ks-select`（在 `componentUpdated` 时把值变化转发为 `input/change/KSADOMchange` 事件）。
- `formatHTML()`（2841-2890）把自有语法翻译为 Vue 模板：
  - `{{if 条件}} ... {{/if}}` → `<template v-if="条件"> ... </template>`
  - `{{elseif 条件}}` / `{{else}}` → `v-else-if` / `v-else`
  - `{{loop list value}}`、`{{loop list key value}}` → `<template v-for="...">`
  - `v-model` 的 `<select>` 自动追加 `v-ks-select`
  - 反转义模板中的 HTML 实体
- `mounted` 后把渲染结果节点插入原位置，并移除占位节点；`Config.methods`、`Config.data` 直接透传给 Vue。
- `$.tplSet` / `$.tplDelete`（2780-2786）是对 `Vue.set` / `Vue.delete` 的封装，用于响应式地增删数据。

因此：**Vue 是可选依赖**。`$.tpl`、`$.table`、`$.Viewer` 需要 Vue；`ks-card` 等声明式组件不依赖 Vue。

---

## 5. 弹层体系与层级管理

所有浮层（弹窗、下拉、提示、Toast、图片查看器）都构建在 `$.layer`（`ksaui.js:371-770`）之上，共享以下全局约定：

| 机制 | 说明 |
| --- | --- |
| 层级分配 | 每次创建 `$.ZINDEX += 10`，layer 使用该值，遮罩层使用 `id - 5`（`546-549, 646`） |
| 全局登记 | `LayerObject[id] = { dom, coverDom, id, selector, option, ... }`（587-606），供 `$.layerHide` 按 ID 关闭 |
| 缓存复用 | `option.cache` 传入唯一键名时复用已有 layer（399-410） |
| 遮罩行为 | `cover`：0 无；1 有；2 点击关闭；3 双击关闭；也可传对象自定义坐标与事件（449, 642-662） |
| 关闭方式 | 右上角按钮、遮罩点击、ESC、`outTime` 自动关闭、`$.layerHide(id)`、`$.layerHideF()`（iframe 内关闭父层） |
| 移动端 | 默认监听浏览器后退事件（`$.BackEvent`，167-215），后退时关闭对应层 |
| iframe 层 | `option.iframe` 自动注入 iframe 与 loading，加载完成后可获取子文档（472-475, 615-623） |

`$.layer` 返回的对象包含 `layerID`、`close()`、`show()`、`resize()` 等，见 587-611。

---

## 6. 样式体系

### 6.1 源文件与产物

- 源码：`module/ksaui.less`（约 10 万字符），产物：`module/ksaui.css`（含 `ksaui.css.map`）。
- 图标：`module/icon.css` 是 Remix Icon 3.5.0 的字体声明；`module/remixicon/` 为完整资源与展示页。
- 后台：`module/admin.css` 定义后台框架布局（`.ks-sidebar`、`.ks-admin-taskbar`、`#content` 等）。

### 6.2 设计令牌（CSS 变量）

`ksaui.less:57-119` 的 `:root` 定义全局变量，业务方可在自己的 `:root` 中覆盖以换肤：

| 分类 | 变量示例 |
| --- | --- |
| 全局 | `--background`、`--defcolor`、`--textcolor`、`--highcolor` |
| 色系 | `--primary`、`--success`、`--warning`、`--danger`、`--blue`…`--black`（共 18 色） |
| 边框/背景 | `--bordercolor`、`--background-light/gray/dark` |
| 文本 | `--text-color`、`--text-color-light/gray/dark`、`--link-color` |
| 表单 | `--input-height: 36px`（Less 变量）、`--input-border`、`--input-background`、`--input-disabled-*` |
| 卡片 | `--card-background`、`--card-border-radius`、`--card-box-shadow`、`--card-border` |
| 动画 | `--default-transition: all .2s ease-in-out` |

配色类约定为 `ks-text-{color}`、`ks-bg-{color}`、`ks-border-{color}`，颜色名来自 Less 列表 `@ColorList`（`ksaui.less:13-32`）。

### 6.3 命名与组件标签

- 自定义标签：`ks-` 前缀（`ks-card`、`ks-form`、`ks-tab`、`ks-page`…），CSS 中统一定义 `display:block`（`ksaui.less:40-54`）。
- 结构类：`ks-layer`、`ks-Dialog`、`ks-input`、`ks-select`、`ks-table`、`ks-slide` 等。
- 原子工具类：`ks-fl`/`ks-fr`（浮动）、`ks-f1`（flex:1）、`ks-p`/`ks-p1`/`ks-p2`（内边距）、`ks-mt/mb/ml/mr*`（外边距）、`ks-tc`（居中）、`ks-fw1~3`（字重）、`ks-flex`、`ks-pos*`（定位）、`ks-pointer`、`ks-clear`。
- 图标：`[icon]` 渲染器（`ksaui.js:5325-5330`）会对带 `icon` 属性的元素追加 `ri-{icon}` 类，依赖 Remix Icon 字体。

---

## 7. 设备与兼容处理

`ksaui.js:29-64` 在加载时完成：

- IE 检测：`$.IE`，并在 `<html>` 上追加 `ks-ie{version} ks-ie`。
- 移动端识别：UA 匹配 `android|ipad|iphone`，或 macOS 且竖屏 → `$.device = 'MOBILE'`、`$.isMobile = true`，`<html mobile="true" device="mobile">`。
- 微信环境：`$.isWechat`。
- 鼠标坐标跟踪：PC 下监听 `mousemove` 写入 `$.mouseX/$.mouseY`。
- 窗口尺寸：`resize` 时更新 `$.W/$.H`；`$.resize(Fun, ime)`（222-236）提供带“立即执行/DOM 后执行”选项的封装。

这些状态被大量组件用于选择交互方式（如移动端用 `touchstart/touchend`，PC 用 `mousedown/mouseup`，见数字输入框 4262；移动端 layer 默认监听后退 464）。

---

## 8. 关键设计取舍

| 取舍 | 说明 |
| --- | --- |
| 自定义标签而非 Web Components | 直接使用 `ks-*` 标签 + `MutationObserver` 增强，兼容旧浏览器，也便于 Vue 忽略这些标签 |
| 渲染标记挂在 DOM 上 | 避免维护全局 WeakMap；缺点是克隆节点会带上标记（`K.clone` 会重置 `objectID`，但不会清 `_KSAUIRENDER_`） |
| 同步加载模块 JS | 保证依赖顺序、零构建；代价是阻塞与 XHR 限制 |
| Vue 仅用于模板 | 组件库本身不依赖 Vue 响应式，降低耦合；需要数据驱动时才引入 |
| 统一 `$.API` 协议 | 后端通过 `result` / `msg` / `success` / `KSAUI` 字段驱动前端弹窗与跳转，减少业务样板代码 |
