# 01 · 整体架构与渲染机制

本文说明 KSAUI 的分层、脚本加载、声明式渲染、状态同步、Vue 2 边界、弹层与样式体系。结论以 `ksa.js`、`module/ksaui.js` 和 `ksa.module.js` 的函数、选择器及章节主题为索引，不依赖会随开发变化的源码行号。

---

## 1. 分层架构

KSAUI 是可独立接入任意后端的原生 JavaScript UI 库，不要求构建工具，也不绑定某个业务项目。

```text
┌─────────────────────────────────────────────────────────────┐
│ 页面 / 业务层：HTML、Vue 2 模板、插件页面、示例页              │
├─────────────────────────────────────────────────────────────┤
│ 扩展模块：table / admin / player / recorder / wss / ui       │
├─────────────────────────────────────────────────────────────┤
│ 组件库 module/ksaui.js                                       │
│   ├─ $.render 注册表与 MutationObserver 渲染引擎              │
│   ├─ $.layer / $.Dialog / $.toast / $.openWindow             │
│   ├─ 表单控件、布局与展示组件                                  │
│   └─ 日期、颜色、上传、缓存、动画及 $.API 等静态工具            │
├─────────────────────────────────────────────────────────────┤
│ 底层驱动 ksa.js                                              │
│   选择器 / 链式 DOM / 事件 / 表单 / AJAX / Vue 2 模板桥接       │
└─────────────────────────────────────────────────────────────┘
          样式：ksaui.less → ksaui.css；图标：icon.css
```

- `ksa.js` 在普通脚本执行后建立 `KSA`，并同时挂到 `window.KSA`、`window.$`、`globalThis.KSA` 和 `globalThis.$`。
- `module/ksaui.js` 是 `(function ($) { ... })(KSA)` 形式的普通脚本，把组件和工具挂到 `$` 上，必须晚于 `ksa.js` 执行。
- `ksa.module.js` 只是 ES Module 桥接层：副作用导入 `./ksa.js`，再导出 `globalThis.KSA`。它不提供另一套核心实现；`module/ksaui.js` 仍按普通全局脚本方式加载。
- `ui.js` 是可选的 pywebview 桌面壳控制，不属于浏览器渲染主链路。

---

## 2. 脚本加载与初始化

### 2.1 `ksa.js` 的 `module` 属性与 `$.require`

`ksa.js` 末尾通过 `document.currentScript`（取不到时回退到最后一个脚本）确定自身目录，并执行：

```html
<script src="/path/to/ksa.js" module="icon.css ksaui.css"></script>
```

`$.require(srcs, refresh)` 的规则：

1. 空格分隔资源，也可传资源数组；无参数时读取当前 `ksa.js` 的 `module` 属性。
2. 扩展名为 `.css` 的资源生成 `<link>`，路径为 `$.requireDir + 'module/' + name`。
3. 其他资源按 `module/<name>` 通过同步 GET 取得源码，再创建内联 `<script>` 执行并移除节点。**JS 名称应显式带 `.js`**：当前扩展名判断使用 `value.substr(value.lastIndexOf('.'))`；传入无点名称（如 `table`）时会取到末尾字符而不是空扩展名，因而实际请求 `module/table`，不会按旧文档所述补成 `table.js`。
4. 第二个参数为真，或脚本带 `refresh` 属性时，追加时间戳避免缓存。

同步 XHR 在 `file://` 和现代浏览器策略下可能受限，因此推荐通过 HTTP 静态服务打开示例或显式使用普通 `<script>` / `<link>` 标签。

### 2.2 `ksaui.js` 启动顺序

`module/ksaui.js` 的 IIFE 依次完成：

1. 初始化 `$.ZINDEX`、`$.WINID`、`$.W`、`$.H`、设备、微信和 IE 状态。
2. 创建 `$.ksauiRenderTree`，定义 `_KSArenderStart()` 与 `$.render()`。
3. 定义 `$.layer`、`$.Dialog`、`$.toast`、`$.API`、表单和工具函数。
4. 通过一系列 `$.render(...)` 注册组件选择器及监听属性；此时引擎尚未启动，不重复构建索引。
5. 末尾调用 `_KSArenderStart()`，扫描 `document.documentElement` 中已有节点并启动 `MutationObserver`。

因此，**组件注册完成后才开始首次扫描**。动态新增节点则由后续 DOM 变化处理。

---

## 3. 声明式渲染管线

### 3.1 注册表：`$.render(selector, callback, monitor)`

每条规则保存为：

```js
{
  selector,
  callback,
  monitor,       // 例如 ['attr.value', 'html']
  monitorAttrs,  // 从 attr.<name> 提取的属性名集合
  monitorHtml,   // 是否监听 html
  rendered       // 每条规则独立的 WeakSet
}
```

`monitor` 可传空格/逗号分隔字符串，也可传数组。常见约定：

| monitor | 触发方式 |
| --- | --- |
| `attr.<name>` | 目标元素的该 HTML 属性发生变化；已渲染时以更新模式调用 |
| `html` | 目标元素内部发生 childList 变化；通知最近的已渲染匹配祖先 |
| 未声明 | 只处理首次匹配渲染，不因属性或子节点变化重复调用 |

例如 `ks-page` 监听 `attr.total attr.current`，`ks-card` 监听 `attr.label attr.size`，`ks-tab` 监听 `html`。具体清单见 [03-ksaui-components.md](./03-ksaui-components.md)。

### 3.2 索引：`tagIndex`、`attrIndex`、`htmlRules`、`complexRules`

`_KSArenderStart()` 内部构建四类索引，避免每次 DOM 变化都遍历全部组件和全文档：

- `tagIndex`：以选择器首个标签名（如 `INPUT`、`KS-CARD`）归类。逗号分隔的每一段都能提取标签时，分别建立索引。
- `attrIndex`：按 `attr.<name>` 中的属性名归类，供属性突变直接分派。
- `htmlRules`：声明了 `html` 监听的规则。
- `complexRules`：无法从选择器开头提取标签名的规则，例如 `.ks-slide`、`[title]`、`table.ks-table[fixed-height]` 中不能简单取首标签的形式。

单次 `$.render()` 在引擎启动后会立即调用 `rebuildRenderIndex`；引擎启动前不构建索引，由随后的首次 `buildIndex()` 统一读取注册表。选择器会先通过 `querySelector` 校验，无效选择器输出 `[KSAUI] 选择器无效` 并忽略。

### 3.3 首次渲染与幂等

- `renderRoot(root)` 只检查根元素自身及其后代中匹配 `combinedSelector` 的元素。
- `renderElement(ele)` 只查该元素标签对应的规则与 `complexRules`，再用 `ele.matches(rule.selector)` 精确确认。
- 每条规则有独立的 `WeakSet rendered`。同一元素对同一规则只执行一次首次 `callback.call(ele, ele)`；不同选择器规则互不影响。
- 当前幂等标记不再是旧的 `ele._KSAUIRENDER_[selector]`，排查时应查看规则对象中的 `rendered`。

### 3.4 `MutationObserver` 与微任务合并

观察目标是 `document.documentElement`，配置为 `childList: true`、`subtree: true`；存在属性监听规则时还启用 `attributes: true`，并把 `attributeFilter` 设置为 `attrIndex` 中实际出现的属性名。没有属性规则时不观察 attributes。

回调分派：

- **attributes**：`dispatchAttr(ele, name)` 只查该属性对应的规则。元素已渲染时调用 `callback(ele, true, 'attr.<name>')`，未渲染时执行首次渲染。
- **childList，新增节点较少**：把每个新增元素加入 `pending`。
- **childList，新增节点较多**：把 `record.target` 加入 `pending`，批量插入后只对父级及其后代做一次合并扫描，而不是逐节点重复全选择器查询。
- **新增或删除子节点**：把 `record.target` 加入 `htmlPending`。

`pending` 与 `htmlPending` 分别用 `Set` 对原始观察目标去重，并通过 `queueMicrotask`（不支持时回退到 `Promise.resolve().then`）合并到同一轮 `flush`：

1. 处理待渲染根节点：先用 `$.isIndom` 排除已从文档移除的根，再执行 `renderRoot`；规则级 `WeakSet` 负责避免同一元素对同一规则重复执行首次渲染。
2. 处理 `htmlPending`：对每个目标用 `closest(rule.selector)` 找最近祖先，只通知**已经渲染**且仍在文档中的匹配组件，回调第三参为 `'html'`。已通知记录按“规则对象 → 祖先元素集合”保存，按 `rule + ele` 去重；同一祖先命中多条 `html` 规则时，每条规则都能各收到一次通知，不会互相吞掉。
3. 若处理期间又产生待办，继续调度下一轮。

因此，动态 `append`、`innerHTML`、批量插入和属性修改都能进入同一套规则；但“子节点变化”不是对所有祖先广播，也不是重新扫描全文档。

### 3.5 `ks-selector` 回退

`ksa.js` 的 `selectorAll()` 在常规 `querySelectorAll` 无结果、且选择器不含 `[` 时，再查询：

```js
[ks-selector="<原选择器>"]
```

所以 `$('#userList')` 还可命中 `<div ks-selector="#userList">`。该回退属于 KSA 的 `$()` / `find()` 选择器层，不等于原生 `querySelectorAll` 或渲染引擎的 `ele.matches()` 也支持任意 `ks-selector` 语法。以 `>` 开头的查询会先转成 `:scope > ...`，并把 `:selected` 归一成 `:checked`。

---

## 4. 状态同步：KSA 事件与 MutationObserver 是两条链路

### 4.1 `attr`、`prop`、`val` 与 `KSADOMchange`

KSA 的写入方法会在值变化后主动触发内部事件：

- `K.attr(key, value)`：读取、对象批量写入、空格分隔多属性写入；`null` 或 `''` 删除属性。`undefined` 表示未提供写入值，不表示删除。
- `K.prop(key, value)`：写原生 property；传 `''` 或 `null` 走删除/清空语义，变化时触发 `attr.<key>`。
- `K.checked()` / `selected()` / `disabled()` / `active()`：同步原生状态与属性，并触发 `attr.<key>`。
- `K.data()`：读写 `data-*`；对象等复杂值可保存在元素内部数据区，变更触发 `data.<key>`。
- `K.val(value)`：读写 input/select/textarea；写入后触发的是 `val` 动作，而不是 `attr.val`。
- `K.html()` / `K.text()`：触发 `html` 动作；`append`、`prepend`、`before`、`after`、`remove` 等也会触发相应内部动作或父级 `html`。其中 `remove` 保持原有移除和内部事件触发顺序，随后只清理根及后代的 KSA 事件监听、`bindEventData` 和 `KSADOMchangeEvent`，不清理 data、不删除 objectID；`empty` 只清理被移除后代的这三类事件登记，保留父节点自身事件和一次 `html` 通知。

`K.DOMchange(action, callback)` 订阅的是元素上的 `KSADOMchange`，动作名不区分大小写；回调参数为 `(newValue, oldValue)`。

### 4.2 直接 `setAttribute()` 的边界

直接调用原生 `element.setAttribute('total', '2')` **不会**由 KSA 自动合成 `KSADOMchange`，所以 `K.DOMchange('attr.total', ...)` 不会仅因此执行。

但它是真实的 DOM attributes 突变，能被渲染引擎的 `MutationObserver` 捕获：只要某条规则注册了 `attr.total` 且元素匹配该选择器，就会进入组件的 `attr.*` 更新回调。删除属性同理。

因此：

- 要触发 KSA 的业务订阅，使用 `$el.attr()`、`.prop()`、`.val()` 等方法，或自行触发 `KSADOMchange`。
- 只直接 `setAttribute()` 时，依赖 observer 的声明式组件仍可能刷新；依赖 `K.DOMchange` 的代码不一定收到通知。
- 原生 `value` property 的修改与 HTML `value` attribute 的修改也不是同一件事，表单组件通常同时处理 `val`、`change` 和 `attr.value`。

---

## 5. `$.tpl` 与 Vue 2 边界

`$.tpl(Config)` 位于 `ksa.js`，是面向 Vue 2 的模板适配层，不是 Vue 3 适配器。目录中的 `vue_2.7.14.js` 与 `vue.2.6.12.js` 可用于此能力；另有 Vue 3 ESM 文件，但 `new Vue`、`Vue.set/delete` 和 `Vue.config.ignoredElements` 这套实现不能直接当作 Vue 3 用法。

首次调用 `$.tpl` 时：

- 设置 `Vue.config.ignoredElements`，避免常见 `ks-*` 标签被当作未知组件警告。
- 注册全局指令 `v-ks-select`，在 `componentUpdated` 且绑定值变化时触发 `input`、`change` 和 `KSADOMchange('attr.val', ...)`。

`formatHTML()` 的主要转换：

| KSA 模板语法 | Vue 2 模板 |
| --- | --- |
| `{{if 条件}} ... {{/if}}` | `<template v-if>` |
| `{{elseif 条件}}` / `{{else}}` | `v-else-if` / `v-else` |
| `{{loop list value}}` | `v-for="value in list"` |
| `{{loop list key value}}` | `v-for="(value, key) in list"` |

带 `v-model` 的 `<select>` 会自动补 `v-ks-select`。实例挂载后的 `$nextTick` 中，渲染出的节点被移到原占位位置，再移除 Vue 占位元素。`Config.data`、`Config.methods`、`init`、`render` 按适配器约定透传或回调；`$.tplSet` / `$.tplDelete` 分别代理 `Vue.set` / `Vue.delete`。

依赖关系应明确：

- `ks-card`、`ks-form`、`ks-page` 等声明式组件本身不依赖 Vue。
- `$.tpl`、`$.table`、`$.Viewer` 需要先加载 Vue 2。
- 在 Vue 模板中使用原生 select 时，仍需注意 KSAUI 的自定义 select 同步指令。

---

## 6. 弹层、缓存与滚动状态

`$.layer` 是 `$.Dialog`、`$.toast`、`$.openWindow`、日期面板、下拉菜单等的共同基础。`LayerObject` 保存已创建实例，`$.ZINDEX` 每创建一个非缓存 layer 增加 10，遮罩使用该 ID 减 5 的层级。

与后续文档容易混淆的生命周期约定：

- `cache` 是复用键。相同键再次调用时复用已有 DOM 与实例，不重新创建 DOM、不重新执行 `init`，也不因缓存命中而再次请求 `ajaxUrl`。
- 缓存 layer 再次打开时，显示、位置、尺寸以及 `show` / `close` 等生命周期以最近一次调用传入的配置为准。
- `width` 与 `maxHeight` 接受数字或百分比字符串；数字按像素处理，百分比分别相对容器宽度和扣除标题、底栏后的可用高度换算。
- 多层同时存在时，`body` / 挂载容器的 `ks-body-layer-overflow` 状态由**仍可见且 `bodyOver` 不为 false 的 layer** 共同决定；关闭或隐藏其中一层后会重新检查，不能提前解除其他层仍需要的滚动锁定。
- 通过实例 `close()`、右上角、遮罩、ESC 或自动关闭进入 `R.close()` 时，不会把 `option.close` 作为 `layerHide` 的额外回调重复传入。关闭中的 layer 再次进入 `$.layerHide` 会直接返回；若关闭动画期间被重新 `show`，旧的延迟收尾会因显示版本变化而中止。未被打断时，直接调用 `$.layerHide(id, fun)` 传入的显式 `fun` 在动画结束后执行一次，它与 `option.close` 是两个独立回调；不要把同一个函数同时放在两处。
- 底部按钮中 key 为 `cancel` 时会标记取消，`option.close` 的取消路径按现有实现跳过；`option.hide` 仍属于隐藏/移除后的通知。

完整参数见 [03-ksaui-components.md](./03-ksaui-components.md#2-弹层体系)。

---

## 7. 样式体系

- `module/ksaui.less` 是样式源文件，`module/ksaui.css` 是页面直接引入的编译产物。
- `:root` 中的 CSS 自定义属性定义背景、文字、边框、表单、卡片、主题色和过渡；业务页面可在自己的 `:root` 或更具体选择器中覆盖。
- Less 的 `@ColorList` 生成 primary、success、warning、danger、blue 等颜色族，并派生 `ks-text-*`、`ks-bg-*`、`ks-border-*` 等工具类。
- `module/icon.css` 与 `module/remixicon/` 提供 Remix Icon 资源；`[icon]` 渲染规则把 `icon="name"` 转成对应的 `ri-name` 类。
- `module/admin.css` 服务于后台 iframe 布局；`example/static/page.css` 只服务示例页，不是核心组件样式。

---

## 8. 设备状态与设计取舍

`ksaui.js` 初始化 `$.device`（`PC` / `MOBILE`）、`$.isMobile`、`$.isWechat`、`$.IE`、`$.W`、`$.H` 和鼠标坐标；窗口 resize 时更新宽高。`$.resize(fn, ime)` 提供窗口变化回调，`ime` 控制立即执行、DOM 就绪后执行或两者。

| 设计 | 现状与取舍 |
| --- | --- |
| `ks-*` 自定义标签 + 原生控件增强 | 不依赖 Web Components，直接操作真实 DOM；Vue 2 只需忽略已声明标签 |
| 每规则 WeakSet | 避免在元素上堆积旧渲染标记；规则与元素的生命周期由 WeakSet 管理 |
| 索引化 observer + 微任务合并 | 减少全选择器扫描与重复回调，适配批量插入 |
| 同步加载扩展 JS | 保持零构建和确定的脚本顺序，但会阻塞并受 XHR 限制 |
| Vue 2 仅用于数据驱动模板 | 普通组件可独立运行；`$.table`、`$.Viewer` 等显式依赖 Vue 2 |
| `$.API` 识别 `result` | 它是 KSAUI 的通信适配约定，不等于所有后端接口都采用统一业务 envelope；详见 [04-utilities.md](./04-utilities.md#3-后端通信-api-与其数据格式) |
