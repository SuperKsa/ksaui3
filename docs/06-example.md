# 06 · 示例工程与运行方式

`example/` 是 KSAUI 的官方演示页，覆盖弹窗、表单、通用元素、UI 增强四类组件。它既是使用手册，也是排查渲染效果的第一现场。

---

## 1. 如何运行

### 1.1 直接打开

```powershell
start .\example\index.html
```

纯静态页面，无需安装依赖。Demo 头部引用了 jsDelivr 的 highlight.js；注意 `hljs.highlightAll()` 在 `<head>` 中立即执行，此时 `page.js` 尚未生成代码块，如需高亮可在 `page.js` 生成预览后再次调用 `hljs.highlightAll()`。

### 1.2 本地 HTTP 服务（推荐）

```powershell
# Python 3
python -m http.server 8080

# 或 Node
npx http-server -p 8080
```

访问 `http://localhost:8080/example/index.html`。

推荐 HTTP 的原因：

- `ksa.js` 的 `$.require` 使用同步 XHR 拉取模块，`file://` 下部分浏览器会拦截；
- 若扩展 Demo 加入 `$.API` 真实请求，可避免跨域限制；
- 字体、图标等资源加载行为更接近生产环境。

---

## 2. 资源加载顺序

`example/index.html:6-20`：

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/highlightjs/.../github.min.css">
<script src="https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.8.0/build/highlight.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/highlightjs/cdn-release@11.8.0/build/languages/go.min.js"></script>
<script>hljs.highlightAll();</script>

<script src="../ksa.js" module=" icon.css ksaui.css"></script>
<script src="../module/vue_2.7.14.js"></script>
<script src="../module/ksaui.js"></script>
<script src="../module/player.js"></script>

<link rel="stylesheet" type="text/css" href="./static/page.css">
<script src="./static/page.js"></script>
```

| 顺序 | 资源 | 作用 |
| --- | --- | --- |
| 1 | highlight.js | Demo 代码块高亮 |
| 2 | `ksa.js` | 底层驱动；`module` 属性自动加载 `module/icon.css`、`module/ksaui.css` |
| 3 | `vue_2.7.14.js` | 供 `$.tpl` / `$.table` / `$.Viewer` 使用（Demo 本身未直接用 Vue） |
| 4 | `ksaui.js` | 组件库生效，开始扫描 DOM |
| 5 | `player.js` | 告警音播放能力（`$.Dialog('warning')` 会用到） |
| 6 | `page.js` | Demo 交互：侧栏跳转、代码预览 |

> 顺序不可颠倒：`ksaui.js` 依赖 `KSA`，`page.js` 依赖 `$` 与 `ksaui` 的渲染结果。

---

## 3. 页面结构

```text
body
├── #tpldom
│   ├── .demo-sidebar               固定左侧导航（宽 160px）
│   │   ├── .demo-logo
│   │   └── ks-collapse
│   │       └── div[active]         分组：警示弹窗 / 表单元素 / 通用元素 / UI增强
│   │           ├── ks-collapse-title
│   │           └── p[to=".demo-id-xxx"]   锚点
│   └── #demo-body                  主内容区（max-width 1200，左偏移 200）
│       └── ks-card.demo-box-item.demo-id-xxx   每个组件一个卡片
│           ├── 说明表格（参数/类型/说明）
│           ├── <script type="text/html" class="code">示例代码</script>
│           └── 直接书写的实时示例
└── <script> Demo 全局函数 </script>
```

关键类与样式（`example/static/page.css`）：

| 类 | 作用 |
| --- | --- |
| `.demo-sidebar` | 固定定位、深蓝背景、全高 |
| `#demo-body` | 主内容，左侧留出侧栏宽度 |
| `.demo-box-item` | 卡片内容内边距（`page.css` 同时在 `:root` 中把 `--card-box-shadow` 置为 `none`） |
| `.doc-examplebox` / `.doc-preview` / `.doc-code` | 代码预览容器（由 `page.js` 动态生成） |

---

## 4. Demo 交互实现

### 4.1 侧栏锚点跳转

`example/static/page.js:1-7`：

```js
$(document).on('click', '.demo-sidebar ks-collapse-block > *[to]', function () {
    let el = $(this);
    el.active(true).siblings().active(false);
    let to = $($(this).attr('to'));
    let top = to.offset().top;
    $('html').scrollTop(top, 200);   // KSA 的带动画滚动
});
```

- 使用事件委托，点击任意带 `to` 的导航项即可平滑滚动到对应 `.demo-id-*` 卡片；
- `active` 状态通过 KSA 的 `active()` 方法同步。

### 4.2 示例代码预览

`page.js:12-42` 在 DOM 就绪后把每段：

```html
<script type="text/html" class="code">
    <ks-btn>示例</ks-btn>
</script>
```

转换为：

```html
<div class="doc-examplebox">
    <div class="doc-preview"><ks-btn>示例</ks-btn></div>
    <pre class="doc-code"><code class="language-html">&lt;ks-btn&gt;示例&lt;/ks-btn&gt;</code></pre>
</div>
```

要点：

1. `html2Escape` 转义 `< > & "`；
2. `adjustIndentation` 按首行缩进裁剪每行，避免 `<pre>` 出现多余空白；
3. `.doc-preview` 中的 HTML 被真正插入文档，因此 `ks-*` 组件会被 `MutationObserver` 自动渲染——**示例区与真实运行效果完全一致**。

### 4.3 Demo 全局函数与 API Mock

```js
// index.html:1153-1161
function Demo_changeSize_btn(self, dom, val) { ... }   // 切换按钮尺寸并高亮当前按钮
function Demo_changeSize_toDom(self, dom, val) { ... } // 切换容器尺寸

// index.html:1164-1176
$.API = function (url, postdata, fun, errfun, datatype, isBflow) {
    let i = 0;
    let s = setInterval(function () {
        i++;
        isBflow && isBflow(i);        // 模拟上传进度 0-100
        if (i >= 100) {
            clearInterval(s);
            fun && fun();              // 模拟成功回调
        }
    }, 50);
};
```

> Demo 把 `$.API` 整体替换为“50ms 递增进度”的模拟实现，因此上传/表单示例不会发真实请求，也不会返回数据。对照真实项目时，请以自己的后端接口为准。

### 4.4 未启用的主题编辑器

`index.html:1182-1312` 是一段**不会执行**的代码：`$(document).ready(function () { return; ... })` 第一行直接返回。其内容是解析 `--css` 变量、生成右侧 `.toolsbar` 面板并实时修改 CSS 变量的雏形。保留在仓库中但未启用，可作为主题切换器的参考实现：

- 用 `$.loop` 解析 `--变量: 值; /* 注释 */`；
- 根据值类型生成 `ks-color` / `ks-number` / `ks-text` 控件；
- `document.documentElement.style.setProperty(name, value)` 实时换肤；
- 生成可复制的 CSS 文本。

---

## 5. 典型示例片段

### 5.1 轻提示与系统弹窗

```html
<ks-btn color="red" onclick="$.toast('系统出现紧急告警', 'warning')" size="small">警告</ks-btn>
<ks-btn color="yellow" onclick="$.toast('系统出现紧急故障', 'error')" size="small">错误</ks-btn>
<ks-btn color="green" onclick="$.toast('操作成功', 'success')" size="small">成功</ks-btn>
<ks-btn color="blue" onclick="$.toast('您的操作已提交')" size="small">普通</ks-btn>
<ks-btn onclick="$.toast('请稍后...', 'loading')" size="small">加载中</ks-btn>

<ks-btn color="green" onclick="$.Dialog('success', '操作成功', '<p>感谢您的反馈</p>')">成功</ks-btn>
<ks-btn color="blue" onclick="$.Dialog('info', '您的操作已提交')">提醒</ks-btn>
```

### 5.2 进度条

```html
<ks-progress showtext value="30"></ks-progress>
<ks-progress style="height: 5px" value="30"></ks-progress>
```

### 5.3 表单综合

```html
<ks-form>
    <ks-form-item label="文字输入"><input clear placeholder="请输入" type="ks-text"></ks-form-item>
    <ks-form-item label="数字输入"><input placeholder="请输入数字" type="ks-number"></ks-form-item>
    <ks-form-item label="日期时间"><input placeholder="请输入日期" type="ks-date"></ks-form-item>
    <ks-form-item label="密码输入"><input placeholder="请输入密码" type="ks-password"></ks-form-item>
    <ks-form-item label="多行输入"><textarea maxlength="100" type="ks-textarea"></textarea></ks-form-item>
    <ks-form-item label="选择文件"><input api="/test" text="选择文件" type="ks-file"></ks-form-item>
    <ks-form-item label="图片上传"><input api="/test" text="选择图片" type="ks-pic"></ks-form-item>
</ks-form>
```

### 5.4 固定表头表格

```html
<table class="ks-table ks-mt2" fixed-height="400px" style="width: 100%;">
    <thead><tr><th>姓名</th><th>年龄</th><th>性别</th><th>所在地</th><th>介绍</th></tr></thead>
    <tbody>
        <tr><td>张三</td><td>23岁</td><td>男</td><td>北京市</td><td>一个慵懒的人</td></tr>
        <!-- ... -->
    </tbody>
</table>
```

### 5.5 滚动公告

```html
<ks-announcement time="3" style="height: 120px;">
    <div>
        <p>1 突发：太空探索中的新发现</p>
        <p>2 科技进步塑造未来</p>
        <p>3 全球努力应对气候变化</p>
    </div>
</ks-announcement>
```

> 结构要求见 [03-ksaui-components.md](./03-ksaui-components.md#43-数据展示与轮播)：必须是“父容器 → 滚动容器 → 每条内容”三层，并给父容器固定高度。

---

## 6. 如何新增一个 Demo 卡片

1. 在 `example/index.html` 的 `.demo-sidebar` 中新增锚点：

   ```html
   <p to=".demo-id-mycomp">我的组件</p>
   ```

2. 在 `#demo-body` 内新增卡片：

   ```html
   <ks-card class="demo-box-item demo-id-mycomp" label="我的组件">
       <script type="text/html" class="code">
           <ks-mycomp value="1"></ks-mycomp>
       </script>
   </ks-card>
   ```

3. 刷新页面：`page.js` 会自动生成预览与代码块，`ks-mycomp` 会被组件库渲染。

若新增的是新的 `<ks-*>` 组件，需要在 `module/ksaui.js` 的注册区（3998-5363）用 `$.render('ks-mycomp', fn, monitor)` 注册。

---

## 7. 调试与常见问题

| 现象 | 排查方向 |
| --- | --- |
| 页面无样式 | 确认 `ksa.js` 的 `module` 属性包含 `ksaui.css`，且 `module/` 路径可访问 |
| `ks-*` 标签未渲染 | 检查 `ksaui.js` 是否在 `ksa.js` 之后加载；控制台是否有 `KSA is not defined` |
| `$.tpl is not a function` / 表格空白 | 未加载 Vue 2；按顺序引入 `vue_2.7.14.js` |
| 上传示例无反应 | Demo 重写了 `$.API` 为模拟进度，不会真正请求后端 |
| 告警弹窗没有声音 | 浏览器要求用户先交互；`player.js` 的 `permission` 在首次 `document.click` 后才为真 |
| 弹窗被遮挡/层级异常 | 检查是否手动修改了 `z-index`；应使用 `$.ZINDEX` 或 layer 返回值 |
| 移动端点击无效 | 部分控件在移动端绑定 `touchstart/touchend`（如数字输入框），桌面模拟器需切换为触摸模式 |
| 修改属性后组件不刷新 | 使用 `$el.attr()` / `.prop()` 写入；直接 `setAttribute` 不会触发 `KSADOMchange` |

### 7.1 推荐调试方式

```js
// 查看某个元素的渲染状态
console.log($('#box')[0]._KSAUIRENDER_);

// 查看所有已注册组件
console.log($.ksauiRenderTree);

// 手动触发一次渲染（谨慎：会重新执行匹配组件的回调）
$('#box').trigger('KSADOMchange', ['attr.value', 1, 0]);
```

---

## 8. 从 Demo 到生产

Demo 为了方便，采用了 CDN、单文件、全局 `$`、mock API。生产接入时建议：

1. 用本地/自建 CDN 部署 `ksa.js`、`module/ksaui.js`、`ksaui.css`、`icon.css`；
2. 需要数据表格/图片查看器时固定 Vue 版本（当前 2.7.14）；
3. 不要覆盖 `$.API`，保持统一响应协议；
4. 用构建工具（Vite/Webpack）打包时，注意 `ksa.js` 通过 `document.currentScript` 推断模块目录，打包后需显式 `$.require(dir)` 或改为静态引入；
5. 通过覆盖 `:root` CSS 变量完成主题定制，避免直接改 `ksaui.less` 造成升级冲突。
