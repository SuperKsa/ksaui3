# 04 · 工具函数与后端通信

本文汇总 `module/ksaui.js` 中面向业务的静态方法，并重点说明 `$.API` 的真实请求、响应和错误分支。函数均挂在全局 `$` 上；底层 `$.ajax`、`$.urlAdd`、FormData 转换位于 `ksa.js`。

---

## 1. 日期与时间

### 1.1 `$.times(str, format)`

```js
$.times();                            // 当前时间对象
$.times(1700000000);                  // 10 位秒级时间戳
$.times(1700000000000);               // 13 位毫秒时间戳
$.times('2024年8月22日 10:30');        // 中文日期
$.times('2024-08-22', 'Y-m-d');
$.times(null, 'Y-m-d H:i:s');         // 当前时间格式化
```

返回对象包含 `Y、m、d、H、i、s、str、timestamp` 等字段；月、日、时、分、秒通常补零为两位。格式符为 `Y` 年、`m` 月、`d` 日、`H` 时、`i` 分、`s` 秒。

### 1.2 日期辅助

| API | 说明 |
| --- | --- |
| `$.days(y, m)` | 指定年月的天数 |
| `$.week(y, m, d)` | 星期几，周日返回 7 |
| `$.showDate(target, format, callFun)` | 日期/时间选择面板；target 可为 input 或带 value/format 的元素，再次点击同一 target 可关闭 |

`$.showDate` 默认格式为 `Y-m-d H:i`，根据格式中是否包含 `Y`、`m+d`、`H+i`、`s` 决定显示哪些面板。`ks-date` 已自动绑定，通常无需手动调用。

---

## 2. 金额、字节与颜色

| API | 说明 |
| --- | --- |
| `$.currency(value, symbols)` | 千分位格式化，`symbols` 为前置符号 |
| `$.byte2str(bytes, decimals)` | 1024 进制容量字符串，单位到 YB；默认 decimals 为 0 |
| `$.rgba2hex(rgba)` | `{r,g,b,a}` → hex |
| `$.hex2rgba(hex, a)` | hex → `{r,g,b,a}`，默认 alpha 为 1 |
| `$.hex2hsb(hex)` / `$.rgba2hsb(rgba)` | 转为 `{h,s,b,a}` |
| `$.hsb2rgba(hsb)` | HSB → RGBA |
| `$.rgba2str(rgba)` | 转为 `rgba(r,g,b,a)` |
| `$.colorPicker(domEle, changeFunc)` | 为元素绑定颜色面板并回调新颜色 |

`ks-color` 已封装常用颜色输入；独立使用颜色选择器时，元素的 `value` 是重要输入。

---

## 3. 后端通信 `$.API` 与其数据格式

### 3.1 调用签名与请求格式

```js
$.API(url, postdata, success, error, datatype, isBflow, contentType);
$.APIJSON(url, postdata, success, error, datatype, isBflow);
$.APIPOST(url, postData, callFun, progressFunc, errFunc);
```

| 参数 | 实际行为 |
| --- | --- |
| `url` | 用 `$.urlAdd(url, {ajax:1})` 保留原 query 并追加 `ajax=1`；当前 `ksa.js` **不再添加**旧文档中的 `KAJAX=true` |
| `postdata` | 对象、`FormData`、字符串、`null` 等；是否序列化由 `$.ajax` 和请求方法决定 |
| `success(result, rawResponse)` | 业务回调；第一个参数是 `raw.result`，第二个是完整响应对象。只有通过下述 `result` 检查及确认流程后才执行，**不代表 `success:true`** |
| `error(payload)` | 响应对象缺少 `result` 时收到完整响应对象；XHR HTTP/网络/超时失败时收到底层 `$.ajax` error 的第一个参数（通常为响应文本，不是完整 XHR）。缺少 `result` 时 `$.API` 不统一弹错误提示；XHR 失败时会统一提示 |
| `datatype` | 默认 `'json'`，传给 `$.ajax`；也可用 `html` 等，但 `$.API` 的业务分支要求解析结果为对象 |
| `isBflow` | 真值时在 `$.API` 内设置上传相关选项；若为函数，则作为 `progress(percent)`。实际上传应传 `FormData`，`$.upload` 已这样做 |
| `contentType` | `$.API` 第 7 参，默认 `'POST'`；可为 `'GET'`、`'POST'`、`'JSON'`。`$.APIJSON` 固定传 `'JSON'` |

**方法与编码**：

- **默认调用是 POST，不是“postdata 为空就 GET”**。即使 `postdata` 为空，`$.ajax` 也会准备空对象并在 POST 分支转成空 `FormData`。
- 普通对象 POST 默认转为 `multipart/form-data` 的 `FormData`（由 XHR 自动补 boundary），不是 JSON，也不是 urlencoded。`$.toFormData()` 对浅层嵌套对象使用 `key[sub]`。
- `FormData` 原样发送，可同时包含普通字段与文件；不要手工设置 `Content-Type`。
- 显式 GET 必须传第 7 参 `'GET'`，例如：

  ```js
  $.API('/api/example/list', null, onResult, onError, 'json', false, 'GET');
  ```

  如果 `postdata` 为真值而 `contentType='GET'`，`$.API` 会把方法改回 POST。GET 参数由 `$.ajax` 合并到 URL query。
- `'JSON'` 会把 `postdata` 经 `JSON.stringify` 后以 POST 发送，并设置 `Content-Type: application/json`；`null`/空数据在 `$.ajax` 中会先变成 `{}`，因此请求体通常是 `{}`。
- `$.API` 没有 timeout 参数，也不向外暴露 `complete`；直接使用 `$.ajax` 才能设置 `timeout`、`header`、`complete`、`withCredentials` 等完整选项。
- `$.API` 本身不创建 loading。表单提交组件 `formSubmit` 会额外调用 `$.toast('loading')`，普通请求需要调用方按需显示/关闭。
- `formSubmit` 还会通过 `$.urlAdd(action, 'formsubmit=true')` 在 **URL query** 中加入 `formsubmit=true`，并把表单 `FormData`（有 id 时另加 `FORMID`）放入请求体。`formsubmit=true` 只是来源标记，不改变响应格式；服务端是否按该标记处理由业务自行决定。

### 3.2 外层响应：只认 `result`，没有 `{code,data,message}` 约定

`$.API` 期望 HTTP 2xx 且解析后的响应是对象，然后检查：

```js
$.isset(raw.result)
```

`$.isset` 只排除 `undefined`，所以**字段 `result` 必须存在**；`null` 在类型检查上会通过，但当前实现紧接着读取 `raw.result.KSAUI`，`result:null` 会触发 TypeError。因此，实际供 `$.API` 使用的成功/失败响应应把 `result` 设为对象、数组或其他非 null 业务值，不能只用 `{success:true}`，也不宜返回 `result:null`。

核心会读取的**原始响应顶层字段**如下：

| 字段 | 类型与存在性 | 前端实际行为 |
| --- | --- | --- |
| `result` | 必须存在；通常是对象/数组/字符串 | 业务数据，作为 success 回调第一参；也是 `KSAUI` 指令的所在位置。各 action 的内部结构完全由后端业务定义 |
| `msg` | 可选，通常为字符串；truthy 才提示 | 与 `success`、`confirm` 共同决定 toast/确认框。空字符串等同于不提示 |
| `success` | 可选，通常为 boolean；缺失按 false 处理 | **不是业务回调开关**。只影响成功 toast、`locationUrl` 跳转，以及 `formSubmit` 的 iframe 自动关闭等外围行为 |
| `confirm` | 可选，truthy；只有 `msg` 也 truthy 时进入确认分支 | 先显示 `$.Dialog('confirm', '提示信息', msg, ...)`；确认后才执行 success 回调和可能的跳转，取消则不执行 |
| `locationUrl` | 可选，通常为 URL 字符串 | 仅在 `success` 为真且存在 `msg` 的分支中处理：成功 toast 关闭后，或确认后，设置 `window.location.href`。无 `msg` 时当前代码没有跳转分支；`success:false` 不跳转 |
| `KSAUI` | **不在原始响应顶层读取**；实际位置是 `result.KSAUI` | 服务端调用现有 `$` 静态方法的指令，格式见 3.4。顶层 `raw.KSAUI` 不会被处理 |

除上述字段外，原始对象上的其他字段不会被 `$.API` 统一消费，但会完整保留在 success 回调第二参 `rawResponse` 中，供特定组件或业务使用。例如短信对话框会把 **`result.success` / `result.sendTime`** 当作自己的业务字段，而不是把 `sendTime` 当成通用顶层字段。

**`code`、`message`、`data` 不是 `$.API` 识别的通用字段**：

- `message` 不会替代 `msg`；
- `code` 不参与成功判断；
- 顶层 `data` 不会自动成为 `result`；
- 不存在统一的 `{code:0,data:{...},message:'ok'}` 解包逻辑。

HTTP 错误响应常用的 FastAPI `{detail:"..."}` 也不属于上述成功 envelope。

### 3.3 `success=true/false`、确认与各类错误的走向

| 后端/传输情况 | 提示 | 是否执行 `success(result, raw)` | `error` 回调 |
| --- | --- | --- | --- |
| `result` 存在，`msg` 为空，`success` 为任意值 | 无统一 toast | 立即执行 | 不执行 |
| `result` 存在，`msg` 有内容，`confirm` 为假，`success:true` | `$.toast(msg,'success')` | 立即执行；若有 `locationUrl`，toast 关闭后跳转 | 不执行 |
| 同上但 `success:false` | `$.toast(msg,'error')` | **仍然立即执行**；不跳转 | 不执行 |
| `result` 存在，`msg` 与 `confirm` 均为 truthy | 先弹确认框，不走普通成功/失败 toast | 用户确认后执行；取消不执行。确认后若 `success:true` 且有 `locationUrl` 则跳转 | 不执行 |
| 响应对象（含数组）缺少 `result`（`undefined`） | `$.API` 自身不弹统一 toast，只输出 `KSAUI-AJAX-ERROR API异常返回` 控制台日志 | 不执行 | 执行，参数为完整响应对象 |
| HTTP 2xx，但 JSON 解析失败、解析为 `null` 或字符串/数字等非对象值 | `$.toast('ajax远端系统错误','error')` | 不执行 | **此分支不调用** `errfun` |
| 非 2xx、网络错误、XHR error | `$.toast('ajax远端系统错误','error')`，并输出错误日志（`$.API` 的 error 首参是响应文本，因此日志中的 `s.status` 通常为 `undefined`，并非可靠的 HTTP 状态码） | 不执行 | 执行，第一参为响应文本；`$.API` 不转发 status/statusText |
| 超时（需直接配置底层 `$.ajax`） | 同样是 `ajax远端系统错误` | 不执行 | 执行；底层 `$.ajax` 的 error 第二参为 `'timeout'`，但 `$.API` 的 errfun 只收到响应文本，无法据此区分超时 |

因此，“HTTP 成功”“业务 `success:true`”“进入 success 回调”是三件不同的事：HTTP 2xx + 可解析对象 + 存在 `result` 才进入 `result` 业务分支；无 `msg` 或普通提示会执行 success，`confirm` 则需用户确认，取消时不执行。`success:false` 只决定提示样式和部分后续动作，不阻止普通提示路径的 success 回调。

### 3.4 `result.KSAUI` 服务端指令的实际格式与限制

按前端分派代码，格式是：

```json
{
  "result": {
    "KSAUI": {
      "type": "Dialog",
      "param": ["success", "操作提示", "服务端返回的内容"]
    }
  },
  "msg": "",
  "success": true
}
```

前端执行逻辑等价于：

```js
if (raw.result.KSAUI) {
    if (raw.result.KSAUI.type === 'Dialog') {
        raw.result.KSAUI.param.push(function (value) {
            return successCallback(value);
        });
        $.Dialog.apply('', raw.result.KSAUI.param);
    } else {
        $[raw.result.KSAUI.type].apply('', raw.result.KSAUI.param);
    }
}
```

现状与限制：

- `type` 必须是当前页面已经存在的 `$` 静态函数名；调用形式是 `$[type](...param)`，不支持 `a.b.c` 路径、函数表达式或任意代码。
- `param` 必须是数组；`Dialog` 分支还会向数组末尾追加业务回调，其他类型不会自动追加。
- `Dialog` 追加的函数是否成为确认/表单等模式的回调，取决于 `$.Dialog` 各模式的参数位置；对只接受“标题 + 字符串内容”的系统提示，多出的末参不会 magically 变成关闭回调。
- 没有类型白名单、参数 schema 或来源校验；它就是现有静态函数分派机制，不应描述成受限的安全指令协议。
- `KSAUI` 指令在 `msg`/`confirm` 处理之前执行，之后仍按 `msg` 与 `success` 的通用分支决定 toast、业务回调和跳转。
- 以上 JSON 是依据前端分派构造的**格式示例，不代表某个现有服务端 action 的实际返回**；是否返回这些字段由业务自行决定。

### 3.5 业务响应示例：外层固定，`result` 由 action 定义

`$.API` 只要求原始响应存在 `result`，并不规定 `result` 内部结构。不同业务 action 可以返回对象、数组、分页数据或其他值；同一业务的详情读取与保存操作也可以使用不同形状。下列内容均为**虚构的业务对象示例**，不对应任何现有服务端 action 或路由。

**示例一：详情读取，`result` 为记录对象**

```json
{
  "result": {
    "id": 101,
    "title": "示例记录",
    "updatedAt": "2026-01-01 12:00:00"
  },
  "msg": "",
  "success": true
}
```

调用方可读取 `result.title`、`result.updatedAt` 等由该 action 约定的字段。

**示例二：保存操作，`result` 为简单结果对象**

```json
{
  "result": {"id": 101, "saved": true},
  "msg": "保存成功",
  "success": true
}
```

这里的 `saved` 只属于保存 action，不能据此要求详情接口也返回同名字段，也不存在统一的 `result.data` 包装。若某个接口直接返回 `{id:101, title:"..."}` 而没有外层 `result`，则不能作为 `$.API` 的成功业务响应；应使用普通 `$.ajax`，或由服务端/适配层补上 `result`。

WebSocket 等其他通信方式的消息格式由各自协议定义，不能直接套用 HTTP `$.API` 的 `result` 检查。

### 3.6 成功/失败 JSON 与 Python 返回示例

以下是**用于说明 `$.API` 契约的虚构示例**，不表示示例路径已经由某个服务提供：

成功，HTTP 200：

```json
{
  "result": {"id": 1, "name": "示例"},
  "msg": "保存成功",
  "success": true,
  "locationUrl": "/example/detail/1"
}
```

业务失败但仍希望进入业务回调，HTTP 200：

```json
{
  "result": {},
  "msg": "名称已存在",
  "success": false
}
```

此时前端显示红色错误提示，但 success 回调仍会执行；调用方应根据原始响应第二参的 `success:false` 决定是否继续业务操作。

若缺少 `result`，例如：

```json
{"success": false, "msg": "未找到记录"}
```

`$.API` 不会把它当作可进入业务回调的失败响应，而是按“非标准 API 返回”进入 error。

使用 FastAPI 时，可以在路由中显式返回上述外层结构；是否封装公共响应 helper 由项目自行决定：

```python
from fastapi import APIRouter

router = APIRouter()

@router.post("/example/save")
def save_example():
    # 显式构造 $.API 识别的外层结构。
    return {
        "result": {"id": 1},
        "msg": "保存成功",
        "success": True,
    }

@router.post("/example/business-error")
def business_error():
    # HTTP 200：$.API 会提示 msg，但仍调用业务 success(result, raw)。
    return {
        "result": {},
        "msg": "名称已存在",
        "success": False,
    }
```

若使用 `raise HTTPException(status_code=400, detail="名称已存在")`，实际响应是 HTTP 400 和 `{"detail":"名称已存在"}`，走 3.3 的 HTTP 错误分支，而不是 `success:false` 分支。

### 3.7 列表、分页和上传字段的作用域

**分页字段不是顶层通用协议。** `table.js` 的 `$.table` 在 `result` 上逐键复制到自己的响应式 `$data`，其默认数据包含：

```js
{
  ksauiLoading: 1,
  limit: 0,
  page: 1,
  list: [],
  count: 0,
  maxpage: 0,
  url: ''
}
```

因此，直接使用 `$.table({listAPI})` 时，`$.API` 的外层应类似：

```json
{
  "result": {
    "list": [{"id": 1, "name": "示例"}],
    "count": 36,
    "page": 2,
    "maxpage": 4
  },
  "success": true
}
```

这里的 `list/count/page/maxpage` 是 **`$.table` 对 `result` 内部业务对象的组件级约定**，不是原始响应的顶层字段，也不是所有业务 action 必须遵守的接口规范。`limit`、`url` 等也主要是表格内部状态。若业务接口把列表放在 `result.data.items` 或直接返回数组，调用方需要自行请求并适配；不能期望 `$.table` 自动深入任意位置。

其他组件也有各自的局部约定：

- 输入联想读取 `result.list`，列表项使用 `title/value`；
- 旧 `ks-pic` / `ks-file` 读取 `result.List`，项中使用 `aid`、`src` 等；
- 短信验证码组件读取 `result.sendTime`，部分分支还检查 `result.success`；
- 其他业务对象（例如会话列表、配置项、详情记录）的字段由各自 action 与调用页面约定。

### 3.8 FormData 与文件上传

`$.upload(name, files, url, callFun, progressFunc, errFunc)`：

- `name` 默认 `'upload'`；
- `files` 为 Blob 时直接以该名称 append；否则按 **input DOM** 读取 `files`；
- 多文件且字段名尚无 `[]` 时自动改为 `name[]`；
- 创建 `FormData` 后调用 `$.API(..., 'json', progressFunc)`，上传进度为百分比；
- 成功回调收到的是 `result`，不是原始 HTTP 响应；后端仍需提供 `result`。

通用 FastAPI 上传接口可以用 `UploadFile` 接收文件，并按需声明其他 `Form` 字段；字段名应与 `$.upload(name, ...)` 的 `name` 一致。响应仍需包含 `result`，其内部文件信息由接口与调用方约定。

这说明“文件字段名”“返回的文件信息”“旧图片组件的 `List/aid/src`”都必须按具体接口适配，不能互相视为通用协议；若接口直接返回 `{url,name,size}` 而没有 `result`，需要先调整响应或增加适配层。

---

## 4. 其他请求辅助

| API | 说明 |
| --- | --- |
| `$.objectToFormData(obj, parentKey, formData)` | 递归把对象/数组转 FormData；数组使用 `key[index]`，`FileList` 可追加为 `key[]` |
| `$.ajaxPost(url, data, success, error, isJson, progress, isSync, timeout, withCredentials, beforeSend)` | `ksa.js` 的轻量 POST 封装；默认按 JSON 解析返回，但不做 `$.API` 的 `result` 检查和 toast |
| `$.ajaxWin(title, url)` | `$.API` 请求成功后把 `result` 作为内容放入 layer |
| `$.openWindow(option)` | 全屏页面，参数同 layer |

---

## 5. 图片处理

| API | 说明 |
| --- | --- |
| `$.ImageLoadCall(src, cb)` | 预加载图片；成功回调 img，失败回调 null |
| `$.image_equal(w, h, maxW, maxH)` | 等比缩放到限制内，返回 `{width,height}` |
| `$.imgZoom(file, maxWidth, maxHeight, cb)` | 从 input/File 读取图片，canvas 缩放后回调 File/Blob，用于上传前处理 |
| `$.Viewer(layerParams, tplObj, callFunc)` | Vue 2 图片查看器，见 [03-ksaui-components.md](./03-ksaui-components.md#6-图片查看器-viewer) |

```js
$('input[type=file]').change(function () {
    $.imgZoom(this, 1920, 1080, function (file) {
        $.upload('upload', file, '/api/upload', function (result) {
            console.log(result);
        });
    });
});
```

---

## 6. HTML、选项与表单生成

| API | 说明 |
| --- | --- |
| `$.tag(tag, attrs, content, selfClose)` | 生成 HTML 字符串；`undefined/null` 属性忽略，true 输出布尔属性，对象属性可转内联 style |
| `$.selectToHtml(element, multiple)` | 把 select 元素或其 JSON 数据转为下拉列表 HTML |
| `$.createForm(option)` | 根据字段配置生成表单，详见 [03-ksaui-components.md](./03-ksaui-components.md#34-按钮与-createform) |

`selectToHtml` 周边的 `option2json`、`select_json_html`、`select_html_json` 负责不同选项结构之间的兼容转换；它们不是统一的后端列表响应协议。

---

## 7. 动画、定时器与拖拽

| API | 说明 |
| --- | --- |
| `$.animateNumber(from, to, duration, steps, cb)` | 数值滚动；结束时回调 `'end'`，返回 interval id |
| `$.animateProgress(bar, textEle, value, doneCb, stepCb)` | 进度条动画，使用 `animate_progress` 等内部属性避免重复起点 |
| `$.timer(fn, time, num, immed)` | 周期执行；`fn(elapsed)` 返回 false 或达到次数后停止，`immed` 立即执行一次，返回 interval id |
| `$.Drop(dom)` | 同父级一级子元素拖拽排序，派发 `dragStart/dragEnter/dragLeave/dragEnd`，事件参数在 `e._KSA_Drop_Arg_` |
| `$.AnimationFrame(numbers, times, cb)` | `ksa.js` 的 rAF 数值动画；支持数字或数字数组，数组参数会在每帧生成对应的结果数组；结束帧按目标值回调，回调返回 `false` 可提前停止 |

```js
var id = $.timer(function (elapsed) {
    console.log(elapsed);
    // return false; // 提前停止
}, 200, 10, true);
```

---

## 8. 缓存、提示、校验与短信

| API | 说明 |
| --- | --- |
| `$.Cache(key, value, outTime)` | localStorage 封装；读不传 value，写传 value，空字符串删除；对象自动 JSON 序列化，`outTime` 单位秒 |
| `$.showTip(obj, txt, click)` | 自定义悬浮提示，自动翻转和避让边界 |
| `$.checkMobile(val, isCN)` | 手机号校验，默认中国大陆 11 位 |
| `$.btnBindSMSCode(sendBtn, mobileInput, type, api, callBack)` | 绑定验证码按钮：校验、防连点、请求接口并按返回的 `sendTime` 倒计时 |
| `$.copy(text, showTip)` | 复制文本 |
| `$.Position(centerObj, fellows)` | 浮层定位辅助 |
| `$.BackEvent(id, dom)` | 移动端后退关闭浮层 |
| `$.layerHide(id, cb)` / `$.layerHideF()` | 关闭 layer / iframe 内关闭父 layer |

`$.Cache` 的过期键为 `Key_Expired`，对象 JSON 标记为 `Key_jsjson`；读取过期值返回 `undefined`。`admin.js` 用 `adminframe` 缓存打开的页签。

---

## 9. 使用边界

1. 使用 `$.API` 前先确认响应有 `result`；不要把直接返回 `{ok:true}`、项目数组或 `{data:...}` 的接口硬套成 `{code,data,message}`。
2. `success:false` 不会阻止 success 回调；需要终止后续业务时检查第二参或在回调中自行判断。
3. HTTP 错误、响应解析失败和业务失败是不同路径；`$.API` 的 error 回调信息少于直接使用 `$.ajax`。
4. `List`、`sendTime`、`list/count/page/maxpage` 等都是具体组件或业务 action 的局部字段，不应写成全局后端规范。
5. 上传时同时核对请求字段名、是否 multipart、返回是否有 `result`，以及业务文件对象的字段。
