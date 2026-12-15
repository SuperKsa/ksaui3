# 06 · 示例工程与运行方式

`example/` 是 KSAUI 自带的静态演示页，包含弹窗、Toast、表单、导航、标签、分页、轮播、公告和静态表格等实时示例。示例代码会由 `example/static/page.js` 转成“运行效果 + HTML 源码”，因此它也是检查组件渲染行为的直接入口。

---

## 1. 运行 Demo

### 1.1 本地 HTTP 服务（推荐）

在 KSAUI 根目录（包含 `ksa.js`、`module/`、`example/` 的目录）执行：

```powershell
python -m http.server 8080
```

然后访问：

```text
http://localhost:8080/example/index.html
```

也可使用任意静态 HTTP 服务，例如 `npx http-server -p 8080`。

推荐 HTTP 的原因：

- `ksa.js` 的 `$.require` 使用同步 XHR 拉取模块脚本，`file://` 下可能被浏览器拦截；
- 字体、图标、样式和脚本路径在 HTTP 下更接近实际部署；
- 如果把示例中的模拟请求替换为真实 `$.API`，同源接口和 Cookie 行为也更清晰。

### 1.2 直接打开

```powershell
start .\example\index.html
```

页面是纯静态的，不需要 npm、构建或后端；但直接双击打开时，同步加载模块和浏览器本地文件策略可能导致资源失败。Demo 还通过 jsDelivr 加载 highlight.js，代码高亮需要网络。

---

## 2. 当前资源加载顺序

`example/index.html` 头部按以下顺序引入：

```html
<link rel="stylesheet"
      href="https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.8.0/build/styles/github.min.css">
<script src="https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.8.0/build/highlight.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.8.0/build/languages/go.min.js"></script>
<script>hljs.highlightAll();</script>

<script src="../ksa.js" module=" icon.css ksaui.css"></script>
<script src="../module/vue_2.7.14.js"></script>
<script src="../module/ksaui.js"></script>
<script src="../module/player.js"></script>

<link rel="stylesheet" href="./static/page.css">
<script src="./static/page.js"></script>
```

| 顺序 | 资源 | 作用 |
| --- | --- | --- |
| 1 | highlight.js 与 Go 语言包 | Demo 源码高亮，不是 KSAUI 依赖 |
| 2 | `ksa.js` | 建立 `$` / `KSA`；`module` 属性自动加载 `module/icon.css` 和 `module/ksaui.css` |
| 3 | `vue_2.7.14.js` | 为 `$.tpl`、`$.table`、`$.Viewer` 提供可选 Vue 2 运行时；当前 Demo 没有直接创建 Vue 实例，也未引入 `table.js` |
| 4 | `ksaui.js` | 注册组件、启动首次扫描和 MutationObserver |
| 5 | `player.js` | 提供 `$.player`，warning/error Dialog 可播放提示音 |
| 6 | `page.css` / `page.js` | Demo 布局、侧栏跳转和代码预览生成 |

顺序不能颠倒：`ksaui.js` 依赖全局 KSA；`page.js` 的就绪处理和点击委托依赖 `$`。如果新增 `$.table` 示例，还需在 Vue 2 与 `ksaui.js` 之后显式引入 `../module/table.js`。

`hljs.highlightAll()` 在 `<head>` 中先于示例代码块生成执行，因此动态生成的 `<pre><code>` 不一定会被这一次调用高亮；需要时可在 `page.js` 生成预览后再次调用 `hljs.highlightAll()`。

---

## 3. 页面结构与导航

```text
body
├── #tpldom
│   ├── .demo-sidebar
│   │   ├── .demo-logo
│   │   └── ks-collapse
│   │       └── div[active]
│   │           ├── ks-collapse-title
│   │           └── p[to=".demo-id-xxx"]
│   └── #demo-body
│       └── ks-card.demo-box-item.demo-id-xxx
│           ├── 参数/说明表格（部分卡片）
│           ├── script[type="text/html"].code  原始示例源码
│           └── 实时示例
└── <script> Demo 全局函数与 $.API mock </script>
```

`page.css` 负责固定侧栏、主内容留白、卡片间距和代码预览容器。示例页可能另外覆盖部分 CSS 变量；这些覆盖只影响 Demo，不是 `ksaui.css` 的通用组件契约。

侧栏通过 `to=".demo-id-xxx"` 指向卡片类名。当前导航包含 Toast、Dialog、输入控件、表单、提示、标签、分页、Tab、Flex、价格、评分、公告和表格等入口；个别卡片存在于页面中但未放入侧栏，以实际 HTML 为准。

---

## 4. Demo 脚本行为

### 4.1 侧栏锚点跳转

`page.js` 在 document 上委托点击：

```js
$(document).on('click', '.demo-sidebar ks-collapse-block > *[to]', function () {
    const el = $(this);
    el.active(true).siblings().active(false);
    const to = $($(this).attr('to'));
    $('html').scrollTop(to.offset().top, 200);
});
```

点击带 `to` 的导航项后，使用 KSA 的 `scrollTop(top, 200)` 平滑滚动到目标卡片，并切换 `active` 状态。

### 4.2 代码预览

`page.js` 在 ready 后遍历 `script.code`：

1. 读取原始 HTML，去掉首尾换行；
2. `adjustIndentation()` 按首行非空白位置裁剪公共缩进；
3. 在原 script 后插入 `.doc-examplebox`，其中 `.doc-preview` 放置真实 HTML，`pre.doc-code > code.language-html` 放置转义后的源码；
4. 移除原 `script.code`。

`.doc-preview` 中的节点是真实 DOM 插入，会被 `ksaui.js` 的 MutationObserver 发现并按选择器渲染，所以预览不是静态截图。

### 4.3 `$.API` 被替换为本地模拟

示例页底部覆盖了全局 `$.API`：

```js
$.API = function (url, postdata, fun, errfun, datatype, isBflow) {
    let i = 0;
    const s = setInterval(function () {
        i++;
        isBflow && isBflow(i);
        if (i >= 100) {
            clearInterval(s);
            fun && fun();
        }
    }, 50);
};
```

它不发 XHR，也不构造 `{result, ...}` 响应，只递增进度并在约 5 秒后无参调用成功函数。因此：

- 上传、联想、表单等示例不会请求真实后端；
- 进度数字是模拟值，不代表网络上传速度；
- 回调中的 `result` / `rawResponse` 为 undefined，依赖真实业务数据的后续逻辑不会执行；
- 要联调真实接口，应删除或禁用这个覆盖，并按 [04-utilities.md](./04-utilities.md#3-后端通信-api-与其数据格式) 提供响应，而不是只保留 `{success:true}`。

### 4.4 Toast 堆积演示

`Demo_toastStack()` 依次调用 `$.toast.stack()`，展示不同时长、常驻消息和独立关闭。也可点击“全部关闭”调用 `$.toastHide()`。第六参 `true` / `'stack'` 的等价用法见 [03-ksaui-components.md](./03-ksaui-components.md#23-toast-轻提示与堆积模式)。

### 4.5 未启用的主题编辑器原型

页面中另有一段 `$(document).ready(function () { return; ... })`：第一行即返回，因此后续解析 CSS 变量、生成调色控件和复制 CSS 的代码不会执行。它只是保留的参考原型，不是当前可用的主题编辑器，也不应作为“缺少主题功能”的证据。

---

## 5. 可直接参考的示例

### 5.1 Toast 与 Dialog

```html
<ks-btn color="green" onclick="$.toast('操作成功', 'success')">成功提示</ks-btn>
<ks-btn onclick="$.toast('请稍后...', 'loading')">加载中</ks-btn>
<ks-btn color="purple" onclick="Demo_toastStack()">堆积模式</ks-btn>
<ks-btn color="green"
        onclick="$.Dialog('success', '操作成功', '<p>感谢您的反馈</p>')">系统弹窗</ks-btn>
```

### 5.2 表单

```html
<ks-form>
  <ks-form-item label="文字输入">
    <input clear placeholder="请输入" type="ks-text">
  </ks-form-item>
  <ks-form-item label="数字输入">
    <input placeholder="请输入数字" type="ks-number">
  </ks-form-item>
  <ks-form-item label="日期时间">
    <input placeholder="请输入日期" type="ks-date">
  </ks-form-item>
  <ks-form-item label="多行文本">
    <textarea maxlength="100" type="ks-textarea"></textarea>
  </ks-form-item>
</ks-form>
```

### 5.3 静态固定表头表格

```html
<table class="ks-table ks-mt2" fixed-height="400px" style="width:100%;">
  <thead>
    <tr><th>姓名</th><th>年龄</th><th>所在地</th></tr>
  </thead>
  <tbody>
    <tr><td>张三</td><td>23</td><td>北京市</td></tr>
  </tbody>
</table>
```

这是 `table.ks-table[fixed-height]` 的静态表格增强，不需要 `table.js`。接口驱动的 Vue 表格 `$.table` 是另一组件，见 [05-extensions.md](./05-extensions.md#1-数据表格-tableoptions)。

### 5.4 滚动公告

```html
<ks-announcement time="3" style="height:120px;">
  <div>
    <p>第一条公告</p>
    <p>第二条公告</p>
  </div>
</ks-announcement>
```

实际 DOM 结构和初始化要求以 `.announcement()` 与当前示例为准。

---

## 6. 新增 Demo 卡片

1. 在 `.demo-sidebar` 的对应分组添加：

   ```html
   <p to=".demo-id-mycomp">我的组件</p>
   ```

2. 在 `#demo-body` 添加卡片和 `script.code`：

   ```html
   <ks-card class="demo-box-item demo-id-mycomp" label="我的组件">
     <script type="text/html" class="code">
       <ks-mycomp value="1"></ks-mycomp>
     </script>
   </ks-card>
   ```

3. 刷新页面，`page.js` 自动生成预览与源码，observer 自动处理新插入的组件。

若新增的是组件类型，需要在 `module/ksaui.js` 的组件注册阶段调用：

```js
$.render('ks-mycomp', function (ele, isMonitor, monitorType) {
    // 首次渲染与 attr/html 更新
}, 'attr.value'); // 按需声明
```

不要再到旧文档所列的固定行号区间寻找注册表；以 `$.render(` 调用和选择器为准。

---

## 7. 调试与常见问题

| 现象 | 排查方向 |
| --- | --- |
| 页面无样式 | 确认 `ksa.js` 的 `module` 包含 `ksaui.css`，且通过 HTTP 能访问 `module/ksaui.css` 与 `module/icon.css` |
| `$` / `KSA is not defined` | 确认 `ksa.js` 先于 `ksaui.js`，且模块脚本没有因 `file://` 或路径错误加载失败 |
| `ks-*` 未渲染 | 检查 `$.ksauiRenderTree` 是否有对应选择器、浏览器是否报选择器错误，以及元素是否在 `document.documentElement` 内 |
| `$.tpl` / `$.table` / `$.Viewer` 不可用 | 先加载 Vue 2；`$.table` 还需单独加载 `table.js`，Demo 默认未加载它 |
| 上传或表单没有真实请求 | Demo 覆盖了 `$.API`；这是模拟行为，不是接口故障 |
| 告警弹窗没有声音 | 浏览器通常要求用户先交互；`player.js` 在首次 document click 后才标记授权 |
| 修改属性后组件未按预期更新 | 区分 `attr.*` observer 更新、`K.DOMchange` 和 `val` 事件；直接 `setAttribute` 不会主动触发 KSA 内部 `KSADOMchange` |
| 弹层关闭或尺寸异常 | 核对 `cache`、`bodyOver`、`width/maxHeight`、最近一次调用配置及多层同时打开状态 |

### 7.1 查看渲染规则

当前幂等集合保存在每条规则的 `WeakSet rendered` 中，不存在旧的 `ele._KSAUIRENDER_[selector]` 统一标记。可在控制台执行：

```js
// 所有注册规则
console.log($.ksauiRenderTree);

// 某元素是否已执行某规则
const el = document.querySelector('ks-page');
const rule = $.ksauiRenderTree['ks-page'];
console.log(rule && rule.rendered.has(el));
console.log(rule && Array.from(rule.monitorAttrs), rule && rule.monitorHtml);
```

需要测试属性更新时，优先通过 `$el.attr('total', 2)` 等方式产生真实属性突变；若值没有变化，KSA 可能跳过写入。直接 `$el.trigger('KSADOMchange', ...)` 只能验证 KSA 的 `DOMchange` 订阅，不会模拟 MutationObserver 的属性记录。

---

## 8. 从 Demo 接入真实项目

1. 部署 `ksa.js`、`module/ksaui.js`、`ksaui.css`、`icon.css` 及所需字体/图标资源；按需引入扩展。
2. 需要 `$.tpl`、`$.table` 或 `$.Viewer` 时固定使用 Vue 2 版本；不要把 Vue 3 ESM 文件误当成当前模板适配器。
3. 不要直接保留 Demo 的 `$.API` mock；真实后端应满足所选调用方式的响应约定。`$.API` 要求存在 `result`，业务字段由各 action 定义，并不要求所有接口返回同一 `data` 结构。
4. 使用打包器时，`ksa.js` 通过 `document.currentScript` 推断 `$.requireDir`。可使用 `ksa.module.js` 作为 KSA 的 ESM 桥接，但 `ksaui.js` 和 CSS 仍需按普通脚本/静态资源显式接入，或根据部署路径调用 `$.require`。
5. 主题定制优先覆盖 `:root` CSS 变量或使用业务样式层，不必修改核心 Less 源码。
