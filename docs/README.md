# KSAUI 代码 Wiki

> KSAUI 2.0 —— 一套基于原生 JavaScript（自研 mini-jQuery）的声明式前端 UI 组件库。
> 作者：cr180（吴陈俊）　协议：MIT　当前状态：开发中，未正式发布。

本 Wiki 面向需要二次开发、维护或接入 KSAUI 的工程师，覆盖项目架构、模块职责、关键函数、依赖关系与运行方式。

---

## 1. 文档索引

| 文档 | 内容 | 适合读者 |
| --- | --- | --- |
| [README.md](./README.md) | 项目概览、目录结构、技术栈、依赖图、快速运行 | 所有人 |
| [01-architecture.md](./01-architecture.md) | 分层架构、脚本加载流程、声明式渲染管线、状态同步、与 Vue 的协作、样式系统 | 架构/维护者 |
| [02-ksa-core.md](./02-ksa-core.md) | 底层驱动 `ksa.js`：`KSA` 选择器、链式 DOM API、事件系统、工具函数、`$.tpl`、`$.ajax`、模块加载器 | 所有开发者 |
| [03-ksaui-components.md](./03-ksaui-components.md) | `ksaui.js` 组件库：弹层体系、表单控件、布局与展示组件、交互插件 | UI 开发 |
| [04-utilities.md](./04-utilities.md) | 工具函数：日期/金额/颜色、`$.API` 请求与响应格式、上传、图片、动画定时器、短信与校验 | UI/后端联调 |
| [05-extensions.md](./05-extensions.md) | 扩展模块：`table.js`、`admin.js`、`player.js`、`recorder.js`、`wss.js`、`ui.js` 及第三方资源 | 业务开发 |
| [06-example.md](./06-example.md) | Demo 页面结构、运行方式、组件用法示例、调试技巧 | 初学者 |

推荐阅读路径：

- 初次接触：README → 06-example → 03-ksaui-components
- 深入原理：01-architecture → 02-ksa-core
- 做后台/业务系统：03 → 04 → 05

---

## 2. 项目定位与特点

KSAUI 是一个**无构建、无框架依赖**（Vue 为可选增强）的 UI 组件库：

- **声明式组件**：直接书写 `<ks-card>`、`<ks-btn>`、`<ks-collapse>` 等自定义标签，库在 DOM 就绪或节点插入时自动完成增强渲染。
- **渐进增强**：原生 `<select>`、`<input>` 通过 `type="ks-xxx"` 或 `ks-type="xxx"` 即可获得统一 UI，无需改写 HTML 结构。
- **自研底层**：`ksa.js` 实现了一个兼容 jQuery 常用链式写法的迷你库（选择器、DOM 操作、事件委托、AJAX、模板），零第三方依赖。
- **可选 Vue 2 集成**：`$.tpl()` 把 `{{if}}` / `{{loop}}` 语法转换为 Vue 模板，`$.table()` 数据表格因此获得响应式渲染能力；未引入 Vue 时，其余组件仍可正常工作。
- **桌面端适配**：`ui.js` 通过 `pywebview` 提供窗口拖动、最大化/全屏/关闭控制（非 Web Demo 必需）。

---

## 3. 目录结构

```text
KsaUI/
├── ksa.js                     # 底层驱动（mini-jQuery）：选择器/DOM/事件/AJAX/模板/工具函数
├── ksa.module.js              # ES Module 桥接：副作用导入 ksa.js 并导出全局 KSA
├── ui.js                      # 桌面壳（pywebview）窗口控制，非浏览器场景使用
├── module/
│   ├── ksaui.js               # 核心组件库：索引化声明式渲染 + 弹层 + 表单 + 布局组件
│   ├── ksaui.less             # 样式源码（CSS 变量 + 组件样式）
│   ├── ksaui.css              # 编译产物（由 less 编译，样式入口）
│   ├── admin.js               # 后台多标签 iframe 框架（依赖 ksaui.css/admin.css 的布局类）
│   ├── admin.css              # 后台框架布局样式（侧边栏、任务栏、header）
│   ├── table.js               # 数据表格组件 $.table（基于 $.tpl / Vue 渲染）
│   ├── player.js              # WebAudio 音频播放器
│   ├── recorder.js            # WebAudio 录音并导出 WAV
│   ├── wss.js                 # 带心跳/重连的 WebSocket 客户端封装
│   ├── icon.css               # Remix Icon 3.5.0 图标字体（模块名 icon.css）
│   ├── echarts.min.js         # 第三方图表库（按需引入）
│   ├── remixicon/             # Remix Icon 全套资源（字体、样式、示例页）
│   ├── quill/                 # 第三方富文本编辑器 Quill
│   ├── font/                  # 阿里妈妈方圆体字体文件
│   ├── vue.2.6.12.js          # Vue 2 旧版本（可选，供 $.tpl/$.table/$.Viewer）
│   ├── vue_2.7.14.js          # Vue 2.7.14（Demo 使用）
│   └── vue_3.5.47.esm-browser.js # Vue 3 ESM 资源；当前 $.tpl 不是 Vue 3 适配器
├── example/
│   ├── index.html             # 组件库演示页（DEMO）
│   └── static/
│       ├── page.css           # Demo 页面样式
│       ├── page.js            # Demo 交互（侧栏跳转、代码预览）
│       ├── iris-theme.css     # 可选的 Demo 主题样式
│       └── style.js           # 占位脚本
├── .gitmodules                # 声明 ksaui2 子模块（gitee.com/ksaos/ksaui2）
├── LICENSE                    # MIT
└── docs/                      # 本 Wiki
```

> 说明：`module/vue*.js`、`module/echarts.min.js`、`module/quill/*`、`module/remixicon/*` 均为第三方资源，本 Wiki 不做逐行解析；`module/ksaui.css.map` 已被 `.gitignore` 忽略。

---

## 4. 技术栈

| 层面 | 技术 | 说明 |
| --- | --- | --- |
| 语言 | 原生 JavaScript（ES5 为主，部分 ES6+：`class`、箭头函数、模板字符串、`Promise`） | 无打包、无转译，直接 `<script>` 引入 |
| DOM | 自研 `KSA` 库 | 兼容 jQuery 常用 API，额外提供 `ks-selector` 回退选择、属性变更事件 |
| 模板 | 自研 `{{if}}`/`{{loop}}` → Vue 2 模板 | `$.tpl()` 动态注册 Vue 配置 |
| 样式 | CSS Custom Properties + Less | `ksaui.less` 编译为 `ksaui.css` |
| 图标 | Remix Icon 3.5.0 | `icon="xxx"` 自动追加 `ri-xxx` 类 |
| 多媒体 | Web Audio API | 播放器、录音、告警音 |
| 通信 | XMLHttpRequest / WebSocket | `$.ajax`、`$.API`、`WSSClient` |
| 桌面壳 | pywebview | `ui.js` 暴露 `pywebview.api` 窗口能力 |

浏览器兼容：代码包含 IE 版本检测（`ks-ie9` 等类），但演示用了现代 CSS（flex、自定义属性）与 ES6，实际适配以现代浏览器为主。

---

## 5. 依赖关系

```mermaid
flowchart TD
    subgraph 入口
        HTML[example/index.html]
    end

    subgraph 核心
        KSA[ksa.js<br/>底层驱动 KSA/$]
        KSAUI[module/ksaui.js<br/>组件库]
    end

    subgraph 可选运行时
        VUE[Vue 2.x]
    end

    subgraph 扩展模块
        TABLE[table.js<br/>$.table]
        ADMIN[admin.js<br/>$.KSAadminIframe]
        PLAYER[player.js]
        REC[recorder.js]
        WSS[wss.js]
        UI[ui.js<br/>pywebview]
    end

    subgraph 扩展样式与资源
        CSS[ksaui.css / icon.css / admin.css]
        THIRD[echarts / quill / remixicon / font]
    end

    HTML --> KSA
    HTML --> KSAUI
    HTML --> VUE
    HTML --> PLAYER
    HTML --> CSS

    KSAUI -->|必须先加载| KSA
    KSAUI -.->|$.tpl / Viewer 需要| VUE
    KSAUI --> CSS
    TABLE --> KSA
    TABLE --> KSAUI
    TABLE -.-> VUE
    ADMIN --> KSA
    ADMIN --> KSAUI
    ADMIN --> CSS
    PLAYER --> KSA
    WSS -.->|可选断线提示| KSA
    UI -->|桌面环境| KSA
    REC -->|独立| REC
```

关键约束：

1. `ksaui.js` 依赖全局 `KSA`（即 `window.$`），必须在 `ksa.js` 之后加载。
2. `$.tpl()`、`$.Viewer()`、`$.table()` 依赖全局 `Vue` 2.x；页面未引入 Vue 时这些功能不可用，但组件渲染不受影响。
3. `admin.js` 依赖 `admin.css` 约定的 DOM 结构（侧边栏、任务栏、`#content`）。
4. `wss.js` 可独立使用 WebSocket 心跳/重连；若页面存在 `$` 与 `$.Dialog`，断线时还会显示提示，因此需要该 UI 能力时再同时加载 `ksa.js`、`ksaui.js`。
5. `recorder.js` 为独立构造函数，无 KSA 依赖。

---

## 6. 快速运行

### 6.1 直接打开 Demo

Demo 是纯静态页面，两种方式：

```powershell
# 方式一：IDE / 浏览器直接打开
start .\example\index.html

# 方式二（推荐）：本地 HTTP 服务，避免 file:// 下的跨域/同步请求限制
python -m http.server 8080
# 然后访问 http://localhost:8080/example/index.html
```

> Demo 头部引用了 jsDelivr 的 highlight.js；`hljs.highlightAll()` 在 `<head>` 中先于 `page.js` 生成预览执行，若需高亮动态生成的代码块，可在预览生成后再调用一次。Demo 还覆盖了 `$.API` 为本地进度模拟，不会发送真实请求。

### 6.2 在自己的页面中接入

最小接入（按顺序）：

```html
<!-- 1) 底层驱动：module 属性声明需要自动加载的资源（相对 module/ 目录） -->
<script src="/path/to/ksa.js" module="icon.css ksaui.css"></script>

<!-- 2) 可选：需要 $.tpl / $.table / $.Viewer 时引入 Vue 2 -->
<script src="/path/to/module/vue_2.7.14.js"></script>

<!-- 3) 组件库 -->
<script src="/path/to/module/ksaui.js"></script>

<!-- 4) 按需加载扩展 -->
<script src="/path/to/module/table.js"></script>
<script src="/path/to/module/admin.js"></script>
```

`ksa.js` 末尾的 `$.require()` 会解析自身 `module` 属性：

- `.css` 结尾 → 以 `<link>` 注入到当前脚本之后；
- 其他 → 拼接 `module/<name>`，通过同步 AJAX 拉取后内联执行（保证依赖顺序）；JS 名称请显式写 `.js`，无点名称当前不会可靠补扩展名；
- 显式传入 `refresh=true` 或 `ksa.js` 带 `refresh` 属性时追加时间戳避免缓存。

使用示例：

```html
<ks-card label="用户信息">
  <ks-form>
    <ks-form-item label="手机号" required>
      <input type="ks-tel" name="mobile" placeholder="请输入手机号" clear>
    </ks-form-item>
    <ks-form-item label="头像">
      <input type="ks-pic" name="avatar" api="/upload/avatar">
    </ks-form-item>
    <ks-btn submit>保存</ks-btn>
  </ks-form>
</ks-card>
```

```js
// $.API 要求响应至少包含 result；result 内部结构由具体 action 定义。
$.API('/api/user/save', {mobile: '13800000000'}, function (result, raw) {
    console.log('业务数据', result, '完整响应', raw);
});
```

请求默认是 POST FormData；GET 需显式传第 7 参 `'GET'`，JSON 使用 `$.APIJSON`。完整响应字段、错误分支与业务数据示例见 [04-utilities.md](./04-utilities.md#3-后端通信-api-与其数据格式)。

---

## 7. 版本与仓库

- 分支：`master`（主）、`dev`（开发）
- 子模块：`ksaui2` → `https://gitee.com/ksaos/ksaui2.git`（`.gitmodules`，未随主仓库检出）
- 许可：MIT（见 `LICENSE`）
- 版本标识：`ui.js` 中 `window.KSAUI.UI__ = {title: '凯撒UI2.0_cr', ...}`

---

## 8. 阅读建议

- 想快速做出页面：先看 [06-example.md](./06-example.md) 的组件示例，再按需查 [03-ksaui-components.md](./03-ksaui-components.md)。
- 想理解“为什么写个 `<ks-card>` 就能渲染”：直接看 [01-architecture.md](./01-architecture.md) 的「声明式渲染管线」。
- 想扩展底层 API：从 [02-ksa-core.md](./02-ksa-core.md) 的函数分类表入手；组件选择器与 `$.render` 规则见 [03-ksaui-components.md](./03-ksaui-components.md)。
