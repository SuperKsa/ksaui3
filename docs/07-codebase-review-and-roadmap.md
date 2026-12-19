# 07 · 存量代码梳理与优化路线

> 范围：`ksa.js`（3840 行）、`module/ksaui.js`（6618 行）、`module/ksaui.less`（6311 行）/`ksaui.css`（6118 行）、`example/`（index.html 1218 行 + page.js/page.css）、`module/` 扩展与三方资源。
> 方法：先读 `docs/` 建立预期，再逐节核对实现（文件 + 行号），最后对照 `example/index.html` 的实际加载路径与用例覆盖面。
> 结论默认以"当前工作树 + 分支 3.0"为准；文档与代码冲突处一律以代码为准并单独列出。

---

## 1. 代码结构与模块地图

### 1.1 分层与职责

```text
┌──────────────────────────────────────────────────────────────────┐
│ L4 示例     example/index.html (1218)   example/static/page.js(46) │
│             侧栏跳转 + script.code → "预览 + 源码" 双块             │
├──────────────────────────────────────────────────────────────────┤
│ L3 扩展     table.js(367)  admin.js(440)  player.js(260)           │
│             recorder.js(154)  wss.js(243)  ui.js(56)  ksa.module.js│
├──────────────────────────────────────────────────────────────────┤
│ L2 组件 module/ksaui.js (6618, 单个 IIFE, 一个作用域)              │
│     状态常量 → 渲染引擎(77-282) → $.render(290) → 弹层体系(335-1727)│
│     → 格式化工具(1729-1990) → $.API(1992) → Viewer/上传/选择(2115-2900)│
│     → showDate(3006) / colorPicker(4222) → 表单控件(4805-5902)      │
│     → 展示组件(5904-6581) → select 联动(6594) → _KSArenderStart()   │
├──────────────────────────────────────────────────────────────────┤
│ L1 底层 ksa.js (3840, $_KSA_$ 工厂, 9 个显式分节)                   │
│     创建虚拟DOM(494) 文档操作(505) 尺寸位置(1435) 遍历(1796)        │
│     事件(2142) AJAX+URL(2606-2920) 元素监听(2922) TPL(3004) 判断工具 │
│     → $.require(3788) → 自动按 module 属性加载 → 暴露 window.KSA/$   │
├──────────────────────────────────────────────────────────────────┤
│ L0 资源     ksaui.less→ksaui.css  icon.css(remixicon)  admin.css    │
│             font/(52M)  remixicon/(10M)  quill/(2.6M)  echarts(1M)  │
└──────────────────────────────────────────────────────────────────┘
```

| 层 | 单元 | 职责 | 关键入口 |
| --- | --- | --- | --- |
| 底层 | `ksa.js` | 选择器与集合、DOM 读写、事件与委托、尺寸/滚动、AJAX/URL/FormData、Vue 2 模板桥、类型与工具函数、模块加载 | `$()`、`K.attr/val/on`、`$.ajax`、`$.tpl`、`$.require` |
| 组件 | `module/ksaui.js` | 声明式渲染引擎、37 条渲染规则、弹层/弹窗/Toast、日期与颜色面板、表单控件、展示组件、`$.API` 业务层 | `$.render`、`$.layer`、`$.Dialog`、`$.toast`、`$.API`、`$.plugin.*` |
| 扩展 | `table.js` | 接口驱动数据表格（依赖 Vue 2） | `$.table` |
| 扩展 | `admin.js` | 多 iframe 页签后台框架（依赖 `admin.css` 结构） | `$.KSAadminIframe`、`$.adminOpen` |
| 扩展 | `player.js` / `recorder.js` / `wss.js` | WebAudio 播放、录音导出 WAV、带心跳重连的 WebSocket | `$.playerInit`、`Recorder`、`$.WSSClient` |
| 桥接 | `ksa.module.js` | ESM 副作用导入 + 导出 `KSA` | — |
| 示例 | `example/` | 组件演示与"预览 + 源码"双栏文档 | `index.html`、`page.js` |

### 1.2 依赖关系（实现层面，非文档声明）

```mermaid
flowchart TD
    HTML[example/index.html] --> KSA[ksa.js]
    KSA -->|$.require 注入| CSS[icon.css / ksaui.css]
    HTML --> VUE[vue_2.7.14.js]
    HTML --> UI[module/ksaui.js]
    HTML --> PLAYER[player.js]
    HTML --> PAGE[page.js]
    UI -->|IIFE 入参 KSA| KSA2[全局 KSA/$]
    UI -.->|$.tpl / $.Viewer 需要| VUE
    TABLE[table.js] --> KSA2
    TABLE --> UI
    TABLE -.-> VUE
    ADMIN[admin.js] --> KSA2
    ADMIN --> ADCSS[admin.css 的 DOM 约定]
    PLAYER --> KSA2
    WSS[wss.js] -.->|可选| KSA2
    REC[recorder.js] -->|无依赖| X[独立]
    ESM[ksa.module.js] --> KSA
```

真正硬性的只有三条：`ksaui.js` 的 IIFE 入参是全局 `KSA`；`table.js`/`admin.js` 顶部会 `throw` 检查 `KSA`；`$.tpl`/`$.table`/`$.Viewer` 在调用时才取全局 `Vue`。

### 1.3 加载与渲染时序（当前实现的真实路径）

```text
① <script src="ksa.js" module=" icon.css ksaui.css">
     └ 建立 $/KSA → $.require 解析 module 属性
         · .css  → 在 ksa.js 之后插入 <link>，路径 = requireDir + 'module/' + name
         · 其他  → 同步 XHR 取源码 → 内联 <script> 执行后移除（ksa.js:3815）

② <script src="module/ksaui.js">       // 位于 <head>
     ├ 状态常量：ZINDEX/WINID/W/H/device/IE/mouse（ksaui.js:19-67）
     ├ 定义渲染引擎 _KSArenderStart（77-282），此时【未启动】
     ├ 定义 $.render（290）、弹层、工具、组件回调
     ├ 注册 37 条渲染规则（$.render(...)，引擎未启动 ⇒ 不重建索引）
     ├ 文档级委托：change → .ks-select > select[api]（6594）
     └ 末尾 _KSArenderStart()（6617）
          ├ buildIndex：tagIndex / attrIndex / htmlRules / complexRules / combinedSelector（107-132）
          ├ observer.observe(document.documentElement, {childList, subtree, attributes, attributeFilter}）（135-146）
          └ renderRoot(document.documentElement)（281）

③ <body> 开始解析
     · 此时 body 尚不存在 ⇒ ② 的"初始扫描"实际只覆盖 head
     · 首屏组件全部依赖 MutationObserver 路径进入 pending / htmlPending
     · queueMicrotask(flush) 合并：renderRoot(root) / renderCall(rule, ele, true, 'html')

④ 属性链路（两条独立通道，见 1.4-C4）
     K.attr()/prop()/val() → setAttribute + trigger('KSADOMchange')
                              ├→ K.DOMchange 订阅者（业务）
                              └→ observer attributes → dispatchAttr → 组件更新回调
```

**这条时序有两处容易被误判**：

1. 脚本在 `<head>` 时，"首次全量扫描"是空跑，首屏完全走 observer 批量路径；把 `ksaui.js` 移到 `</body>` 前则会走另一条路径（全量一次扫描）。同一组件可能因引入位置不同而暴露不同缺陷。
2. 引擎在 `ksaui.js` 末尾才启动，因此**所有内置规则都已注册完**；运行期再调用 `$.render()` 会触发 `rebuildRenderIndex()`（290-327），即重建全部索引并重挂 observer —— 扩展可以，但代价是 O(规则数) 全量重建。

### 1.4 隐性约束清单（改代码前必须知道）

| 编号 | 约束 | 依据 |
| --- | --- | --- |
| C1 | 加载顺序固定：`ksa.js` →（Vue 可选）→ `module/ksaui.js` → 扩展；`page.js` 必须最后 | ksaui.js 以 `})(KSA)` 收尾；table/admin 顶部 `throw` |
| C2 | 组件注册必须早于 `_KSArenderStart()`；晚注册合法但会全量重建索引 | ksaui.js:290-327、279-281 |
| C3 | 首屏渲染路径取决于脚本位置（head ⇒ 纯 observer；body 末尾 ⇒ 先全扫） | ksaui.js:281 |
| C4 | 属性写入必须走 `$el.attr/prop/val/checked/disabled`；裸 `setAttribute` 只喂 observer，不触发 `KSADOMchange` | ksa.js:801-902、1125 |
| C5 | 被监听属性共 14 个：`label/extra/value/data-value/disabled/min/max/step/total/current/unit/size/src/label-width`；组件写这些属性会**回声**触发自身更新，必须"先比较后写" | ksaui.js:311（monitorAttrs）+ `observer.attributeFilter`（141） |
| C6 | 幂等由"每条规则一个 `WeakSet rendered`"保证：元素移除再插回不会重渲染，克隆节点需为新元素才渲染 | ksaui.js:158-176、308-314 |
| C7 | `ks-selector` 回退只在 `$()`/`find()` 的选择器层生效，`ele.matches()` 不走回退，故渲染规则不受益 | ksa.js:333-344、268-278 |
| C8 | 自定义标签没有 Web Components 生命周期：`remove()` 只清事件登记，不清 `data`、不回收 `objectID`，无销毁钩子 | ksa.js:53-83、1304 |
| C9 | 样式唯一来源是 `.less`；`.css` 为产物。当前两者 class 集基本一致（差集仅为 `@ColorList` 循环生成的类），即 css 未明显落后于 less | 见 5.2 校验命令 |
| C10 | 后端契约是硬编码的：响应必须含 `result`；`$.API` 强制追加 `ajax=1`；表单提交追加 `formsubmit=true`；上传读 `result.List[].aid/src`；地区默认 `common/area`；下拉联动读 `id/value` | ksaui.js:1994、2535+、2604+、3379、6594-6610 |
| C11 | Vue 2 只服务三个入口（`$.tpl`/`$.table`/`$.Viewer`），且 `$.tpl` 首次调用会改写全局 `Vue.config.ignoredElements` | ksa.js:3024-3045 |
| C12 | `[title]` 与 `[icon]` 是全局属性规则：任何带 `title` 的元素会被接管并移除原生 title；任何带 `icon` 的元素会被追加 `ri-*` 类 | ksaui.js:6525、6576 |
| C13 | 事件命名空间约定 `.KSAUI-*`；内部事件名大小写不敏感（`K.DOMchange` 内部 `toLowerCase`） | ksa.js:440-453、ksaui.js:3221/3299/3527 |
| C14 | `size="small\|mini"` 只是写入 CSS 变量（`--item-height` 等）的开关，不是独立样式分支 | ksaui.js:4805+、less 表单小尺寸节 |
| C15 | 版本号不可信：`ksa.js` 头 V2.0、`ksaui.js` 头 V2.0、`less/css` 头 v1.0、`ui.js` 写"凯撒UI2.0_cr"、文档写 2.0、分支 3.0 | 见 R15 |

---

## 2. 问题与风险清单

严重度定义：**P0** = 影响正确性/可验证性，或必然崩溃；**P1** = 影响性能、扩展或稳定性；**P2** = 可维护性与一致性。

### 2.1 P0（正确性 / 可验证性 / 必然失效）

| # | 问题 | 位置 | 影响 |
| --- | --- | --- | --- |
| R1 | **"全量回归"实际不可执行**：demo 未引入 `table.js`/`admin.js`/`wss.js`/`recorder.js`；37 条渲染规则中 `ks`（H5 框架）、`ks-navbar`、`ks-row`、`ks-avatar`、`ks-area` 在示例中零出现，`$.Viewer`、`$.colorPicker`、`$.Drop`、`$.showSelect` 亦无独立用例；`example/index.html` 末尾还把 `$.API` 整体替换为假实现 | index.html:15-21、1199-1211 | 团队规范要求"改动以 demo 全量回归"，但 5 条规则与整块 table/admin 无判据，且网络失败/业务错误分支永远走不到。任何重构都缺少基线 |
| R2 | **组件写自己监听的属性 → 回声二次渲染**：`ks-select` 选中后 `t.val(...).attr('value', val)`；`ks-page` 的 `_pgTo` 写 `attr('current')` | ksaui.js:4989、6252-6253 | 一次用户操作触发两遍渲染；正确性依赖"写入前手写相等判断"，新增任何写入都可能变成重复回调甚至循环。这是最容易被后续改造踩坏的地方 |
| R3 | `admin.js` 的 `$.adminAjaxSubmit` 调用**从未定义**的 `$.ajaxSubmit` | admin.js:37 | 调用即 `TypeError: $.ajaxSubmit is not a function`；该模块目前无任何用例覆盖，缺陷会静默存在 |
| R4 | `@font-face` 缺 `font-family`（第 8 行 `//font-family` 被注释），编译产物同样缺失；而 `:root` 里 `--fontFamily: "阿里妈妈方圆体 VF Regular"` 与 `body { font-family: var(--fontFamily), ... }` 仍在引用该族 | ksaui.less:7-12、58、241；ksaui.css:7-11、32 | 整条 `@font-face` 非法被浏览器丢弃 ⇒ **全局首选字体静默回退**到 Microsoft YaHei；`font/` 里 8 个 AlibabaPuHuiTi 字重（约 44MB）无任何 CSS 引用，纯体积负担 |
| R5 | `ks-pic` 用 `value.replace(/'/g,'"')` 解析"历史 JSON"，且用字符串拼 HTML 插入 `src/name/api` | ksaui.js:5700、5704-5708、5730-5734 | 图片地址含单引号即解析失败并静默 `catch`；服务端返回的 `src` 未转义直接进 DOM，可注入 HTML |

### 2.2 P1（性能 / 稳定性 / 扩展）

| # | 问题 | 位置 | 影响 |
| --- | --- | --- | --- |
| R6 | 事件委托实现在**每次事件触发**时对绑定根做 `querySelectorAll(selector)`，再遍历 `e.path` 比对 | ksa.js:2215-2224 | 文档级委托（demo 侧栏、`ks-pic` 删除、日期/下拉外点关闭）每次点击都全文档查询；委托越多、DOM 越大，单次点击越慢 |
| R7 | `combinedSelector` 含 `[title]`、`[icon]` 两个宽匹配规则，且随规则数线性增长 | ksaui.js:130、6525、6576 | 每次突变都要跑一次"37 段并集"选择器；带 `title` 的业务元素会被大量命中（即使已被 `rendered` 挡住，匹配成本仍在） |
| R8 | 模块加载用同步 XHR，且在 `<head>` 中执行 | ksa.js:3815-3827 | 首屏被同步网络请求阻塞；`file://` 或严格 CSP 下直接失败；无法并行、无超时、无失败提示 |
| R9 | `ksa.module.js` 把 `requireDir` 设成 `.../module/`，而 `$.require` 又拼一次 `module/` | ksa.module.js:9、ksa.js:3803-3810 | ESM 场景下 `$.require('x.css')` 请求 `.../module/module/x.css`，必然 404；此外 ESM 中 `document.currentScript` 为 null，`module` 属性自动加载静默失效 |
| R10 | `$.API` 恒 `return false`，无 `timeout`、无 `abort`、无 `complete`；失败固定 `$.toast('ajax远端系统错误')` 且用 `console.log` 打错误 | ksaui.js:2074-2075、2049、2062 | 业务无法取消请求/区分超时；错误提示不可定制，多请求并发时提示互相覆盖；生产控制台被 `console.log` 污染 |
| R11 | `$.tpl` 首次调用改写全局 `Vue.config.ignoredElements`，标签清单硬编码 21 项，且未检查 `Vue` 是否存在 | ksa.js:3024-3032、3082 | 同页其他 Vue 应用被副作用影响；清单缺 `ks-tab-content`、`ks-navbar*`、`ks-collapse-block`、`ks-pic`、`ks-list` 等，在 Vue 模板里使用会打"未知组件"告警；无 Vue 时抛 `ReferenceError` 而非可读错误 |
| R12 | `table.js` 依赖隐式全局 `event`；行菜单用 `$(document).on('click.KSAUI-dropdown')` 且仅在"下一次点击"时解绑 | table.js:25、62-66 | Firefox 下 `event` 为 undefined，行菜单直接报错；弹层被其他方式关闭时监听残留，累计到下次点击 |
| R13 | `select[type="ks-select"], input[ks-type="select"]` 注册了 `input` 分支，但回调首行 `if (t[0].tagName != 'SELECT') return;` 直接退出 | ksaui.js:4921-4925 | 文档宣称的 `input[ks-type="select"]` 写法实际不生效，且不报错，排查成本高 |

### 2.3 P2（可维护性 / 一致性 / 体积）

| # | 问题 | 位置 | 影响 |
| --- | --- | --- | --- |
| R14 | 巨型函数集中在同一作用域：`showDate` 751 行、`colorPicker` 502、`layer` 492、`Viewer` 392、`Dialog` 319 | ksaui.js:3006/4222/612/2212/1104 | 阅读与改动成本极高；任何触碰都要理解整段闭包变量（`$this`、`option`、`EL` 等） |
| R15 | 版本标识五处不一致（V2.0 / v1.0 / 凯撒UI2.0_cr / 文档 2.0 / 分支 3.0） | ksa.js:2、ksaui.js:2、less:2、ui.js:1、docs | 无法判断产物与源码是否对应；出问题无法用版本号定位 |
| R16 | 文档与实现漂移：docs 01/02 称"JS 名称必须显式写 `.js`，无点名称不会补扩展名"，实际 `$.require` 已实现补 `.js`；README 列出的 `example/static/iris-theme.css`、`style.js` 不存在；README 写分支 `master/dev` | docs/01:50、docs/02:313、docs/README:72-73、233 | 文档被当作契约阅读，会直接误导后续改造与接入方 |
| R17 | 三方资源冗余：3 份 Vue（92K + 424K + 568K）、quill 三套产物（217K + 215K + 328K）、`font/` 52M（其中约 44MB 无任何引用）、`remixicon/` 10M；`module/` 合计 67M | module/ | clone 与部署体积过大；Vue 3 ESM 文件从任何入口都未被引用 |
| R18 | 死代码/遗留配置：`$.AddTags`（仅赋值，无引用，且列的是 `ks-date/ks-datetime/ks-button/ks-menu/ks-window` 等当前不存在的标签）、`$.ajaxSubmit`、`ksa.js:1125` 触发的 `ksachange` 无任何订阅者 | admin.js:5、ksaui.js、ksa.js:1125 | 误导读者以为存在对应机制 |
| R19 | 顶层全局占用：`function debug`、`const consoleGroupN`、`const KSA` 直接位于脚本作用域（`ksa.js`） | ksa.js:16、20、3836 | 宿主页面若同名 `const`/`function` 会冲突；`debug` 成为可被误用的全局调试开关 |
| R20 | `module/ksaui.js` 未启用 `"use strict"`，`$.API` 用 `new Function()` 作空回调兜底 | ksaui.js:1995-1996 | 拼写错误静默变成全局变量；空函数构造多余且拖慢首次调用 |
| R21 | 无 `package.json`、无 CI、无测试、无 `lessc` 版本锁定；git 仅 1 个提交，无可用历史 | 仓库根 | 无法复现构建、无法二分定位、无法判断 `ksaui.css` 是否由当前 `less` 生成（只能人工抽查） |
| R22 | 样式硬编码：41 处 `!important`、`#fff` 52 处、`#f2f2f2/#ddd` 各 13 处，未走 `:root` 变量 | ksaui.less | 主题化只能靠覆盖，`!important` 与业务样式互相加码 |

---

## 3. 分阶段优化路线

总原则：**先让"改坏了能看出来"，再动行为，最后才扩能力**。全程不拆文件、不引入构建、不改 `module/` 三方资源、不改公共 API 名（`$.render`/`$.layer`/`$.API` 等签名保持不变）。

### 阶段 0 · 建立可验证基线（不动产品代码）

| 项 | 内容 |
| --- | --- |
| 范围 | ① 产出"组件 × 选择器 × 监听属性 × 依赖 × 覆盖状态"矩阵，用运行时 `$.ksauiRenderTree` 快照核对（当前应为 37 条规则）<br>② 新增 `example/table.html`、`example/admin.html` 两个独立页面，单独覆盖 `$.table`、`$.KSAadminIframe`、`ks-area`、`$.Viewer`、`$.colorPicker`、`$.Drop`、`ks-avatar`、`ks-navbar`、`ks-row/ks-col`<br>③ 把 `index.html` 里的假 `$.API` 抽到 `example/static/mock.js`，页面显式标注"当前为本地 mock，不走真实请求"<br>④ 固化构建：写清 `lessc` 版本与单行编译命令，并在 `ksaui.css` 头注释标注"由 ksaui.less 编译，勿手改"<br>⑤ 写 12 条关键交互走查清单（弹窗/Toast/表单提交/日期/颜色/上传/分页/选项卡/轮播/公告/表格/后台页签） |
| 验收 | 新人按清单可在 30 分钟内复现全部关键交互并判断通过与否；矩阵条目与 `Object.keys($.ksauiRenderTree)` 完全一致；`ksaui.css` 用记录的 `lessc` 重新编译后与仓库版差异可逐条解释 |
| 回滚点 | 全部为新增文件与新增页面，删除文件即回滚；不改任何现有文件的行为（`index.html` 仅移动 mock 代码） |

### 阶段 1 · 零行为变更修复（一项一提交）

| 项 | 内容 |
| --- | --- |
| 范围 | 修 R4（`@font-face` 补回 `font-family`，或确认 `--fontFamily` 不用该族后连同 44MB 无引用字重一起删除）、R3（`$.adminAjaxSubmit` 改用现有 `$.API`/`formSubmit` 实现，或删除并同步文档）、R12 的 table.js 部分（去掉隐式 `event`，用回调入参）、R9（`ksa.module.js` 的 `requireDir` 还原为脚本目录）、R13（要么让 `input[ks-type="select"]` 生效，要么从选择器移除并在文档标注不支持）<br>同时修 R15（版本标识统一到 3.0）、R16（文档三处漂移按代码更正） |
| 验收 | 每项给出"修复前/后"对照证据（控制台报错消失、DOM 快照差异、网络面板 URL 正确、字体在 Font 面板可见）；demo 与阶段 0 清单全量走查无回归 |
| 回滚点 | 每项独立 commit，单独 `revert` 不影响其他项；不触碰 `$.render` 注册、不改类名/属性名/函数签名 |

### 阶段 2 · 引擎与热路径（有可测收益的结构性改造）

| 项 | 内容 |
| --- | --- |
| 2.1 回声抑制 | 在 `K.attr/prop/val` 上增加"内部写入"标记（同一微任务内自写属性不再分派回该元素自身的规则），先只对 `ks-select`、`ks-page` 两条规则试点，其余规则保持现状 |
| 2.2 委托热路径 | `K.on(event, selector, cb)` 改为 `e.target.closest(selector)` 单次判定，去掉每次事件的 `selectorAll` 与路径遍历 |
| 2.3 收窄宽匹配 | 把 `[title]`、`[icon]` 移出 `combinedSelector`：改为在 `dispatchAttr` 或一次性惰性扫描中处理，避免每次突变都参与37段并集匹配 |
| 2.4 大函数外提 | `showDate`/`colorPicker`/`layer`/`Viewer` 内的纯子过程抽成 IIFE 顶部私有函数（不新建文件、不导出），仅降低单函数复杂度 |
| 验收 | 阶段 0 建立"渲染计时基线"（demo 侧加计数：每条规则回调次数、`flush` 次数、单次 `flush` 最长耗时）；插入 1000 行表格、连续 20 次分页点击后，回调次数下降且交互表现逐项一致（对比 DOM 快照 + 走查清单） |
| 回滚点 | 2.1 以内部开关控制（默认关闭→灰度开启），2.2/2.3/2.4 各为独立提交；任一出现回归可单独 revert 而不影响其余 |

### 阶段 3 · 能力扩展

| 项 | 内容 |
| --- | --- |
| 3.1 注册元数据化 | 每条组件规则补充元数据（标签、监听属性、尺寸支持、Vue 依赖），由注册表自动生成阶段 0 的矩阵与 `ignoredElements` 清单 |
| 3.2 Vue 依赖隔离 | `$.tpl` 缺 Vue 时抛可读错误；`ignoredElements` 由注册表生成且提供关闭开关，不再无条件改写全局 |
| 3.3 样式收敛 | 41 处 `!important` 与硬编码色值迁到 `:root` 变量；`font/` 只保留实际使用的字重，`module/` 删除两套未引用的 Vue/quill 产物 |
| 3.4 去 Vue 试点（可选） | `$.table` 增加一条纯 DOM 渲染路径，Vue 2 保留为可选增强；仅在 3.1-3.3 稳定后启动 |
| 验收 | 新组件仅通过注册元数据即可接入并出现在文档矩阵；老页面 HTML 零改动；`module/` 体积显著下降且无 404 |
| 回滚点 | 保留旧注册方式（直接 `$.render(selector, fn, monitor)`）为兼容入口；3.4 以"双路径开关"实现，默认走旧路径 |

---

## 4. 建议优先动手的前 3 件事

**第一件：阶段 0 的基线（矩阵 + 缺口页面 + mock 显式化）**
理由：团队规范把 `example/index.html` 定为唯一验收手段，但当前它既没有覆盖 `table/admin/area/Viewer/colorPicker`，又用假 `$.API` 屏蔽了全部网络分支（`index.html:1199`）。在这个基线上做任何重构，都无法区分"我改坏了"和"本来就没测到"。这一阶段零风险、可并行，且直接产出后面三个阶段都要用的判据。

**第二件：阶段 1 的五个确凿缺陷**
理由：风险最低而收益确定 —— 全局首选字体从未生效且 44MB 字体白装（R4）、后台提交必崩（R3）、Firefox 下表格行菜单失效（R12 的 table.js 部分）、ESM 接入必 404（R9）、宣传的 `input[ks-type="select"]` 实际无效（R13）。每项都能独立验证、独立提交、独立回滚，不触碰公共 API，适合作为"验证流程是否顺畅"的第一批真实改动。

**第三件：阶段 2 的 2.1 + 2.2（回声抑制 + 委托热路径）**
理由：这是后续所有性能与结构工作的地基，而落点非常集中 —— 2.1 只涉及 `dispatchAttr`/`renderCall` 与 `K.attr` 的写入标记，2.2 只涉及 `K.on` 的一个分支函数。先做这两项，才能让"组件内部写属性"重新变成安全的常规操作，否则阶段 3 的任何组件级改动都会继续叠加回声风险。

**明确不在这三件里做的事**：拆文件、引入打包、升级 Vue 3、改名/重写 `$.layer`。这些都属于阶段 2.4 之后，前提是阶段 0 的基线已经能证明行为不变。

---

## 5. 附：关键结论的复核方式

### 5.1 结构类

```bash
grep -c '\$\.render(' module/ksaui.js            # 37 条渲染规则
grep -n '\$\.plugin\.\w\+ *=' module/ksaui.js     # 7 个链式插件
grep -n '\$\.layer(' module/ksaui.js              # 10 处调用弹层
grep -rn '\$\.ajaxSubmit' . --include=*.js        # 只有 admin.js:37 的调用，无定义 ⇒ R3
grep -c 'ks-avatar\|ks-navbar\|ks-area\|ks-row' example/index.html   # 0 ⇒ R1 的覆盖缺口
```

### 5.2 样式与产物一致性（R4 / C9）

```bash
grep -o '\.[a-zA-Z_][a-zA-Z0-9_-]*' module/ksaui.less | sort -u > /tmp/a
grep -o '\.[a-zA-Z_][a-zA-Z0-9_-]*' module/ksaui.css  | sort -u > /tmp/b
comm -13 /tmp/a /tmp/b   # 仅 @ColorList 循环生成的 .ks-bg-* / .ks-text-* / .ks-tag-* 与 url 串噪声
comm -23 /tmp/a /tmp/b   # 仅 .ks-bg-@{color} 之类的插值片段与 mixin 名噪声
grep -n 'font-family' module/ksaui.less | head   # 第 8 行被注释 ⇒ R4
```

### 5.3 运行时（阶段 0 建立）

```js
// 控制台：核对注册表与监听属性集合，与矩阵比对
Object.keys($.ksauiRenderTree).length
[...new Set(Object.values($.ksauiRenderTree).flatMap(r => [...r.monitorAttrs]))]
// 预期 14 个：label/extra/value/data-value/disabled/min/max/step/total/current/unit/size/src/label-width
```

### 5.4 已知的"文档 ≠ 代码"点（改文档时一并处理）

| 文档表述 | 实际实现 |
| --- | --- |
| `$.require` 不会给无点名称补 `.js` | 会补：`ksa.js:3803` 的 `value.replace(/([^?#]*)(.*)$/, '$1.js$2')` |
| `example/static/` 含 `iris-theme.css`、`style.js` | 该目录只有 `page.css`、`page.js` |
| 仓库分支为 `master`/`dev` | 默认分支 `3.0` |
| `ksachange` 是 select 值变化后的内部同步事件 | `ksa.js:1125` 有触发，但全仓无任何订阅者 |
