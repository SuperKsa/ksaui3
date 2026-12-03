# 04 · 工具函数与通用能力

本文汇总 `module/ksaui.js` 中面向业务的静态方法（非组件渲染）。全部挂在全局 `$` 上，可直接调用。

---

## 1. 日期与时间

### 1.1 `$.times(str, F)` — 日期解析/格式化

`ksaui.js:1148-1178`

```js
$.times();                          // 当前时间对象
$.times(1700000000);                // 10 位时间戳（秒）
$.times(1700000000000);             // 13 位时间戳（毫秒）
$.times('2024年8月22日 10:30');      // 中文日期
$.times('2024-08-22', 'Y-m-d');      // "2024-08-22"
$.times(null, 'Y-m-d H:i:s');       // 当前时间格式化
```

返回对象：

```js
{Y, m, d, H, i, s, str, timestamp}   // 各字段补零为两位字符串（m/d/H/i/s）
```

格式符：`Y` 年、`m` 月、`d` 日、`H` 时、`i` 分、`s` 秒。实现方式是对格式串逐个替换（1173-1176）。

### 1.2 辅助函数

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.days(y, m)` | 1181 | 指定年月的天数 |
| `$.week(y, m, d)` | 1186 | 星期几，周日返回 7 |
| `$.showDate(target, format, callFun)` | 2372 | 弹出日期选择面板 |

`$.showDate` 说明：

- `target`：input 元素或任意元素（读取 `value` / `format` 属性）；
- `format`：默认取元素 `format` 属性，否则 `'Y-m-d H:i'`；根据是否包含 `Y`、`m`+`d`、`H`+`i`、`s` 决定显示年/月/日/时间面板；
- 再次点击同一 target 会关闭已打开的 layer（2376-2379）；
- `ks-date` 组件已自动绑定该函数（4295-4297），通常无需手动调用。

---

## 2. 金额、字节与颜色

### 2.1 金额与容量

| 方法 | 行号 | 示例 |
| --- | --- | --- |
| `$.currency(value, symbols)` | 1215 | `$.currency(1234567.891)` → `"1,234,567.891"`；`symbols` 前置符号 |
| `$.byte2str(bytes, decimals)` | 1197 | `$.byte2str(1536)` → `"1.5 KB"`（1024 进制，单位到 YB） |

### 2.2 颜色转换

| 方法 | 行号 | 输入 → 输出 |
| --- | --- | --- |
| `$.rgba2hex(rgba)` | 1225 | `{r,g,b,a}` → `#rrggbb`（或带透明度） |
| `$.hex2rgba(hex, a)` | 1253 | `#rrggbb` → `{r,g,b,a}` |
| `$.hex2hsb(hex)` | 1289 | hex → `{h,s,b,a}` |
| `$.rgba2hsb(rgba)` | 1302 | rgba → `{h,s,b,a}` |
| `$.hsb2rgba(hsb)` | 1345 | hsb → `{r,g,b,a}` |
| `$.rgba2str(rgba)` | 1400 | `{r,g,b,a}` → `rgba(...)` 字符串 |
| `$.colorPicker(domEle, changeFunc)` | 3550 | 为元素绑定颜色选择器面板，回调新颜色 |

颜色选择器内部读取元素的 `value` 属性，默认 `rgba(0,0,0,1)`；`ks-color` 组件已封装。

---

## 3. 后端接口协议 `$.API`

### 3.1 基本用法

```js
$.API(url, postdata, success, error, datatype, isBflow, contentType)
```

| 参数 | 说明 |
| --- | --- |
| `url` | 请求地址，自动追加 `ajax=1` |
| `postdata` | 对象/FormData；为空表示 GET |
| `success(result, rawResponse)` | 业务回调，只在响应含 `result` 字段时触发 |
| `error(err)` | 通讯错误、非标准返回时触发 |
| `datatype` | 默认 `json` |
| `isBflow` | 为真表示文件流上传（`processData:false`、`contentType:false`）；也可传函数作为上传进度回调 |
| `contentType` | `POST`（默认）/ `GET` / `JSON` |

`$.APIJSON`（1511）等价于 `contentType='JSON'`，数据会 `JSON.stringify` 后提交。

### 3.2 约定的响应结构

`ksaui.js:1429-1480`，后端返回：

```json
{
  "result": { "任意业务数据": "..." },
  "msg": "操作成功",
  "success": true,
  "confirm": false,
  "locationUrl": "/user/list",
  "KSAUI": { "type": "Dialog", "param": ["success", "标题", "内容"] }
}
```

前端行为：

| 字段 | 行为 |
| --- | --- |
| 无 `result` | 打印错误并走 `error` 回调 |
| `msg` + `success=true` | `$.toast(msg, 'success')`，完成后若存在 `locationUrl` 则跳转 |
| `msg` + `success=false` | `$.toast(msg, 'error')`，随后仍执行 `success(result, raw)` |
| `confirm=true` | 先弹 `$.Dialog('confirm', '提示信息', msg, ...)`，确认后再执行回调 |
| `KSAUI` | 服务端驱动前端弹窗：等价于执行 `$[KSAUI.type](...KSAUI.param)`（`Dialog` 会把业务回调追加为最后一个参数） |
| 请求失败 | `$.toast('ajax远端系统错误','error')` 并调用 `error` |

### 3.3 上传/表单辅助

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.objectToFormData(obj, parentKey, formData)` | 1538 | 对象 → FormData，嵌套对象转 `a[b]`，数组转 `a[0]`，`FileList` 转 `a[]` |
| `$.APIPOST(url, data, cb, progressCb, errCb)` | 1585 | 先 `objectToFormData` 再走 `$.API`，本质是带进度的 POST |
| `$.upload(name, files, url, cb, progressCb, errCb)` | 1995 | 文件上传；`files` 可为 `Blob`/`File`/input 元素；多文件自动把字段名改为 `name[]` |
| `$.ajaxWin(title, url)` | 1521 | 请求后把 `result` 渲染进 layer |
| `$.openWindow(option)` | 1122 | 全屏页面，参数同 `$.layer` |

`$.upload` 期望后端返回 `{List: [...]}` 时，`ks-pic` / `ks-file` 会据此生成缩略图或隐藏域（4617-4631、4699-4707）。

---

## 4. 图片处理

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.ImageLoadCall(src, cb)` | 1597 | 预加载图片，成功后回调 `img`，失败回调 `null` |
| `$.image_equal(w, h, maxW, maxH)` | 1616 | 等比缩放到限制尺寸内，返回 `{width, height}` |
| `$.imgZoom(file, maxWidth, maxHeight, cb)` | 3308 | 读取 input 文件 → canvas 压缩 → 回调 `File`（用于上传前压缩） |
| `$.Viewer(layerParams, tplObj, callFunc)` | 1634 | 图片查看器（Vue），详见 [03-ksaui-components.md](./03-ksaui-components.md#6-图片查看器-viewer) |

`imgZoom` 示例：

```js
$('input[type=file]').change(function () {
    $.imgZoom(this, 1920, 1080, function (file) {
        $.upload('upload', file, '/api/upload', function (res) {
            console.log(res);
        });
    });
});
```

---

## 5. HTML 生成与表单构建

### 5.1 `$.tag(tp, attrs, content, selfClose)`

`ksaui.js:2027-2049`，按需拼接标签，属性值为 `undefined`/`null` 时忽略；`true` 输出布尔属性；对象值输出内联样式（如 `style:{color:'red'}` → `style="color:red"`）。

```js
$.tag('div', {class: 'box', 'data-id': 1}, '内容');
// <div class="box" data-id="1">内容</div>
```

### 5.2 `$.selectToHtml(element, multiple)`

`2099-2236`：把原生 `select` 元素（或 select 的 JSON 数据）转换为 KSAUI 下拉列表 HTML，供 `showSelect`/自定义 select 复用。

相关内部函数：`option2json`（2120）、`options`（2150）、`select_json_html`（2179）、`select_html_json`（2214）。

### 5.3 `$.createForm(option)`

`3166-3306`，见 [03-ksaui-components.md](./03-ksaui-components.md#34-按钮与生成器)。

---

## 6. 动画与定时器

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.animateNumber(from, to, duration, steps, cb)` | 3478 | 数值滚动；`cb(当前值)`，结束时 `cb('end')`；返回 interval id |
| `$.animateProgress(bar, textEle, value, doneCb, stepCb)` | 3508 | 进度条动画（内部 500ms/30 步），记录 `animate_progress` 属性避免重复起点；进度 ≥100 时清除标记 |
| `$.timer(func, time, num, immed)` | 3898 | 综合定时器：`func(已运行毫秒)` 返回 `false` 或达到 `num` 次自动停止；`immed=true` 立即执行一次；返回 interval id |
| `$.resize(fn, ime)` | 222 | 窗口 resize 回调；`ime`：1 立即执行、2 DOM 就绪后执行、3 两者 |
| `$.AnimationFrame(numbers, times, cb)`（ksa.js:1391） | — | 基于 rAF 的数值动画 |

```js
// 每 200ms 执行，共 10 次，且立即执行第一次
var id = $.timer(function (elapsed) {
    console.log(elapsed);
    // return false; // 可提前终止
}, 200, 10, true);
```

---

## 7. 提示、校验与短信

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.showTip(obj, txt, click)` | 3097 | 悬浮提示；`txt` 缺省读取 `title`；自动上下翻转并避让右边界 |
| `$.checkMobile(val, isCN)` | 3972 | 手机号校验（默认中国大陆 11 位） |
| `$.btnBindSMSCode(sendBtn, mobileInput, type, api, callBack)` | 3923 | 绑定“获取验证码”按钮：校验手机号、防连点、请求 `api`（`{mobile, type}`）、按返回 `sendTime` 倒计时、恢复按钮 |
| `$.copy(text, showTip)`（ksa.js:3172） | — | 复制文本到剪贴板 |

`btnBindSMSCode` 期望接口返回 `{sendTime: 60}` 之类的倒计时秒数（3943-3957）。

---

## 8. 拖拽排序 `$.Drop(dom)`

`ksaui.js:3358-3468`

```html
<div id="sortable">
    <div>项目 A</div>
    <div>项目 B</div>
</div>
```

```js
$.Drop('#sortable');

$('#sortable').on('dragStart', function (e) {
    console.log('开始', e._KSA_Drop_Arg_.start);
});
$('#sortable').on('dragEnter', function (e) { /* 进入目标 */ });
$('#sortable').on('dragLeave', function (e) { /* 离开目标 */ });
$('#sortable').on('dragEnd', function (e) {
    var arg = e._KSA_Drop_Arg_;   // {start, end}
    console.log('把', arg.start, '放到', arg.end);
});
```

实现要点：

- 只对父元素的**一级子元素**设置 `draggable="true"`（3465）；
- 限制同一父级内拖拽（3409）；
- 使用 `_drag` / `_drag_in` 类与 `margin-left` 展示插入位置；
- 事件对象通过 `e._KSA_Drop_Arg_` 传递起止元素（3355、3377、3389）。

---

## 9. 本地缓存 `$.Cache`

`ksaui.js:246-281`，基于 `localStorage`：

```js
$.Cache('token');                       // 读取（不存在返回 undefined）
$.Cache('token', 'abc');                // 写入字符串
$.Cache('user', {id: 1}, 3600);         // 写入 JSON，3600 秒后过期
$.Cache('token', '');                   // 删除
```

- 对象自动序列化，并记录 `Key_jsjson` 标记；
- 过期时间记录在 `Key_Expired`；
- 读取时若已过期返回 `undefined`（不主动清除）。

`admin.js` 用 `$.Cache('adminframe')` 记住已打开的标签页（240-259）。

---

## 10. 其他

| 方法 | 行号 | 说明 |
| --- | --- | --- |
| `$.Position(centerObj, fellows)` | 288 | 浮层相对元素定位，自动上下/左右翻转 |
| `$.BackEvent(id, dom)` | 167 | 移动端后退关闭浮层 |
| `$.layerHide / layerHideF` | 318/304 | 关闭当前层 / iframe 内关闭父层 |
| `$.ZINDEX` | 19 | 全局层级计数器，自定义浮层可复用 |

---

## 11. 使用建议

1. **接口统一走 `$.API`**：它已经处理了 toast、确认框、跳转与服务端驱动弹窗，业务层只需关心 `result`。
2. **表单数据优先用 `$(form).formData()`**：自动处理文件、`name[]`、单选/多选，避免手写序列化。
3. **颜色/日期不要重复造轮子**：`ks-color`、`ks-date` 已封装转换与面板；需要独立调用时再用 `$.colorPicker`、`$.showDate`。
4. **定时器用 `$.timer`**：回调返回 `false` 即可自毁，减少 `clearInterval` 遗漏。
5. **上传进度**：`$.upload` / `$.APIPOST` 的 progress 回调参数为百分比整数，可直接写入 CSS 变量（组件内部就是这么做的，如 `--progress`）。
