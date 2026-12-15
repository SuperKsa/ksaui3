# 02 · 底层驱动 `ksa.js`（KSA / `$`）

`ksa.js` 对外建立全局 `KSA` 与 `$`，提供 jQuery 风格的链式 DOM、事件、表单、AJAX、模板桥接和常用工具。`ksa.module.js` 仅为 ES Module 导入桥接，核心实现仍在 `ksa.js`。

> 阅读约定：`K` 是 `K_S_A.prototype` / `$.prototype`，`K.xxx` 是链式实例方法，`$.xxx` 是静态工具。下文用函数名和功能主题定位，不标注易过期的源码行号。

---

## 1. `$()`、集合与创建节点

### 1.1 工厂函数

`$(selector)` 返回类数组集合：数字下标 + `length`，可用 `[0]` 取原生节点。

| 入参 | 行为 |
| --- | --- |
| 字符串选择器 | 经 `selectorStr()` 归一化后调用 `selectorAll()`；无结果时可回退 `[ks-selector="..."]` |
| 以 `<` 开头且长度至少 3 的字符串 | 由 `createDom()` 创建真实 DOM，支持脚本节点的顺序处理 |
| DOM、NodeList、window、document | 包装为集合 |
| 函数 | 转到 `$(document).ready(fn)` |

`selectorAll()` 还把 `:selected` 转成 `:checked`，并支持以 `>` 开头的作用域查询。`ks-selector` 回退只在普通查询无结果且选择器不含 `[` 时发生。

### 1.2 创建、导入与模块资源

| API | 说明 |
| --- | --- |
| `$.dom(code)` | HTML 字符串转单个节点或节点数组 |
| `$.getScript(url, cb)` | 动态插入脚本 |
| `$.getCSS(url, cb)` | 动态插入样式表 |
| `$.require(srcs, refresh)` | 从 `ksa.js` 所在目录的 `module/` 同步加载脚本或加载 CSS，详见第 13 节 |

---

## 2. 就绪、事件监听与窗口变化

| API | 说明 |
| --- | --- |
| `$(document).ready(fn)` / `K.ready(fn)` | document/window 回调进入统一就绪队列，由 DOMContentLoaded 触发执行；其他元素注册自身 DOMContentLoaded 事件 |
| `K.DOMchange(action, cb)` | 订阅元素的 `KSADOMchange`，如 `attr.value`、`val`、`html`、`data.id`；回调为 `(newVal, oldVal)` |
| `$.resize(fn, ime)`（`ksaui.js`） | 窗口尺寸变化回调；`ime=1` 立即、`2` DOM 后、`3` 两者 |

`DOMchange` 只响应 KSA 主动触发的内部事件。原生 `setAttribute()` 可被 `ksaui.js` 的 MutationObserver 捕获，但不会自动变成 `KSADOMchange`，两者差异见 [01-architecture.md](./01-architecture.md#4-状态同步ksa-事件与-mutationobserver-是两条链路)。

---

## 3. 属性、状态与数据

| API | 说明 |
| --- | --- |
| `K.attr(key, value)` | 读取、对象批量写入或删除属性；`key` 可空格分隔多个；`null`/`''` 删除，`undefined` 不代表删除 |
| `K.removeAttr(key)` | 删除属性；存在旧值时触发相应 `attr.<key>` 内部事件 |
| `K.prop(key, value)` | 原生 property 读写；写入变化时触发 `KSADOMchange('attr.<key>')`，`''` 按清空/删除语义处理 |
| `K.data(key, value)` | 读写 `data-*`；对象等可存内部数据区，并触发 `data.<key>` |
| `K.removeData(key)` | 删除数据及对应 DOM 状态 |
| `K.checked(v)` / `selected(v)` / `disabled(v)` / `active(v)` | 布尔状态代理，同步 property/attribute 并广播 |
| `$.attrs(ele)` | 读取全部属性；布尔属性按类型转换，`checked`/`selected` 读取当前 property |

```js
$('#box').attr('title', '提示').addClass('on');
$('#box').data({id: 1, name: '张三'});
$('input[name=agree]').checked(true);
```

---

## 4. 内容、值与表单

| API | 说明 |
| --- | --- |
| `K.val(value)` | 读取/写入 input、select、textarea；checkbox/radio/select multiple 支持数组；写入触发 `val`；`value` 可为逐元素计算的函数 |
| `K.text(value)` | 读写 `textContent`，变化时触发 `html` 动作 |
| `K.html(value)` | 清空并插入内容，触发 `html` |
| `K.outerHtml()` | 读取各元素 `outerHTML` 并拼接 |
| `K.contents()` | 包含文本节点在内的直接子节点集合 |
| `K.empty()` | 清空全部后代；清空前只清理这些被移除后代的 KSA 事件监听、`bindEventData` 登记和 `KSADOMchangeEvent`，不清理 data、不删除 objectID。保留父节点自身事件，只触发一次父级 `html` 通知 |
| `K.formData(isFormData)` | `isFormData` 作为公开兼容参数保留但不参与分支；当前统一返回原生 `FormData`，支持文件、多选和 `name[]` 等字段。`serialize()` 会逐项序列化该结果，table 搜索会展开为普通请求参数 |
| `K.serialize()` | 将表单对象转为 URL 查询字符串 |

`val()` 对 checkbox 根据数组决定选中状态，对 select 支持单选/多选及选项同步。传入函数时，每个表单元素分别执行 `value.call(ele, index, oldValue)`，多选 select 的 `oldValue` 是全部选中值组成的数组；本次计算结果只用于当前元素，不会污染后续元素。读取时只取第一个元素；元素 disabled 或不存在时可能返回 `undefined`。

---

## 5. DOM 插入、删除与克隆

| API | 说明 |
| --- | --- |
| `K.after(html)` / `before(html)` | 在元素后/前插入 |
| `K.append(html)` / `prepend(html)` | 追加/前置子节点 |
| `K.wrap(html)` / `wrapAll(html)` / `wrapInner(html)` | 单层包裹、集合统一包裹、内部包裹；函数参数的 `this` 为当前原生节点，`wrap/wrapInner` 接收各自索引，`wrapAll` 只处理首节点、索引为 0 |
| `K.remove()` | 保持原有 DOM 移除和内部事件触发顺序；随后只清理根及全部后代的 KSA 事件监听、`bindEventData` 登记和 `KSADOMchangeEvent`，不清理 data、不删除 objectID |
| `K.clone(withs, deepWith)` | 克隆节点；`withs` 控制是否克隆后代，`deepWith` 控制是否复制 KSA 事件，并重置对象 ID |

参数接受 HTML 字符串、原生 DOM 或 `$` 集合。插入操作会产生真实 childList 突变，因此 `ksaui.js` 的 observer 也会处理新节点。

---

## 6. 尺寸、位置、滚动与样式

| API | 说明 |
| --- | --- |
| `K.width(val, isMargin)` / `height(val, isMargin)` | 读取或设置宽高；可选计入内边距/外边距 |
| `K.innerWidth()` / `innerHeight()` | 内部尺寸便捷方法 |
| `K.outerWidth()` / `outerHeight()` | 传入外边距参数的尺寸便捷方法 |
| `K.offset()` | 页面坐标 `{left, top}` |
| `K.show()` / `hide()` | 显示或隐藏，并触发 `show` / `hide` 内部事件 |
| `K.css(key, value)` | 读写样式；多数数值属性自动补 `px`，支持对象或多键读取 |
| `K.scrollTop(val, ms)` / `scrollLeft(val, ms)` | 读写滚动位置，可使用数值动画 |
| `K.reachBottom(cb, n)` | 距底部达到阈值时触发回调，用于无限加载 |

---

## 7. 遍历与集合

| API | 说明 |
| --- | --- |
| `K.each(cb)` | 遍历，回调为 `(index, ele)`，`this` 指向当前原生元素 |
| `K.map(cb)` | 映射并返回新的 `$` 集合；静态 `$.map` 的返回形式另见实现 |
| `K.push(ele)` / `slice()` | 追加集合项 / 切片 |
| `K.eq(n)` / `first()` / `last()` | 按索引或首尾取集合 |
| `K.index()` | 当前元素在兄弟节点中的索引 |
| `K.is(sel)` | 是否匹配选择器 |
| `K.find(sel)` / `filter(sel)` | 后代查询 / 过滤当前集合 |
| `K.children(sel)` / `childAll()` | 直接子元素 / 全部后代元素 |
| `K.siblings(sel)` / `parent()` / `parents()` | 兄弟、父级、祖先 |
| `K.prev()` / `prevAll()` / `next()` / `nextAll()` | 相邻及前后兄弟 |

---

## 8. 事件系统

### 8.1 绑定与触发

| API | 说明 |
| --- | --- |
| `K.on(event, selector, callback)` | 支持空格分隔多事件、选择器委托和 `click.ns` 形式命名空间 |
| `K.off(event, callback)` | 按完整事件名（含命名空间）查找并删除 `on` 登记，可正常解绑 `click.ns`；移除原生监听时使用去掉命名空间后的事件名 |
| `K.one(event, callback)` | 每个事件名首次触发后解绑本次包装监听；支持空格分隔多事件和命名空间 |
| `K.trigger(event, args)` | 触发事件，附加参数传到回调；KSA 内部参数也通过事件对象传递 |
| `K.hover(a, b)` | mouseenter/mouseleave 组合 |
| `K.touch(start, move, end, path)` | 触摸/鼠标手势，回调参数包含 `action`、移动距离和方向信息 |
| `K.touchlong(fn, moveFn, endFn)` | 长按手势 |
| `K.submit(cb)` | 绑定或触发 submit |
| `K.focus(fn)` | 传函数时绑定 focus，否则聚焦第一个元素 |
| `K.addEvent()` / `removeEvent()` | 原生事件绑定/解绑封装 |

`input blur focusin focusout resize scroll click dblclick mousedown mouseup mousemove mouseover mouseout mouseenter mouseleave change keydown keypress keyup contextmenu touchstart touchmove touchend` 会批量生成快捷方法：传函数为绑定，不传为触发。

### 8.2 事件对象与委托

- 事件对象提供 `stop()` 与 `isStop`；回调返回 `false` 会阻止默认行为和冒泡。
- KSA 补全 `e.path`，委托时沿事件路径匹配选择器，而不是依赖原生 selector 委托。
- 对 `<ks-btn disabled>` 的点击有额外拦截。

### 8.3 内部事件

| 事件/动作 | 来源与用途 |
| --- | --- |
| `KSADOMchange` | `attr/prop/data/val/html` 等 KSA 写入；由 `K.DOMchange` 按动作分发 |
| `ksachange` | select 值变化后的内部同步 |
| `changeALL` | 全选逻辑使用，见 `ks-checkbox-all` |

这些事件与浏览器原生 `MutationObserver` 是两套通知机制，不能互相假定等价。

---

## 9. AJAX、JSON 与 URL

### 9.1 `$.ajax(option)`

`$.ajax` 基于 `XMLHttpRequest`，主要字段：

| 字段 | 说明 |
| --- | --- |
| `type` | `GET`（默认）、`POST`、`JSON`；`JSON` 会设置 `Content-Type: application/json`、序列化对象并以 POST 发送 |
| `url` | 请求地址；GET 的 `data` 通过 `$.urlAdd()` 合并到 query |
| `data` | 普通对象、表单元素或 `FormData`；普通 POST 对象由 `$.toFormData()` 转成 `FormData`，浅层嵌套写成 `key[sub]` |
| `dataType` | 默认 `html`；`json` 在 2xx 后 `JSON.parse`，解析失败得到 `null`；`xml` 使用 `responseXML` |
| `async` | 默认 `true`；`false` 为同步请求 |
| `header` | 自定义请求头对象（注意不是 jQuery 的 `headers`） |
| `timeout` | 异步且大于 0 时生效；超时 abort，并以 `'timeout'` 状态调用 error |
| `withCredentials` | 是否携带跨域凭证，默认 false |
| `beforeSend` | 可拿到 XHR；返回 false 可中止发送 |
| `progress` / `downloadProgress` | 上传/下载进度，回调为 0–100 的整数百分比 |
| `success(data)` | 仅 HTTP 2xx 进入；this 为 XHR |
| `error(data, status, statusText)` | 非 2xx、网络错误或超时；超时的 `status` 为字符串 `'timeout'`，HTTP 错误通常为数字状态码，解析错误本身不会进入 error |
| `complete(data, status, statusText)` | 成功、HTTP 失败、超时等结束路径调用 |

`$.ajax` 返回 XHR，可在外部 `abort()`。`$.ajaxPost()` 是常用 POST 参数封装；`ksaui.js` 的 `$.API` / `$.APIJSON` 又在其上增加业务 envelope、toast 和回调约定，详见 [04-utilities.md](./04-utilities.md#3-后端通信-api-与其数据格式)。

### 9.2 URL 工具

| API | 说明 |
| --- | --- |
| `$.url(url, param)` | 解析为 `{url, origin, https, host, port, pathname, search, paths, get, hash}`；`https` 为布尔值，仅显式 `https` scheme 为 true；传 `param` 时合并 query 并重建 URL |
| `$.urlAdd(url, query)` | 追加或覆盖 query 参数；标准绝对 URL、协议相对 URL 保留各自 authority，相对路径、纯 query/hash 合并后仍保持相对形式；`$.API` 用它附加 `ajax=1`，`formSubmit` 用它附加 `formsubmit=true` |
| `$.urlGetObject(str)` | query 字符串转对象，仅对值执行 `decodeURIComponent`，键不解码；第一个 `=` 后的全部内容保留，无 `=` 或等号后为空的项忽略，重复键后者覆盖 |
| `$.urlGetString(obj, isEncode)` | 对象转 query；跳过 `null`/`undefined` 值，`isEncode` 为真时编码 |

`$.url()` 只把 `scheme://host` 与 `//host` 识别为带 authority 的地址并解析 host/port；`localhost:3000`、`api/path`、纯 query 等都按普通 path/query 处理，不识别裸 `host:port`。标准绝对 URL 和协议相对 URL 均可解析 host/port；相对 URL 合并 query 后仍保持相对形式。

---

## 10. `$.tpl` 模板桥接

`$.tpl(Config)` 将 `{{if}}`、`{{elseif}}`、`{{else}}`、`{{loop}}` 转成 Vue 2 模板，并在挂载后把生成节点移回原位置。

```js
$.tpl({
    el: '#app',                  // 或提供 tpl: '<div>...</div>'
    data: {list: []},
    methods: { /* ... */ },
    init(config, originalEl) {},
    render(originalEl) {}
});
```

| KSA 语法 | Vue 2 输出 |
| --- | --- |
| `{{if 条件}} ... {{/if}}` | `<template v-if>` |
| `{{elseif 条件}}` / `{{else}}` | `v-else-if` / `v-else` |
| `{{loop list value}}` | `v-for="value in list"` |
| `{{loop list key value}}` | `v-for="(value, key) in list"` |

`$.tplSet(obj, key, val)` 与 `$.tplDelete(obj, key)` 分别代理 `Vue.set`、`Vue.delete`。该模块使用 `new Vue` 和 `Vue.config.ignoredElements`，只适用于 Vue 2；需要 Vue 2 的组件包括 `$.table` 和 `$.Viewer`。

---

## 11. 类型、对象、数组与字符串

### 11.1 判断函数

常用：`$.isWindow`、`$.isDocument`、`$.isArray`、`$.isArrayLike`、`$.isLoop`、`$.isNumber`、`$.isBool`、`$.isString`、`$.isFunction`、`$.isObject`、`$.isObjectPlain`、`$.isDate`、`$.isFormData`、`$.isDomAll`、`$.isIndom`、`$.isEmpty`、`$.isNull`、`$.isset`、`$.isTrue`、`$.isFalse`。

特别注意：

- **`$.isset(value)` 只排除 `undefined`**；`null`、`false`、`0` 和 `''` 都算“已设置”。
- `$.isNull(value)` 才专门判断 `value === null`。在 `attr` / `prop` 的写入语义中，`null`（以及 `attr` 的 `''`）可表示删除或清空，不能用 `isset` 把它误判为“未传值”。
- `$.isset(key, str)` 的第二参是子串排除判断：提供 `str` 时返回 `key.indexOf(str) === -1`，不是第二个待检测值。
- `$.isEmpty()` 对对象检查是否无键；其他值主要把 `''` 和 `undefined` 视为空，`null` 应使用 `$.isNull()`。

### 11.2 循环、字段提取与集合转换

| API | 说明 |
| --- | --- |
| `$.loop(dt, fn, actions)` | 遍历数组、类数组、数字或对象；回调返回 `true` 中止并返回当前值；`actions='first'/'last'` 会在首个/末个目标项直接返回该项，而不是仅限制回调次数 |
| `$.inArray(val, arr, rkey)` | 宽松比较查找；命中返回 true 或首个键名，未命中 false；`val` 也可为候选数组 |
| `$.count(dt)` | 对象键数或数组长度等计数 |
| `$.arrayMerge(target, ...sources)` | 浅合并，后续对象键覆盖前面的键；`$.extend` 是其别名 |
| `$.toArray(dt)` | 转数组 |
| `$.explode(sep, str, notemp)` / `$.implode(sep, arr)` | 分割（可去空项）/ 拼接 |
| `$.unset(obj, keys)` | 按空格分隔键名原地删除；数组使用 `splice`，返回原对象 |
| `$.loopFieldValue(data, keys)` | 按字段提取并去重，见下方契约 |
| `$.ArrayFieldValue(data, key, valueKey)` | 列表或对象值 → `{[value[key]]: value[valueKey]}`，只收集 truthy 的键和值 |

`$.loopFieldValue` 的当前契约（`keys` 数组分支按修正后的实现）：

- `keys` 是**数组**：返回**按 key 顺序排列的映射对象数组**，即 `[mapForKey1, mapForKey2, ...]`，可直接 `const [uids, ids] = $.loopFieldValue(list, ['uid', 'id'])`。每个 map 的形式为 `{字段值: 字段值}`，仅收集 truthy 字段值并去重。
- `keys` 是**字符串**：返回单个映射对象 `{字段值: 字段值}`，不是数组。
- `data` 可为数组或普通对象；普通对象遍历 `Object.values(data)`。

```js
const rows = [{uid: 7, goodsID: 9}, {uid: 8}];

$.loopFieldValue(rows, ['uid', 'goodsID']);
// [{7: 7, 8: 8}, {9: 9}]

$.loopFieldValue(rows, 'uid');
// {7: 7, 8: 8}
```

### 11.3 字符串、数字、ID 与定时

| API | 说明 |
| --- | --- |
| `$.trim(str, char)` | 去首尾空白或指定字符 |
| `$.intval(v)` / `$.floatval(v)` | 转整数/浮点；无法转换时为 0，对象/数组会递归处理 |
| `$.strpos(str, val, len)` | 子串判断；`val` 可为数组，`len` 大于 0 时先跳过前缀 |
| `$.strlen(v)` | 字符串长度 |
| `$.round(n, decimal)` | 四舍五入到指定小数位 |
| `$.copy(text, showTip)` | 复制到剪贴板，可选成功提示 |
| `$.autoID(key)` | 按 key 自增 ID |
| `$.objectID(obj, newID)` | 为 DOM、对象或函数分配/读取唯一 ID |
| `$.setTimeout(key, fn, time)` | 同一 key 的定时器先清后设，避免重复任务 |
| `$.AnimationFrame(numbers, times, cb)` | 基于 rAF 的数值动画；`numbers` 为数组时每帧向回调传入逐项计算的数值数组，为数字时传入单个数值；超过时长的结束帧也会按目标值回调一次，随后停止并清理登记，回调返回 `false` 可提前终止 |
| `$.callStrEvent(code, param)` | 执行全局函数名或函数字符串，支持参数 |
| `$.getIncludeFunc(args)` | 从函数 `arguments.callee` 解析形参名与实参（严格模式/现代引擎下有局限） |

---

## 12. 扩展机制：`$.plugin`

`$.plugin = $.prototype`，等价于 jQuery 的 `$.fn`：

```js
$.plugin.myPlugin = function (opt) {
    return this.each(function () { /* ... */ });
};
$('.box').myPlugin({a: 1});
```

`ksaui.js` 的 `formSubmit`、`listSelect`、`showSelect`、`showMenu`、`area`、`slide`、`announcement` 都以这种方式扩展。

---

## 13. 模块加载 `$.require`

```js
$.require('icon.css ksaui.css');
$.require(); // 无参数：读取当前 ksa.js 的 module 属性
```

路径固定以 `$.requireDir`（`ksa.js` 所在目录）为基准，并加 `module/` 前缀；`.css` 用 link，其他资源通过同步 AJAX 拉取并内联执行。**JS 名称应显式写 `.js`**：当前 `lastIndexOf('.')` + `substr` 的扩展名判断不会给无点名称可靠补 `.js`，例如 `table` 会请求 `module/table`。`refresh` 为真时追加时间戳。

`ksa.module.js` 不改变这一目录规则；在打包器中导入桥接层时，仍应显式引入组件脚本和样式，或根据部署路径调用 `$.require`。

---

## 14. 与 jQuery 的主要差异

| 项目 | KSA | jQuery |
| --- | --- | --- |
| 原型扩展 | `$.plugin` | `$.fn` |
| 选择器 | `querySelectorAll` + 特定条件下的 `[ks-selector]` 回退 | Sizzle/引擎选择器 |
| 事件委托 | 遍历事件路径与匹配集合 | 原生委托机制 |
| KSA 写入 | 可主动触发 `KSADOMchange` | 无对应内部事件 |
| POST 数据 | 普通对象默认转 `FormData` | 默认 urlencoded（依版本/配置） |
| 模板 | 内置 Vue 2 语法适配 | 无 |
| 模块加载 | `$.require` / `module` 属性 | 无 |

KSA 不是完整 jQuery 兼容层：没有 `$.Deferred`、`$.when` 等 Promise 工具，动画和部分遍历/表单行为也以本仓库实现为准。迁移时应按实际函数验证，而不能仅凭同名方法假定所有参数和返回值一致。
