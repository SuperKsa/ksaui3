# 03 · 组件库 `module/ksaui.js`

`ksaui.js`（约 5368 行）在 `KSA` 之上提供三层能力：

1. **声明式组件**：`ks-*` 自定义标签与 `type="ks-*"` 表单控件，自动渲染；
2. **命令式 UI**：`$.layer` / `$.Dialog` / `$.toast` / `$.openWindow` 等弹层体系；
3. **交互插件**：`showSelect` / `area` / `slide` / `announcement` 等 `$.plugin` 扩展。

所有内容均包裹在 `(function ($) { ... })(KSA)` 中（18 行起），启动流程见 [01-architecture.md](./01-architecture.md)。

---

## 1. 全局状态与组件注册表

### 1.1 全局字段（19-64 行）

| 字段 | 含义 |
| --- | --- |
| `$.ZINDEX` | 全局层级，初始 999，每创建一个 layer +10 |
| `$.WINID` | 弹窗层初始 ID |
| `$.W` / `$.H` | 当前窗口宽高（resize 时更新） |
| `$.mouseX` / `$.mouseY` | 鼠标坐标（PC） |
| `$.device` | `PC` / `MOBILE` |
| `$.isMobile` / `$.isWechat` | 设备/微信环境 |
| `$.IE` | IE 版本号（0 表示非 IE） |
| `$.ksauiRenderTree` | 渲染注册表 `{selector: {callback, monitor}}` |
| `$.UI__` | 版本信息（定义在根目录 `ui.js`：`{title: '凯撒UI2.0_cr', progress, progressText}`） |

### 1.2 声明式组件清单

注册代码集中在 `3998-5363`（IIFE 内），下表按源码顺序给出选择器、渲染函数行号与 `monitor`：

| 选择器 | 行号 | monitor | 说明 |
| --- | --- | --- | --- |
| `ks-form` | 4000 | — | 表单结构重排（label/content/extra） |
| `select[type=ks-select], input[ks-type=select]` | 4018 | `attr.value attr.data-value attr.disabled, html` | 下拉框增强（自定义列表/原生包装） |
| `input[type=ks-radio]` | 4104 | — | 单选框 |
| `input[type=ks-range]` | 4115 | — | 滑块 |
| `input[type=ks-checkbox]` | 4121 | — | 复选框（支持父级 `max` 限制） |
| `input[type=ks-checkbox-all]` | 4150 | — | 全选（支持半选 `indeter`） |
| `input[type=ks-switch]` | 4196 | — | 开关（隐藏域保存 1/0） |
| `input[type=ks-number]` | 4219 | — | 数字步进（长按连续加减） |
| `input[type=ks-date]` | 4284 | — | 日期选择（点击弹出 `$.showDate`） |
| `input[type=ks-color]` | 4300 / 4403 | — | 颜色选择（`$.colorPicker`） |
| `input[type=ks-text/ks-tel]` | 4310 | — | 文本/电话输入（图标、清除、联想 API） |
| `input[type=ks-password]` | 4384 | — | 密码（可见性切换） |
| `textarea[type=ks-textarea]` | 4431 | — | 多行文本（字数统计、自动增高） |
| `input[type=ks-area]` | 4458 | `attr.disabled` | 省市区选择 |
| `input[type=ks-pic]` | 4528 | — | 图片上传（预览、多图、进度） |
| `input[type=ks-file]` | 4644 | — | 文件上传（扩展名过滤、进度） |
| `ks-star` | 4732 | `attr.value` | 星级评分展示 |
| `.ks-slide` | 4744 | — | 轮播图（调用 `.slide()`） |
| `table.ks-table[fixed-height]` | 4750 | — | 固定表头表格 |
| `ks-btn[submit]` | 4800 | — | 提交按钮（绑定表单/回车） |
| `ks-btn[reset]` | 4818 | — | 重置按钮 |
| `ks-collapse` | 4840 | — | 折叠面板 |
| `ks-price` | 4882 | `attr.value attr.unit` | 价格展示（单位/小数/千分位） |
| `ks-card` | 4912 | `attr.label attr.size` | 卡片 |
| `ks-alert` | 4957 | — | 警示框 |
| `ks-avatar` | 4980 | `attr.label attr.src` | 头像 |
| `ks-page` | 4995 | `attr.total attr.current` | 分页器 |
| `ks` | 5086 | — | H5 主框架（有 `ks-side` 时横向排列） |
| `ks-navbar` | 5095 | — | 底部导航 + 内容切换 |
| `ks-row` | 5136 | — | 栅格行（含 `ks-col` 时 flex） |
| `ks-tab` | 5144 | `html` | 选项卡（支持触摸滑动） |
| `ks-tag[close], ks-tag[edit]` | 5240 | — | 可关闭/可编辑标签 |
| `[title]` | 5274 | — | 原生 title 转为自定义浮层提示 |
| `ks-progress` | 5287 | `attr.value` | 进度条 |
| `ks-announcement` | 5317 | — | 滚动公告 |
| `[icon]` | 5325 | — | `icon="xxx"` → 追加 `ri-xxx` 类 |
| `select[api][to]`（事件委托） | 5343 | — | 下拉联动 |

> 每个组件内部都有 `if (ele._KSAUIRENDER_[selector])` 幂等保护（见 90-95），重复插入不会重复包裹。

---

## 2. 弹层体系

### 2.1 `$.layer(option, pos, cover, showFun, closeFun, btnFun, initFun)`

`ksaui.js:371-770`。所有浮层的底层实现，参数 1 可以是 HTML 字符串、jQuery 元素或配置对象。

**核心配置项**（默认值见 437-461）：

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `el` | selector | `body` | 弹层挂载容器（`$.layerEL` 可全局覆盖） |
| `title` | html | null | 标题栏 |
| `content` | html/DOM | null | 内容 |
| `class` / `type` | string | '' | 附加类名；`type` 生成 `{class}_{type}` |
| `iframe` | url | null | iframe 地址，自动加 `ks-layer-iframe` 与 loading |
| `ajaxUrl` / `ajaxPost` / `ajaxCall` | url/obj/fn | null | 内容异步加载 |
| `pos` | number/selector/`'00'` | 5 | 九宫格定位（1-9），`00` 右侧滑入全屏，选择器则相对元素定位 |
| `cover` | 0/1/2/3/object | 0 | 遮罩：无/有/点击关闭/双击关闭/自定义 |
| `coverClass` | string | null | 遮罩附加类 |
| `btn` | string/object | null | 底部按钮；对象形式 `{key: '文字:颜色'}` |
| `btnFun` | function | — | 按钮回调 `(index, layerDom)`，返回 `false` 阻止关闭 |
| `outTime` | number | 0 | 自动关闭秒数 |
| `init` / `show` / `close` | function | — | 生命周期回调 |
| `closeBtn` | 0/1 | 1 | 右上角关闭按钮 |
| `backEvent` | 0/1 | 移动端 1 | 监听浏览器后退关闭 |
| `cache` | string | null | 缓存键，复用已有 layer |
| `height` / `maxHeight` / `width` | number/% | — | 内容区尺寸（百分比按可视区换算） |
| `bodyOver` | bool | true | 是否给容器加 `ks-body-layer-overflow` |
| `cancel` | bool | — | 关闭时是否为“取消”动作（按钮点击时写入） |

**返回对象**（587-611）：`{dom, coverDom, id, selector, option, width, height, cache, pos, resize(), close(), show()}`；同时 `layer.layerID` 可用。

```js
var ly = $.layer({
    title: '编辑',
    content: '<p>内容</p>',
    pos: 5,
    cover: 2,
    btn: {cancel: '取消', confirm: '保存:primary'},
    btnFun: function (index, dom) {
        if (index === 'confirm') { /* ... */ }
    }
});
// ly.close();
```

**层级与遮罩**：layer 使用 `id`，遮罩使用 `id - 5`（646），因此可在两者之间插入自定义元素。layer 动画类由 `pos` 映射（379-391：`ks-anim-up/right/down/left/scale`）。

### 2.2 `$.Dialog(type, ...)`

`ksaui.js:774-1066`，基于 `$.layer` 的语义化对话框，按第一个参数分派：

| 模式 | 调用签名 | 说明 |
| --- | --- | --- |
| 系统提示 | `$.Dialog('success'\|'error'\|'warning'\|'info', 标题, 内容或关闭回调, 按钮文字?)` | 内容为字符串时展示；为函数时作为关闭回调，第 4 参为按钮文字。warning/error 会追加提示时间戳，且遮罩为不可点击关闭（`cover=1`），success/info 允许点击遮罩关闭（`cover=2`）；warning 额外使用 `_warning` 遮罩样式；若已初始化 `$.player`，会播放 `warning`/`warning2` 音效（800-833） |
| 确认框 | `$.Dialog('confirm', 标题, 内容, 确认回调, 按钮文字或按钮对象?)` | 默认按钮 `{cancel:'取消', confirm:'确认:primary'}`；回调接收 layer 对象（837-853） |
| 输入框 | `$.Dialog('prompt', 标题, 占位文字, 默认值, 回调, 类型?)` | 类型：0=text，1=textarea，2=textarea 自动增高，3=新密码两次+旧密码（回调 `(新密码, 旧密码, layer)`）。文档注释还提到 4，但实现仅映射 0-3（865-915） |
| 表单框 | `$.Dialog('form', 标题, 表单配置, 回调, 确认按钮文字?)` | 配置交给 `$.createForm`；`{action, confirm, field:[...]}`；`action` 存在时走 `formSubmit`，否则回调 `(formData, layer)`（917-991） |
| 短信验证码 | `$.Dialog('smscode', 提示文字, {api, post}, 回调)` | 自动发送验证码、倒计时；回调收到 `{...接口返回, code}`（992-1052） |
| 普通弹窗 | `$.Dialog(标题, 内容, 自动关闭秒, 按钮文字, 按钮回调, 关闭回调)` | 默认模式（1053-1063） |

示例：

```js
$.Dialog('confirm', '删除确认', '确定删除该记录吗？', function (layer) {
    $.API('/api/delete', {id: 1}, function () {
        $.toast('删除成功', 'success');
        layer.close();
    });
    return false; // 阻止默认关闭，等接口返回后再关
});

$.Dialog('form', '新增用户', {
    field: [
        {name: 'username', type: 'text', label: '用户名', required: true},
        {name: 'role', type: 'select', label: '角色', option: {1: '管理员', 2: '普通用户'}}
    ]
}, function (data, layer) {
    $.API('/api/user/save', data, function () { layer.close(); });
    return false;
});
```

### 2.3 轻提示 `$.toast` / `$.toastHide`

`1077-1116`：

```js
$.toast(msg, tps, callFun, outTime, cover)
```

- `tps`：`info`（默认）/ `success` / `error` / `warning` / `loading`；
- `outTime` 默认 2 秒；`loading`、`warning` 强制不自动关闭；
- `loading` 默认带遮罩（`cover=1`），且不会自动消失，需调用 `$.toastHide()` 或关闭返回的 layer；
- 新 toast 出现前会先移除旧 toast（`$.toastHide()`）；
- 位置固定为 `pos:2`（顶部居中）。

### 2.4 其他弹层 API

| API | 行号 | 说明 |
| --- | --- | --- |
| `$.layerHide(id, callback)` | 318 | 关闭指定 layer，执行关闭回调 |
| `$.layerHideF()` | 304 | 在 iframe 内关闭父级 layer（配合 `parentlayerid`） |
| `$.openWindow(option)` | 1122 | 全屏页面（`pos:'00'`），自带返回按钮与标题栏 |
| `$.BackEvent(id, dom)` | 167 | 移动端“后退不跳页”机制：写入 hash，后退时移除对应浮层 |
| `$.Position(centerObj, fellows)` | 288 | 浮层相对元素自适应定位（上下左右翻转） |
| `$.showTip(obj, txt, click)` | 3097 | 自定义悬浮提示（`.ks-ftip`），自动避让窗口边缘 |
| `$.ajaxWin(title, url)` | 1521 | 请求接口后把返回内容放入 layer |
| `$.Viewer(layerParams, tplObj, callFunc)` | 1634 | 图片查看器：Vue 模板 + 缩放/拖拽/对比图，详见第 6 节 |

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

渲染逻辑（4000-4016）：

- `ks-form` 读取 `label-width`（数字自动补 `px`）；
- 每个 `ks-form-item` 被重排为 `ks-form-label` + `ks-form-content`（内部包一层）+ 可选 `ks-form-extra`；
- `required` 属性给 label 加必填样式；
- 处理完清空 `label/extra/required` 属性，避免重复渲染。

### 3.2 输入类控件

所有控件都支持 `type="ks-xxx"` 或 `ks-type="xxx"`（后者用于必须保留原生 type 的场景，如 `<select type="ks-select">`）。

| 控件 | 关键属性 | 行为 |
| --- | --- | --- |
| `ks-text` / `ks-tel` | `icon`/`iconleft`/`iconright`、`label`、`unit`、`clear`、`api` | 包裹 `.ks-input`；`clear` 显示清除按钮；`api` 启用输入联想（300ms 防抖 → `$.API` → 浮层列表，4363-4375） |
| `ks-password` | `style` | 眼睛图标切换明文/密文（4384-4401） |
| `ks-number` | `min`、`max`、`step`、`placeholder` | 上下按钮；长按 250ms 后每 60ms 连续步进；带小数位与极值处理（4219-4282） |
| `ks-textarea` | `maxlength`、`auto` | 字数统计 `n/maxlength`；`auto` 时高度随内容变化（4431-4456） |
| `ks-date` | `format`、`icon`、`iconleft`、`iconright` | 点击整块弹出日期面板（`$.showDate`）；移动端加透明覆盖层（4284-4298） |
| `ks-color` | `label`、`value`、`icon` | 带 `label` 时生成输入框组；否则色块 + `$.colorPicker`（4300/4403） |
| `ks-range` | `icon`、`color` | 原生 range 外观增强（4115） |
| `ks-area` | `province/city/area/town`（`id:名称`）、`maxlevel`、`api`、`disabled` | 隐藏域保存值，点击弹出地区选择；选择后回填四段隐藏字段（4458-4526） |
| `ks-pic` | `name`（以 `[]` 结尾=多图）、`value`（JSON 字符串）、`api`、`delapi`、`maxlength`、`zoom*` | 预览/上传/删除；上传返回 `{List:[{aid,src}]}`（4528-4642） |
| `ks-file` | `ext`（空格分隔）、`api`、`maxlength`、`text`、`multiple` | 文件名截断展示、扩展名提示、上传进度（4644-4713）。源码中的 `isFiles` 分支期望 `type="ks-files"`，但注册选择器只匹配 `ks-file`，该分支实际不可达；需要多选时直接加 `multiple` 属性 |

`ks-pic` 的 `value` 必须是**单引号**的 JSON（源码 `JSON.parse(attrs.value.replace(/'/g,'"'))`，4544），格式形如：

```html
<input type="ks-pic" name="pics[]" value="[{'id':101,'src':'/a.jpg'},{'id':102,'src':'/b.jpg'}]">
```

> 源码中缩放相关属性拼写不一致（读取 `zoomhidth`/`zoomheight`，回调使用 `zoomwidth`/`zoomweight`，4614-4616），使用缩放上传时建议以实际行为为准或直接传 `zoom` 触发默认 1920×1080。

图片/文件删除按钮由文档级委托处理（4716-4729）：`ks-pic-thumb > span[delapi]` → 确认框 → 调用 `delapi`。

### 3.3 选择类控件

| 控件 | 属性 | 行为 |
| --- | --- | --- |
| `select[type=ks-select]` | `open`、`value`、`data-value`、`disabled`、`deftext`、`multiple` | 默认包装为 `.ks-select` + 显示文字；带 `open` 时渲染为自定义下拉列表（`ks-list`），支持多选（4018-4099） |
| `input[type=ks-radio]` | `text`、`icon`、`color`、`name`、`value` | 包装 `label.ks-radio`，`change` 时广播 `KSADOMchange`（4104-4113） |
| `input[type=ks-checkbox]` | `text`、`icon`、父级 `max` | 包装 `label.ks-checkbox`；父级 `max` 限制最多选择数量（4121-4148） |
| `input[type=ks-checkbox-all]` | `name`、`selector` | 全选/半选；通过 `selector` 或所属 form 确定作用域；派发 `changeALL`（4150-4194） |
| `input[type=ks-switch]` | `text`（`关|开`）、`checked`、`name` | 生成隐藏 input 保存 `1/0`；`text` 用 `|` 分隔两种文案（4196-4217） |

**下拉联动**：`select[api][to]`（5343-5360）——选中后 POST `{value}` 到 `api`，把返回的 `[{id, value}]` 填充到 `to` 指定的 select 并触发 `change`。

### 3.4 按钮与生成器

| 组件 | 行号 | 说明 |
| --- | --- | --- |
| `ks-btn[submit]` | 4800 | 点击提交最近表单（或 `submit` 属性指定的表单）；表单内回车也提交 |
| `ks-btn[reset]` | 4818 | 清空 input/textarea，select 回到首项；支持 `reset` 指定目标 |
| `$.createForm(option)` | 3166 | 根据配置生成完整表单 HTML，支持 text/number/password/tel/color/textarea/switch/radio/checkbox/select/date/area/pic/file/hidden/纯 HTML/分组标题 |

`$.createForm` 配置：

```js
$.createForm({
    action: '/api/save',        // 可选，存在时配合 formSubmit
    class: 'ks-p2',
    field: [
        {name: 'title', type: 'text', label: '标题', required: true, placeholder: '请输入'},
        {name: 'type', type: 'select', label: '类型', option: {1: 'A', 2: 'B'}},
        {name: 'tags', type: 'checkbox', label: '标签', option: {a: 'A', b: 'B'}},
        {name: 'content', type: 'textarea', label: '正文', value: '默认内容'},
        '分组标题'
    ]
});
```

### 3.5 `$.plugin.formSubmit`

`ksaui.js:1934-1984`，链式调用：

```js
$('#myForm').formSubmit(function (result, raw) {
    // 返回 false 可阻止后续默认行为（关闭 iframe layer）
});
```

流程：

1. 若表单带 `confirm` 属性（空值表示“确认要提交该信息吗？”）先弹确认框；
2. 找到提交按钮并置为 loading（`btn-load` + disabled）；
3. `formData(true)` 收集数据，附带 `FORMID`；
4. `$.API(action + formsubmit=true, formData)`，成功后恢复按钮、触发回调；
5. 若当前处于 iframe layer（body 有 `parentlayerid`）且成功，自动关闭父 layer。

---

## 4. 展示与布局组件

### 4.1 容器类

| 组件 | 关键属性/结构 | 说明 |
| --- | --- | --- |
| `ks-card` | `label`、`icon`、`size`（`small`/`mini`） | 自动生成 `ks-card-title` / `ks-card-content`；`label`、`size` 变化时增量更新（4912-4954） |
| `ks-collapse` | 父级 `accordion`；子项 `active`、`label`、`icon-right`；子结构 `ks-collapse-title` | 点击标题展开/收起，高度用 CSS transition 动画；手风琴模式联动兄弟项（4840-4879） |
| `ks-tab` | `touch`；`ks-tab-title`（`ks-tab-title-item`）、`ks-tab-content`、`ks-tab-item[label]` | 无标题/内容容器时自动生成；`touch` 模式用 `translateX` 滑动并支持手势（5144-5237） |
| `ks` | 子级 `ks-side`、`ks-content`、`ks-navbar`、`ks-navbar-content` | H5 主框架；含 `ks-side` 时横向排列（5086-5093） |
| `ks-navbar` | `ks-navbar-item[key|href|active]` + `ks-navbar-content[key]` | 底部导航，切换显示对应内容区（5095-5133） |
| `ks-row` / `ks-col` | — | 栅格；含 `ks-col` 时自动加 `flex` 属性（5136-5141） |

### 4.2 展示类

| 组件 | 属性 | 说明 |
| --- | --- | --- |
| `ks-price` | `value`、`unit`、`split`、`color` | 自动拆分为 `<unit>` 与 `<small>` 小数；`split` 时整数部分千分位（4882-4909） |
| `ks-tag` | `close`、`edit`、`color`、`icon`、`size` | `close` 显示关闭按钮，回调可返回 `false` 阻止移除；`edit` 点击变为输入框，失焦后调用 `edit` 指定的全局函数（5240-5271） |
| `ks-alert` | `type`（success/error/info/warning）、`title`、`close` | 生成标题与关闭按钮，关闭时淡出后移除（4957-4977） |
| `ks-avatar` | `src`、`label` | 图片 / 文字 / 默认用户图标（4980-4992） |
| `ks-star` | `value`、`max` | 按 `max`（默认 5）生成星星，`value` 对应序号高亮（4732-4741） |
| `ks-progress` | `value`、`showtext` | 进度条宽度与文字位置；`[showtext] i` 控制百分比文字显隐（5287-5315；样式 `ksaui.less:5725`） |
| `ks-page` | `total`、`current`、`numbers`（默认 5）、`quick`、`disabled` | 分页器：首/上一页/页码/下一页/尾页；`quick` 显示跳页输入框；页码变化触发 `change` 事件（4995-5083） |
| `ks-empty` | — | 空状态占位（样式组件，`table.js` 使用） |

### 4.3 数据展示与轮播

| 组件 | 属性 | 说明 |
| --- | --- | --- |
| `table.ks-table[fixed-height]` | `fixed-height`（数字=最大高度；无值=自适应） | 拆分表头与表体为两个容器，滚动时表头固定；自动补 `colgroup` 同步列宽，监听 resize 重算百分比（4750-4795） |
| `.ks-slide` | `auto`（秒）、`card`、`control`、`status`、`progress`（颜色名或 1） | 轮播图，自动播放/左右按钮/指示点/进度条/触摸滑动（4744-4747 → 插件 2889） |
| `ks-announcement` | `time`（秒） | 上下滚动公告，结构要求 `<a><b><p>...</p></b></a>`，hover 暂停（5317-5321 → 插件 3063） |

### 4.4 通用增强

| 选择器 | 说明 |
| --- | --- |
| `[icon]` | 读取 `icon` 属性，追加 `ri-{name}` 类（5325-5330）。图标名见 `module/remixicon/index.html` |
| `[title]` | 把原生 `title` 转为 `.ks-ftip` 浮层，hover 时移除 title 防止浏览器原生提示叠加（5274-5285） |

---

## 5. 交互插件（`$.plugin.*`）

链式调用，`this` 为 `$` 集合：

| 插件 | 签名 | 说明 |
| --- | --- | --- |
| `formSubmit` | `.formSubmit(callback)` | 表单 AJAX 提交，见 3.5 |
| `listSelect` | `.listSelect(callback)` | 为 `ks-list` 列表项绑定选中逻辑；回调 `(value, text, valueData, item, event)`（2056-2092） |
| `showSelect` | `.showSelect(data, callback, multiple, layerOption)` | 弹出下拉菜单；`data` 可为 JSON、数组或原生 select 元素（2273-2365） |
| `showMenu` | `.showMenu(action, options)` | 绑定下拉菜单，`action` 为 `hover`/`click` 等；`options` 为 HTML 或 `{label, event}` 数组（2625-2700） |
| `area` | `.area(title, defaultData, callback, maxLevel, apiUrl)` | 地区选择，默认接口 `common/area`；回调 `{current, data}`（2725-2883） |
| `slide` | `.slide(options)` | 轮播（2889-3053） |
| `announcement` | `.announcement(timer)` | 滚动公告（3063-3095） |

### 5.1 `showSelect` 数据格式

```js
$('#btn').showSelect([
    {id: 1, value: '选项一'},
    {id: 2, value: '选项二'}
], function (value, text, valueData) {
    console.log(value, text, valueData);
}, false);
```

源码支持的键名转换见 `select_html_json` / `option2json`（2120-2214）：`id/value`、`value/text` 等均可识别。

### 5.2 `area` 数据格式

```js
$('#areaBtn').area('选择地区', {
    0: {id: 110000, name: '北京市', upid: 0, level: 0}
}, function (dt) {
    if (dt.isEnd) {
        console.log(dt.current, dt.data);
    }
}, 3);
```

- 层级：0 省、1 市、2 区县、3 城镇；
- 默认接口 `common/area`，请求参数携带 `upid` 等（2703-2724 注释）。

### 5.3 `slide` 属性

| 属性 | 说明 |
| --- | --- |
| `auto="5"` | 自动播放间隔（秒），0 关闭 |
| `card` | 卡片模式 |
| `control` | 左右切换按钮 |
| `status` | 指示点 |
| `progress="primary"` | 进度条及颜色 |

---

## 6. 图片查看器 `$.Viewer`

`ksaui.js:1634-1926`，基于 Vue 模板（需要 Vue 2）：

```js
$.Viewer({
    title: '图片预览',
    cover: 1,
    pos: 5,
    width: '90%',
    height: '90%'
}, {
    data: {
        image_src: '/a.jpg',
        comparison_src: '/b.jpg',   // 可选，对比图
        zoomStep: 0.02,
        zoomMax: 10,
        zoomMin: 0.1
    },
    tplCode_top: '',      // 查看器顶部自定义 HTML
    tplCode_bottom: ''    // 底部自定义 HTML
}, function (htmlDom, tplObj) {
    // 初始化完成回调
});
```

能力：滚轮缩放、拖拽平移、对比图分割线拖动、加载状态与错误提示。内部方法通过 `Object.assign(tplObj.methods, ...)` 注入（1735 起），模板字符串见 1692-1719。

---

## 7. 使用注意事项

1. **不要重复引入组件结构**：`ks-card`、`ks-form-item`、`ks-tab-item` 等会被自动包裹/重排，手写的 `ks-card-content` 若已存在则不会重复包裹（4918-4922）。
2. **monitor 属性是“重新渲染”而非“重建”**：例如修改 `ks-page` 的 `total` 会重新计算页码，但不会清空外部事件；组件内部用 `isMonitor` 分支做增量更新。
3. **属性写入请用 `$el.attr(...)` / `.prop(...)`**：直接 `setAttribute` 不会触发 `KSADOMchange`，部分组件不会刷新。
4. **与 Vue 共存**：`ks-*` 标签已在 `$.tpl` 中忽略；若在 Vue 模板中直接使用原生 `<select>`，请使用 `v-ks-select` 或 `$.tpl` 自动注入。
5. **移动端**：`$.isMobile` 会影响 layer 的后退关闭、数字输入的事件类型、日期控件覆盖层等；测试时需分别验证。
6. **弹层层级**：需要把元素插入 layer 与遮罩之间时，使用 `layer 的 z-index - 5` 范围内的值（如 `layer.id - 3`），源码已为此预留（layer=id，cover=id-5）。
