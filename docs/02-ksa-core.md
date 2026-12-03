# 02 · 底层驱动 `ksa.js`（KSA / `$`）

`ksa.js` 是 KSAUI 的底层库，对外暴露全局 `window.KSA` 与 `window.$`（`ksa.js:3302`）。它实现了 jQuery 风格的链式 DOM 操作，并补充了 KSAUI 组件所需的能力：属性变更事件、表单数据收集、`ks-selector` 回退选择器、模板渲染、模块自加载。

> 阅读约定：`K` 是原型对象（`K_S_A.prototype = $.prototype = K = {}`，`ksa.js:297`）；`K.xxx` 即链式方法，`$.xxx` 即静态工具函数。

---

## 1. 工厂函数与集合对象

### 1.1 `$(selector)`

`ksa.js:253-295`：

```js
function $(selector) {
    var dt = new K_S_A(selector);
    dt.__proto__ = K;
    return dt;
}
```

支持四种入参：

| 入参 | 行为 |
| --- | --- |
| 字符串选择器 | `document.querySelectorAll`；无结果时回退 `[ks-selector="..."]`（241-251） |
| HTML 字符串（以 `<` 开头且长度 ≥3） | `createDom()` 创建真实 DOM 节点（含 `script` 顺序加载处理，67-122） |
| DOM / NodeList / window / document | 包装为集合 |
| 函数 | 调用 `$.ready(fn)`。注意当前版本未定义静态 `$.ready`（只有 `K.ready`），因此请显式使用 `$(document).ready(fn)` |

集合对象是类数组：`length` + 数字下标，支持 `[0]` 取原生节点。

### 1.2 创建与导入

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.dom(code)` | 388 | 字符串 → 单个节点或节点数组 |
| `$.getScript(url, cb)` | 124 | 动态插入脚本 |
| `$.getCSS(url, cb)` | 133 | 动态插入样式表 |
| `$.require(srcs, refresh)` | 3308 | 批量加载 `module/` 下资源，详见第 13 节 |

---

## 2. 文档就绪与监听

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$(document).ready(fn)` / `K.ready(fn)` | 306 | DOMContentLoaded 后执行；多次注册进入队列统一触发（3279-3285） |
| `K.DOMchange(action, cb)` | 326 | 订阅元素属性/值变化（`attr.xxx`、`val`、`html` 等） |
| `$.resize(fn, ime)` | （ksaui.js:222） | 窗口尺寸变化回调；`ime`：1 立即、2 DOM 后、3 两者 |

`DOMchange` 是 KSAUI 组件“响应属性变化”的核心，详见 [01-architecture.md](./01-architecture.md#42-domchange组件级属性订阅)。

---

## 3. 属性、状态与数据

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `K.attr(key, value)` | 636 | 读写/删除 HTML 属性；`key` 支持空格分隔多个、对象批量；`value` 为 `null`/`''` 时删除；无参读取全部 |
| `K.removeAttr(key)` | 739 | 删除属性 |
| `K.prop(key, value)` | 501 | 原生 property 读写（同步 attr 语义由具体方法处理） |
| `K.data(key, value)` | 753 | 读写 `data-*`，对象值存内存（`_KSAOS_COM_ELE_DATA`），变更触发 `KSADOMchange` 的 `data.xxx` |
| `K.removeData(key)` | 867 | 删除数据 |
| `K.checked(v)` / `K.selected(v)` / `K.disabled(v)` / `K.active(v)` | 611-624 | 布尔状态代理，写入时同步属性并触发 `KSADOMchange` |
| `$.attrs(ele)` | 547 | 读取元素全部属性，布尔属性（`checked/disabled/...`）转为布尔值 |

```js
$('#box').attr('title', '提示').addClass('on');
$('#box').data({id: 1, name: '张三'});   // 对象值不会写入 DOM
$('input[name=agree]').checked(true);
```

---

## 4. 内容、值与表单

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `K.val(value)` | 893 | 读写表单值；checkbox/radio/select multiple 支持数组；写入触发 `KSADOMchange('val')` |
| `K.text(value)` | 1000 | 读写文本 |
| `K.html(value)` | 1046 | 读写 innerHTML，写入触发 `KSADOMchange('html')` |
| `K.outerHtml()` | 1061 | 读取 outerHTML |
| `K.contents()` | 1030 | 子节点集合 |
| `K.empty()` | 878 | 清空子节点 |
| `K.formData(isFormData)` | 1075 | 收集表单数据：对象或 `FormData`；支持 `name[]` 数组、文件、单选/多选 |
| `K.serialize()` | 1134 | 表单序列化为字符串 |

`val()` 的细节（893-955）：

- `checkbox` 根据 `value` 是否在传入数组中决定选中；
- `select` 单选直接赋值，多选逐项设置 `selected` 并触发 `ksachange`；
- 所有写入最终触发 `KSADOMchange` 的 `val` 动作，供组件同步 UI。

---

## 5. DOM 插入与包裹

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `K.after(html)` | 1163 | 在元素后插入 |
| `K.before(html)` | 1180 | 在元素前插入 |
| `K.append(html)` | 1195 | 追加子节点 |
| `K.prepend(html)` | 1211 | 前置子节点 |
| `K.wrap(html)` | 1224 | 用指定结构包裹当前元素 |
| `K.wrapAll(html)` | 1240 | 用同一父级包裹整个集合 |
| `K.wrapInner(html)` | 1253 | 包裹内部内容 |
| `K.remove()` | 1145 | 从文档移除 |
| `K.clone(withs, deepWith)` | 365 | 克隆节点，可选克隆事件 |

参数支持 HTML 字符串、DOM、`$` 集合；内部复用 `createDom`。

---

## 6. 尺寸、位置与样式

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `K.width(val, isMargin)` | 1302 | 读取（含内边距/外边距可选）或设置宽度 |
| `K.height(val, isMargin)` | 1270 | 同上 |
| `K.innerWidth()` / `K.innerHeight()` | 3287/3290 | 含内边距 |
| `K.outerWidth()` / `K.outerHeight()` | 3293/3296 | 含边框/外边距 |
| `K.offset()` | 1331 | 页面坐标 `{left, top}` |
| `K.show()` / `K.hide()` | 1356/1372 | 显示/隐藏 |
| `K.css(key, value)` | 1567 | 读写样式；数字自动补 `px`（部分属性除外） |
| `K.scrollTop(val, ms)` | 1462 | 读写滚动位置，支持动画 |
| `K.scrollLeft(val, ms)` | 1530 | 同上 |
| `K.reachBottom(cb, n)` | 1498 | 滚动触底回调（无限加载） |

---

## 7. 遍历与集合操作

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `K.each(cb)` | 1675 | 遍历，`cb.call(ele, index, ele)` |
| `K.map(cb)` / `$.map` | 1688 | 映射为新集合 |
| `K.push(ele)` | 1725 | 向集合追加 |
| `K.eq(n)` / `first()` / `last()` | 1755/1790/1799 | 按索引/首尾取 |
| `K.index()` | 1772 | 当前元素在兄弟中的索引 |
| `K.is(sel)` | 1810 | 匹配判断 |
| `K.find(sel)` | 1827 | 后代查询 |
| `K.filter(sel)` | 1843 | 过滤当前集合 |
| `K.children(sel)` | 1857 | 直接子元素 |
| `K.childAll()` | 1875 | 所有子元素 |
| `K.siblings(sel)` / `parent()` / `parents()` | 1893/1915/1935 | 兄弟/父级/祖先 |
| `K.prev()` / `prevAll()` / `next()` / `nextAll()` | 1951-2003 | 相邻/全部前后兄弟 |
| `K.slice()` | 1713 | 集合切片 |

---

## 8. 事件系统

### 8.1 核心方法

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `K.on(event, selector, callback)` | 2028 | 绑定事件，支持空格分隔多事件、`selector` 委托、命名空间（`click.ksa`） |
| `K.off(event, callback)` | 2112 | 解绑 |
| `K.trigger(event, args)` | 2383 | 触发事件；`args` 传到回调 |
| `K.hover(a, b)` | 2152 | mouseenter/mouseleave |
| `K.touch(start, move, end, path)` | 2238 | 触摸手势；回调第二参为 `{action, moveX, moveY, ...}` |
| `K.touchlong(fn, moveFn, endFn)` | 2183 | 长按 |
| `K.submit(cb)` | 2399 | 表单提交拦截 |
| `K.focus(fn)` | 3183 | 聚焦 |
| `K.addEvent/removeEvent` | 2352/2373 | 原生事件绑定封装 |

### 8.2 快捷事件

`ksa.js:3273-3277` 动态生成下列快捷方法：

```js
$.loop('input blur focusin focusout resize scroll click dblclick mousedown mouseup
        mousemove mouseover mouseout mouseenter mouseleave change keydown keypress keyup
        contextmenu touchstart touchmove touchend'.split(' '), function (name) {
    K[name] = function (func, fn) {
        return arguments.length > 0 ? this.on(name, null, func, fn) : this.trigger(name);
    };
});
```

因此 `$el.click(fn)` 绑定、`$el.click()` 触发；`$el.mousedown(fn)` 等同样可用（`ui.js` 即依赖此特性）。

### 8.3 事件对象增强

- 每个事件对象被注入 `stop()` / `isStop`（`ksa.js:37-47`），回调返回 `false` 会自动 `stopPropagation + preventDefault`（2075-2083）。
- 自动补全 `e.path`（事件冒泡路径），并据此实现选择器委托：
  1. 在绑定元素上调用 `selectorAll` 找到所有匹配后代；
  2. 遍历 `e.path`，命中则执行回调（2071-2079）。
- 对 `<ks-btn disabled>` 自动拦截点击（2066）。

### 8.4 内部事件

| 事件名 | 触发时机 | 用途 |
| --- | --- | --- |
| `KSADOMchange` | `attr/prop/data/val/html` 写入 | 组件属性监听（`K.DOMchange`） |
| `ksachange` | `select` 值写入后（944） | 自定义 select 内部同步 |
| `changeALL` | 全选逻辑（ksaui.js:4173） | `ks-checkbox-all` 重新计算状态 |

---

## 9. AJAX 与 URL

### 9.1 `$.ajax(option)`

`ksa.js:2535-2655`，兼容 jQuery 常用字段：

| 字段 | 说明 |
| --- | --- |
| `type` | `GET` / `POST` / `JSON`（JSON 会自动序列化并设置 `Content-Type: application/json`，2599-2603） |
| `url` | 请求地址；GET 时参数自动拼接到 query（2597-2598） |
| `data` | 对象或 `FormData`；POST 时非 FormData 会自动转换为 FormData，对象值转 `key[sub]`（2582-2596） |
| `dataType` | `html`（默认）/ `json` / `script` / `xml` / `jsonp` |
| `async` | 默认 `true`；`false` 时同步 |
| `header` | 自定义请求头 |
| `progress` | 上传进度回调（百分比，2606-2611） |
| `success` / `error` / `complete` | 回调 |
| `timeout` | 超时毫秒，超时 abort 并触发 error（2644-2653） |

注意：

- 所有请求都会附加参数 `KAJAX=true`（2543）。
- POST 的 `FormData` 直接 `send`，文件与普通参数可同时提交。
- `dataType=jsonp` 通过动态 `<script>` + 全局回调实现（2547-2578）。
- 同步模式下若已 `readyState===4`，会再显式执行一次 success（2640-2642）。

### 9.2 URL 工具

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.url(url, param)` | 2428 | 解析为 `{url, origin, https, host, port, pathname, search, paths[], get{}, hash}`；传 `param` 会合并并重建 url |
| `$.urlAdd(url, query)` | 2478 | 在 URL 上追加/覆盖参数 |
| `$.urlGetObject(str)` | 2487 | query 字符串 → 对象（自动 decodeURIComponent） |
| `$.urlGetString(obj, isEncode)` | 2510 | 对象 → query 字符串 |

---

## 10. 模板 `$.tpl`

`ksa.js:2787-2893`，把 `{{if}}` / `{{loop}}` 语法转为 Vue 模板并挂载：

```js
$.tpl({
    el: '#app',                 // 或 tpl: '<div>...</div>'
    data: {list: []},
    methods: { /* 会挂到 Vue 实例，同时传入模板作为 this.methods */ },
    init: function (config, originalEl) {},
    render: function (originalEl) {}
});
```

语法映射：

| KSA 语法 | Vue 输出 |
| --- | --- |
| `{{if 条件}} ... {{/if}}` | `<template v-if="条件"> ... </template>` |
| `{{elseif 条件}}` | `</template><template v-else-if="条件">` |
| `{{else}}` | `</template><template v-else>` |
| `{{loop list value}}` | `<template v-for="value in list">` |
| `{{loop list key value}}` | `<template v-for="(value, key) in list">` |

附带能力：

- `Vue.config.ignoredElements` 注册常用 `ks-*` 标签列表（2790），避免控制台警告。
- 全局指令 `v-ks-select`（2792-2802）：`componentUpdated` 时把值变化转成 `input` / `change` / `KSADOMchange` 事件，使原生 `<select v-model>` 能触发 KSAUI 重新渲染。
- `$.tplSet(obj, key, val)` / `$.tplDelete(obj, key)`（2780-2786）封装 `Vue.set/delete`。

---

## 11. 工具函数

### 11.1 类型判断

`ksa.js:2895-3004`

| 方法 | 说明 |
| --- | --- |
| `$.isWindow / isDocument` | 窗口/文档 |
| `$.isArray / isArrayLike / isLoop` | 数组/类数组/可循环 |
| `$.isNumber / isBool / isString / isFunction` | 基础类型 |
| `$.isObject / isObjectPlain` | 对象/纯对象 |
| `$.isDomAll / isIndom` | DOM 集合/是否在文档中 |
| `$.isEmpty / isNull / isset` | 空值判断（`isset` 判断非 `undefined`/`null`） |
| `$.isTrue / isFalse` | 真值/假值字符串判断 |

### 11.2 数组与对象

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.loop(dt, fn, actions)` | 1629 | 通用循环：数组/类数组/数字/对象；`actions='first'/'last'` 只回调首/尾；回调返回 `true` 中止 |
| `$.map / K.map` | 1688 | 映射 |
| `$.inArray(val, arr, rkey)` | 3004 | 存在返回 true，`rkey` 为真时返回键名 |
| `$.count(dt)` | 3015 | 长度 |
| `$.arrayMerge(...)` | 3026 | 浅合并（`$.extend` 别名，3286）：后续对象键逐个覆盖到第一个对象 |
| `$.toArray(dt)` | 3042 | 转数组 |
| `$.explode(sep, str, notemp)` | 3070 | 字符串分割（可过滤空项） |
| `$.implode(sep, arr)` | 3088 | 数组拼接 |
| `$.unset(obj, keys)` | 3097 | 按空格分隔的键名原地删除（数组用 `splice`），返回原对象 |
| `$.loopFieldValue(data, keys)` | 3201 | 按字段提取键值对 |
| `$.ArrayFieldValue(data, key, valueKey)` | 3241 | 列表 → `{key值: valueKey值}` |

### 11.3 字符串与数字

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.trim(str, char)` | 3115 | 去首尾空白/指定字符 |
| `$.intval(v)` / `$.floatval(v)` | 3137/3141 | 整型/浮点转换 |
| `$.strpos(str, val, len)` | 3145 | 子串判断（`val` 可为数组） |
| `$.strlen(v)` | 3168 | 长度 |
| `$.round(n, decimal)` | 3163 | 四舍五入 |
| `$.copy(text, showTip)` | 3172 | 复制到剪贴板，可选提示 |

### 11.4 ID 与定时

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.autoID(key)` | 2699 | 自增 ID 生成 |
| `$.objectID(obj, newID)` | 2717 | 给对象分配/读取唯一 ID（用于事件表、渲染标记） |
| `$.setTimeout(skey, func, time)` | 2682 | 按 key 去重的 setTimeout |
| `$.AnimationFrame(numbers, times, cb)` | 1391 | requestAnimationFrame 数值动画 |
| `$.callStrEvent(code, param)` | 3267 | 把字符串当函数执行（可带 this 与参数） |
| `$.getIncludeFunc(Args)` | 2663 | 解析函数形参名与实参值 |

---

## 12. 扩展机制：`$.plugin`

`ksa.js:3301`：

```js
$.plugin = $.prototype;   // 等价 jQuery.fn
```

因此给 `$.plugin` 添加方法即可获得链式能力：

```js
$.plugin.myPlugin = function (opt) {
    return this.each(function () { /* ... */ });
};
$('.box').myPlugin({a: 1});
```

`ksaui.js` 中的 `formSubmit`、`listSelect`、`showSelect`、`showMenu`、`area`、`slide`、`announcement` 均以这种方式扩展（详见 [03-ksaui-components.md](./03-ksaui-components.md)）。

---

## 13. 模块加载 `$.require`

`ksa.js:3304-3354`：

```js
$.require('icon.css ksaui.css');   // 显式调用
$.require();                        // 读取当前脚本的 module 属性
```

规则：

1. 空格分隔多个资源；
2. 以 `.css` 结尾 → `<link>`，插入到 `ksa.js` 之后；
3. 其他 → 视为 JS，自动补 `.js`，路径 `$.requireDir + 'module/' + name`；
4. JS 使用同步 AJAX（`dataType:'script'`）拉取源码，创建 `<script>` 插入后立即移除，保证执行顺序；
5. 第二个参数或脚本的 `refresh` 属性为真时追加时间戳绕过缓存。

> 该加载器是“无构建”方案的一部分；生产环境可改为构建工具打包，避免同步 XHR。

---

## 14. 与 jQuery 的主要差异

| 项目 | KSA | jQuery |
| --- | --- | --- |
| 全局方法挂载 | `$.plugin`（原型）+ `$.*`（静态） | `$.fn` + `$.*` |
| 选择器 | `querySelectorAll` + `[ks-selector]` 回退 | Sizzle（旧版） |
| 事件委托 | 自行遍历 `e.path` 匹配，非原生 capture 委托 | 原生委托 |
| 属性写入 | 触发 `KSADOMchange` 内部事件 | 无 |
| `val()` | 支持 `ks-*` type 映射、触发内部事件 | 标准行为 |
| POST 数据 | 非 FormData 自动转 FormData | 默认 urlencoded |
| 模板 | 内置 `$.tpl`（Vue） | 无 |
| 模块加载 | `$.require` / `module` 属性 | 无 |

> 迁移提示：KSA 未实现 `$.Deferred`、`animate()`（除 `scrollTop` 动画）、`$.when` 等；链式 `$el.map()` 返回 `$` 集合（静态 `$.map(arr, fn)` 仍返回数组）。
