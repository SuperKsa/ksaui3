#!/usr/bin/env node
/**
 * KSAUI 源码拼接 / 样式编译脚本
 *
 * 源码按职责拆分在 src/ 下，本脚本按固定顺序把分段原样拼接回原来的产物路径：
 *   src/ksa/*.js      -> ksa.js
 *   src/ksaui/*.js    -> module/ksaui.js
 *   src/less/*.less   -> 由 module/ksaui.less 用 @import 汇总 -> module/ksaui.css
 *
 * 拼接是纯字节拼接（不做换行、缩进、注释的任何加工），因此产物与拆分前的原文件逐字节一致。
 * 页面引用方式不变：仍然只加载 ksa.js 与 module/ksaui.js。
 *
 * 用法：
 *   node tools/build.js              拼接 JS + 编译 less
 *   node tools/build.js --check      只校验：重建结果与现有产物是否逐字节一致
 *   node tools/build.js --js         只拼接 JS
 *   node tools/build.js --less       只编译 less
 *   node tools/build.js --list       打印分段清单（顺序 / 行数 / 职责）
 *
 * less 编译使用 lessc 4.2.0（优先 PATH 中的 lessc，否则用 npx --yes less@4.2.0），
 * 与现有 module/ksaui.css 的产物一致；ksaui.css.map 由 --source-map 生成，已被 .gitignore 忽略。
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const LESS_VERSION = '4.2.0';

// 拼接顺序即数组顺序，禁止随意调整；新增分段请插入到对应职责位置。
const BUNDLES = [
    {
        target: 'ksa.js',
        dir: 'src/ksa',
        title: 'ksa.js（底层 mini-jQuery 驱动）',
        files: [
            ['01-header.js', '文件头：版本、作者、更新说明'],
            ['02-debug.js', '调试输出与计时（debug / debugTime）'],
            ['03-core-open.js', '核心闭包入口 $_KSA_$、严格模式、事件登记表状态'],
            ['04-event-registry.js', '节点事件登记的清理（cleanNodeEventData / cleanDomEventData / 停止冒泡）'],
            ['05-dom-create.js', 'HTML 字符串转 DOM：wrapMap 容器映射、rtagName、createDom'],
            ['06-dom-script.js', '动态加载 script/link（getScript / getCSS）与 tempDom 批量插入'],
            ['07-dom-query.js', '选择器底层工具：isSelectDom、dir、collectChildNodes、selectorStr、selectorAll'],
            ['08-selector.js', '$ 选择器工厂与 K_S_A 构造'],
            ['09-core-prototype.js', '原型初始化、K.ready、K.DOMchange、K.clone'],
            ['10-virtual-dom.js', '创建虚拟 DOM（$.dom）'],
            ['11-dom-class.js', 'class 操作：eleUpdateClass、addClass、removeClass、hasClass'],
            ['12-dom-prop.js', '原生 property 与布尔属性：prop、attrs、checked、selected、disabled、active'],
            ['13-dom-attr.js', '属性与 data：accessMode、attr、removeAttr、data、removeData'],
            ['14-dom-content.js', '内容与值：empty、val、text、contents、html、outerHtml'],
            ['15-dom-form.js', '表单数据：formData、serialize'],
            ['16-dom-insert.js', 'DOM 插入与包裹：remove、after、before、append、prepend、wrap 系列'],
            ['17-dimension.js', '尺寸与位置：readElementSize、height、width、offset、show、hide'],
            ['18-animate-scroll.js', '动画与滚动：AnimationFrame、scrollTop、scrollLeft、reachBottom'],
            ['19-css.js', '样式读写：cssNumber、cssPropName、css'],
            ['20-traverse.js', '遍历查找：loop、each、map、eq、find、filter、children、siblings、parent 系列'],
            ['21-event.js', '事件处理：on、off、one、hover、touch、touchlong、Event、addEvent、trigger、submit'],
            ['22-url.js', 'URL 与坐标工具：rightTriangleAge、url、urlAdd、urlGetObject、urlGetString'],
            ['23-ajax.js', '网络通信：toFormData、ajax、ajaxPost、ajaxGet'],
            ['24-timer-id.js', '延时与 ID：getIncludeFunc、setTimeout、autoID、objectID'],
            ['25-tpl.js', 'TPL 模板语法（依赖 Vue2）：tplSet、tplDelete、tpl'],
            ['26-type-check.js', '类型判断：isWindow/isDocument/isArray/isObject/isFunction 等'],
            ['27-collection.js', '集合工具：inArray、count、arrayMerge、toArray、explode、implode'],
            ['28-string.js', '字符串与数字：trim、intval、floatval、strpos、round、strlen、copy、focus'],
            ['29-field.js', '字段取值与事件字符串：loopFieldValue、ArrayFieldValue、callStrEvent'],
            ['30-core-boot.js', '启动装配：批量事件方法、DOMContentLoaded 初始化、尺寸别名、$.plugin'],
            ['31-require.js', '模块自动加载：$.requireDir、$.require'],
            ['99-core-close.js', '收尾：返回 $、实例化 KSA、挂载 window/globalThis'],
        ],
    },
    {
        target: 'module/ksaui.js',
        dir: 'src/ksaui',
        title: 'module/ksaui.js（UI 组件库）',
        files: [
            ['00-header.js', '文件头：版本、作者、更新说明'],
            ['01-core-state.js', 'IIFE 入口、全局状态（ZINDEX/W/H/device）、IE 与移动端/微信判断'],
            ['02-render-engine.js', '渲染引擎 _KSArenderStart：规则索引、MutationObserver、批量渲染'],
            ['03-render-api.js', '渲染规则注册 $.render，以及 $.BackEvent、$.resize'],
            ['04-cache-position.js', '本地缓存 $.Cache、浮动层定位 $.Position、layer 显隐辅助'],
            ['05-layer.js', '弹层核心：$.layerHide、LayerObject、$.layer'],
            ['06-dialog.js', '对话框 $.Dialog（提示/确认/表单等）'],
            ['07-toast.js', '轻提示 $.toast、堆积模式 toastStack、$.toastHide'],
            ['08-open-window.js', '全屏页面 $.openWindow'],
            ['09-util-date-number.js', '日期/数字工具：times、days、week、byte2str、currency'],
            ['10-util-color.js', '颜色转换：rgba2hex、hex2rgba、hex2hsb、rgba2hsb、hsb2rgba、rgba2str'],
            ['11-api.js', '网络与接口：API、APIJSON、ajaxWin、objectToFormData、APIPOST、ImageLoadCall'],
            ['12-viewer.js', '图片等比计算 image_equal 与图片查看器 $.Viewer'],
            ['13-form-submit.js', '表单 AJAX 提交 formSubmit 与快速上传 $.upload'],
            ['14-tag-select.js', 'HTML 标签生成 $.tag、列表选择 listSelect、select 与 JSON 互转'],
            ['15-show-select.js', 'select 下拉模拟插件 showSelect'],
            ['16-date-picker.js', '日期输入弹层 $.showDate'],
            ['17-menu.js', '下拉菜单插件 showMenu'],
            ['18-area.js', '省市区选择插件 area'],
            ['19-slide.js', '幻灯片轮播插件 slide'],
            ['20-announcement.js', '上下滚动公告插件 announcement'],
            ['21-show-tip.js', 'title 浮动提示 $.showTip'],
            ['22-create-form.js', '内置表单生成器 $.createForm'],
            ['23-img-zoom.js', '图片等比压缩 $.imgZoom'],
            ['24-drop.js', '元素拖拽排序 $.Drop'],
            ['25-animate.js', '数字滚动 animateNumber 与进度条动画 animateProgress'],
            ['26-color-picker.js', '颜色选择面板 $.colorPicker'],
            ['27-timer-sms.js', '定时器 $.timer、短信验证码按钮 btnBindSMSCode、手机号校验 checkMobile'],
            ['28-input-group.js', '输入框包装为输入组 ks_input_group'],
            ['29-render-form.js', '表单项渲染：formItemState、normalizeFormItem、ks-form-item / ks-form'],
            ['30-render-input.js', '选择与数值类控件渲染：select、radio、range、checkbox、switch、number'],
            ['31-render-text.js', '文本类控件渲染：date、text、password、color、textarea'],
            ['32-render-upload.js', '地区与上传控件渲染：ks-area、ks-pic、ks-file、缩略图删除'],
            ['33-render-widget.js', '组件渲染：ks-star、轮播、表格固定头、ks-btn 提交/重置'],
            ['34-render-structure.js', '组件渲染：折叠面板、ks-price、ks-card、ks-alert、ks-avatar'],
            ['35-render-navigation.js', '页面骨架与导航渲染：ks-page、ks、ks-navbar、ks-row、ks-tab、ks-tag'],
            ['36-render-misc.js', '其余渲染（title 提示、ks-progress、公告、图标、select 联动）与收尾'],
        ],
    },
];

const LESS_DIR = 'src/less';
const LESS_ENTRY = 'module/ksaui.less';
const LESS_OUTPUT = 'module/ksaui.css';

// less 分段顺序，与 module/ksaui.less 中的 @import 一一对应
const LESS_PARTS = [
    ['01-header.less', '文件头、@font-face、全局颜色变量与图标变量'],
    ['02-base.less', '自定义标签初始化、全局样式整理（含滚动条）'],
    ['03-framework.less', '清理浮动、自定义新元素、主框架、当前位置'],
    ['04-layer.less', '浮动提示窗口层：layer / 对话框 / toast / 下拉层 / iframe'],
    ['05-image-viewer.less', '图片查看器、浮动提示标'],
    ['06-alert.less', '提醒框'],
    ['07-tab.less', 'TAB 选项卡'],
    ['08-page.less', '分页样式'],
    ['09-list.less', '列表、折叠面板、圆点/数字/箭头/单选列表、图文混排'],
    ['10-avatar-carousel.less', '头像尺寸、轮播'],
    ['11-h5.less', 'ks 框架 H5 布局'],
    ['12-calendar.less', '日历浮动层'],
    ['13-star-empty.less', '星星评分、暂无数据'],
    ['14-table.less', '表格框（table.js 依赖）'],
    ['15-form.less', '表单结构与栅格'],
    ['16-form-button.less', '表单按钮、胶囊、按钮组'],
    ['17-tag.less', 'ks-tag 标记'],
    ['18-input.less', '输入框、日期框、select（含各尺寸与状态）'],
    ['19-form-focus.less', '表单焦点状态、图片上传组件'],
    ['20-input-group.less', '输入框组'],
    ['21-image-h5bar.less', '图片基础样式、H5 标题栏'],
    ['22-grid.less', '行 & 列 & 布局'],
    ['23-radius.less', '圆角工具类'],
    ['24-common.less', '常用属性：显示、浮动、对齐、字号、字重等'],
    ['25-padding.less', '内边距工具类（含 -sub 子级变体）'],
    ['26-margin.less', '外边距工具类（含 -sub 子级变体）'],
    ['27-color-border.less', '文字/背景颜色、边框、分割线'],
    ['28-animation.less', '动画'],
    ['29-form-size.less', '输入框组补充、表单小尺寸'],
    ['30-area-menu.less', '地区选择、菜单、附加效果'],
    ['31-extra.less', '附加样式'],
    ['32-toast-stack.less', '堆积 Toast'],
    ['33-range.less', '增强 Range 滑块'],
    ['34-color-input.less', '颜色输入、历史色与取色器'],
];

function read(file) {
    return fs.readFileSync(path.join(ROOT, file));
}

function lineCount(buf) {
    const text = buf.toString('utf8');
    if (!text) return 0;
    const n = text.split('\n').length;
    return text.endsWith('\n') ? n - 1 : n;
}

function buildBundle(bundle) {
    const chunks = bundle.files.map(([name]) => {
        const file = path.join(bundle.dir, name);
        if (!fs.existsSync(path.join(ROOT, file))) {
            throw new Error('缺少分段文件：' + file);
        }
        return read(file);
    });
    return Buffer.concat(chunks);
}

function buildJs() {
    for (const bundle of BUNDLES) {
        const data = buildBundle(bundle);
        fs.writeFileSync(path.join(ROOT, bundle.target), data);
        console.log('  拼接 ' + bundle.dir + '/ -> ' + bundle.target +
            '  （' + bundle.files.length + ' 段，' + lineCount(data) + ' 行）');
    }
}

function checkJs() {
    let ok = true;
    for (const bundle of BUNDLES) {
        const data = buildBundle(bundle);
        const current = read(bundle.target);
        const same = data.equals(current);
        ok = ok && same;
        console.log('  ' + (same ? '一致  ' : '不一致') + '  ' + bundle.target +
            '  （分段拼接 ' + data.length + ' 字节 / 现有 ' + current.length + ' 字节）');
    }
    return ok;
}

function resolveLessc() {
    const probe = spawnSync('lessc', ['--version'], { encoding: 'utf8' });
    if (probe.status === 0) return { cmd: 'lessc', args: [], label: probe.stdout.trim() };
    return {
        cmd: 'npx',
        args: ['--yes', 'less@' + LESS_VERSION],
        label: 'lessc ' + LESS_VERSION + '（npx）',
    };
}

function runLessc(outCss, withMap) {
    const lessc = resolveLessc();
    const args = lessc.args.concat(['--source-map']);
    if (withMap && outCss !== path.join(ROOT, LESS_OUTPUT)) {
        // 产物落在临时目录时，source map 文件名跟随临时产物
    }
    args.push(path.join(ROOT, LESS_ENTRY), outCss);
    const res = spawnSync(lessc.cmd, args, { cwd: ROOT, encoding: 'utf8' });
    if (res.status !== 0) {
        throw new Error('less 编译失败（' + lessc.label + '）：\n' + (res.stderr || res.stdout));
    }
    return lessc.label;
}

function buildLess() {
    const out = path.join(ROOT, LESS_OUTPUT);
    const label = runLessc(out, true);
    console.log('  编译 ' + LESS_ENTRY + ' -> ' + LESS_OUTPUT +
        '  （' + label + '，' + lineCount(read(LESS_OUTPUT)) + ' 行）');
}

function checkLess() {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksaui-css-'));
    const tmpCss = path.join(tmpDir, 'ksaui.css');
    runLessc(tmpCss, false);
    const built = fs.readFileSync(tmpCss);
    const current = read(LESS_OUTPUT);
    // 临时目录产物会写入自己的 sourceMappingURL，比较时按文件名归一
    const normalize = (buf, name) => buf.toString('utf8').replace(/sourceMappingURL=[^ */]+/g, 'sourceMappingURL=' + name);
    const same = normalize(built, 'ksaui.css.map') === normalize(current, 'ksaui.css.map');
    fs.rmSync(tmpDir, { recursive: true, force: true });
    console.log('  ' + (same ? '一致  ' : '不一致') + '  ' + LESS_OUTPUT +
        '  （编译 ' + built.length + ' 字节 / 现有 ' + current.length + ' 字节）');
    return same;
}

function list() {
    for (const bundle of BUNDLES) {
        console.log(bundle.title);
        bundle.files.forEach(([name, desc], i) => {
            const data = read(path.join(bundle.dir, name));
            console.log('  ' + String(i + 1).padStart(2, ' ') + '. ' + name.padEnd(24, ' ') +
                String(lineCount(data)).padStart(5, ' ') + ' 行  ' + desc);
        });
        console.log('');
    }
    console.log(LESS_ENTRY + '（@import 汇总，编译为 ' + LESS_OUTPUT + '）');
    LESS_PARTS.forEach(([name, desc], i) => {
        const data = read(path.join(LESS_DIR, name));
        console.log('  ' + String(i + 1).padStart(2, ' ') + '. ' + name.padEnd(24, ' ') +
            String(lineCount(data)).padStart(5, ' ') + ' 行  ' + desc);
    });
}

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);

try {
    if (has('--list')) {
        list();
        process.exit(0);
    }
    if (has('--check')) {
        console.log('校验产物：');
        const jsOk = checkJs();
        const lessOk = checkLess();
        console.log(jsOk && lessOk ? '\n全部一致。' : '\n存在差异，请检查拼接顺序或分段内容。');
        process.exit(jsOk && lessOk ? 0 : 1);
    }
    const onlyJs = has('--js');
    const onlyLess = has('--less');
    console.log('构建：');
    if (!onlyLess) buildJs();
    if (!onlyJs) buildLess();
    console.log('\n完成。');
} catch (err) {
    console.error('构建失败：' + err.message);
    process.exit(1);
}
