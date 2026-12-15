# 03 · 组件库 `module/ksaui.js`

`module/ksaui.js` 在 KSA 之上提供三层能力：

1. **声明式组件**：`ks-*` 标签、`type="ks-*"` 或 `ks-type="*"` 控件，由 `$.render` 自动增强；
2. **命令式 UI**：`$.layer`、`$.Dialog`、`$.toast`、`$.openWindow` 等；
3. **链式交互插件**：`formSubmit`、`listSelect`、`showSelect`、`showMenu`、`area`、`slide`、`announcement`。

整个文件是 `(function ($) { ... })(KSA)`，必须在 `ksa.js` 后加载。启动与 observer 细节见 [01-architecture.md](./01-architecture.md)。本文用选择器和函数名建立索引，不再列易过期的源码行号或总行数。

---

## 1. 全局状态与组件索引

### 1.1 全局字段

| 字段 | 含义 |
| --- | --- |
| `$.ZINDEX` | 全局层级计数，初始 999；创建非缓存 layer 时增加 10 |
| `$.WINID` | 弹窗层初始 ID 相关值 |
| `$.W` / `$.H` | 当前窗口宽高，resize 时更新 |
| `$.mouseX` / `$.mouseY` | PC 鼠标坐标 |
| `$.device` / `$.deviceView` | `PC` / `MOBILE` 及横竖屏状态 |
| `$.isMobile` / `$.isWechat` / `$.IE` | 移动设备、微信、IE 环境标记 |
| `$.ksauiRenderTree` | `{selector: rule}` 渲染注册表，rule 含 callback、monitor、monitorAttrs、monitorHtml、rendered |
| `$.UI__` | 可选桌面壳版本信息，定义在 `ui.js` |

### 1.2 声明式选择器

下表按功能归类；同一控件可能同时支持 `type` 与 `ks-type` 两种写法。`attr.*` / `html` 表示该规则声明的更新监听，未列出的属性不代表不能读取，而是变化后不会仅因 observer 自动调用该规则。

| 选择器/组件 | 更新监听 | 说明 |
| --- | --- | --- |
| `ks-form`、`ks-form-item` | `ks-form`：`attr.label-width`；`ks-form-item`：`attr.label attr.extra` | 表单结构、标签、额外说明与标签宽度；必填由 `required` 属性和全局样式展示 |
| `select[type="ks-select"], input[ks-type="select"]` | `attr.value attr.data-value attr.disabled, html` | 原生/自定义下拉增强、多选与列表同步 |
| `input[type="ks-radio"]` 及 `ks-type="radio"` | — | 单选外观与状态 |
| `input[type="ks-range"]` 及 `ks-type="range"` | — | range 外观与值同步 |
| `input[type="ks-checkbox"]` 及 `ks-type="checkbox"` | — | 复选框及父级 `max` 限制 |
| `input[type="ks-checkbox-all"]` 及 `ks-type="checkbox-all"` | — | 全选/半选与 `changeALL` |
| `input[type="ks-switch"]` 及 `ks-type="switch"` | — | 开关及隐藏域 1/0 |
| `input[type="ks-number"]` 及 `ks-type="number"` | `attr.value attr.min attr.max attr.step attr.disabled` | 步进按钮、长按连续调整、极值与精度 |
| `input[type="ks-date"]` 及 `ks-type="date"` | — | 点击打开 `$.showDate` |
| `input[type="ks-color"]` 及 `ks-type="color"` | `attr.value` | 颜色文本/输入组与 `$.colorPicker`；首次增强后通过 `data-ksa-color-bound` 保持更新命中，外部 value 同步输入框与预览且不重复绑定面板 |
| `input[type="ks-text"]`、`input[type="ks-tel"]` 及对应 `ks-type` | — | 图标、清除、单位/输入组和 `api` 联想 |
| `input[type="ks-password"]` 及 `ks-type="password"` | — | 密码可见性切换 |
| `textarea[type="ks-textarea"]`、`textarea[ks-type="textarea"]` | — | 字数统计、自动增高 |
| `input[type="ks-area"]` 及 `ks-type="area"` | — | 省市区/城镇选择与隐藏字段 |
| `input[type="ks-pic"]` 及 `ks-type="pic"` | — | 图片预览、多图、上传、删除 |
| `input[type="ks-file"]`、`input[type="ks-files"]` 及对应 `ks-type` | — | 单/多文件、扩展名、长度与上传进度 |
| `ks-star` | `attr.value` | 星级 |
| `.ks-slide` | — | 调用 `$.plugin.slide()` |
| `table.ks-table[fixed-height]` | — | 固定表头、列宽与滚动同步 |
| `ks-btn[submit]`、`ks-btn[reset]` | — | 提交/重置最近或指定表单 |
| `ks-collapse` | — | 折叠面板与手风琴 |
| `ks-price` | `attr.value attr.unit` | 金额、单位、小数和千分位 |
| `ks-card` | `attr.label attr.size` | 标题与内容结构、label/size 增量更新 |
| `ks-alert` | — | 警示框及关闭 |
| `ks-avatar` | `attr.label attr.src` | 图片/文字/默认头像 |
| `ks-page` | `attr.total attr.current` | 分页、页码与跳页 |
| `ks`、`ks-navbar`、`ks-row` | — | H5 框架、底部导航、栅格 |
| `ks-tab` | `html` | 选项卡结构与触摸切换；内部响应子节点变化 |
| `ks-tag[close], ks-tag[edit]` | — | 可关闭/可编辑标签 |
| `[title]` | — | 原生 title 转自定义提示 |
| `ks-progress` | `attr.value` | 进度条与文字 |
| `ks-announcement` | — | 滚动公告 |
| `[icon]` | — | 追加 `ri-{icon}` 图标类 |

运行时可在控制台查看 `$.ksauiRenderTree` 的实际规则和 monitor 集合。旧文档中的“某行号对应某组件”已失效，不应再作为修改或排查入口。

---

## 2. 弹层体系

### 2.1 `$.layer(option, pos, cover, showFun, closeFun, btnFun, initFun)`

所有浮层的底层实现。第一参可为配置对象、HTML 字符串或 KSA/DOM 内容；后续位置、遮罩和回调参数也可写入配置。

**核心配置**：

| 参数 | 类型/默认 | 说明 |
| --- | --- | --- |
| `el` | selector，默认 `body` 或 `$.layerEL` | 挂载容器；尺寸和位置相对该容器计算 |
| `title` | HTML | 标题栏 |
| `content` | HTML/DOM | `.ks-layer-content` 内容；动态组件插入后由 observer 接管 |
| `class` / `type` | 字符串 | 附加类；`type` 参与生成 `{class}_{type}` |
| `iframe` | URL | 创建 iframe 与 loading，load 后可通过 layer DOM 的 `iframe` 属性访问子 document body，并写入 `parentlayerid` |
| `ajaxUrl` / `ajaxPost` / `ajaxCall` | URL/数据/回调 | 首次创建时通过 `$.API` 加载内容；缓存命中不重新请求 |
| `pos` | `1`–`9`、`'00'`、selector，默认 `5` | 九宫格；`00` 为右侧全屏；selector 表示相对触发元素自适应定位 |
| `cover` | `0/1/2/3/object`，默认 0 | 无/遮罩/点击关闭/双击关闭；对象可设置 `top/right/bottom/left/event` 等 |
| `coverClass` | 字符串 | 遮罩附加类 |
| `btn` | 字符串或对象 | 字符串生成单个按钮；对象如 `{cancel:'取消', confirm:'保存:primary'}`，值支持 `文字:颜色` |
| `btnFun(index, layerDom)` | 函数 | 按钮点击；`this` 指向当前 layer 控制器，返回 false 阻止关闭。key 为 `cancel` 时设置取消标记；按钮 DOM 可从 `layerDom` 内查询。`layerDom.close()` 可直接关闭当前层，原有 `layerDom.layer.close()` 继续可用 |
| `outTime` | 秒，默认 0 | 大于 0 时自动关闭 |
| `init(layerDom, id)` | 函数 | DOM 创建后、插入流程中初始化；每次实际创建只执行一次，缓存复用不重新执行 |
| `show(layerDom, id)` | 函数 | 显示及定位后的回调；缓存 layer 再次显示也会按本次 option 调用 |
| `close()` / `hide()` | 函数 | 关闭后的业务/隐藏通知；取消路径与非取消路径有区别，见下文 |
| `closeBtn` | `0/1`，默认 1 | 右上角关闭按钮 |
| `backEvent` | `0/1`，移动端默认 1 | 是否纳入 hash 后退关闭 |
| `cache` | 唯一键 | 复用同一 layer 的 DOM 与实例 |
| `width` | 数字、`'80%'` 等 | 内容区宽度；数字按 px，百分比相对容器宽度换算 |
| `height` | 数字、百分比等 | 内容区固定高度；百分比扣除标题和底栏占用后换算 |
| `maxHeight` | 数字、百分比等 | 内容区最大高度；百分比使用同一可用高度基准 |
| `maxWidth` | 数字/字符串 | 内容区最大宽度，不做与 `width` 相同的百分比换算 |
| `bodyOver` | bool，默认 true | 是否给容器加 `ks-body-layer-overflow`，用于锁定滚动 |
| `position(layerDom)` | 函数 | 内置定位后的额外位置修正 |

返回对象包含 `id` / `layerID`、`dom`、`coverDom`、`option`、`cache`、`width`、`height`、`pos`、`resize()`、`close()`、`show()` 等。`resize()` 重新执行定位与尺寸计算。

**缓存复用**：

- 相同 `cache` 键再次调用时，从 `LayerObject` 找到旧实例并复用 DOM，不重新 `createDom`、不重新执行 `init`，也不重新请求 `ajaxUrl`。
- 缓存复用首次创建的内容、标题、底部按钮、遮罩和尺寸配置，不重新执行 `init`，也不重新请求 `ajaxUrl`。再次调用可更新定位、自动关闭、滚动锁以及 `show` / `close` / `btnFun` 等行为回调；需要更换标题、按钮、遮罩或尺寸时，应使用新的 `cache` 键。
- 缓存关闭时只隐藏 layer 和遮罩，不删除 DOM 或 `LayerObject`；非缓存关闭在动画后移除并删除登记。

**滚动与关闭**：

- 多层同时打开时，容器的 `ks-body-layer-overflow` 由 `syncLayerOverflow(container)` 重新计算：仍有可见、未隐藏且 `bodyOver !== false` 的 `.ks-layer` 时保留，否则移除。关闭或缓存隐藏其中一层不会误解除其他层的锁定；缓存实例跨容器迁移时也会重新检查旧容器。
- `R.close()` 调用 `$.layerHide(this.ID)`，不把 `option.close` 再作为第二参传入。右上角、遮罩、ESC、自动关闭和实例 `close()` 因而沿用同一套关闭流程：重复进入关闭时，已有 `ks-anim-hide` 的实例直接返回；关闭动画期间重新 `show` 会使旧收尾失效。未被重新显示打断时，直接调用 `$.layerHide(id, fun)` 传入的 `fun(Id)` 在动画结束后执行一次，并与非 `cancel` 路径的 `option.close()` 分别执行；同一业务函数不要同时传给两处。
- 底部 `cancel` 按钮会把本次 `option.cancel` 设为 true，此路径跳过 `option.close`；`option.hide` 仍执行。
- ESC 从后向前关闭当前可见且未在关闭动画中的最上层 `.ks-layer`，会跳过缓存隐藏的弹层；移动端可通过 `$.BackEvent` 处理后退。

```js
var ly = $.layer({
    title: '编辑',
    content: '<p>内容</p>',
    width: 640,
    maxHeight: '80%',
    pos: 5,
    cover: 2,
    btn: {cancel: '取消', confirm: '保存:primary'},
    btnFun: function (index, dom) {
        if (index === 'confirm') {
            // 返回 false 可保持弹窗打开，待异步完成后再关闭
            return false;
        }
    }
});
// ly.close();
```

### 2.2 `$.Dialog(type, ...)`

| 模式 | 签名要点 | 说明 |
| --- | --- | --- |
| 系统提示 | `$.Dialog('success'\|'error'\|'warning'\|'info', title, contentOrClose, buttonText?)` | 第三参为字符串时作为内容；为函数时作为关闭回调，第四参可设按钮。warning/error 会附加提示时间，遮罩为不可点闭的 cover=1；success/info 为 cover=2。存在 `$.player` 时 warning/error 播放提示音 |
| 确认 | `$.Dialog('confirm', title, content, onConfirm, buttonTextOrObject?)` | 默认 `{cancel:'取消', confirm:'确认:primary'}`；确认回调接收 layer，返回 false 阻止关闭；遮罩 cover=1、`maxWidth:'80%'` |
| 输入 | `$.Dialog('prompt', title, placeholder, defaultValue, callback, type?)` | `0` 单行 text，`1` textarea，`2` 自动增高 textarea，`3` 新密码两次 + 旧密码；type 3 回调为 `(newPassword, oldPassword, layer)`，其他为 `(value, layer)` |
| 表单 | `$.Dialog('form', title, formConfig, callback, confirmText?)` | `formConfig` 交给 `$.createForm`；有 `action` 时走 `formSubmit`，成功且回调未返回 false 时关闭；无 action 时回调 `(formData, layer)`，返回 false 阻止关闭 |
| 短信验证码 | `$.Dialog('smscode', description, {api, post}, callback?)` | 初始化即请求发送接口；`$.API` 的 `result` 中需有 truthy `success` 和 `sendTime` 才进入倒计时，否则恢复按钮。确认后把输入的 `code` 加到所保存的 `result` 对象并调用 callback |
| 普通弹窗 | `$.Dialog(title, content, outTime, buttonText, btnFun, closeFun)` | 不走上述语义模式时的默认分支 |

```js
$.Dialog('confirm', '删除确认', '确定删除？', function (layer) {
    $.API('/api/delete', {id: 1}, function () {
        layer.close();
    });
    return false; // 先不自动关闭
});
```

### 2.3 Toast 轻提示与堆积模式

```js
$.toast(msg, tps, callFun, outTime, cover, stack);
```

- `tps`：`info`（默认）、`success`、`error`、`warning`、`loading`。
- 普通模式默认 `outTime=2` 秒；未显式传时长时，`loading` 与 `warning` 为 0（常驻）。`loading` 还强制 `cover=1`。
- 普通模式创建新 toast 前调用 `$.toastHide()` 清理已有提示；位置为顶部居中，`bodyOver:false`。
- 第六参 `stack === true` 或 `stack === 'stack'` 时进入堆积模式，返回 `$.toast.stack(...)` 的实例。
- 普通模式返回 layer 对象；堆积模式返回 `{id, dom, close()}`，不是完整 `$.layer` 返回对象。

```js
$.toast('已保存', 'success');
const item = $.toast('正在上传', 'loading');
item.close();

$.toast.stack('第一条', 'success', onClose, 4);
$.toast('第二条', 'info', null, 6, 0, true); // 第六参开启堆积
$.toast.stack.closeAll();                    // 只关闭堆积消息
$.toastHide();                               // 关闭普通 toast 和全部堆积消息
```

堆积模式由独立容器和记录 Map 管理，每次调用新增一条，各条独立计时；默认 2 秒后自动关闭，`loading` 默认常驻并应通过实例或 `$.toastHide()` 关闭。鼠标悬停或聚焦暂停，移出后继续；每条提供关闭按钮，显式传 0 的非 loading 消息也可点击消息体关闭。关闭时播放退出动画，其他条目平滑上移。`$.toastHide()` 会同时清理普通与堆积提示，并触发各自关闭回调。

### 2.4 其他浮层 API

| API | 说明 |
| --- | --- |
| `$.layerHide(id, callback)` | 按 layer ID 关闭/隐藏，语义见 2.1 |
| `$.layerHideF()` | iframe 内根据 body 的 `parentlayerid` 调用父窗口 `$.layerHide` |
| `$.openWindow(option)` | 基于 `pos:'00'` 的全屏页面，自带标题/返回结构 |
| `$.BackEvent(id, dom)` | 移动端 hash 后退与浮层关闭登记 |
| `$.Position(centerObj, fellows)` | 浮层相对元素定位与边界翻转辅助 |
| `$.showTip(obj, txt, click)` | `.ks-ftip` 自定义悬浮提示 |
| `$.ajaxWin(title, url)` | 通过 `$.API` 请求后把 `result` 放入 layer；要求响应含 `result` |
| `$.Viewer(layerParams, tplObj, callFunc)` | Vue 2 图片查看器，见第 6 节 |

---

## 3. 表单体系

### 3.1 `ks-form` / `ks-form-item`

```html
<ks-form label-width="110">
  <ks-form-item label="用户名" required extra="3-20 个字符">
    <input type="ks-text" name="username" placeholder="请输入">
  </ks-form-item>
</ks-form>
```

`ks-form` 将数字 `label-width` 按 px 处理；`ks-form-item` 生成 label、content 和可选 extra 结构。`label`、`extra` 属性变化有对应更新逻辑，`required` 保留在 `ks-form-item` 上并由全局必填样式展示，重复渲染由规则级 WeakSet 与组件内部结构检查共同避免。

`ks-form`、`ks-input-group`、`ks-page` 支持 `size="small|mini"`，尺寸通过 `--item-height`、`--item-line-height`、`--item-padding-x` 和 `--item-icon-size` 继承到内部原生 input、模拟 select、按钮、日期、颜色、密码、多行文本、地区、文件、Range、单选、复选和开关；单独设置在控件或其生成包装层上的 `size` 也使用同一组变量。默认高度为 28px，small 为 20px，mini 为 16px；无文字开关轨道通过 `min(24px, var(--item-height))` 随尺寸收敛。`ks-form-content` 设置 `min-width:0`，允许复杂输入组在窄容器内收缩文本区而不是把表单项撑出边界。输入组中的文本输入区占用剩余空间，select、按钮和状态控件保持固有宽度，相邻控件通过 1px 边框和 -1px 重叠合并分隔线。

### 3.2 输入控件

| 控件 | 关键属性 | 行为与数据约定 |
| --- | --- | --- |
| `ks-text` / `ks-tel` | `icon/iconleft/iconright`、`label`、`unit`、`clear`、`api` | 包裹 `.ks-input`；`clear` 提供清除；`api` 输入时以 `{keyword}` 请求，并期望业务 `result.list` 中含 `title/value` |
| `ks-password` | 图标、样式 | 明文/密文切换 |
| `ks-number` | `min/max/step`、精度相关属性 | 上下按钮与长按连续调整；每次数值写入各触发一次 input/change，释放按钮不会重复触发；受 min/max 限制，小数保留 step 的小数位，整数仍可保留 `08` 形式的前导零 |
| `ks-textarea` | `maxlength`、`auto` | 字数统计与自动高度 |
| `ks-date` | `format`、图标 | 默认格式 `Y-m-d H:i`，点击调用 `$.showDate` |
| `ks-color` | `label`、`value`、图标 | 原生颜色输入或输入组；`$.colorPicker` 提供面板 |
| `ks-range` | `min/max/step/value`、颜色 | 原生 range 外观与 KSA 值/事件同步 |
| `ks-area` | 层级数据、`maxlevel`、`api`、`disabled` | 隐藏域保存选择结果；每次完成一级选择会推进层级并创建对应 `name[province|city|area|town][id|name]` 字段，快速切换时丢弃旧请求；默认地区接口为 `common/area`，请求参数含 `id`、`level` |
| `ks-pic` | `name`、`value`、`api`、`delapi`、`maxlength`、`zoom*` | `name` 以 `[]` 结尾表示多图；初始 `value` 使用 JSON 数组字符串，历史格式常用单引号，解析时转换为双引号；上传成功回调读取业务数据中的 `List` |
| `ks-file` / `ks-files` | `ext`、`api`、`maxlength`、`multiple` | `ks-files` 自动加 multiple；`ext` 空格分隔并转成 accept 扩展名；有 `api` 时移除原文件输入的 name，上传后用隐藏字段保存返回的 `aid` |

图片初始值示例（**示例格式**，不是后端统一协议）：

```html
<input type="ks-pic" name="pics[]"
       value="[{'id':101,'src':'/a.jpg'},{'id':102,'src':'/b.jpg'}]">
```

上传接口的组件级约定：`$.upload` 仍要求 `$.API` 意义上的合法外层响应，并把 `result` 传给回调；`ks-pic` / `ks-file` 再检查该业务对象的 `List`，逐项使用 `aid`、`src`。如果上传接口返回的是其他文件对象结构，应在自己的适配接口中转换成组件所需形状，或使用上传 API 返回的实际字段自行渲染；不能假定所有上传服务都提供 `List`。

图片/文件删除由 `ks-pic-thumb > span[delapi]` 的文档级事件处理：确认后调用 `delapi`，并检查原始响应的 `success` 决定是否移除缩略图。

### 3.3 选择类控件

| 控件 | 要点 |
| --- | --- |
| `select[type="ks-select"]`、`input[ks-type="select"]` | 包装为显示区/下拉列表；支持 `value`、`data-value`、`disabled`、`deftext`、`open`、`multiple`；`html` 或 value/disabled 属性变化会更新 |
| `ks-radio` | 包装 label，同步选中状态与 `KSADOMchange` |
| `ks-checkbox` | 支持父容器 `max` 限制 |
| `ks-checkbox-all` | 通过 `selector` 或所在表单确定范围，处理全选/半选并广播 `changeALL` |
| `ks-switch` | 生成保存 1/0 的隐藏 input；`text="关\|开"` 以 `\|` 分隔两种文案 |

**下拉联动**：实际委托选择器是 `.ks-select > select[api]`，并要求该 select 同时有 `to` 属性。选中后向 `api` POST `{value}`，`$.API` 把 `result` 作为选项数组遍历；每项读取 `id` 作为 option value、`value` 作为显示文字，再写入 `to` 指向的 select 并触发 change。空数组会生成“暂无”选项。这里的 `id/value` 是联动接口的局部约定；`showSelect` 的其他键名兼容由 `select_html_json` / `option2json` 处理，不能套用到该联动分支。

### 3.4 按钮与 `$.createForm`

- `ks-btn[submit]`：点击提交最近表单，也可用 `submit` 属性指定目标；表单内回车同样走提交逻辑。
- `ks-btn[reset]`：清空 input/textarea、取消 radio/checkbox 并恢复 select 首项，同时同步 switch 隐藏域、Range 和颜色视图；可用 `reset` 指定目标，按钮初始化只绑定一次。
- `$.createForm(option)`：根据 `field` 配置生成表单 HTML，支持 text/number/password/tel/color/textarea/switch/radio/checkbox/select/date/area/pic/file/hidden、纯 HTML 和分组标题。

```js
$.createForm({
    action: '/api/save',
    class: 'ks-p2',
    field: [
        {name: 'title', type: 'text', label: '标题', required: true},
        {name: 'type', type: 'select', label: '类型', option: {1: 'A', 2: 'B'}},
        {name: 'tags', type: 'checkbox', label: '标签', option: {a: 'A', b: 'B'}},
        {name: 'content', type: 'textarea', label: '正文'},
        '分组标题'
    ]
});
```

### 3.5 `$.plugin.formSubmit`

```js
$('#myForm').formSubmit(function (result, rawResponse) {
    // 返回 false 阻止后续自动关闭等行为
});
```

流程：

1. 表单 `confirm` 属性存在时先确认；空值使用默认确认文案，也可写自定义提示。
2. 查找 submit 按钮并进入 loading/disabled 状态。
3. `formData(true)` 收集为 `FormData`；表单有 id 时追加 `FORMID`。
4. 通过 `$.urlAdd(action, 'formsubmit=true')` 在 query 中加入 `formsubmit=true`，再调用 `$.API` 提交。`formsubmit=true` 是给后端识别“表单提交”的标记，不改变 `$.API` 的响应 envelope 要求。
5. 关闭 loading、恢复按钮，执行回调；回调返回 false 时停止后续默认行为。
6. 仅当业务结果为对象、原始响应 `success` 为真且当前处于 iframe layer（body 有 `parentlayerid`）时调用 `$.layerHideF()`。HTTP/业务失败会恢复按钮；`success=false` 时不会因该分支自动关闭。

---

## 4. 展示与布局组件

### 4.1 容器与选项卡

| 组件 | 关键结构/属性 | 说明 |
| --- | --- | --- |
| `ks-card` | `label`、`icon`、`size=small/mini` | 生成标题与内容区；label/size 走增量更新，已有内容结构不重复包裹 |
| `ks-collapse` | 父级 `accordion`；项上 `active/label/icon-right`；`ks-collapse-title` | 展开/收起与手风琴联动 |
| `ks-tab` | `touch`；`ks-tab-title`、`ks-tab-title-item`、`ks-tab-content`、`ks-tab-item[label]` | 自动补结构，支持触摸滑动；监听内部 `html` 变化 |
| `ks` | `ks-side`、`ks-content`、`ks-navbar` 等 | H5 主框架，含侧栏时横向布局 |
| `ks-navbar` | `ks-navbar-item[key/href/active]` 与 `ks-navbar-content[key]` | 底部导航切换对应内容 |
| `ks-row` / `ks-col` | — | 含 `ks-col` 时启用 flex 栅格 |

### 4.2 数据展示

| 组件 | 属性 | 说明 |
| --- | --- | --- |
| `ks-price` | `value/unit/split/color` | 拆分整数/小数与单位；`split` 启用千分位，监听 value/unit |
| `ks-tag` | `close/edit/color/icon/size` | 关闭和编辑；编辑完成后调用 `edit` 指定的全局函数 |
| `ks-alert` | `type=success/error/info/warning`、`title`、`close` | 标题、关闭按钮与淡出移除 |
| `ks-avatar` | `src/label` | 图片、文字或默认图标，监听 src/label |
| `ks-star` | `value/max` | 默认 max=5，监听 value |
| `ks-progress` | `value/showtext` | 进度宽度和百分比文字，监听 value |
| `ks-page` | `total/current/numbers/quick/disabled` | 页码、首尾页、跳页；页码变化触发 change，外部 `current` 更新会同步页码窗口、边界按钮和 quick 输入框且不触发 change；组件不会重复写入相同 current 而形成 observer 循环 |
| `ks-empty` | — | 空状态样式，`table.js` 也会使用 |

### 4.3 表格、轮播与公告

- `table.ks-table[fixed-height]`：拆分表头表体并生成两套 colgroup，固定高度由属性值控制。`fixed-height` 解析为大于 0 时只设置表体 `max-height`；为 0、负数或无法解析时，才按首行和容器宽度计算百分比并绑定窗口 resize，更新写入表头 colgroup，通过 `requestAnimationFrame` 合并到同一帧。表头表格同步表体内容宽度，横向滚动时表头容器跟随 `scrollLeft`，避免宽表只有表体可滚动而表头不动。只有后续某次 resize 回调执行时发现表格已移除，才跳过布局计算并解绑该实例的 resize 处理；移除表格本身不会立即自动解绑。它是静态表格增强，不等同于 Vue 数据表格 `$.table`。
- `.ks-slide`：把元素交给 `.slide()`，支持 `auto`（秒）、`card`、`control`、`status`、`progress` 和触摸滑动。
- `ks-announcement`：交给 `.announcement()`，`time` 为滚动间隔/时长配置；结构应为滚动容器和每条公告内容，具体 DOM 由插件初始化。
- `[title]`：hover 时转为 `.ks-ftip` 并移除 title，避免浏览器原生提示叠加。
- `[icon]`：根据 `icon` 属性追加 Remix Icon 类。

---

## 5. 链式交互插件

| API | 说明 |
| --- | --- |
| `.formSubmit(cb)` | 表单 AJAX 提交，见 3.5 |
| `.listSelect(cb)` | 为 `ks-list` 项绑定选择逻辑，回调 `(value, text, valueData, item, event)` |
| `.showSelect(data, cb, multiple, layerOption)` | 弹出选择列表；data 可为 JSON、数组或原生 select；内部使用 `select_html_json`、`option2json` 等转换 |
| `.showMenu(action, options)` | `hover`/`click` 菜单；options 可为 HTML 或 `{label, event}` 配置 |
| `.area(title, defaultData, cb, maxLevel, apiUrl)` | 地区选择；层级为 0 省、1 市、2 区县、3 城镇，回调包含当前项和数据；默认 `common/area` |
| `.slide(options)` | 轮播实现 |
| `.announcement(timer)` | 公告滚动实现 |

`showSelect` 示例：

```js
$('#btn').showSelect([
    {id: 1, value: '选项一'},
    {id: 2, value: '选项二'}
], function (value, text, valueData) {
    console.log(value, text, valueData);
}, false);
```

---

## 6. 图片查看器 `$.Viewer`

`$.Viewer(layerParams, tplObj, callFunc)` 基于 Vue 2 模板，因此必须先加载 Vue 2。`tplObj.data` 可提供：

- `image_src`：主图；
- `comparison_src`：可选对比图；
- `zoomStep`、`zoomMax`、`zoomMin`：缩放参数；
- 顶部/底部自定义模板代码。

能力包括滚轮缩放、拖拽平移、对比分割线、加载状态和错误提示。初始化完成回调为 `(htmlDom, tplObj)`。它不是无 Vue 的纯 DOM 组件。

---

## 7. 使用注意事项

1. **不要依赖旧渲染标记或行号**：幂等状态在每条规则的 `WeakSet rendered` 中；定位组件请用选择器与 `$.render` 注册项。
2. **属性更新分两条链路**：直接 `setAttribute()` 可触发 observer 的 `attr.*` 组件更新，但不会主动触发 KSA 的 `KSADOMchange`，因此 `K.DOMchange` 订阅不一定执行。推荐统一用 `$el.attr()` / `.prop()` / `.val()`，详见 [01-architecture.md](./01-architecture.md#4-状态同步ksa-事件与-mutationobserver-是两条链路)。
3. **`val` 与 `attr.value` 不同**：`K.val()` 触发 `val`，组件若监听 `attr.value`，不会仅因 `val()` 就收到该属性更新回调。
4. **Vue 版本**：`$.Viewer`、`$.table`、`$.tpl` 使用 Vue 2 API，不要直接换成 Vue 3 运行时。
5. **上传响应**：`List/aid/src` 是旧图片/文件控件的业务字段约定，不是 `$.API` 通用顶层协议，也不是所有上传后端都会返回。
6. **弹层关闭**：缓存实例再次打开时重新应用最近配置；多层滚动锁定和单次关闭回调按第 2.1 节理解，不要用旧版“每层关闭都清空 body class”的行为推断现状。
