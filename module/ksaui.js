/*
 * KSAUI 前端UI组件库 V2.0
 *
 * 目前版本还处于开发中，请勿保存并用于生产环境！
 *  * ---------------------------------------
 * 待正式发布版本后，源代码将会公开开源
 *
 * @Author: cr180(cr180.com & ksaOS.com)
 * @Date: 2017-06-12 01:24:09
 * @LastEditors: CR180
 * @LastEditTime: 2023-08-03 19:48:34
 * @Description: file content
 */




(function ($) {
    $.ZINDEX = 999;
    $.WINID = 1; //弹窗层初始ID
    $.W = 0; //当前窗口宽度
    $.H = 0; //当前窗口高度
    $.mouseX = 0;
    $.mouseY = 0;
    $.device = 'PC'; //设备类型 PC MOBILE
    $.deviceView = 0; //横屏竖屏 0=横屏 1=竖屏


    // 原始 UserAgent 字符串，供 IE/Trident 等兼容环境检测使用
    const UserAgent = navigator.userAgent;
    //低版本IE给html增加 .ks-ie9
    $.IE = _getIEversion();
    $.IE > 0 && $('html').addClass('ks-ie' + $.IE + ' ks-ie');

    //解析 UserAgent 中的 IE 版本，非 IE 浏览器返回 0
    function _getIEversion() {
        const ie = UserAgent.match(/msie\s([\d.]+)/i);
        const ie11 = UserAgent.match(/trident\/([\d.]+)/i);
        return parseInt(ie && ie[1] ? ie[1] : (ie11 && ie11[1] ? '11' : '0'));
    }

    $.isMobile = false;
    $.isWechat = false;
    $.W = window.innerWidth;
    $.H = window.innerHeight;

    // 小写 UA，供移动端、微信等设备类型判断复用，避免每个分支重复转换
    const agent = navigator.userAgent.toLowerCase();
    //判断是否移动端
    if (/android|ipad|iphone/.test(agent) || (/mac os/.test(agent) && $.W < $.H)) {
        $.device = 'MOBILE';
        $.isMobile = true;
        $('html').attr('mobile', 'true').attr('device', 'mobile');
        $.isWechat = /microMessenger/i.test(agent);
    }
    if ($.device == 'PC') {
        //监听鼠标坐标
        $(document).on('mousemove', function (e) {
            $.mouseX = e.x || e.layerX || 0;
            $.mouseY = e.y || e.layerY || 0;
        });
        $('html').attr('device', 'pc');
    }
    $(window).resize(function () {
        $.W = window.innerWidth;
        $.H = window.innerHeight;
    });

    $.ksauiRenderTree = {};
    let rebuildRenderIndex = null; //引擎启动后由 _KSArenderStart 注入，用于重建选择器索引

    /**
     * 启动内部 DOM 渲染引擎：建立规则索引、注册 MutationObserver，并扫描已有 DOM。
     * 启动后向外部注入 rebuildRenderIndex，使后续单次 $.render 仍可立即更新索引。
     * @private
     */
    function _KSArenderStart() {
        const tagIndex = Object.create(null);  //标签名到规则列表的索引，用于快速筛选新增节点
        const attrIndex = Object.create(null); //监听属性名到规则列表的索引，同时决定 MutationObserver 的属性过滤范围
        const htmlRules = [];                  //声明 monitorHtml 的规则，子树变化时按 closest 找最近祖先
        const complexRules = [];               //首个片段无法按标签索引的规则，每次渲染需单独匹配
        const pending = new Set();             //本轮及后续突变积累的待渲染根节点，Set 可合并重复入队
        const htmlPending = new Set();         //子节点发生变化的观察目标，flush 时再映射到各规则的最近祖先
        let combinedSelector = '';             //所有注册选择器的并集，用于判断根节点及其后代是否需要扫描
        let scheduled = false;                 //微任务是否已排队；flush 开始时复位，执行期间的新变更可重新调度
        let observer = null;                   //监听文档子树和注册属性的 MutationObserver 实例

        //取选择器首个标签名 非标签选择器返回空
        function tagOf(selector) {
            const m = /^([a-zA-Z][\w-]*)/.exec(selector.trim());
            return m ? m[1].toUpperCase() : '';
        }

        //拆分逗号选择器 全部可索引才返回标签列表
        function tagsOf(selector) {
            const tags = [];
            const parts = selector.split(',');
            for (let i = 0; i < parts.length; i++) {
                const tag = tagOf(parts[i]);
                if (!tag) return [];
                if (tags.indexOf(tag) === -1) tags.push(tag);
            }
            return tags;
        }

        //根据当前注册树重建标签、属性、HTML 监控及复杂选择器索引；批量注册结束后只调用一次
        function buildIndex() {
            for (const k in tagIndex) delete tagIndex[k];
            for (const k in attrIndex) delete attrIndex[k];
            htmlRules.length = 0;
            complexRules.length = 0;

            for (const selector in $.ksauiRenderTree) {
                const rule = $.ksauiRenderTree[selector];
                if (!rule || !rule.monitorAttrs) continue;
                rule.monitorAttrs.forEach(name => {
                    (attrIndex[name] || (attrIndex[name] = [])).push(rule);
                });
                if (rule.monitorHtml) htmlRules.push(rule);
                const tags = tagsOf(selector);
                if (tags.length) {
                    for (let i = 0; i < tags.length; i++) {
                        (tagIndex[tags[i]] || (tagIndex[tags[i]] = [])).push(rule);
                    }
                } else {
                    complexRules.push(rule);
                }
            }

            combinedSelector = Object.keys($.ksauiRenderTree).join(',');
            observer && observe();
        }

        //按已注册的属性监听器启动或更新 DOM 观察
        function observe() {
            const names = Object.keys(attrIndex);
            observer.observe(document.documentElement, names.length ? {
                childList : true,
                subtree : true,
                attributes : true,
                attributeFilter : names
            } : {
                childList : true,
                subtree : true
            });
        }

        function renderCall(rule, ele, arg1, arg2) {
            try {
                rule.callback.call(ele, ele, arg1, arg2);
                return true;
            } catch (e) {
                console.error('KSAUI render error:', ele, e);
            }
        }

        //单元素首次渲染 幂等；失败不标记成功，也不阻断同批其他组件
        function renderOne(rule, ele) {
            if (rule.rendered.has(ele)) return;
            if (renderCall(rule, ele)) rule.rendered.add(ele);
        }

        //命中一个元素的所有规则
        function renderElement(ele) {
            const rules = tagIndex[ele.tagName];
            if (rules) {
                for (let i = 0; i < rules.length; i++) {
                    const rule = rules[i];
                    if (!rule.rendered.has(ele) && ele.matches(rule.selector)) renderOne(rule, ele);
                }
            }
            for (let i = 0; i < complexRules.length; i++) {
                const rule = complexRules[i];
                if (!rule.rendered.has(ele) && ele.matches(rule.selector)) renderOne(rule, ele);
            }
        }

        //渲染一个根节点及其后代
        function renderRoot(root) {
            if (!root || root.nodeType !== 1 || !combinedSelector) return;
            if (root.matches(combinedSelector)) renderElement(root);
            const list = root.querySelectorAll(combinedSelector);
            for (let i = 0; i < list.length; i++) renderElement(list[i]);
        }

        //属性变化 直接命中目标元素
        function dispatchAttr(ele, name) {
            const rules = attrIndex[name];
            if (!rules) return;
            const monitor = 'attr.' + name;
            for (let i = 0; i < rules.length; i++) {
                const rule = rules[i];
                if (!ele.matches(rule.selector)) continue;
                if (rule.rendered.has(ele)) {
                    renderCall(rule, ele, true, monitor);
                } else {
                    renderOne(rule, ele);
                }
            }
        }

        //子节点变化 通知最近的父级组件
        function queueHtml(target) {
            if (!htmlRules.length || !target || !target.closest) return;
            htmlPending.add(target);
            schedule();
        }

        //批量处理待渲染节点和待通知的 HTML 变化；本轮开始后新增的变更留在队列中等待下一轮
        function flush() {
            scheduled = false;
            const roots = Array.from(pending);
            pending.clear();
            for (let i = 0; i < roots.length; i++) {
                //已从文档移除的节点不再渲染；规则的 WeakSet 负责避免重复初始化
                $.isIndom(roots[i]) && renderRoot(roots[i]);
            }

            const targets = Array.from(htmlPending);
            htmlPending.clear();
            const done = new Map(); //按“规则 -> 已通知祖先集合”去重，避免同一祖先的多条规则互相吞掉通知
            for (let i = 0; i < targets.length; i++) {
                const target = targets[i];
                for (let j = 0; j < htmlRules.length; j++) {
                    const rule = htmlRules[j];
                    const ele = target.closest(rule.selector);
                    if (!ele || !rule.rendered.has(ele) || !$.isIndom(ele)) continue;
                    let notified = done.get(rule);
                    if (!notified) {
                        notified = new Set();
                        done.set(rule, notified);
                    }
                    if (!notified.has(ele)) {
                        notified.add(ele);
                        renderCall(rule, ele, true, 'html');
                    }
                }
            }
            if (pending.size || htmlPending.size) schedule();
        }

        //将渲染处理合并到当前任务结束后的微任务中执行
        function schedule() {
            if (scheduled) return;
            scheduled = true;
            if (window.queueMicrotask) {
                queueMicrotask(flush);
            } else {
                Promise.resolve().then(flush);
            }
        }

        //把新增元素加入待渲染队列并调度批量处理
        function queueRoot(ele) {
            if (ele && ele.nodeType === 1) {
                pending.add(ele);
                schedule();
            }
        }

        //统一消费 DOM 突变：属性变化立即分发，节点新增进入 pending，结构变化进入 htmlPending
        observer = new MutationObserver(function (records) {
            for (let i = 0; i < records.length; i++) {
                const record = records[i];
                if (record.type === 'attributes') {
                    dispatchAttr(record.target, record.attributeName);
                } else if (record.type === 'childList') {
                    const added = record.addedNodes;
                    if (added.length > 4 && record.target.nodeType === 1) {
                        queueRoot(record.target); //批量插入只扫父级一次
                    } else {
                        for (let j = 0; j < added.length; j++) queueRoot(added[j]);
                    }
                    if (added.length || record.removedNodes.length) queueHtml(record.target);
                }
            }
        });

        rebuildRenderIndex = buildIndex;
        buildIndex();
        renderRoot(document.documentElement); //先扫描已有节点
    }

    /**
     * 注册组件渲染规则，并可监听属性或子节点变化
     * @param {string|object} selector 选择器，或选择器与处理函数的映射对象
     * @param {function} func 命中元素后的渲染/更新函数
     * @param {string|array} monitor 监听器配置，如 attr.value、html
     */
    $.render = function (selector, func, monitor) {
        const monitorList = Array.isArray(monitor) ? monitor.slice() : [];
        if (!Array.isArray(monitor)) {
            $.loop($.explode(' ', monitor), function (val) {
                val = $.trim($.trim(val), ',');
                if (val) monitorList.push(val);
            });
        }

        //校验选择器并创建一条带幂等渲染集合的规则
        function createRule(sel, callback) {
            try {
                document.createDocumentFragment().querySelector(sel);
            } catch (e) {
                console.error('[KSAUI] 选择器无效：' + sel);
                return null;
            }
            return {
                selector : sel,
                callback : callback,
                monitor : monitorList,
                monitorAttrs : new Set(monitorList.filter(val => val.indexOf('attr.') === 0).map(val => val.slice(5))),
                monitorHtml : monitorList.indexOf('html') !== -1,
                rendered : new WeakSet()
            };
        }

        if ($.isObject(selector) && !func) {
            $.loop(selector, function (val, key) {
                const rule = createRule(key, val);
                rule && ($.ksauiRenderTree[key] = rule);
            });
        } else {
            const rule = createRule(selector, func);
            rule && ($.ksauiRenderTree[selector] = rule);
        }
        rebuildRenderIndex && rebuildRenderIndex();
    };

    /**
     * 移动端 不转页后退事件监听
     * @param {string} id 标识
     * @param {string} showID 需要关闭的层选择器（如 '#ks-layer-1'），不传入表示取消该 id 监听
     * 后退检测到需要关闭的层时会调用 layerHide，缓存层隐藏、非缓存层移除
     */
    $.BackEvent = function (id, showID) {
        const $this = this;
        $this.BackEventData = $this.BackEventData ? $this.BackEventData : {};
        $this.BackEventData.doms = $this.BackEventData.doms ? $this.BackEventData.doms : {};
        const Url = window.location.href;
        const idMrk = '#' + id;
        if (showID) {
            if (Url.indexOf(idMrk) == -1) {
                //history.pushState('', '', Url+idMrk);
                location.hash += idMrk;
            }
            $this.BackEventData.doms[id] = showID;
        } else {
            if (Url.indexOf(idMrk) != -1) {
                const newevn = {};
                $.loop($this.BackEventData.doms, function (v, k) {
                    if (k != id) {
                        newevn[k] = v;
                    }
                });
                $this.BackEventData.doms = newevn;
                window.history.go(-1);
            }
            return;
        }

        if (!$this.BackEventData.init) {
            $this.BackEventData.init = 1;
            $(window).on('popstate', function () {
                let u = window.location.href.indexOf('#');
                u = u == -1 ? '' : window.location.href.substr(u);
                const urlexps = {};
                $.loop($.explode('#', u), function (value) {
                    if (value) {
                        urlexps[value] = value;
                    }
                });
                const newevn = {};
                $.loop($this.BackEventData.doms, function (v, k) {
                    if (!urlexps[k]) {
                        $.layerHide($(v).attr('key'));
                    } else {
                        newevn[k] = v;
                    }
                });
                $this.BackEventData.doms = newevn;
            });
        }
    };

    /**
     * 监听窗口变化并在窗口变化后回调
     * @param {func} Fun 回调函数 参数1=宽度 参数2=高度
     * @param {number} ime 是否立即执行一次 1=立刻执行 2=dom完毕执行 3=1、2同时
     */
    $.resize = function (Fun, ime) {
        const $this = this;
        if (ime == 1 || ime == 3) {
            Fun(window.innerWidth, window.innerHeight);
        } else if (ime == 2 || ime == 3) {
            $(document).ready(function () {
                Fun(window.innerWidth, window.innerHeight);
            })
        }
        //监听窗口变化
        $(window).resize(function () {
            Fun && typeof (Fun) == 'function' && Fun(window.innerWidth, window.innerHeight);
            $this.deviceView = typeof (window.orientation) && $.inArray(window.orientation, [0, -90]) ? 0 : 1;
        });
    };

    /**
     * 本地缓存操作
     * @param Key 缓存键名
     * @param {json/string}  Val 有值=写入 ''=删除 不传值=读取
     * @param {int} outTime 可选过期秒数；写入时生成 Key_Expired，读取时过期则删除主值、JSON 标记和过期标记
     * @returns {string|boolean|json|any} 存入的是JSON则返回的就是一个对象
     * @constructor
     */
    $.Cache = function (Key, Val, outTime) {

        const timetamp = Math.round(new Date().getTime()/1000);
        if (typeof (Storage) !== "undefined") {

            if (typeof (Val) === 'string' && !Val) {//删除
                localStorage.removeItem(Key);
                localStorage.removeItem(Key + '_jsjson');
                localStorage.removeItem(Key + '_Expired');
                return true;
            } else if (typeof (Val) !== 'undefined') {//添加
                if (typeof (Val) === 'object') {
                    Val = JSON.stringify(Val);
                    localStorage.setItem(Key + '_jsjson', 1);
                } else {
                    localStorage.removeItem(Key + '_jsjson');
                }
                localStorage.setItem(Key, Val);
                outTime = parseInt(outTime);
                //存在缓存时间 则标记缓存时间 过期日期是当前时间戳+过期时间秒
                if(outTime){
                    localStorage.setItem(Key+'_Expired', (timetamp+outTime));
                } else {
                    localStorage.removeItem(Key + '_Expired');
                }
                return $.Cache(Key);
            } else {//获取
                //如果存在过期时间 则检查是否过期
                const _Expired = localStorage.getItem(Key+'_Expired');
                if(_Expired && _Expired < timetamp){
                    localStorage.removeItem(Key);
                    localStorage.removeItem(Key + '_jsjson');
                    localStorage.removeItem(Key + '_Expired');
                    return;
                }
                Val = localStorage.getItem(Key);
                if (localStorage.getItem(Key + '_jsjson') == '1') {
                    try {
                        Val = JSON.parse(Val);
                    } catch (e) {
                        $.Cache(Key, '');
                        return;
                    }
                }
                return Val;
            }
        }
    };
    /**
     * 定位浮动层 限制在当前窗口内自适应围绕
     * @param centerObj 相对DOM对象
     * @param fellows 浮动层DOM对象
     * @constructor
     */
    $.Position = function (centerObj, fellows) {
        centerObj = $(centerObj);
        fellows = $(fellows);
        const offset = {left : centerObj.offset().left, top : (centerObj.offset().top + centerObj.height(true))};
        if (offset.left > this.W - fellows.width(true)) {
            offset.left = offset.left - fellows.width(true) - centerObj.height(true);
        }
        if (offset.top > this.H - fellows.height(true)) {
            offset.top = offset.top - fellows.height(true) - centerObj.height(true);
        }
        fellows.css(offset);
    };

    /**
     * 关闭当前iframe所在的父级layer
     */
    $.layerHideF = function () {
        if (window.parent === window) {
            return;
        }
        const id = $('body').attr('parentlayerid');
        if (id) {
            window.parent.$.layerHide(id);
        }
    };

    /**
     * 同步弹层实际父容器的滚动锁定，只有不存在可见且未显式关闭 bodyOver 的弹层时才移除
     * @param {HTMLElement|k} container 弹层父容器
     */
    function syncLayerOverflow(container) {
        if (!container) {
            return;
        }
        container = container[0] || container;
        let hasLayer = false;
        const layers = $(container).children('.ks-layer');
        $.loop(layers, function (layer) {
            const style = window.getComputedStyle(layer);
            if (!layer.getClientRects().length || style.display === 'none' || style.visibility === 'hidden') {
                return;
            }
            const layerObj = LayerObject[layer.getAttribute('key')];
            if (layerObj && layerObj.option && layerObj.option.bodyOver === false) {
                return;
            }
            hasLayer = true;
            return true;
        });
        if (!hasLayer) {
            $(container).removeClass('ks-body-layer-overflow');
        }
    }

    /**
     * 清理缓存实例共享的自动关闭计时器，避免旧控制器在复用后重复关闭
     * @param {object} layerObj 全局弹层实例
     */
    function clearLayerAutoClose(layerObj) {
        clearTimeout(layerObj.autoCloseObj);
        layerObj.autoCloseObj = null;
    }

    /**
     * 关闭弹出层：缓存实例隐藏保留，非缓存实例在动画结束后移除
     * @param {number} Id 弹出层ID
     * @param {function} Fun 本次关闭动画结束后的显式回调
     */
    $.layerHide = function (Id, Fun) {
        let o;
        if (!Id) {
            return;
        }
        o = $('#ks-layer-' + Id);
        if (!o.length) {
            return;
        }
        const layerObj = LayerObject[Id];
        if (o.hasClass('ks-anim-hide')) {
            return;
        }
        let hideToken = 0; //本次关闭的显示版本，动画期间重新 show 后用于中止旧的隐藏流程
        if (layerObj) {
            hideToken = layerObj.showToken = (layerObj.showToken || 0) + 1;
            clearLayerAutoClose(layerObj);
        }
        const option = layerObj ? layerObj.option : {};
        if (Id) {
            const coverEle = o.next('[data-layer-key="' + Id + '"]');
            o.addClass('ks-anim-hide');
            coverEle.addClass('ks-anim-fadeout');
            if($.layerHideBackEvent === undefined || $.layerHideBackEvent) {
                option.backEvent && $.BackEvent('KsaLayer' + Id);
            }
            setTimeout(function () {
                if (layerObj && layerObj.showToken !== hideToken) {
                    //关闭期间重新显示后，旧动画结束不能再执行关闭回调或隐藏实例
                    return;
                }
                o.active(false);
                Fun && Fun(Id);
                const currentLayerObj = LayerObject[Id];
                const currentOption = currentLayerObj ? currentLayerObj.option : option;
                !currentOption.cancel && currentOption.close && currentOption.close();
                currentOption.hide && currentOption.hide();
                if (layerObj && layerObj.showToken !== hideToken) {
                    //close/hide 回调中若已重新显示，则不能继续隐藏或删除新实例
                    syncLayerOverflow(o.parent());
                    return;
                }
                const container = o.parent();
                if (currentOption.cache) {
                    coverEle.length && coverEle.hide();
                    o.hide();
                } else {
                    coverEle.length && coverEle.remove();
                    o.remove();
                    delete LayerObject[Id];
                }
                syncLayerOverflow(container);
            }, 200);
        }
    };

    // 弹层 ID -> 实例配置、DOM、控制器和缓存状态；缓存关闭后保留，非缓存销毁时删除
    const LayerObject = {};

    /**
     * 创建一个弹窗（所有弹出层 底层驱动）
     * @param {JSON/html/document} option 窗口HTML内容 或 JSON配置参数 或 jquery元素对象
     * @param {number} pos 窗口定位 （可选，可在参数1通过json配置）
     *                        00 : 从右到左滑出一个全屏（移动端适用 cover参数固定为0）
     *                    自动定位传值： jQ选择器 (根据元素坐标相对定位 适合各种下拉菜单、提示框)
     *                    指定定位传值：
     *                            1 2 3
     *                            4 5 6
     *                            7 8 9
     * @param {number} cover 是否遮罩层 0=否 1=是 2=是（带点击关闭窗口事件） 3=是（带双击关闭窗口事件）
     * @param {func} showFun 弹窗显示后回调（可选，可在参数1通过json配置）
     * @param {func} closeFun 弹窗关闭后回调（可选，可在参数1通过json配置）
     * @param {func} btnFun 底部按钮点击回调（可选，可在参数1通过json配置）
     * @param {func} initFun 初始化后回调函数（可选，可在参数1通过json配置）
     * @returns {object} 弹层实例对象，包含 id、dom、option、close、show、resize 等
     */
    $.layer = function (option, pos, cover, showFun, closeFun, btnFun, initFun) {

        const EL = $(option.el || 'body');
        const ELoffset = EL.offset();
        //EL尺寸与位置
        const ELSize = {W : EL.width(true), H : EL.height(true), L : ELoffset.left, T : ELoffset.top};

        //layer动画样式名称
        const layerAnim = {
            0 : 'ks-anim-up',
            1 : 'ks-anim-right',
            2 : 'ks-anim-down',
            3 : 'ks-anim-left',
            4 : 'ks-anim-right',
            5 : 'ks-anim-scale',
            6 : 'ks-anim-left',
            7 : 'ks-anim-right',
            8 : 'ks-anim-up',
            9 : 'ks-anim-left',
            '00' : 'ks-anim-left',
        };

        const R = {
            ID : 1,
            layer : null, //当前layer KSA对象
            obj : {},
            isCache : false,
            //初始化新弹层或恢复缓存弹层
            init : function(){
                const _this = this;
                if(option.cache){
                    //从缓存抽取layer
                    $.loop(LayerObject, function(val){
                        if(val.cache === option.cache){
                            _this.obj = val;
                            _this.isCache = true;
                            _this.layer = $(_this.obj.dom);
                        }
                    });
                }
                _this.optionInit();
                _this.viewOption = _this.isCache ? _this.obj.viewOption : option;
                if (_this.isCache) {
                    //缓存复用内容与骨架，仅更新本次行为配置和控制器
                    const oldParent = _this.layer.parent();
                    clearLayerAutoClose(_this.obj);
                    _this.ID = _this.obj.id;
                    _this.layer.layerID = _this.ID;
                    _this.obj.option = option;
                    _this.obj.cache = option.cache;
                    _this.obj.pos = $.isObject(option.pos) ? 0 : option.pos;
                    _this.obj.controller = _this;
                    _this.obj.close = function () {
                        _this.close();
                    };
                    _this.obj.show = function () {
                        _this.show();
                    };
                    _this.obj.resize = function () {
                        _this.pos();
                    };
                    _this.layer.layer = _this;
                    _this.layer.close = function () { _this.close(); };
                    _this.layer[0].layer = _this;
                    _this.layer.attr('pos', _this.obj.pos);
                    //清除上次定位和动画状态，随后由本次 pos 重新计算
                    const layerStyle = _this.layer[0].style;
                    layerStyle.removeProperty('left');
                    layerStyle.removeProperty('top');
                    layerStyle.removeProperty('right');
                    layerStyle.removeProperty('bottom');
                    layerStyle.removeProperty('margin-left');
                    layerStyle.removeProperty('margin-top');
                    _this.layer.removeClass('ks-anim-up ks-anim-right ks-anim-down ks-anim-left ks-anim-scale');
                    if (!oldParent.length || oldParent[0] !== EL[0]) {
                        //只移动已有DOM，不重建缓存内容；遮罩随弹层一起迁移
                        $(EL).append(_this.layer);
                        _this.obj.coverDom && _this.layer.after(_this.obj.coverDom);
                        oldParent.length && syncLayerOverflow(oldParent);
                    }
                } else {
                    _this.createDom();
                }

                if (_this.isCache) {
                    //缓存层先恢复显示再量尺寸，避免 display:none 时标题和按钮高度为 0
                    this.show();
                    _this.sizeInit();
                } else {
                    _this.sizeInit();
                    this.show();
                }

                if (!_this.isCache && option.ajaxUrl) {
                    $.API(option.ajaxUrl, option.ajaxPost, function (d) {
                        _this.layer.children('.ks-layer-content').html(d);
                        option.ajaxCall && option.ajaxCall.call(_this.layer, _this.layer.children('.ks-layer-content').children('*'));
                        window.setTimeout(function(){
                            _this.pos();
                        });
                    });
                }
                return this.obj;
            },
            //配置初始化
            optionInit : function(){
                if (typeof (option) == 'string' || (option instanceof $ && option[0].innerHTML)) {
                    option = {content : option};
                }
                //如果layer是一个远程url 则提示稍后
                if(option.ajaxUrl){
                    option.content = '<div class="ks-loading"></div>';
                }
                option = $.arrayMerge({
                    el : $.layerEL || 'body', //弹窗位置被限制在哪个元素中
                    title : null, //弹窗标题
                    content : null, //弹窗内容
                    class : '', //附加class 可以自定义样式
                    iframe : null, //iframe框架URL地址
                    ajaxUrl : null, //ajax地址 （注意ajax类型窗口调用不会返回任何数据）
                    ajaxPost : null,//ajaxPost 数据
                    type : '', //弹窗类型 与class组合 {class}_{type}
                    pos : pos ? pos : 5, //弹窗位置 参考layer pos介绍
                    btn : null, //按钮名称 数组
                    btnFun : btnFun, //按钮点击后回调 参数[index=按钮序号, txt=按钮文字, btnobj=按钮dom对象, dom=整个KSAUI对象]
                    cover : $.isset(cover) ? cover : 0, //是否遮罩层 0=否 1=是 2=是（带点击关闭窗口事件） 3=是（带双击关闭窗口事件） 坐标={top:0,right:0,bottom:0,left:0,event:click|dblclick}
                    coverClass : null, //遮罩层附加class
                    outTime : 0,//自动关闭时间 秒
                    init : initFun, //初始化回调（还未添加到body中） 参数[layerDom]
                    show : showFun, //弹出后回调 参数[layerDom]
                    close : closeFun, //关闭后回调 无参数
                    closeBtn : 1, //是否需要右上角关闭按钮 1=是 0=否
                    backEvent : null, //是否需要监听后退事件 1=是 0=否
                    cache : null, //是否缓存 传入唯一缓存键名
                    maxHeight : 0, //内容区最大高度
                    height : null, //内容区固定高度

                }, option);

                //手机端默认监听后退事件
                if (option.backEvent === null && $.isMobile) {
                    option.backEvent = 1;
                }
                if(option.type){
                    option.type = $.trim(option.type);
                    option.class += ' '+option.class+'_'+option.type;
                }
                option.cache = option.cache ? option.cache : null;
                if (option.iframe) {
                    option.class += ' ks-layer-iframe';
                    option.content = '<div class="ks-loading"></div><iframe src="' + option.iframe + '" width="100%" height="100%"></iframe>';
                }
            },
            //layer 尺寸、位置处理
            pos : function() {

                const _this = this;
                const style = {};
                const pos = option.pos;
                _this.countSize();
                const w = _this.obj.width, h = _this.obj.height;
                if ($.inArray(pos, ['00', 1, 2, 3, 4, 5, 6, 7, 8, 9])) {
                    if ($.inArray(pos, [1, 4, 7])) {
                        style.left = 0;
                    }
                    if ($.inArray(pos, [1, 2, 3])) {
                        style.top = 0;
                    }
                    //X轴居中
                    if ($.inArray(pos, [2, 5, 8])) {
                        style['margin-left'] = $.intval(0 - w / 2);
                    }
                    //X轴居右
                    if ($.inArray(pos, [3, 6, 9])) {
                        style.right = 0;
                        style.left = 'initial';
                    }
                    //Y轴居中
                    if ($.inArray(pos, [4, 5, 6])) {
                        style['margin-top'] = $.intval(0 - h / 2);
                    }
                    //Y轴底部
                    if ($.inArray(pos, [7, 8, 9])) {
                        style.top = 'initial';
                        style.bottom = '0';
                    }
                    //全屏
                    if (pos == '00') {
                        style.top = '0';
                        style.bottom = '0';
                        style['margin-left'] = '-100%';
                    }
                    //如果定位不是既定位置 则认为是一个选择器 自适应定位
                } else {
                    const trigger = $(pos), teiggerW = trigger.width(true), teiggerH = trigger.height(true), layerW = this.layer.width(true), layerH = this.layer.height(true);
                    style.left = trigger.offset().left;
                    style.top = trigger.offset().top + teiggerH;

                    const seH = trigger.offset().top - $(document).scrollTop() + teiggerH + layerH;
                    if (ELSize.W - (style.left + layerW) < 0) {
                        style.left = style.left - layerW + teiggerW;
                    }
                    //如果弹出层Y坐标与自身高度超出可视区 则定位到基点上方
                    if ($.H - seH < 0) {
                        style.top = trigger.offset().top - layerH;
                        _this.obj.pos = 2;
                    } else {
                        _this.obj.pos = 8;
                    }
                }
                this.layer.css(style);
                $.isFunction(option.position) && option.position(_this.layer);
            },
            //关闭弹层；缓存被新调用复用后，旧控制器会转交给当前控制器
            close : function(){
                //旧按钮或遮罩可能持有首次控制器，统一转交给缓存实例当前控制器
                const current = this.obj && this.obj.controller;
                if (current && current !== this) {
                    current.close();
                    return;
                }
                clearLayerAutoClose(this.obj);
                $.layerHide(this.ID);
            },
            //创建DOM
            createDom : function(){
                const _this = this;
                $.ZINDEX += 10;
                const id = $.ZINDEX;
                let dom = '';
                //关闭按钮
                if (option.closeBtn) {
                    dom += '<span class="ks-layer-close" icon="close"></span>';
                }
                //标题栏
                if (option.title) {
                    dom += '<div class="ks-layer-title">' + option.title + '</div>';
                }
                dom += '<div class="ks-layer-content"></div>';
                //按钮处理
                if (option.btn) {
                    let s = '';
                    if ($.isString(option.btn)) {
                        s += $.tag('ks-btn', {'data-btn-index' : 0}, option.btn);
                    } else {
                        $.loop(option.btn, function (val, k) {
                            val = val.split(':');
                            s += $.tag('ks-btn', {class : '_' + k, 'data-btn-index' : k, color : val[1], cap:$.isMobile}, val[0]);
                        });
                    }
                    dom += s ? '<div class="ks-layer-bottom">' + s + '</div>' : '';
                }

                const pos = $.isObject(option.pos) ? 0 : option.pos;
                dom = $.tag('div', {
                    class : ('ks-layer ' + option.class),
                    pos : pos,
                    id : 'ks-layer-' + id,
                    style : 'z-index:' + id,
                    key : id,
                    type : option.type
                }, dom);
                dom = $(dom);
                dom.find('.ks-layer-content').html(option.content);

                //创建当前layer对象到全局变量
                LayerObject[id] = this.obj = {
                    dom : dom[0],
                    coverDom : '',
                    id : id,
                    selector : '#ks-layer-'+id,
                    option : option,
                    viewOption : option,
                    width : 0,
                    height : 0,
                    cache : option.cache,
                    pos : pos,
                    controller : this,
                    autoCloseObj : null, //当前自动关闭计时器，缓存复用时由新旧控制器共同清理
                    showToken : 0, //显示代际令牌；每次 show/hide 递增，防止旧延迟任务操作新实例
                    //供外部通过实例对象重新定位
                    resize : function(){
                        _this.pos();
                    },
                    //供外部通过实例对象关闭，转发给当前控制器
                    close : function(){
                        _this.close();
                    },
                    //供缓存实例重新显示，转发给当前控制器
                    show : function(){
                        _this.show();
                    }
                };

                _this.ID = id;
                _this.layer = dom;
                //添加layerID
                _this.layer.layerID = id;
                //DOM插入到前台
                $(EL).append(dom);

                //iframe body加当前ID
                if (option.iframe) {
                    dom.iframe = null;
                    dom.find('iframe')[0].onload = function () {
                        dom.iframe = $(this.contentWindow.document.body);
                        dom.iframe.attr('parentlayerid', id);
                        dom.find('.ks-loading').remove();
                    };
                }
                if (option.closeBtn) {
                    //关闭事件 右上角按钮
                    dom.find('.ks-layer-close').click(function () {
                        _this.close();
                    });
                }
                //底部按钮处理
                if (option.btn) {
                    dom.find('.ks-layer-bottom > ks-btn').click(function () {
                        const t = $(this);
                        //缓存复用后旧按钮也要使用本次 btnFun、cancel 和关闭控制器
                        const currentOption = _this.obj.option || option;
                        const controller = _this.obj.controller || _this;
                        if (!t.disabled() && (!currentOption.btnFun || (typeof (currentOption.btnFun) == 'function' && currentOption.btnFun.call(controller, t.data('btn-index'), dom) !== false))) {
                            currentOption.cancel = t.data('btn-index') ==='cancel';
                            controller.close();
                        }
                    }).filter('ks-btn:last-child:not([color])').attr('color', 'primary');
                }

                //遮罩层点击关闭事件
                if (option.cover) {
                    if(option.coverClass){
                        option.coverClass = ' '+option.coverClass;
                    }
                    const cover = $('<div class="ks-layer-cover'+(option.coverClass ? option.coverClass : '')+'" data-layer-key="' + id + '" style="z-index: ' + (id - 5) + '"></div>');
                    _this.obj.coverDom = cover[0];
                    cover.css($.arrayMerge({
                        top : 0,
                        right : 0,
                        bottom : 0,
                        left : 0
                    }, $.isObject(option.cover) ? option.cover : {}));
                    if(option.cover >1){
                        const coverEvent = ($.isMobile ? 'touchend' : option.cover == 3 ? 'dblclick' : option.cover == 2 ? 'click' : '');
                        //触发事件
                        coverEvent && cover.on(coverEvent, function () {
                                _this.close();
                        });
                    }
                    _this.layer.after(cover);
                }
                //重新计算尺寸
                dom.layer = _this;
                dom.close = function () { _this.close(); };
                //初始化回调
                $.isFunction(option.init) && option.init(dom, id);
            },
            //按最近一次配置初始化内容区尺寸，百分比尺寸基于当前可用区域换算
            sizeInit : function () {
                const style = {};
                const viewOption = this.viewOption || option;
                const content = this.layer.children('.ks-layer-content');
                const contentStyle = content[0].style;
                contentStyle.removeProperty('height');
                contentStyle.removeProperty('max-height');
                contentStyle.removeProperty('max-width');
                contentStyle.removeProperty('width');

                //内容区最大高度按实际存在的标题和底栏计算
                let cententMaxH = $.H;
                cententMaxH -= this.layer.children('.ks-layer-title').height(true, true) || 0;
                cententMaxH -= this.layer.children('.ks-layer-bottom').height(true, true) || 0;

                if (viewOption.height) {
                    style.height = viewOption.height;
                    if ($.strpos(style.height, '%')) {
                        style.height = cententMaxH * $.floatval(style.height) / 100;
                    }
                }
                if (viewOption.maxHeight) {
                    style['max-height'] = viewOption.maxHeight;
                    if ($.isString(style['max-height']) && style['max-height'].indexOf('%') !== -1) {
                        style['max-height'] = cententMaxH * $.floatval(style['max-height']) / 100;
                    }
                }
                if (viewOption.maxWidth) {
                    style['max-width'] = viewOption.maxWidth;
                }
                if (viewOption.width) {
                    style.width = viewOption.width;
                    if ($.isString(style.width) && style.width.indexOf('%') !== -1) {
                        style.width = ELSize.W * $.floatval(style.width) / 100;
                    }
                }
                content.css(style);
            },
            //显示弹层，并处理延迟定位、自动关闭和本次 show 回调
            show : function() {
                const _this = this;

                const pos = _this.obj.pos, id = _this.ID;
                const showToken = (_this.obj.showToken || 0) + 1;
                _this.obj.showToken = showToken;
                clearLayerAutoClose(_this.obj);

                if (!$.isset(option.bodyOver) || option.bodyOver) {
                    $(EL).addClass('ks-body-layer-overflow');
                }
                this.layer.removeClass('ks-anim-hide').show();
                const cover = $(this.obj.coverDom);
                if (this.obj.viewOption && this.obj.viewOption.cover) {
                    cover.removeClass('ks-anim-fadeout').show();
                } else {
                    cover.hide();
                }
                if (option.bodyOver === false) {
                    //缓存复用为 bodyOver=false 时，及时清除自身旧配置留下的滚动锁
                    syncLayerOverflow(EL);
                }
                //延迟show 防止回调函数中click 同步响应
                window.setTimeout(function () {
                    if (!LayerObject[id] || _this.obj.showToken !== showToken) {
                        return;
                    }
                    layerAnim[pos] && _this.layer.addClass(layerAnim[pos]);
                    _this.layer.active(true);
                    //后退事件监听
                    option.backEvent && $.BackEvent('KsaLayer' + id, '#ks-layer-' + id);



                    //N秒自动关闭，计时器同时保存到共享实例供新旧控制器清理
                    if (option.outTime > 0) {
                        const autoCloseObj = setTimeout(function () {
                            if (_this.obj.showToken === showToken) {
                                _this.close();
                            }
                        }, option.outTime * 1000 + 50);
                        _this.obj.autoCloseObj = autoCloseObj;
                    }
                    _this.pos(); //显示后先定位一次；200ms 后在内容稳定时再次定位
                    window.setTimeout(function(){
                        if (!LayerObject[id] || _this.obj.showToken !== showToken) {
                            return;
                        }
                        _this.pos();
                        //show回调函数
                        $.isFunction(option.show) && option.show(_this.layer, id);
                    }, 200);


                });



                //按ESC键处理：从后向前选择当前可见的弹层，跳过缓存隐藏和正在关闭的节点
                $(document).off('keydown.ks-layer').on('keydown.ks-layer', function (e) {
                    if (e.keyCode == 27) {
                        const layers = document.querySelectorAll('.ks-layer');
                        for (let i = layers.length - 1; i >= 0; i--) {
                            const layer = layers[i];
                            const style = window.getComputedStyle(layer);
                            if (layer.classList.contains('ks-anim-hide') || !layer.getClientRects().length || style.visibility === 'hidden') {
                                continue;
                            }
                            $.layerHide(layer.getAttribute('key'));
                            break;
                        }
                    }
                });
                return _this.layer;
            },
            //计算当前layer宽高并写入obj
            countSize : function(){
                this.obj.width = this.layer.width(true);
                this.obj.height = this.layer.height(true);
            }
        };


        return R.init();
    };

    /**
     * 对话框操作 (基于layer层)
     * 参数介绍：
     * 普通        参数：    1=标题 2=内容 3=自动关闭时间 4=按钮文字 5=按钮回调函数 6=关闭回调函数
     * 成功|失败|警告    参数：    1=success|error|warning|info 2=标题 3=提示内容；第3项也可传关闭回调，此时第4项为按钮文字（以分支实现为准）
     * 确认框    参数：    1=confirm 2=标题 3=内容 4=确认回调函数 5=按钮文字
     * 表单框    参数：    1=form 2=标题 3=数据 4=确认回调函数 5=按钮文字
     */
    $.Dialog = function (type) {
        const p = arguments;
        const op = {class : 'ks-Dialog ks-Dialog'};
        let callFun;
        switch (true) {
            //系统提示：内容可传字符串；若此处传关闭回调，则下一参数可传按钮文字
            case $.inArray(type, ['success', 'error', 'warning', 'info']):
                const btnTxtMap = {
                    'success' : {success:'好的:green'},
                    'error' : {error:'确认:orange'},
                    'warning' : {warning:'确认:red'},
                    'info' : {info:'好的:blue'}
                };
                const conf = {
                    title : p[1],
                    msg : '',
                    close : null,
                    btn : null
                }

                if ($.isFunction(p[2])) {
                    conf.close = p[2];
                    conf.btn = p[3];
                } else {
                    conf.msg = p[2] == null ? '' : p[2];
                    if ($.isFunction(p[3])) {
                        conf.close = p[3];
                        conf.btn = p[4];
                    } else {
                        conf.btn = p[3];
                    }
                }
                if(!conf.msg || (type == 'warning' || type == 'error')){
                    conf.msg += '<p>本次提示时间：'+$.times(null, 'Y-m-d H:i:s')+'</p>';
                }
                if(!conf.btn){
                    conf.btn = btnTxtMap[type];
                }
                op.content = '<div class="_sys_title">'+conf.title+'</div><div class="_sys_message">'+conf.msg+'</div>';
                op.close = conf.close;

                op.btn = conf.btn;
                op.class += '_' + type+' ks-Dialog-systemMsg';
                op.closeBtn = 0;
                //op.outTime = 3;
                op.cover = type =='warning' || type == 'error' ? 1 : 2;
                op.backEvent = false;
                if(type == 'warning'){
                    if($.player){
                        op.show = function(){
                            $.player.play('warning', -1);
                        };
                        op.close = function(){
                            $.player.stop('warning');
                        };
                    }
                    op.coverClass = '_warning';
                }
                if(type == 'error' && $.player){
                    op.show = function(){
                        $.player.play('warning2', 1);
                    };
                    op.close = function(){
                        $.player.stop('warning2');
                    };
                }
                break;

            //确认 参数： 2=标题 3=内容 4=确认回调函数 5=按钮文字
            case type == 'confirm':
                let btn = p[4];
                callFun = p[3];
                btn = btn && $.isString(btn) ? {'confirm' : btn} : (btn || {'cancel' : '取消', 'confirm' : '确认:primary'});
                op.title = p[1];
                op.content = p[2];
                op.close = null;
                op.btn = btn;
                op.outTime = 0;
                op.cover = 1;
                op.maxWidth = '80%';
                op.btnFun = function (a, layer) {
                    if (a == 'confirm' && typeof (callFun) == 'function') {
                        return callFun.apply(layer, [layer]);
                    }
                };
                op.class += '_' + type;
                op.closeBtn = 0;
                break;
            /**
             * 带输入框的确认框 参数
             * 1=prompt
             * 2=标题
             * 3=输入框提示文字
             * 4=输入框内容
             * 5=回调函数
             * 6=附加类型（0=默认text 1=textarea 2=textarea自动增高 3=两次确认密码框 4=带旧密码的两次确认输入框）
             *
             */
            case type =='prompt':
                callFun = p[4];
                op.title = p[1];
                const tpes = ['text','textarea','textarea','password'];
                const p6 = p[5] || 0;
                const ty = tpes[p6];
                const isArea = $.inArray(p6, [1,2]);
                if(isArea){
                    op.content = $.tag(ty, {type:'ks-'+ty, placeholder:p[2], auto: p6 == 2 }, p[3]);
                }else{
                    op.content = '';

                    op.content += $.tag('input', {type:'ks-'+ty, placeholder:p[2], value:p[3]}, '', true);
                    if(p6 == 3){
                        op.content += $.tag('input', {type:'ks-'+ty, placeholder:'再次输入新密码', class:'ks-mt3'}, '', true);
                        op.content += $.tag('input', {type:'ks-'+ty, placeholder:'请输入旧密码', name:'old', value:'', class:'ks-mt3'}, '', true);
                    }

                }

                op.close = null;
                op.btn = {'cancel' : '取消', 'confirm' : '确认:primary'};
                op.outTime = 0;
                op.cover = 1;
                op.maxWidth = '80%';
                op.btnFun = function (a, d) {
                    if (a == 'confirm' && typeof (callFun) == 'function') {
                        const inpt = d.find(isArea ? 'textarea' : 'input');
                        let val = inpt.eq(0).val();
                        val = val ? val : '';
                        if(p6 == 3){
                            const in2val = inpt.eq(1).val();
                            if(!val || !in2val || val !== in2val){
                                $.toast('请输入密码，且两次须相同');
                                return false;
                            }
                            const oldval = inpt.eq(2).val();
                            if(!oldval){
                                $.toast('请输入旧密码');
                                return false;
                            }
                            return callFun.apply(this, [val, oldval, d]);
                        }
                        return callFun.apply(this, [val, d]);
                    }
                };
                op.class += '_' + type;
                op.closeBtn = 1;
                if($.isMobile){
                    op.pos = '8';
                }
                break;
            /*表单弹窗 第三个参数：
            [
                {name:'字段名', type:'展现类型select/radio/checkbox/switch/text', text:'表单标题名称', value:'默认值', option:[多个选项列表键名=值 键值=名称]},
                ...
            ]
        */
            case type == 'form':
                const H = $.createForm(p[2]);
                let submitConfirm = p[2].confirm;

                callFun = p[3];
                op.title = p[1];
                op.content = H;
                op.close = null;
                op.btn = {'cancel' : '取消', 'confirm' : (p[4] ? p[4] : '确认')};
                op.outTime = 0;
                op.cover = 1;
                op.btnFun = function (a, layer) {
                    //按是否配置 action 执行远程提交或本地确认回调
                    function callf(){
                        if(p[2].action){
                            layer.find('form').formSubmit(function(res, sdt){
                                let callR;
                                if(callFun) {
                                    callR = callFun.apply(layer, arguments);
                                }

                                if(callR !== false && sdt.success){
                                    $.layerHide(layer.layerID);
                                }
                            });
                            return false;
                        }else{
                            if(callFun){
                                return callFun.apply(layer, [layer.find('form').formData(), layer]);
                            }
                        }
                    }

                    if (a == 'confirm') {
                        if(submitConfirm){
                            submitConfirm = submitConfirm === true ? '确认要进行该操作吗？' : submitConfirm;
                            $.Dialog('confirm', submitConfirm,  '', function(){
                                callf();
                                return true;
                            });
                            return false;
                        }else{
                            return callf();
                        }
                    }
                };
                op.class += '_' + type;
                op.closeBtn = 1;
                op.maxHeight = '80%';
                op.show = function (layer) {
                    layer.find('form').submit(function (e) {
                        e.stop();
                        /*
                        const ts = this;
                        $(ts).formSubmit(function (d, sdt) {
                            callFun && callFun.apply(ts, arguments);
                            if (sdt.success) {
                                $.layerHide(layer.layerID);
                            }
                        });

                         */
                    });
                };
                op.pos = 5;
                if($.isMobile){
                    op.pos = 8;
                    op.width = '100%';
                }
                break;
            case type == 'smscode' :
                const param = p[2];
                op.title = '请输入短信验证码';
                op.content = '';
                if(p[1]){
                    op.content += '<div class="ks-mb">'+p[1]+'</div>';
                }
                op.content += '<div><ks-input-group><input type="ks-text" name="code" value="" placeholder="请输入"><ks-btn>重新发送</ks-btn></ks-input-group></div>';
                let callData = {};
                let smsTimer = null;
                op.close = function () {
                    window.clearInterval(smsTimer);
                    smsTimer = null;
                };
                op.init = function(ly){
                    const btn = ly.find('.ks-layer-content ks-btn');
                    const input = ly.find('input[name=code]');
                    const _send = function(){
                        if(btn.disabled()){
                            return;
                        }

                        btn.disabled(true).text('发送中');
                        $.API(param.api, param.post, function(res){
                            if(res.success){
                                input.val('');
                                callData = res;
                                let sendTime = res.sendTime;
                                sendTime --;
                                btn.disabled(true).text('重新发送('+sendTime+'秒)');
                                ly.layer.pos();
                                window.clearInterval(smsTimer);
                                smsTimer = window.setInterval(function(){
                                    if(sendTime === 0 ){
                                        window.clearInterval(smsTimer);
                                        smsTimer = null;
                                        btn.disabled(false).text('重新发送');
                                        ly.layer.pos();
                                    }else{
                                        sendTime --;
                                        btn.disabled(true).text('重新发送('+sendTime+'秒)');
                                    }
                                }, 1000);
                            }else{
                                btn.disabled(false).text('重新发送');
                            }
                        }, function(){
                            btn.disabled(false).text('重新发送');
                        });
                    };
                    btn.click(_send);
                    _send();
                }
                callFun = p[3];
                op.btn = {cancel:'取消', confirm:'确认'};
                op.btnFun = function(a, ly){
                    const input = ly.find('input[name=code]');
                    if (a == 'confirm' && typeof (callFun) == 'function') {
                        callData.code = input.val() || '';
                        if(!callData.code){
                            $.toast('请输入短信验证码');
                            return false;
                        }
                        return callFun.call(ly, callData);
                    }
                };
                op.cover = 1;
                break;
            //默认 参数： 1=标题 2=内容 3=自动关闭时间 4=按钮文字 5=按钮回调函数 6=关闭回调函数
            default:
                op.title = p[0];
                op.content = p[1];
                op.outTime = p[2];
                op.btn = p[3];
                op.btnFun = p[4];
                op.close = p[5];
                op.cover = 1;
                op.pos = 5;
                break;
        }
        return $.layer(op);
    };

    /**
     * mini提示框
     * @param {html} msg 提示内容
     * @param {success/error/info/warning/loading} tps 状态 info=普通 success=成功 error=错误 warning=系统警告 loading=加载中
     * @param {func} callFun 窗口关闭后回调函数
     * @param {number} outTime 关闭时间(秒) 0=一直显示
     * @param {number} cover layer遮罩值
     * @param {boolean|string} stack 为 true 或 stack 时使用堆积模式
     * @returns {object} 弹层实例或堆积消息实例
     */
    $.toast = function (msg, tps, callFun, outTime, cover, stack) {
        // 第六个参数显式开启堆积模式，老调用仍保持单条替换
        if (stack === true || stack === 'stack') {
            return $.toast.stack(msg, tps, callFun, outTime, cover);
        }
        $.toastHide();
        outTime = outTime == null ? 2 : outTime;
        cover = cover == null ? 0 : cover;
        if(tps == 'loading'){
            outTime = 0;
            cover = 1;
        }
        if (!tps) {
            tps = 'info';
        }
        if(tps == 'loading' || tps == 'warning'){
            outTime = 0;
        }
        return $.layer({
            content : msg,
            pos : 2,
            class : 'ks-Dialog_toast',
            type : tps,
            cover : cover,
            close : callFun,
            outTime : outTime,
            backEvent : false,
            bodyOver : false,
            cancel : false,
            show(dom){
                if(outTime == 0 && tps != 'loading'){
                    dom.click(function(){
                        dom.layer.close();
                    });
                }
            }
        });
    };

    // Toast 堆积模式：每条独立计时，新消息追加在旧消息下方
    const toastStack = {
        container : null,
        records : new Map(),
        seed : 0,
        zIndex : 0,

        //获取或创建堆积消息的外层容器
        ensureContainer(){
            if(this.container && document.body.contains(this.container)){
                return this.container;
            }
            const container = document.createElement('div');
            container.className = 'ks-toast-stack';
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-label', '消息提示');
            this.zIndex = ($.ZINDEX || 9000) + 100;
            $.ZINDEX = this.zIndex;
            container.style.zIndex = this.zIndex;
            document.body.appendChild(container);
            this.container = container;
            return container;
        },

        //关闭指定消息，播放退出动画后移除节点并回调
        close(id){
            const record = this.records.get(id);
            if(!record || record.closed){
                return;
            }
            record.closed = true;
            window.clearTimeout(record.timer);
            record.timer = null;
            record.startedAt = 0;
            record.item.classList.add('ks-toast-leave');
            record.cover && record.cover.classList.add('ks-anim-fadeout');

            window.setTimeout(() => {
                // 删除前记录其他消息位置，删除后用 FLIP 动画平滑上移
                const oldTops = new Map();
                Array.from(this.container.children).forEach(slot => {
                    oldTops.set(slot, slot.getBoundingClientRect().top);
                });
                record.slot.remove();
                if(record.cover){
                    record.cover.remove();
                }
                this.records.delete(id);
                if(typeof record.callFun === 'function'){
                    record.callFun();
                }

                oldTops.forEach((oldTop, slot) => {
                    if(slot === record.slot || !slot.isConnected){
                        return;
                    }
                    const delta = oldTop - slot.getBoundingClientRect().top;
                    if(Math.abs(delta) > 1 && typeof slot.animate === 'function'){
                        slot.animate([
                            { transform : 'translateY(' + delta + 'px)' },
                            { transform : 'translateY(0)' }
                        ], {
                            duration : 220,
                            easing : 'cubic-bezier(.22, 1, .36, 1)'
                        });
                    }
                });

                if(this.records.size === 0){
                    const emptyContainer = this.container;
                    if(emptyContainer && !emptyContainer.children.length){
                        emptyContainer.remove();
                        this.container = null;
                    }
                }
            }, 180);
        },

        //关闭当前全部堆积消息
        closeAll(){
            Array.from(this.records.keys()).forEach(id => this.close(id));
        }
    };

    /**
     * 以堆积模式显示一条独立 Toast 消息
     * @param {html} msg 消息内容
     * @param {string} tps 消息类型
     * @param {function} callFun 关闭后的回调
     * @param {number} outTime 自动关闭秒数，0 表示不自动关闭
     * @param {number} cover 遮罩类型
     * @returns {object} 包含 id、dom 和 close 的消息实例
     */
    $.toast.stack = function (msg, tps, callFun, outTime, cover) {
        tps = tps || 'info';
        const hasExplicitTime = outTime != null && outTime !== '';
        outTime = hasExplicitTime ? outTime : 2;
        cover = cover == null ? 0 : cover;
        // 堆积消息默认统一自动关闭；只有 loading 默认常驻
        if(tps === 'loading'){
            if(!hasExplicitTime){
                outTime = 0;
            }
            cover = 1;
        }

        const container = toastStack.ensureContainer();
        const id = ++toastStack.seed;
        const slot = document.createElement('div');
        slot.className = 'ks-toast-stack-slot';
        const item = document.createElement('div');
        item.className = 'ks-layer ks-Dialog_toast ks-toast-stack-item';
        item.setAttribute('type', tps);
        item.setAttribute('role', 'alert');
        item.setAttribute('tabindex', '0');
        item.setAttribute('active', '');
        const content = document.createElement('div');
        content.className = 'ks-layer-content';
        content.innerHTML = msg;
        const closeButton = document.createElement('span');
        closeButton.className = 'ks-layer-close ks-toast-stack-close';
        closeButton.setAttribute('icon', 'close');
        closeButton.setAttribute('role', 'button');
        closeButton.setAttribute('aria-label', '关闭提示');
        closeButton.addEventListener('click', event => {
            event.stopPropagation();
            instance.close();
        });
        item.appendChild(content);
        item.appendChild(closeButton);
        slot.appendChild(item);
        container.appendChild(slot);

        let coverDom = null;
        if(cover){
            coverDom = document.createElement('div');
            coverDom.className = 'ks-layer-cover ks-toast-stack-cover';
            coverDom.style.zIndex = String(toastStack.zIndex - 1);
            coverDom.addEventListener('click', () => {
                if(Number(cover) >= 2){
                    instance.close();
                }
            });
            document.body.appendChild(coverDom);
        }

        const record = {
            id,
            slot,
            item,
            cover : coverDom,
            callFun,
            duration : Math.max(0, Number(outTime) || 0) * 1000,
            remaining : 0,
            startedAt : 0,
            timer : null,
            closed : false
        };
        record.remaining = record.duration;
        toastStack.records.set(id, record);

        //按剩余时间启动消息自动关闭计时器
        const startTimer = () => {
            if(record.closed || record.duration <= 0){
                return;
            }
            record.startedAt = Date.now();
            window.clearTimeout(record.timer);
            record.timer = window.setTimeout(() => instance.close(), record.remaining + 50);
        };
        //暂停自动关闭并记录剩余时间
        const pauseTimer = () => {
            const hovering = record.item.matches(':hover');
            const focused = record.item.contains(document.activeElement);
            if(record.closed || record.duration <= 0 || (!hovering && !focused) || !record.startedAt){
                return;
            }
            window.clearTimeout(record.timer);
            record.timer = null;
            record.remaining = Math.max(0, record.remaining - (Date.now() - record.startedAt));
            record.startedAt = 0;
        };

        item.addEventListener('mouseenter', pauseTimer);
        item.addEventListener('mouseleave', startTimer);
        item.addEventListener('focusin', pauseTimer);
        item.addEventListener('focusout', startTimer);
        item.addEventListener('keydown', event => {
            if(event.target === closeButton){
                return;
            }
            if(event.key === 'Escape' || (event.key === 'Enter' && record.duration === 0)){
                event.preventDefault();
                instance.close();
            }
        });
        if(record.duration === 0 && tps !== 'loading'){
            item.classList.add('ks-toast-clickable');
            item.addEventListener('click', () => instance.close());
        }

        const instance = {
            id,
            dom : item,
            //关闭当前堆积消息
            close(){
                toastStack.close(id);
            }
        };
        startTimer();
        return instance;
    };

    // 供外部主动清理全部堆积消息
    $.toast.stack.closeAll = function () {
        toastStack.closeAll();
    };

    //关闭普通及堆积模式的全部 Toast
    $.toastHide = function(){
        // 堆积提示走统一关闭流程，避免遗留计时器与回调
        if($.toast.stack){
            $.toast.stack.closeAll();
        }
        // 普通 toast 走原 layer 关闭流程，保留关闭回调与退出动画
        $('.ks-layer.ks-Dialog_toast:not(.ks-toast-stack-item)').each(function () {
            const id = this.getAttribute('key');
            if(id && LayerObject[id]){
                LayerObject[id].close();
            }else{
                const cover = $(this).next('.ks-layer-cover');
                cover.length && cover.remove();
                this.remove();
            }
        });
    }

    /**
     * 创建一个新的全屏页面
     * @param option 参数同layer
     */
    $.openWindow = function (option) {
        let h = '<div class="ks-hdbar">';
        if (option.backBtn === null || option.backBtn !== false) {
            h += '<span icon="back" onclick="window.history.go(-1);"></span>';
        }
        h += '<div class="ks-hdbar-title">' + option.title + '</div>';
        h += '</div>';

        return this.layer($.arrayMerge(option, {
            title : h,
            content : option.content || '<div class="layer-loading"><i icon="loading"></i>加载中</div>',
            width : '100%',
            height : '100%',
            maxHeight : false,
            pos : '00',
            class : 'openWindow'
        }));
    };


    /**
     * 将各种日期/时间戳转换为对象
     * @param str 带格式的日期/时间戳
     * @param F 需要输出的格式(存在则输出日期，否则输出对象) Y-m-d H:i:s || Y年m月d日 H:i:s等
     * @returns {object} {Y: number, m: number, d: number, H: number, i: number, s: number}
     */
    $.times = function (str, F) {
        if ($.isNumber(str) && $.inArray($.strlen(str), [10, 13])) {
            if (str.length == 10) {
                str = str * 1000;
            }
            str = parseInt(str);
        }
        if (typeof (str) == 'string') {
            str = str.replace(/年|月/g, '-');
            str = str.replace(/时|分|点/g, ':');
            str = str.replace(/日|秒/g, '');
        }

        const date = str ? new Date(str) : new Date();
        const obj = {
            'Y' : date.getFullYear(),
            'm' : (date.getMonth() + 1),
            'd' : date.getDate(),
            'H' : date.getHours(),
            'i' : date.getMinutes(),
            's' : date.getSeconds(),
            'str' : '',
            'timestamp' : date.getTime()
        };
        obj.str = obj.Y + '-' + obj.m + '-' + obj.d + ' ' + obj.H + ':' + obj.i + ':' + obj.s;
        $.loop(obj, function (val, k) {
            obj[k] = val < 10 ? ('0' + val) : val;
            F && (F = F.replace(k, obj[k]));
        });
        return F ? F : obj;
    };

    //指定月份多少天
    $.days = function (y, m) {
        return new Date(y, m, 0).getDate();
    };

    //指定日期星期几
    $.week = function (y, m, d) {
        const w = new Date(y + '-' + m + '-' + d).getDay();
        return w == 0 ? 7 : w; //周日序号为7
    };

    /**
     * 将文件字节数转换为容量单位
     * @param bytes int 字节数
     * @param decimals 保留小数点
     * @returns {string}
     */
    $.byte2str = function(bytes, decimals = 0) {
        if (bytes === 0) return '0 字节';

        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['字节', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    /**
     * 货币转换
     * @param value string 需要转换的数字
     * @param symbols string 追加的符号
     * @returns {string}
     */
    $.currency = function (value='', symbols='') {
      const parts = value.toString().split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return symbols + parts.join('.');
    }
    /**
     * 颜色处理 RGBA 转 HEX
     * @param rgba
     * @returns {string}
     */
    $.rgba2hex = function(rgba){
        // 将 r、g、b 转换为两位十六进制颜色分量
        let hex = [
            Math.round(rgba.r).toString(16),
            Math.round(rgba.g).toString(16),
            Math.round(rgba.b).toString(16)
        ];
        // 确保每个部分都是两位数
        hex.map(function(str, i) {
            if (str.length == 1) {
                hex[i] = '0' + str;
            }
        });

        // 如果透明度小于 1，则追加 alpha 通道
        if (rgba.a < 1) {
            // 将alpha通道映射到0-255的整数范围内
            let alpha = Math.round(rgba.a * 255).toString(16);
            hex.push(alpha);
        }
        return hex.join('');
    }
    /**
     * 颜色处理 将HEX解析为RGBA
     * @param hex
     * @param a 透明值；HEX 自带 alpha 通道时以 HEX 中的值为准
     * @returns {{a: number, r: number, b: number, g: number}}
     */
    $.hex2rgba = function (hex, a=1) {
        // 移除可能存在的 # 符号
        hex = hex.replace(/^#/, '');

        // 将颜色代码分解为r、g、b和alpha（如果存在）部分
        let r, g, b;

        if (hex.length === 3) {
            // 处理缩写的颜色代码（例如：#RGB）
            r = parseInt(hex[0] + hex[0], 16);
            g = parseInt(hex[1] + hex[1], 16);
            b = parseInt(hex[2] + hex[2], 16);
        } else if (hex.length === 6) {
            // 处理完整的颜色代码（例如：#RRGGBB）
            r = parseInt(hex.slice(0, 2), 16);
            g = parseInt(hex.slice(2, 4), 16);
            b = parseInt(hex.slice(4, 6), 16);
        } else if (hex.length === 8) {
            // 处理包含alpha的颜色代码（例如：#RRGGBBAA）
            r = parseInt(hex.slice(0, 2), 16);
            g = parseInt(hex.slice(2, 4), 16);
            b = parseInt(hex.slice(4, 6), 16);
            a = parseInt(hex.slice(6, 8), 16) / 255; // 将alpha转换为0-1范围
        } else {
            // 非法的颜色代码
            throw new Error('无效的颜色代码');
        }

        // 返回RGBA对象
        return { r, g, b, a };
    }
    /**
     * 颜色处理 将hex转为hsb
     * @param hex
     * @returns {{a: number, b: number, s: number, h: number}}
     */
    $.hex2hsb = function(hex){
        return this.rgba2hsb(this.hex2rgba(hex));
    }


    /**
     * 颜色处理 将RGBA颜色转换为HSB颜色
     * @param {object} rgba 包含 r、g、b、a 的颜色对象
     * @returns {{a: number, b: number, s: number, h: number}}
     */
    $.rgba2hsb = function(rgba) {
        // 确保颜色分量在0-255范围内
        let r = Math.min(255, Math.max(0, rgba.r));
        let g = Math.min(255, Math.max(0, rgba.g));
        let b = Math.min(255, Math.max(0, rgba.b));
        let a = rgba.a >=0 ? rgba.a : 1;

        // 计算最大值和最小值
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);

        // 计算亮度（brightness）
        const brightness = (max / 255) * 100;

        let hue, saturation;

        if (max === 0) {
            // 如果最大值为0，则饱和度为0，色调无意义
            saturation = 0;
            hue = 0; // 任何值都可以
        } else {
            // 计算饱和度
            saturation = ((max - min) / max) * 100;

            // 计算色调
            if (max === r) {
                hue = (60 * ((g - b) / (max - min)) + 360) % 360;
            } else if (max === g) {
                hue = (60 * ((b - r) / (max - min)) + 120) % 360;
            } else {
                hue = (60 * ((r - g) / (max - min)) + 240) % 360;
            }
        }

        // 返回HSB颜色对象
        return { h: hue, s: saturation, b: brightness, a: a };
    };

    /**
     * 颜色处理 将HSB颜色转换为RGBA颜色
     * @param hsb
     * @returns {{a: number, r: number, b: number, g: number}}
     */
    $.hsb2rgba = function(hsb={}) {
        const rgba = {}; // 改为RGBA对象
        const h = Math.round(hsb.h) % 360;
        const s = Math.round(hsb.s * 255 / 100);
        const b = Math.round(hsb.b * 255 / 100);
        const a = hsb.a >= 0 ? hsb.a : 1; // Retained native bug fix: do not leak HSB channels to globals.

        if (s == 0) {
            rgba.r = rgba.g = rgba.b = b;
        } else {
            const t1 = b;
            const t2 = (255 - s) * b / 255;
            const t3 = (t1 - t2) * (h % 60) / 60;

            if (h < 60) {
                rgba.r = t1;
                rgba.b = t2;
                rgba.g = t2 + t3;
            } else if (h < 120) {
                rgba.g = t1;
                rgba.b = t2;
                rgba.r = t1 - t3;
            } else if (h < 180) {
                rgba.g = t1;
                rgba.r = t2;
                rgba.b = t2 + t3;
            } else if (h < 240) {
                rgba.b = t1;
                rgba.r = t2;
                rgba.g = t1 - t3;
            } else if (h < 300) {
                rgba.b = t1;
                rgba.g = t2;
                rgba.r = t2 + t3;
            } else if (h < 360) {
                rgba.r = t1;
                rgba.g = t2;
                rgba.b = t1 - t3;
            } else {
                rgba.r = 0;
                rgba.g = 0;
                rgba.b = 0;
            }
        }

        return { r: Math.round(rgba.r), g: Math.round(rgba.g), b: Math.round(rgba.b), a: a };
    };

    /**
     * 颜色处理 RGBA对象转字符串
     * @param rgba object 必须的格式 {r:0, g:0, b:0, a:1}
     * @returns {string}
     */
    $.rgba2str = function(rgba){
        return 'rgba(' + rgba.r + ',' + rgba.g + ',' + rgba.b + ',' + rgba.a + ')';
    }


    /**
     * AJAX请求
     * @param {url} url 请求地址（末尾自动追加ajax=1）
     * @param {json} postdata 请求数据；contentType=GET 且存在 postdata 时会按现有实现改为 POST
     * @param {func} fun 回调函数(API必须返回result字段) 参数1=result值, 参数2=原始返回
     * @param {func} errfun 请求错误时的回调函数(通讯不畅、非标准API返回等底层级错误返回)
     * @param {string} datatype 请求结果数据格式 (默认json)
     * @param {boolean|function} isBflow 是否以表单数据流提交；传入函数时作为上传进度回调
     * @param {string} contentType 请求方式 GET POST JSON
     * @returns {Boolean}
     */
    $.API = function (url, postdata, fun, errfun, datatype, isBflow, contentType='POST') {
        datatype = datatype ? datatype : 'json';
        url = $.urlAdd(url, {ajax:1});
        fun = fun ? fun : new Function();
        errfun = errfun ? errfun : new Function();
        if(postdata && contentType == 'GET'){
            contentType = 'POST';
        }
        const option = {
            type : contentType,
            url : url,
            dataType : datatype,
            data : postdata,
            //请求成功：按 API 协议处理 KSAUI 指令、消息确认、跳转及业务回调
            success : function (s) {
                if (s && typeof (s) == 'object') {
                    //成功回调函数 只在API返回result字段时回调
                    if ($.isset(s.result)) {
                        if (s.result.KSAUI) {
                            if(s.result.KSAUI.type == 'Dialog'){

                                s.result.KSAUI.param.push(function(s){
                                    return fun ? fun(s) : true;
                                });

                                $.Dialog.apply('', s.result.KSAUI.param)
                            }else{
                                $[s.result.KSAUI.type].apply('', s.result.KSAUI.param)
                            }

                        }
                        if ($.isset(s.msg) && s.msg) {
                            if(s.confirm){
                                $.Dialog('confirm',  '提示信息', s.msg, function () {
                                    fun(s.result, s);
                                    if (s.success && s.locationUrl) {
                                        window.location.href = s.locationUrl;
                                    }
                                }, '确认');
                            }else{
                                if (s.success) {
                                    $.toast(s.msg, 'success', function () {

                                        if (s.success && s.locationUrl) {
                                            window.location.href = s.locationUrl;
                                        }
                                    });
                                } else {
                                    $.toast(s.msg, 'error');
                                }
                                fun(s.result, s);
                            }
                        }else{
                            fun(s.result, s);
                        }

                    } else {
                        console.log('%cKSAUI-AJAX-ERROR API异常返回！URL：' + url + "\n", 'background:#f00; color:#fff', s);//debug
                        errfun(s);
                    }



                } else {
                    $.toast('ajax远端系统错误', 'error');
                    errfun(s, 'error', this.statusText);
                }
            },
            //请求失败：提示远端错误、记录状态码并交给调用方错误回调
            error : function (data, status) {
                console.log('%cKSAUI-AJAX-ERROR (Code:' + (this.status || status) + ')', 'background:#f00; color:#fff', 'URL:' + url);//debug
                $.toast('ajax远端系统错误', 'error');
                errfun(data, status, this.statusText);
            }
        };
        if (isBflow) {
            option.processData = false;
            option.contentType = false;
            if($.isFunction(isBflow)){
                option.progress = isBflow;
            }
        }
        $.ajax(option);
        return false;
    };
    /**
     * 发送JSON请求 $.API底层封装
     * @param url
     * @param postdata
     * @param fun
     * @param errfun
     * @param datatype
     * @param isBflow
     * @returns {Boolean|*}
     * @constructor
     */
    $.APIJSON = function (url, postdata, fun, errfun, datatype, isBflow){
        return $.API(url, postdata, fun, errfun, datatype, isBflow, 'JSON');
    }

    /**
     * AJAX url 并弹出一个远端内容框
     * @param {type} tit
     * @param {type} url
     * @returns {undefined}
     */
    $.ajaxWin = function (tit, url) {
        return $.API(url, '', function (data) {
            $.layer({
                title : tit,
                content : data,
                cover : 1
            });
        });
    };

    /**
     * 对象转表单提交对象  Ajax用
     * @param postData post的对象数据
     * @param parentKey 父级表单名 默认留空
     * @param formData 表单对象 默认留空
     * @returns {*}
     */
    $.objectToFormData = function (postData, parentKey = '', formData = null) {
        if (!formData) {
            formData = new FormData();
        }
        if (Array.isArray(postData) && parentKey) {
            // 如果是数组，则遍历数组并递归处理每个元素
            postData.forEach((item, index) => {
                $.objectToFormData(item, `${parentKey}[${index}]`, formData);
            });
        } else if (typeof postData === 'object' && postData !== null && !(postData instanceof Date)) {

            $.loop(postData, function (value, name) {
                let formKey = parentKey ? `${parentKey}[${name}]` : name;
                if (Object.prototype.toString.call(value) === '[object FileList]') {
                    if (!value.length) {
                        return;
                    }
                    if (formKey.indexOf('[]') === -1) {
                        formKey += '[]';
                    }
                    $.loop(value, function (val) {
                        if (val.size && val.type) {
                            formData.append(formKey, val);
                        }
                    });
                } else if ($.isObject(value)) {
                    $.objectToFormData(value, formKey, formData);
                } else {
                    formData.append(formKey, value);
                }
            });
        } else if (parentKey) {
            // 处理基本类型和Date对象
            formData.append(parentKey, postData);
        }
        return formData;
    }
    /**
     * KsaUI AjaxPost 2.0版本
     * @author cr180<cr180@cr180.com>
     * @param url post地址
     * @param postData object post数据
     * @param callFun 请求成功回调函数
     * @param progressFunc 进度回调
     * @param errFunc 错误回调
     * @constructor
     */
    $.APIPOST = function (url, postData, callFun, progressFunc, errFunc) {
        postData = postData ? $.objectToFormData(postData) : '';
        $.API(url, postData, function () {
            callFun && callFun.apply([], arguments);
        }, errFunc, 'json', progressFunc ? progressFunc : 1);
    }
    /**
     * 图片加载回调器，加载成功返回图片对象，失败返回 null
     * @author cr180<cr180@cr180.com>
     * @param src 图片地址
     * @param {function} callFunc 加载完成回调，失败时参数为 null
     * @constructor
     */
    $.ImageLoadCall = function (src, callFunc) {
        const img = new Image();
        img.src = src;
        img.onload = function(){
            callFunc && callFunc(img);
        }
        img.onerror = function(){
            callFunc && callFunc(null);
        }
    }
    /**
     * 图片宽高等比计算 返回限制尺寸内图片的等比例尺寸
     * @author cr180<cr180@cr180.com>
     * @param srcWidth 图片宽度
     * @param srcHeight 图片高度
     * @param maxWidth 最大限制宽度
     * @param maxHeight 最大限制高度
     * @returns {{width: number, height: number}}
     */
    $.image_equal = function (srcWidth, srcHeight, maxWidth, maxHeight) {
        // 计算宽高比
        const ratio = Math.min(maxWidth / srcWidth, maxHeight / srcHeight);

        // 根据比例计算新的宽高
        return {
            width: Math.round(srcWidth * ratio),
            height: Math.round(srcHeight * ratio)
        };
    }
    /**
     * Ksa图片查看器 Layer底层
     * @author cr180<cr180@cr180.com>
     * @param layerParams
     * @param tplObj
     * @param callFunc
     * @constructor
     */
    $.Viewer = function (layerParams={}, tplObj={}, callFunc=null) {
        if(!tplObj.data){
            tplObj.data = {};
        }
        const tplData = tplObj.data;
        tplData.zoomStep = tplData.zoomStep && tplData.zoomStep > 0 ? tplData.zoomStep : 0.02;
        tplData.zoomMax = tplData.zoomMax && tplData.zoomMax > 0 ? tplData.zoomMax : 10;
        tplData.zoomMin = tplData.zoomMin && tplData.zoomMin > 0 ? tplData.zoomMin : 0.1;



        //Dom选择器对象
        const DomObj = {
            viewer : null, //查看器整体
            imgArea : null, //图片显示区域
        };
        //把查看器的缩放、位移和对比图状态同步到 DOM
        function _updateDom() {
            DomObj.viewer.css('transform', `translate(${tplData.translateX}px, ${tplData.translateY}px) scale(${tplData.scale})`);
            DomObj.viewer.find('.ks-viewer-comparison-btn').css('transform', `translateX(${tplData.comparison_translateX}px)`);
            DomObj.viewer.find('.ks-viewer-comparison-dom').css('width', tplData.comparison_translateX_ratio+'%');
            DomObj.imgArea.find('img').width(tplData.image_width).height(tplData.image_height);
        }
        Object.assign(tplData, {
            image_width : 0,
            image_height : 0,
            showMsg : '请稍等',
            showMsgError : false,

            ViewWidth : 0, //当前可视区域 宽度
            ViewHeight : 0, //当前可视区域 高度

            isLoading : true, //全局是否在加载中
            isLoading_comparison : true, //对比图是否加载中
            comparisonExist : false, //对比图是否存在
            imageExist : false, //图片是否存在

            mouseIsDown : false, //鼠标是否在查看器中按下
            mouseMoveX : 0, //鼠标拖动的 X距离
            mouseMoveY : 0, //鼠标拖动的 Y距离

            mouseStartX : 0, //鼠标起点 X坐标
            mouseStartY : 0, //鼠标起点 Y坐标

            translateX : 0,  //图片拖拽横向移动值
            translateY : 0, //图片拖拽纵向移动值
            AreaTranslateX : 0, //图片区域与鼠标点击位置的距离坐标 X
            AreaTranslateY : 0, //图片区域与鼠标点击位置的距离坐标 X
            translate_startX : 0, //图片拖拽 横移起点X
            translate_startY : 0, //图片拖拽 横移起点Y
            scale : 1, //图片缩放比例

            comparison_translateX : 0, //对比图横移值
            comparison_translateX_ratio : 50, //对比图横移比例
            comparison_translate_startX : 0, //对比图移动起点X

            //对比 拖拽操作 开始
            comparisonRuning : false, //对比模式触发中
        });
        tplObj.el = `
        <div>
            <div class="ks-flex" vertical>
                <div>${tplObj.tplCode_top ? tplObj.tplCode_top : ''}</div>
                <div style="height:100%; flex: 1; overflow: hidden; position: relative;" @wheel="viewerMouseWheel" :class="{'ks-viewer-loading':isLoading}">
                    <div class="ks-viewer-content">
                        <div @mousedown="viewerMouseDown">
                            <img class="ks-viewer-img" :src="image_src" draggable="false">
                            <template v-if="comparisonExist">
                                <img class="ks-viewer-comparison-img" :src="comparison_src" draggable="false">
                                <div class="ks-viewer-comparison-dom">
                                    <img :src="comparison_src" draggable="false">
                                </div>
                                <div class="ks-viewer-comparison-btn" @mousedown.stop="comparisonMouseDown"></div>
                            </template>
                        </div>
                    </div>
                    <div class="ks-viewer-showmsg" v-if="showMsg">
                        <div>
                            <div class="ks-tc" v-if="showMsgError"><span icon="alert" class="ks-text-yellow ks-f10"></span></div>
                            <div class="ks-text-orange" v-if="showMsgError">{{showMsg}}</div>
                            <div v-else>{{showMsg}}</div>
                        </div>
                    </div>
                </div>
                <div>${tplObj.tplCode_bottom ? tplObj.tplCode_bottom : ''}</div>
            </div>
        </div>`;

        if(!tplObj.watch){
            tplObj.watch = {};
        }
        if(!tplObj.methods){
            tplObj.methods = {};
        }
        Object.assign(tplObj.watch, {
            'image_src' : function (newVal, oldVal) {
                this.init_image_src();
            },
            'comparison_src' : function (newVal, oldVal) {
                this.init_comparison_src();
            }
        });
        Object.assign(tplObj.methods, {
            //加载主图并按可视区域计算初始尺寸
            init_image_src(){
                    const data = tplData;
                    const generation = ++imageGeneration;
                    if(!data.image_src){
                        return;
                    }
                    data.isLoading = true;
                    data.showMsg = '图片加载中...';
                    data.showMsgError = false;
                    data.imageExist = false;
                    //用图片加载器尝试加载图片
                    $.ImageLoadCall(data.image_src, function (imageObj) {
                        if (generation !== imageGeneration) return;
                        if(!imageObj){
                            data.showMsg = '图片加载失败';
                            data.showMsgError = true;
                        }else{
                            let image_equal = $.image_equal(imageObj.width, imageObj.height, data.ViewWidth, data.ViewHeight);
                            data.imageExist = true;
                            data.image_width = image_equal.width;
                            data.image_height = image_equal.height;

                            data.mouseMoveX = 0; //鼠标拖动的 X距离
                            data.mouseMoveY = 0; //鼠标拖动的 Y距离

                            data.mouseStartX = 0; //鼠标起点 X坐标
                            data.mouseStartY = 0; //鼠标起点 Y坐标

                            data.translateX = 0;  //图片拖拽横向移动值
                            data.translateY = 0; //图片拖拽纵向移动值
                            data.AreaTranslateX = 0; //图片区域与鼠标点击位置的距离坐标 X
                            data.AreaTranslateY = 0; //图片区域与鼠标点击位置的距离坐标 X
                            data.translate_startX = 0; //图片拖拽 横移起点X
                            data.translate_startY = 0; //图片拖拽 横移起点Y
                            data.scale = 1; //图片缩放比例

                            data.comparison_translateX = 0; //对比图横移值
                            data.comparison_translateX_ratio = 50; //对比图横移比例
                            data.comparison_translate_startX = 0; //对比图移动起点X

                            data.showMsg = '';
                            // data.showMsgError = true;
                        }
                        setTimeout(function(){
                            if (generation !== imageGeneration) return;
                            _updateDom();
                            data.isLoading = false;
                        }, 1);
                        // debug(12745313, imageObj.width, imageObj.height, 'data', data.image_width, data.image_height, data.ViewWidth, data.ViewHeight);
                    });
                },
                //加载对比图并更新加载状态
                init_comparison_src(){
                    const data = tplData;
                    const generation = ++comparisonGeneration;
                    if(!data.comparison_src){
                        return;
                    }
                    data.isLoading = true;
                    data.isLoading_comparison = true;
                    data.comparisonExist = false;
                    data.showMsg = '对比图加载中...';
                    data.showMsgError = false;
                    $.ImageLoadCall(data.comparison_src, function (imageObj) {
                        if (generation !== comparisonGeneration) return;
                        if(!imageObj){
                            data.showMsg = '对比图片加载失败';
                            data.showMsgError = true;
                            data.comparisonExist = false;
                        }else{
                            data.comparisonExist = true;
                            data.showMsg = '';
                        }

                        setTimeout(function(){
                            if (generation !== comparisonGeneration) return;
                            _updateDom();
                            data.isLoading = false;
                            data.isLoading_comparison = false;
                        }, 1);
                    });
                },
                //记录图片拖动起点与初始位移
                viewerMouseDown(e){
                    const self = this;
                    const data = tplData;
                    // debug('viewer被点击', e);
                    data.mouseIsDown = true;
                    data.mouseStartX = e.pageX;
                    data.mouseStartY = e.pageY;

                    data.translate_startX = data.translateX;
                    data.translate_startY = data.translateY;


                },
                //按滚轮方向缩放图片并修正平移位置
                viewerMouseWheel(e){
                    const self = this;
                    const data = tplData;
                    e.preventDefault();
                    const imgArea = DomObj.imgArea[0].getBoundingClientRect();

                    const image_center_X = Math.round(imgArea.width / 2 + imgArea.x);
                    const image_center_Y = Math.round(imgArea.height / 2 + imgArea.y);
                    let scaleChange = tplData.zoomStep;
                    if(data.scale <= 0.5){
                        scaleChange = tplData.zoomStep * 0.5;
                    }
                    if(e.deltaY > 0){
                        scaleChange = 0 - scaleChange;
                    }
                    //累加新的缩放比例，并舍入只保留两位
                    let newScale = Math.round((data.scale + scaleChange) * 100) / 100;

                    newScale = Math.max(tplData.zoomMin, Math.min(newScale, tplData.zoomMax));
                    //提前计算缩放比例之后的未来中心点
                    let img_org_center_x = data.image_width * newScale / 2 + imgArea.x;
                    let img_org_center_y = data.image_height * newScale / 2 + imgArea.y;

                    let newX = Math.round((img_org_center_x - image_center_X) / 2 + data.AreaTranslateX);
                    let newY = Math.round((img_org_center_y - image_center_Y) / 2 + data.AreaTranslateY);

                    data.translateX = newX;
                    data.translateY = newY;
                    data.scale = newScale;

                    _updateDom();
                },
                //开始拖动对比图分割条
                comparisonMouseDown(e){
                    const self = this;
                    const data = tplData;
                    data.comparisonRuning = true;
                    data.comparison_translate_startX = data.comparison_translateX;
                },
        });
        let tplObj_Init = tplObj.init;
        tplObj.init = function () {
            const self = this;
            const data = tplData;
            $(document).off('mousemove.ks_viewer mouseup.ks_viewer');
            $(document).on('mousemove.ks_viewer', function (e) {

                if (data.mouseIsDown) {
                    data.mouseMoveX = Math.round(e.pageX - data.mouseStartX);
                    data.mouseMoveY = Math.round(e.pageY - data.mouseStartY);
                    if(data.comparisonRuning){
                        let maxWidth = data.image_width / 2;
                        //移动需要考虑放大倍率
                        let mv_x = Math.round(data.mouseMoveX / data.scale + self.comparison_translate_startX);
                        if(mv_x >= 0-maxWidth && mv_x <= maxWidth){
                            data.comparison_translateX = mv_x;
                            data.comparison_translateX_ratio = (mv_x + maxWidth) / data.image_width * 100;
                        }
                    }else{
                        data.translateX = data.mouseMoveX + data.translate_startX;
                        data.translateY = data.mouseMoveY + data.translate_startY;

                        data.AreaTranslateX = data.translateX;
                        data.AreaTranslateY = data.translateY;
                    }
                    _updateDom();
                    // debug('鼠标移动', data.mouseIsDown, data.mouseMoveX, data.mouseMoveY);
                }

            }).on('mouseup.ks_viewer', function () {
                data.comparisonRuning = false;
                data.mouseIsDown = false;
            });
            tplObj_Init && tplObj_Init();
        }

        const _layerTplObj = $.tpl(tplObj);


        const userShow = layerParams.show;
        const userClose = layerParams.close;
        let imageGeneration = 0;
        let comparisonGeneration = 0;
        layerParams = Object.assign({
            title : '查看图片',
            class : 'ks-viewer',
            content : _layerTplObj.$el,
            cover : 1,
            width : '95%',
            height : '95%',
        }, layerParams);
        layerParams.close = function () {
            imageGeneration++;
            comparisonGeneration++;
            $(document).off('mousemove.ks_viewer mouseup.ks_viewer');
            userClose && userClose.apply(this, arguments);
        };
        layerParams.show =  function (htmlDom) {
            const layerContentDom = htmlDom.find('.ks-layer-content');
            tplData.ViewWidth = layerContentDom.width();
            tplData.ViewHeight = layerContentDom.height();
            DomObj.viewer = htmlDom.find('.ks-viewer-content');
            DomObj.imgArea = htmlDom.find('.ks-viewer-content > div');
            // $.loop(conf, function(value, key){
            //     Vue.set(tplData, key, value);
            // });

            _layerTplObj.init_image_src();
            _layerTplObj.init_comparison_src();

            callFunc && callFunc(htmlDom, _layerTplObj);
            userShow && userShow.apply(this, arguments);
        }
        const layerObj = $.layer(layerParams);
    }

    /**
     * 表单AJAX提交
     * 实例化后使用
     * @param {type} callFun 回调函数
     * @returns {Boolean}
     */
    $.plugin.formSubmit = function (callFun) {
        const ths = this, obj = ths.eq(0);
        if(!obj.length){
            return false;
        }
        let confirmTxt = obj.attr('confirm');
        if(confirmTxt ===''){
            confirmTxt = '确认要提交该信息吗？';
        }

        //执行表单提交、按钮状态切换及结果回调
        const _submit = function(){
                const btn = obj.find('button[type=submit], input[type=submit], ks-btn[submit]');
                const btnTxt = btn.html();
                if (obj.data('ksa-submitting')) return false;
                obj.data('ksa-submitting', true);
                btn.addClass('btn-load').disabled(true).text(btnTxt);
                const formData = obj.formData(true);
                if (obj.attr('id')) {
                    formData.append('FORMID', obj.attr('id'));
                }
                const loadingLayerObj = $.toast('loading');
                let finished = false;
                const finish = function () {
                    if(finished){
                        return;
                    }
                    finished = true;
                    loadingLayerObj.close();
                    obj.removeData('ksa-submitting');
                    btn.removeClass('btn-load').disabled(false).html(btnTxt);
                };
                $.API($.urlAdd(obj.attr('action'), 'formsubmit=true'), formData, function (dt, sdt) {
                    finish();
                    //如果回调函数返回false则直接跳出
                    if (callFun && callFun.apply(obj[0], arguments) === false) {
                        return false;
                    }
                    //如果当前是一个iframeLayer 则关闭当前layer
                    if($.isObject(dt) && sdt.success && $('body').attr('parentlayerid')){
                        $.layerHideF();
                    }
                }, finish, 'json', 1);
                /*
                //30秒后解除提交按钮限制
                setTimeout(function () {
                    btn.removeClass('btn-load').disabled(false).html(btnTxt);
                }, 30 * 1000);
                */
        };
        if(confirmTxt){
            $.Dialog('confirm', '操作提示', confirmTxt, _submit);
        }else{
            _submit();
        }


        return false;
    };

    /**
     * 快速上传函数
     * @param {string} name 传递给后端的表单名称
     * @param {document} files inputDOM 或 input.files对象
     * @param {url} url 上传地址
     * @param {func} callFun 上传后回调函数
     * @param {func} progressFunc 上传进度回调函数
     * @param {func} errFunc 上传错误回调函数
     */
    $.upload = function (name, files, url, callFun, progressFunc, errFunc) {
        name = name ? name : 'upload';
        const formData = new FormData();
        if(files instanceof Blob) {
            formData.append(name, files);
        }else{
            files = files.files || files;
            if (!files || !files.length) return;
            if (files.length > 1 && name.indexOf('[]') === -1) {
                name += '[]';
            }
            $.loop(files, function (val) {
                if (val instanceof Blob) {
                    formData.append(name, val, val.name);
                }
            });
        }


        this.API(url, formData, function (data) {
            callFun && callFun(data);
        }, errFunc, 'json', progressFunc ? progressFunc : 1);
    };

    /**
     * html标签生成
     * 属性值不存在则不输出对应属性
     * @param {string} tp 标签名称 div/span/input
     * @param {json} dt 属性数据 {class:'test',type:'text'}
     * @param {html} txt 附加在标签中或者后面的html
     * @param {string} ed 是否不需要结尾 input等传入1
     * @returns {string} 返回一个标签html源码
     */
    $.tag = function (tp, dt, txt, ed) {
        let h = '<' + tp;
        $.loop(dt, function (v, k) {
            v = v === undefined ? null : v;
            v = v === true ? k : v;
            if($.isObject(v)){
                let t2 = []
                $.loop(v, function (v2, k2) {
                    t2.push(`${k2}:${v2}`);
                });
                v = $.implode(';', t2);
            }
            h += k && v != null ? (' ' + k + '="' + v + '"') : '';

        });
        h += '>' + (txt ? txt : '');
        if (!ed) {
            h += '</' + tp + '>';
        }
        return h;
    };


    /**
     * 初始化选择列表
     * dom结构 <ul class="ks-list"><li value="选项1-值" text="选项名称(可选)">选项1</li></ul>
     * 必须通过KSUI('xx')选择器调用
     * @param callFun 回调函数 参数1=当前值 参数2=当前文字 参数3=当前值数据 参数4=当前item对象 参数5=当前event
     */
    $.plugin.listSelect = function (callFun) {
        const $this = this;
        const isMultiple = $.isset($this.attr('multiple'));

        $this.find('ks-list-item').click(function (e) {
            if ($this.disabled()) {
                return;
            }
            const T = $(this);
            //如果当前已选择或禁用状态则不做任何响应
            if (T.hasClass('ks-select-optgroup-title') || T.disabled()) {
                return false;
            }

            //多选下拉菜单
            if (isMultiple) {
                if (T.selected()) {
                    T.selected(false);
                } else {
                    T.selected(true);
                }
            } else {
                T.selected(true).siblings().selected(false);
            }
            const txtM = {};
            $this.find('ks-list-item[selected]').each(function (_, l) {
                l = $(l);
                txtM[l.attr('value')] = l.attr('_text') || l.attr('text') || l.text();
            });
            //值回调
            $.isFunction(callFun) && callFun(T.attr('value'), (T.attr('_text') || T.attr('text') || T.text()), txtM, T, e);
            return false;
        });
        return this;
    };


    /**
     * 将select元素 或者 selectJSON 转为渲染后的html
     * @param element  select元素 或者 selectJSON
     * @param multiple 是否多选
     * @returns {[H|*|jQuery|HTMLElement, *, string]}
     */
    $.selectToHtml = function (element, multiple) {
        let data, defvalue, select, Nums = 0;
        //如果传入的是json数据
        if ($.isObjectPlain(element)) {
            data = element;
            defvalue = element.value;
            multiple = $.isset(multiple) ? multiple : element.multiple;
        } else if ($.isArray(element)) {
            data = element;
        } else {
            select = $(element);
            multiple = select.prop('multiple');
            defvalue = select.val();
            data = option2json(select);
        }

        //判断选项值是否等于当前默认值或位于默认值集合中
        function _isSelected(v) {
            return (($.isArray(defvalue) && $.inArray(v, defvalue)) || ($.isObjectPlain(defvalue) && $.isset(defvalue[v])) || v === defvalue);
        }

        //将select元素转为JSON数据
        function option2json(o) {
            let n = 0;
            const dt = [];
            o.children().each(function (i, t) {
                t = $(t);
                const attr = t.attr();
                const v = {
                    value : attr.value || '',
                    title : attr.title || '',
                    text : t.text() || '',
                    showtitle : attr.showtitle || '',
                    selected : _isSelected(attr.value) ? true : '',
                    disabled : t.disabled() || '',
                    icon : attr.icon || '',
                    style : attr.style || '',
                    n : Nums
                };

                if (t[0].tagName == 'OPTGROUP') {
                    v.text = attr.label || '';
                    v.option = option2json(t);
                } else {
                    Nums++;
                }
                dt[n] = v;
                n++;
            });
            return dt;
        }

        //将JSON数据转换为HTML菜单列表
        function options(dt) {
            let h = '';
            $.loop(dt, function (value, key) {
                if (value.option) {
                    h += '<ks-list-item class="ks-select-optgroup-title"><strong>' + (value.text) + '</strong><ks-list class="ks-list-select" ' + (multiple ? ' multiple="multiple"' : '') + '>' + options(value.option) + '</ks-list></ks-list-item>';
                } else {
                    if (!$.isObject(value) && !$.isArray(value)) {
                        value = {value : key, text : value, selected : _isSelected(key)}
                    }
                    h += $.tag('ks-list-item', {
                        selected : value.selected ? 'selected' : '',
                        disabled : value.disabled,
                        icon : value.icon,
                        style : value.style,
                        title : value.title,
                        value : value.value,
                        n : value.n,
                        _text : value.showtitle || value.text
                    }, value.text);
                }
            });
            return h;
        }

        return [select, multiple, '<ks-list class="ks-list-select" ' + (multiple ? ' multiple="multiple"' : '') + '>' + options(data) + '</ks-list>'];
    };


    //将JSON数据转换为HTML菜单列表
    function select_json_html(dt, defvalue, multiple) {
        let h = '';
        const dtArr = $.isArray(dt);
        const isSelected = false;
        $.loop(dt.option, function (value, key) {
            if (!value.option) {
                if(!multiple && value.selected){
                    defvalue = [value.value];
                    return true;
                }
            }
        });

        $.loop(dt.option, function (value, key) {
            if (value.option) {
                h += '<ks-list-item class="ks-select-optgroup-title"><strong>' + (value.label) + '</strong>' + select_json_html(value, defvalue, multiple) + '</ks-list-item>';
            } else {
                //不是对象 则认为值是字符串
                if (!$.isObject(value)) {
                    value = {value : dtArr ? value : key, label : value}
                }
                if (defvalue && $.inArray(value.value, defvalue)) {
                    value.selected = true;
                }
                if (!value.selected) {
                    value.selected = null;
                }
                const txt = $.isset(value.label) ? value.label : value.content;
                delete value.content;
                h += $.tag('ks-list-item', value, txt);
            }
        });
        return '<ks-list class="ks-list-select" ' + (multiple ? ' multiple="multiple"' : '') + '>' + h + '</ks-list>';
    };

    //递归读取 select/optgroup 的属性、选项文本和选中状态并转为 JSON
    function select_html_json(select, defValue, Nums) {
        Nums = Nums || 0;
        select = $(select);

        defValue = Nums === 0 ? select.val() : defValue;
        const json = select.attr() || {};
        json.option = [];
        select.children().map(function (el) {
            let v;
            if (el.tagName == 'OPTGROUP') {
                v = select_html_json(el, defValue, Nums);
            } else {
                v = $(el).attr() || {};
                v.n = Nums;
                v.selected = !!el.selected;
                v.content = el.text;
                Nums++;
            }
            json.option.push(v);
        });
        return json;
    };

    /**
     * select下拉菜单模拟
     * 触发函数
     * @param {selector} btn 触发元素dom
     * @param {json/array} data：
     ------------ JSON格式 -------------
     {
	value : '默认值', // ['默认值1','默认值2']
	multiple : 1, //是否多选
	option : [ //列表数据
	  {
		  value   :   值 必须
		  label   :   选项名称 可选
		  selected:   是否选中 可选
		  disabled:   是否禁用 可选
		  icon    :   图标名称 可选
		  style   :   样式 可选
		  option    : { //子级(如果需要) 类似select的optgroup标签
			  值同上
		  }
	  },
	  第二组,
	  第三组,
	  ...
	]
}
     ------------ Array格式 -------------
     ['名称1','名称2']

     ------------ JSON简要格式 -------------
     {key:value, key2:value2, ...}

     * @param {func} callFun 每项点击后的回调函数 1=值 2=text 3=多选值列表
     * @param {boolean} multiple 是否多选；data 为 select 配置时改由 data.multiple 决定，普通选项使用该参数
     * @param {json} layerOption layer配置参数
     */
    $.plugin.showSelect = function (data, callFun, multiple, layerOption) {
        const btn = $(this[0]), isBtnInput = this[0].tagName === 'INPUT';
        //触发按钮被禁用时不响应
        if (btn.disabled()) {
            return;
        }

        let layerID = btn.data('layer-id');
        let outsidePointerHandler = null;
        const outsideEventTypes = ['pointerdown', 'click'];

        //关闭选择弹层并清理外部点击监听和按钮激活状态
        function _close() {
            if(outsidePointerHandler){
                outsideEventTypes.forEach(type => document.removeEventListener(type, outsidePointerHandler, true));
                outsidePointerHandler = null;
            }
            const currentLayerID = layerID;
            layerID = null;
            if(currentLayerID && document.getElementById('ks-layer-' + currentLayerID)){
                $.layerHide(currentLayerID);
            }
            btn.removeData('layer-id').active(false);
        }

        //如果选择窗口存在 则关闭
        if (layerID) {
            _close();
            return;
        }
        if (isBtnInput && !data.option) {
            data = {
                value : [btn.val()],
                option : data
            };
            //简要格式支持
        } else if (!data.option) {
            data = {option : data};
        }
        data.value = data.value && !$.isArray(data.value) ? [data.value] : data.value;
        multiple = data.multiple != null ? data.multiple : multiple;
        layerOption = layerOption || {};
        layerOption = $.arrayMerge({
            title : data.label ? (data.title || data.label) : false, //弹窗标题
            pos : $.isMobile ? '8' : btn,
            cover : $.isMobile ? 2 : 0,
            content : select_json_html(data, data.value, multiple),
            closeBtn : 0,
            bodyOver : false, //body不需要裁切
            //记录选择层 ID，并初始化选项列表、定位和选择事件
            init : function (layer) {
                if (!layer.layerID) {
                    return;
                }
                layerID = layer.layerID;
                btn.data('layer-id', layerID).active(true);
                const d = layer.find('.ks-layer-content');
                //自动定位到已选择区域
                if (d.find('ks-list-item[selected]').length) {
                    d.scrollTop(d.find('ks-list-item[selected]').eq(0).offset().top - d.offset().top - d.find('ks-list-item').eq(0).height());
                }
                //选项点击事件
                $(d.find('.ks-list-select')).listSelect(function (val, txt, valdt, T, e) {
                    e.stopPropagation();//阻止冒泡
                    //多选下拉菜单
                    if (multiple) {
                        txt = '';
                        d.find('ks-list-item[selected]').each(function (i, l) {
                            txt += '<span>' + l.innerHTML + '</span>';
                        });
                        txt = txt ? txt : '请选择';
                    }

                    //触发按钮输出text
                    isBtnInput && btn.val(txt);
                    //选择后回调函数
                    callFun && callFun.call(T, val, txt, valdt, T, e);
                    //单选框选择后关闭pop层
                    if (!multiple) {
                        _close();
                    }
                });
            },
            //弹层显示后记录 ID，并在桌面端捕获外部指针事件以实现点击外侧关闭
            show : function (layer) {
                layerID = layer.layerID;
                if(!$.isMobile && !outsidePointerHandler){
                    // Retained native fix: capture composed path so stopPropagation cannot prevent outside-close.
                    outsidePointerHandler = function (event) {
                        const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
                        const layerDom = layer && layer[0];
                        if(path.indexOf(btn[0]) !== -1 || (layerDom && path.indexOf(layerDom) !== -1)){
                            return;
                        }
                        _close();
                    };
                    outsideEventTypes.forEach(type => document.addEventListener(type, outsidePointerHandler, true));
                }
            },
            hide : _close
        }, layerOption, {class : 'ks-layer-select'});
        $('.ks-layer-select').each(function () {
            const id = this.getAttribute('key');
            if (id && LayerObject[id]) {
                LayerObject[id].close();
            } else {
                this.remove();
            }
        });
        const Lay = $.layer(layerOption);
        layerID = Lay.id;
        return Lay;
    };

    /**
     * 弹出一个日期输入框
     * @param target 触发表单
     * @param format 日期格式，仅替换每种占位符首次出现的位置，支持 Y/m/d/H/i/s 和自定义分隔符，默认 Y-m-d H:i
     * @param callFun 回调函数
     */
    $.showDate = function (target, format, callFun) {
        const $this = this;
        target = $(target);
        const input = target[0] && target[0].tagName == 'INPUT' ? target : null;
        if (target.data('layer-id')) {
            $.layerHide(target.data('layer-id'));
            return;
        }
        format = format ? format : (target.attr('format') || 'Y-m-d H:i');
        const defYmd = input ? input.val() : target.attr('value');
        //class名称
        const cl = {
            a : 'ks-calendar',
            b : 'ks-calendar-t',
            c : 'ks-calendar-ul',
            d : 'ks-calendar-b',
            e : 'ks-calendar-time',
        };
        //格式判断
        const //是否需要年月日
              isy = format.indexOf('Y') != -1,
              ismd = format.indexOf('m') != -1 && format.indexOf('d') != -1,
              isymd = isy && ismd,
              isHi = format.indexOf('H') != -1 && format.indexOf('i') != -1,
              isHis = isHi && format.indexOf('s') != -1;

        //生成指定月份的日历日期网格及年月日信息
        function monthHtml(str) {
            str = str && !ismd ? defYmd + ' ' + str : str;
            let dt = $this.times(str);
            if (!dt.Y || !dt.m) {
                dt = $this.times();
            }
            //上个月
            let Html = '',
                //今年值
                ly = dt.Y,
                lm = parseInt(dt.m) - 1; //上月值
            if (lm < 1) {
                lm = 12;
                ly--;
            }

            const lastDay = $this.days(ly, lm), week = $this.week(ly, lm, lastDay);

            //天数排列
            Html += '<em>一</em><em>二</em><em>三</em><em>四</em><em>五</em><em>六</em><em>日</em>';
            //上月处理
            let u = 0;
            for (let i = (lastDay - week + 1); i <= lastDay; i++) {
                Html += '<i class="_" data-value="' + ly + '-' + lm + '-' + i + '">' + i + '</i>';
                u++;
            }
            //当月天数
            for (let i = 1; i <= $this.days(dt.Y, dt.m); i++) {
                Html += '<i class="' + (i == dt.d ? ' a' : '') + '" data-value="' + dt.Y + '-' + dt.m + '-' + i + '">' + i + '</i>';
                u++;
            }
            //下月天数补偿 让日历始终显示6周 42天
            u = (42 - u);
            if (u > 0) {
                let ny = dt.Y, nm = dt.m;
                nm++;
                if (nm > 12) {
                    nm = 1;
                    ny++;
                }
                for (i = 1; i <= u; i++) {
                    Html += '<i class="_" data-value="' + ny + '-' + nm + '-' + i + '">' + i + '</i>';
                }
            }
            dt.html = Html;
            return dt;

        }


        const dt = monthHtml(defYmd);
        let TimeHtml = '';
        if (isHi) {
            TimeHtml = '<div class="' + cl.d + ' ks-clear">';
            TimeHtml += '<div class="' + cl.e + '">';
            TimeHtml += '<div><input type="ks-number" value="' + dt.H + '" min="0" max="23"></div>';
            TimeHtml += '<div>:</div>';
            TimeHtml += '<div><input type="ks-number" value="' + dt.i + '" min="0" max="59"></div>';
            if (isHis) {
                TimeHtml += '<div>:</div>';
                TimeHtml += '<div><input type="ks-number" value="' + dt.s + '" min="0" max="59"></div>';
            }

            TimeHtml += '</div>';
                TimeHtml += '<ks-btn color="primary">确认</ks-btn>';
            TimeHtml += '</div>';
        }

        let H = '<div class="' + cl.a + '" data-y="' + dt.Y + '" data-m="' + dt.m + '" data-d="' + dt.d + '">';
        if (isymd) {
            H += '<div class="' + cl.b + '"><i icon="arrow-left-s-fill"></i><i icon="arrow-left-s"></i><em>' + dt.Y + '年</em><em>' + dt.m + '月</em><i icon="arrow-right-s"></i><i icon="arrow-right-s-fill"></i></div><div class="' + cl.c + '">' + dt.html + '</div>';
        }
        H += TimeHtml;
        H += '</div>';

        $.layer({
            cover : !!$.isMobile,
            pos : $.isMobile ? 8 : target,
            width : $.isMobile ? '100%' : null,
            content : H,
            closeBtn : 0,
            bodyOver : false,
            //日期层显示后绑定日历操作、输入框联动、文档外部点击及滚动重定位
            show : function (layer) {
                target.data('layer-id', layer.layerID);
                //将dom pop对象转为子级日历
                const dom = layer.find('.' + cl.a);
                //阻止冒泡
                layer.click(function (e) {
                    e.stopPropagation();
                    return false;
                });
                if($.isMobile){
                    layer.find('.ks-layer-content').css('padding','0');
                    layer.find('.ks-calendar').css('width','100%');
                }

                //获取当前日历时间，按格式写入触发对象并回调
                function sput() {
                    let v = defYmd;
                    if (format.indexOf('m') != -1) {
                        v = dom.find('.' + cl.c + ' i.a').data('value');
                    }
                    if (isHi) {
                        const b = dom.find('.' + cl.e + ' input');
                        if (b.length) {
                            v += ' ' + b.eq(0).val() + ':' + b.eq(1).val();
                            if (isHis) {
                                v += ':' + b.eq(2).val();
                            }
                        }
                    }
                    const h = $this.times(v);
                    v = format.replace('Y', h.Y).replace('m', h.m).replace('d', h.d).replace('H', h.H).replace('i', h.i).replace('s', h.s);
                    if(input) {
                        input.val(v);
                        input.trigger('input').trigger('change');
                    }
                    target.attr('value', v);
                    callFun && callFun(v);
                    return v;
                }

                //为日期网格绑定选择日期和关闭弹层事件
                function ulevent() {
                    dom.find('.' + cl.c + ' i').click(function () {
                        $(this).addClass('a').siblings().removeClass('a');//当前高亮
                        !isHi && sput();//写值
                        //如果没有时分秒操作栏 则直接关闭当前窗口
                        if (!dom.find('.' + cl.d).length) {
                            layer.layer.close();
                        }
                        return false;
                    });
                }

                ulevent();
                //标题栏年月按钮事件
                dom.find('.' + cl.b + ' i').click(function () {
                    const N = $(this).index();
                    let y = parseInt(dom.data('y'));
                    let m = parseInt(dom.data('m'));
                    const d = parseInt(dom.data('d'));
                    //切换上一年
                    if (N == 0) {
                        y--;
                        //切换下一年
                    } else if (N == 5) {
                        y++;
                        //切换上月
                    } else if (N == 1) {
                        m--;
                        if (m < 1) {
                            m = 12;
                            y--;
                        }
                    } else if (N == 4) {//切换下月
                        m++;
                        if (m > 12) {
                            m = 1;
                            y++;
                        }
                    }
                    dom.data({y : y, m : m});
                    const em = $(this).siblings('em');
                    em.eq(0).text(y + '年');
                    em.eq(1).text(m + '月');
                    dom.find('.' + cl.c).html(monthHtml(y + '-' + m + '-' + d).html);
                    ulevent();
                    return false;
                });
                //确认按钮
                dom.find('ks-btn').click(function () {
                    sput();//写值
                    layer.layer.close();
                    return false;
                });

                layer.hover(function () {
                    target.attr('ks-date-show', 1);
                }, function () {
                    target.removeAttr('ks-date-show');
                });
                input && input.blur(function () {
                    !$(this).attr('ks-date-show') && $.timer(layer.layer.close, 50, 1);
                });

                //监听点击事件 自动关闭
                $(document).on('click.KSAUI-showdate', function (e) {
                    let close = false;
                    $.loop(e.path, function (el) {
                        close = !$.inArray(el, [target[0], layer[0]]);
                        if(close){
                            return false;
                        }
                    });
                    if (close) {
                        $(document).off('click.KSAUI-showdate');
                        layer && layer.layer.close();
                    }
                });
            },
            //日期层关闭后清理触发元素上的层 ID
            close : function () {
                target.removeData('layer-id');

            }
        });
    };
    /**
     * 弹出菜单
     * @param {document} obj 触发元素
     * @param {html/document} content 菜单内容
     * @param {string} title 菜单名称
     */


    /**
     * 绑定下拉菜单
     * @param action 触发动作名称 hover/click/...
     * @param options 下拉菜单内容 html/json
     [
     {
			label : '设置',
			url : '', //链接
			icon : '', //icon
			style : '',//style
			event : '', //被点击触发的事件
		},
     ...
     ]
     */
    $.plugin.showMenu = function (action, options) {
        const btns = this;

        //创建并显示菜单弹层，同时绑定触发按钮的激活状态
        function _funShow() {
            if (btns.active()) {
                return;
            }
            btns.active(true);
            $.layer({
                pos : btns,
                cover : 0,
                content : content,
                closeBtn : 0,
                bodyOver : false, //body不需要裁切
                //初始化菜单样式及 hover 触发时的延迟关闭逻辑
                init : function (layer) {
                    layer.addClass('ks-layer-showmenu');
                    //监听点击事件 自动关闭
                    if (action === 'hover') {
                        let layerCloseEvn;
                        btns.push(layer).hover(function () {
                            layerCloseEvn && window.clearTimeout(layerCloseEvn);
                        }, function () {
                            layerCloseEvn = window.setTimeout(function () {
                                $.layerHide(layer.layerID);
                            }, 100);
                        });
                    }
                },
                //菜单显示后按 click/hover 模式绑定外部点击关闭与延迟隐藏逻辑
                show : function (layer) {
                    if (action !== 'hover') {
                        //监听点击事件 自动关闭
                        $(document).on('click.KSAUI-dropdown', function (e) {
                            if (e.target !== layer[0]) {
                                $.layerHide(layer.layerID);
                                $(document).off('click.KSAUI-dropdown');
                            }
                        });
                    }
                },
                //菜单关闭后复位触发按钮的激活状态
                close : function () {
                    btns.active(false);
                }
            });
        }

        const isHtml = $.isString(options);
        let content = '';
        if (isHtml) {
            content = options;
        } else {
            content = '';
            $.loop(options, function (val, key) {
                if ($.isString(val)) {
                    content += val;
                } else {
                    content += $.tag(val.url ? 'a' : 'p', {
                        style : val.style,
                        href : val.url,
                        icon : val.icon,
                        'dropdown-event-key' : key
                    }, val.label);
                }
            });
            content = $(content);
            content.filter('[dropdown-event-key]').map(function (ele) {
                ele = $(ele);
                const key = ele.attr('dropdown-event-key');
                const op = options[key];
                if (op) {
                    op.event && ele.click(op.event);
                }
            });
        }

        this.on(action === 'hover' ? 'mouseenter' : action, _funShow);
    };

    /**
     * 地区选择组件
     * @author cr180<cr180@cr180.com>
     * @summary 函数中所有地区level值 0=1省份 1=市区 2=区县 3=城镇
     * @param {string} tit 标题
     * @param {JSON} defDt 默认选中了的地区数据 - 格式如下：
     *      {
     *          level层级id :{id:地区ID, name:地区名称, upid:上级ID, level:地区层级},
     *          ...
     *      }
     *
     * @param {func} callFun 回调函数 - 每次选择都会回调
     *      {
     *          current:{}, //参考defDt格式
     *          data:{ //所有已选择地区数组对象，每个对象参数参考defDt
     *              0 : {参考defDt},
     *              1 : {...},
     *              ...
     *          }
     *      }
     * @param {int} maxLevel 需要选择的地区层数：1=仅省，2=省市，3=省市区，4=省市区乡镇；默认 4，不是 level 最大下标
     * @param {url} apiUrl API接口地址 - 默认 common/area，请求参数为 {id: 上级地区ID, level: 当前层级 0-3}，返回该层级的地区列表
     */
    $.plugin.area = function (tit, defDt, callFun, maxLevel, apiUrl) {
        const btn = $(this[0]);
        let layerID = 0;
        if (btn.data('layer-id')) {
            layerID = btn.data('layer-id');
            _close();
            return;
        }

        tit = tit ? tit : '设置地区信息';
        const _APIurl = apiUrl ? apiUrl : 'common/area';
        maxLevel = maxLevel >= 0 && maxLevel < 4 ? maxLevel : 4;
        const Ts = ['选择省份/地区', '选择城市', '选择区/县', '选择城镇', '选择街道'];
        const Fk = ['province', 'city', 'area', 'town'];
        let level = 0;

        let Dom;

        //关闭地区弹层并清理按钮状态
        function _close() {
            $.layerHide(layerID);
            btn.removeData('layer-id').active(false);
        }

        //获取当前已选择地区数据并组合为JSON 回调给callFun
        function __callDt(currID, end) {
            const dt = {current : {}, data : {}, isEnd : end ? 1 : 0};
            Dom.find('.ks-area-layer-btn p').each(function (i, ele) {
                ele = $(ele);
                const f = ele.attr('field');
                if (ele.attr('val')) {
                    const v = {id : ele.attr('val'), name : ele.text(), level : i, field : f};
                    if (currID && currID == ele.attr('val')) {
                        dt.current = v;
                    }
                    dt.data[f] = v;
                }
            });
            $.isFunction(callFun) && callFun(dt);
        }


        let requestSequence = 0;
        //从API获取数据
        function g(upID, currID) {
            upID = upID ? upID : '';
            const requestLevel = level;
            const requestID = ++requestSequence;
            $.API(_APIurl, {id : upID, level : requestLevel}, function (data) {
                //快速切换层级后丢弃旧响应，避免列表与当前面包屑错位
                if (requestID !== requestSequence) return;
                let H = '';
                $.loop(data, function (val) {
                    H += $.tag('ks-list-item', {
                        upid : upID,
                        val : val.id,
                        selected : (currID && currID == val.id ? 'selected' : null)
                    }, val.name);
                });
                //如果没有地区数据 则直接关闭
                if (!H) {
                    $.layerHide(layerID);
                    btn.removeData('layer-id').active(false);
                } else {
                    H = '<ks-list class="ks-list-select">' + H + '</ks-list>';
                    Dom.find('.ks-area-layer-c').html(H);
                    //计算地区列表区域的高度 以适应滚动窗口
                    (function () {
                        const h = Dom.height(true);
                        const o = Dom.find('.ks-area-layer-c');
                        o.height(h - Dom.find('.ks-area-layer-btn').height(true));

                        const p = o.find('ks-list-item[selected]');
                        if (p.length) {
                            o.scrollTop(p.index() * p.height(true));
                        } else {
                            o.scrollTop(0);
                        }
                    })();
                    //列表选项 点击事件
                    Dom.find('.ks-list-select').listSelect(function (val, txt, valdata, t, e) {
                        const id = t.attr('val');
                        t.selected(true).siblings().removeAttr('selected');
                        const bt = Dom.find('.ks-area-layer-btn').find('p').eq(level);
                        bt.text(txt).attr({upid : t.attr('upid'), 'val' : id, 'field' : Fk[level]}).show();
                        bt.next().attr('upid', id).html('<span class="ks-text-gray">' + Ts[level + 1] + '</span>').show();

                        //选择达到最后一级 关闭窗口
                        if (level == maxLevel - 1) {
                            $.layerHide(layerID);
                            btn.removeData('layer-id').active(true);
                            __callDt(id, 1);
                        } else if (level < maxLevel - 1) {
                            level++;
                            g(id);
                            __callDt(id);
                        }
                    });
                }
            });
        }

        //底层弹出菜单
        $.layer({
            pos : $.isMobile ? 8 : btn,
            cover : $.isMobile ? 2 : 0,
            width : $.isMobile ? '100%' : '',
            height : $.isMobile ? '75%' : '',
            class : 'ks-area-layer',
            content : '<div class="ks-area-layer-btn"><p><span class="ks-text-gray">' + Ts[0] + '</span></p><p></p><p></p><p></p></div><div class="ks-area-layer-c">请稍后...</div>',
            closeBtn : false,
            bodyOver : false,
            //保存地区层实例，并恢复默认地区、加载地区列表
            init : function (layer, id) {
                Dom = layer;
                layerID = id;
                btn.data('layer-id', id).active(true);

                //阻止冒泡
                layer.click(function () {
                    return false;
                });

                //每次打开从第一级开始；有默认数据时再恢复到默认层级
                level = 0;
                if (defDt) {
                    const p = layer.find('.ks-area-layer-btn p');
                    let defEnd = {};
                    let upid = 0;
                    $.loop(defDt, function (val, k) {
                        upid = k > 0 ? defDt[(k - 1)].id : 0;
                        p.eq(val.level).text(val.name).attr({
                            'upid' : upid,
                            'val' : val.id,
                            'field' : val.field
                        }).show();
                        if (level < val.level) {
                            level = val.level;
                            defEnd = val;
                        }
                    });
                    g(upid, defEnd.id);
                } else {
                    g();
                }

                //已选择地区增加点击事件 点击后选择下级地区
                layer.find('.ks-area-layer-btn p').click(function () {
                    const t = $(this);
                    level = t.index();
                    t.nextAll().text('').removeClass('a').attr('upid', '').attr('val', '').hide();
                    g(t.attr('upid'), t.attr('val'));
                    __callDt(t.attr('val'));
                });
            },
            //地区层显示后监听外部点击，选择完成或点击外侧时关闭并清理状态
            show : function (layer) {
                //监听点击事件 自动关闭
                $(document).on('click.KSAUI-area', function (e) {
                    if (!$.inArray(e.target, [btn[0], layer[0], layer.next('[data-layer-key="' + layer.layerID + '"]')[0]])) {
                        $(document).off('click.KSAUI-area');
                        $.layerHide(layer.layerID);
                        btn.removeData('layer-id').active(false);
                    }
                });
            }
        });
    };
    /**
     * 幻灯轮播；每个元素只初始化一次，首末页之间不生成克隆循环页
     * @param {Object} options auto=自动播放间隔秒数，空值默认 5，0 关闭；card/control/status 为对应展示开关
     * @returns {$.plugin} 当前实例集合
     */
    $.plugin.slide = function (options) {
        options = options || {};
        options = {
            auto : $.isset(options.auto) ? $.floatval(options.auto === '' ? 5 : options.auto) : 5,
            card : $.isset(options.card),
            control : $.isset(options.control),
            status : $.isset(options.status),
            progress : options.progress
        };
        options.auto = options.auto ? ($.floatval(options.auto) * 1000) : 0;
        this.map(function (ele) {
            if (ele._KSAUI_slideRender) {
                return;
            }
            ele._KSAUI_slideRender = true;
            _Run(ele);

        });

        //初始化单个轮播容器的布局、切换、触摸与自动播放逻辑
        function _Run(ele) {
            ele = $(ele);
            //ele.children('.ks-slide-c').height(ele.height(true));
            const E = {
                id : $.objectID(ele[0]),
                width : ele.width(true),
                height : ele.height(true),
                item : ele.children(),
                itemC : '',
                MX : 0,
                num : 0,
                playIndex : 0, //当前播放索引值
                //构建轮播结构、控制按钮、状态条及触摸事件
                init : function () {
                    const ths = this;

                    ths.num = this.item.length - 1;
                    let widthC = 0;

                    ths.item.each(function(_, e){
                        e = $(e);
                        const mw = e.width(true, true);
                        const w = e.width(true);
                        e.addClass('ks-slide-item');
                        e.data('width', w).width(w);
                        widthC += mw;
                    });
                    const newDom = $('<div class="ks-slide-c" style="width:'+(widthC + 10)+'px; height:100%"></div>');
                    newDom.html(this.item);
                    ele.html(newDom);
                    ths.itemC = newDom;

                    //组件
                    let h = '';
                    //左右切换按钮 带属性：data-slide-btn
                    if (options.control) {
                        h += '<div class="ks-slide-control-prev" icon="arrow-left-s"></div><div class="ks-slide-control-next" icon="arrow-right-s"></div>';
                    }
                    //状态栏 带属性：data-slide-status
                    if (options.status) {
                        h += '<div class="ks-slide-status">';
                        $.loop(ths.num + 1, function () {
                            h += '<span></span>';
                        });
                        h += '</div>';
                    }
                    //进度条 带属性：data-slide-progress
                    if (options.progress) {
                        h += '<div class="ks-slide-progress"><span ' + (options.progress != 1 ? ' class="ks-bg-' + options.progress.trim() + '"' : '') + '></span></div>';
                    }
                    if (h) {
                        ele.append(h);
                    }
                    if (options.control) {
                        ele.find('.ks-slide-control-prev').click(function () {
                            E.play('prev');
                        });
                        ele.find('.ks-slide-control-next').click(function () {
                            E.play('next');
                        });
                    }
                    if (options.status) {
                        ele.find('.ks-slide-status span').click(function () {
                            const v = $(this).index();
                            if (v == ths.playIndex) {
                                return;
                            }
                            let tp = 'next';
                           if (v < ths.playIndex) {
                                tp = 'prev';
                            }
                            ths.play(tp, v);
                            $(this).addClass('a').siblings().removeClass('a');
                        });
                    }


                    ths.playIndex = ths.num;
                    ths.play('next', 0);

                    //触摸事件
                    const slideC = ths.itemC;
                    ele.touch(function () {
                        slideC.addClass('_a');
                    }, function (evn, touch) {
                        if (touch.action === 'left' || touch.action === 'right') {

                            slideC.css({
                                transform : 'translateX(' + (touch.moveX + ths.MX) + 'px) scale(1)',
                            });
                        }
                    }, function (evn, touch) {
                        slideC.removeClass('_a');
                        if( (touch.action ==='right' && ths.playIndex <=0) || (touch.action ==='left' && ths.playIndex >= ths.num) ){
                            ths.move(ths.playIndex);
                            return;
                        }
                        //横向移动距离超过10%才触发
                        if (touch.action == 'left') {
                            E.play('next');
                        } else if (touch.action == 'right') {

                            E.play('prev');
                        }
                    }, 'X');

                },
                //把轮播轨道平移到指定索引位置
                move : function (i) {
                    const mX = 0-(this.item.eq(i).data('width') * i);
                    this.itemC.css({
                        transform : 'translateX('+mX+'px) scale(1)',
                    }).attr('index' , i);
                    this.MX = mX;
                },
                //切换上一张、下一张或指定页，并安排自动播放
                play : function (tp, index) {
                    const ths = this;
                    if ($.isset(index)) {
                        index = parseInt(index);
                    } else {
                        index = ths.playIndex;
                        if (tp == 'prev') {
                            index--;
                        } else if (tp == 'next') {
                            index++;
                        }
                    }
                    index = index < 0 ? 0 : (index > ths.num ? 0 : index);

                    ele.attr({'playerindex' : index, 'playeraction' : tp});
                    ths.move(index);
                    ths.playIndex = index;
                    if (options.auto) {
                        $.setTimeout('ksauiSlide' + ths.id, function () {
                            ths.play(tp);
                        }, options.auto);
                    }
                    options.status && ele.find('.ks-slide-status span').removeClass('a').eq(index).addClass('a');

                }
            };

            E.init();


        }

        return this;
    };

    /**
     * 上下滚动公告效果
     * 注：
     * 1、必须是由 3级dom组成 <a><b><p>每条新闻</p></b></a>
     * 2、只需要给a一个高度，否则可能不会滚动。
     * 3、每条p可以是任意高度，但不能超过a的高度
     * @param Timer 滚动切换时间
     * @returns {*}
     */
    $.plugin.announcement = function(Timer){
        Timer = Timer > 0 ? Timer : 10;
        this.each(function(){
            let ann = $(this);
            let subDom = ann.children().eq(0);
            let granDom = subDom.children();
            ann.css('overflow-y', 'hidden');
            subDom.addClass('ks-transition'); //加动画效果
            let len = granDom.length;
            let S;
            let runY = 0; //已经运行的高度
            let N = 0;
            //启动公告定时向上滚动
            function _run(){
                S = window.setInterval(function(){

                    runY += granDom.eq(N).height(true);
                    N ++;
                    if(runY > subDom.height(true) - ann.height(true)){
                        N = 0;
                        runY = 0;
                    }
                    subDom.css('margin-top', 0 - runY);
                }, Timer*1000);
            }
            _run();
            ann.hover(function(){
                window.clearInterval(S);
            }, function(){
                _run();
            });
        });
        return this;
    };
    //title提示文字处理
    $.showTip = function (obj, txt, click) {
        obj = $(obj);
        txt = txt ? txt : (obj.attr('title') || '');
        if (!txt) {
            return;
        }
        $.ZINDEX++;
        $('body').append('<div class="ks-ftip" style="z-index:' + this.ZINDEX + '">' + txt + '<span class="ks-ftip-x"></span></div>');
        const tip = $('.ks-ftip');
        tip.show();
        const ht = tip.height(true);

        let offset = obj.offset();
        let left = offset.left;


        let top = offset.top - ht;
        if(top < ht){
            top = offset.top + obj.height(true) + 5;
            tip.attr('pos', 'bottom');
        }else{
            top -= 5;
        }
        if (left + tip.width(true) > window.innerWidth) {
            left = window.innerWidth - tip.width(true);
        }
        tip.find('.ks-ftip-x').css({left: Math.max(offset.left - left, 3)});
        tip.css({left : left, top : top});
        let s;
        obj.hover(function () {
            s && clearTimeout(s);
        }, function () {
            s = setTimeout(function () {
                tip.remove();
            }, 10);
        });
        tip.hover(function () {
            s && clearTimeout(s);
        }, function () {
            s = setTimeout(function () {
                tip.remove();
            }, 10);
        });
    };

    /**
     * 创建内置组件 - form表单
     * @param {JSON} option 配置参数参考：
     {
			action : '', //form action （可选）
			field : [
				//一组一个表单
				{
					name:'sex', //字段名
					type:'select', //展现类型select/radio/checkbox/switch/text/date
					label:'性别', //表单标题名称
					value:'2', //表单值
					option:{ //多个选项列表 键名=值 键值=名称
						'0' : '不填写',
						'male' : '男',
						'female' : '女'
					}
				},
				...
				...
			]
		}
     * @returns {html}
     */
    $.createForm = function (option) {
        option = $.isArray(option) ? {action:'', field:option} : option;
        let H = $.tag('form', {action:option.action, class:option.class}, '', true);
        H += '<ks-form>';
        $.loop(option.field, function (value, key) {
            if (value && $.isObject(value)) {
                value.value = value.value != null ? value.value : '';
                value.name = value.name ? value.name : key;
                value.placeholder = value.placeholder ? value.placeholder : '请输入...';
                value.style = value.style ? ' style="' + value.style + '"' : '';
                if (value.type === 'hidden') {
                    H += $.tag('input', {type : 'hidden', name : value.name, value : value.value}, '', true);
                } else {
                    H += $.tag('ks-form-item', {label : value.label, required : value.required, extra: value.extra}, '', true);
                    if (value.after || value.before) {
                        H += '<ks-input-group>';
                        H += value.before ? value.before : '';
                    }
                    //数字 普通输入框 密码框
                    if ($.inArray(value.type, ['number', 'text', 'password', 'tel', 'color'])) {
                        value.type = 'ks-'+value.type;
                        delete value.label;

                        H += $.tag('input', value, '', 1);

                        //多行输入框
                    } else if ($.inArray(value.type, ['textarea'])) {
                        value.type = 'ks-'+value.type;
                        const v = value.value;
                        delete value.value;
                        H += $.tag('textarea', value, v);
                        //开关
                    } else if (value.type == 'switch') {
                        value.value = value.value ? value.value : '';
                        H += $.tag('input', {
                            type : 'ks-switch',
                            name : value.name,
                            value : value.value,
                            text : (value.text ? value.text : '是'),
                            style : value.style,
                            checked : (value.value == 1 ? ' checked' : null)
                        }, '', 1);
                        //单选框
                    } else if (value.type == 'radio') {
                        $.loop(value.option, function (v, k) {
                            H += $.tag('input', {
                                type : 'ks-radio',
                                name : value.name,
                                value : k,
                                text : v,
                                checked : (value.value == k ? ' checked' : null),
                                style : value.style
                            }, '', 1);
                        });
                        //多选框
                    } else if (value.type == 'checkbox') { //checkbox 字段名会自动追加[]
                        (function () {
                            //递归生成复选框分组及选项 HTML
                            function check_x(checklist) {
                                let ch = '';
                                $.loop(checklist, function (v, k) {
                                    if ($.isObject(v)) {
                                        ch += '<div class="ks-mb2"><p class="ks-fw3 ks-mb1">' + k + '</p>';
                                        ch += '<p>';
                                        ch += check_x(v);
                                        ch += '</p></div>';
                                    } else {
                                        ch += ' ' + $.tag('input', {
                                            type : 'ks-checkbox',
                                            name : value.name + '[]',
                                            value : k,
                                            text : v,
                                            checked : (value.value == k || $.inArray(k, value.value) ? ' checked' : null),
                                            style : value.style
                                        }, '', 1);
                                    }
                                });
                                return ch;
                            }

                            H += check_x(value.option);
                        })();

                        //下拉选择
                    } else if (value.type == 'select') {

                        let opth = '';
                        $.loop(value.option, function (v, k) {
                            if($.isObject(v)){
                                k = v.id;
                                v = v.value;
                            }
                            opth += $.tag('option', {value:k}, v);
                        });
                        value.type = 'ks-'+value.type;
                        delete value.option;
                        H += $.tag('select', value, opth);

                    //日期
                    } else if (value.type == 'date') {
                        H += $.tag('input', {
                            type : 'ks-date',
                            name : value.name,
                            value : value.value,
                            title : value.title,
                            placeholder : value.placeholder,
                            style : value.style,
                            format : value.format
                        }, '', 1);
                        //地区选择
                    } else if (value.type == 'area') {
                        const areaVal = value.value || {};
                        H += $.tag('input', {
                            'type' : 'ks-area',
                            'name' : value.name,
                            'province' : areaVal.province,
                            'city' : areaVal.city,
                            'area' : areaVal.area,
                            'town' : areaVal.town,
                            'maxlevel' : areaVal.maxlevel || 4
                        }, '', 1);
                        if ($.isset(areaVal.address)) {
                            H += '<input type="text" name="address"  value="' + areaVal.address + '" placeholder="请输入街道地址" class="ks-input ks-mt1">';
                        }
                    }else if($.inArray(value.type, ['pic','file'])){
                        value.type = 'ks-'+value.type;
                        H += $.tag('input', value, '', 1);
                        //HTML
                    } else {
                        H += value.value;
                    }
                    if (value.after || value.before) {
                        H += value.after ? value.after : '';
                        H += '</ks-input-group>';
                    }

                    H += '</ks-form-item>';
                }
            } else if (value && $.isString(value)) {
                H += '<ks-form-title>' + value + '</ks-form-title>';
            }
        });
        H += '</ks-form></form>';
        return H;
    };

    /**
     * 读取图片文件并按最大宽高进行等比压缩
     * @param {HTMLInputElement} file 包含待处理文件的文件输入框
     * @param {number} maxWidth 最大宽度
     * @param {number} maxHeight 最大高度
     * @param {function} callFun 压缩完成后的 File 回调
     */
    $.imgZoom = function(file, maxWidth, maxHeight, callFun){
        file = file.files[0];
        const reader = new FileReader();
        reader.readAsDataURL(file);
        const img = new Image();
        reader.onload = function(e) {
            img.src = e.target.result
        }
        img.onload = function(e){
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            const originWidth = this.width;
            const originHeight = this.height;
            let width = originWidth;
            let height = originHeight;
            if (originWidth > maxWidth || originHeight > maxHeight) {
                if (originWidth / originHeight > 1) {
                    // 宽图片
                    width = maxWidth;
                    height = Math.round(maxWidth * (originHeight / originWidth));
                } else {
                    // 高图片
                    height = maxHeight;
                    width = Math.round(maxHeight * (originWidth / originHeight));
                }
            }
            canvas.width = width;
            canvas.height = height;
            context.clearRect(0, 0, width, height);
            // 图片绘制
            context.drawImage(img, 0, 0, width, height);
            canvas.toBlob(function(blob) {
                blob = new File([blob], file.name, file);
                callFun && callFun(blob);
            }, file.type, 1);
        }

    };

    /**
     * 元素拖拽
     * 同一个父级下所有一级子元素拖拽
     * 父元素事件：dragStart=开始拖动；dragEnter=拖过新的有效目标；dragLeave=切换目标并离开旧目标；dragEnd=拖动结束。
     * 拖拽参数写入原生事件的 _KSA_Drop_Arg_，格式为 {start, end}；通过 dom.trigger 发出的组件事件不透传该原生事件对象。
     * @param {String|HTMLElement|$} dom 父元素，仅其直接子元素参与排序
     */
    $.Drop = function(dom){
        dom = $(dom);
        let debug = dom.data('debug') ? true : false;
        const events = {
            Ele_start : null, //触发拖拽元素
            Ele_In : null, //目标元素
            Ele_Parent : null, //拖拽的父级
            //拖拽 开始
            dragstart(e, ele, parent){
                if(this.Ele_start){
                    return;
                }
                this.Ele_start = ele;
                this.Ele_Parent = parent;

                ele = $(ele);
                debug && console.log('拖拽开始', ele.text());

                ele.addClass('_drag');
                e._KSA_Drop_Arg_ = {start:this.Ele_start, end:null};
                dom.trigger('dragStart');
            },
            //拖动过程事件入口，目前保留供扩展
            drag(e, ele, parent){
                //console.log('handleDrag', e)
            },
            //结束拖动，清理样式并在发生位置交换时触发 dragEnd
            dragend(e, ele, parent){
                debug && console.log('拖拽结束', e, this)
                this.Ele_start && $(this.Ele_start).removeClass('_drag');
                this.Ele_In && $(this.Ele_In).removeClass('_drag_in').css('margin-left', 0);
                if(this.Ele_start && this.Ele_In && this.Ele_start != this.Ele_In) {
                    debug && console.log('拖拽了', this.Ele_start, '放到', this.Ele_In);
                    e._KSA_Drop_Arg_ = {start:this.Ele_start, end:this.Ele_In};
                    dom.trigger('dragEnd');
                }
                this.Ele_start = null;
                this.Ele_In = null;
                this.Ele_Parent = null;
            },
            //放置事件入口，目前保留供扩展
            drop(e, ele, parent){
                debug && console.log('handleDrop', e.target);
            },
            //拖拽 确认目标
            dragenter(e, ele, parent){
                if(!this.Ele_start){
                    return;
                }
                if(this.Ele_In == ele){
                    return;
                }
                ele = $(ele);
                //不是同一个父级下
                if(parent != this.Ele_Parent){
                    debug && console.log('不是同一个父级')
                    return;
                }
                //如果拖拽到自己 或 目标是紧挨的下一个 则不处理
                if(this.Ele_start == ele[0] || ele.prev()[0] == this.Ele_start){
                    return;
                }

                if(this.Ele_In && this.Ele_In != ele[0]){
                    $(this.Ele_In).removeClass('_drag_in').css('margin-left', 0);
                    debug && console.log('拖拽释放', this.Ele_In.innerText);
                    e._KSA_Drop_Arg_ = {start:this.Ele_start, end:this.Ele_In};
                    dom.trigger('dragLeave');
                }
                debug && console.log('拖拽确认', ele.text());
            },
            //拖拽 经过目标
            dragover(e, ele, parent){
                if(!this.Ele_start){
                    return;
                }
                if(this.Ele_In == ele){
                    return;
                }
                ele = $(ele);
                //不是同一个父级下
                if(parent != this.Ele_Parent){
                    debug && console.log('不是同一个父级')
                    return;
                }
                //如果拖拽到自己 或 目标是紧挨的下一个 则不处理
                if(this.Ele_start == ele[0] || ele.prev()[0] == this.Ele_start){
                    return;
                }

                //释放之前被选中的
                if(this.Ele_In && this.Ele_In != ele[0]){
                    $(this.Ele_In).removeClass('_drag_in').css('margin-left', 0);
                    debug && console.log('拖拽释放', this.Ele_In.innerText);
                }

                debug && console.log('拖拽经过', ele.text());
                this.Ele_In = ele[0];
                ele.addClass('_drag_in').css('margin-left', $(this.Ele_start).width(true));
                e._KSA_Drop_Arg_ = {start:this.Ele_start, end:this.Ele_In};
                dom.trigger('dragEnter');
            },
            //拖拽离开目标的事件入口，当前未增加额外处理
            dragleave(e, ele, parent){
                if(!this.Ele_In){
                    return;
                }
            }
        };
        let eventName = 'dragstart drag dragend drop dragenter dragover dragleave';
        dom.find('> *').attr('draggable', 'true').on(eventName, function(e){
            events[e.type] && events[e.type](e, this, dom[0]);
        });
    }

    /**
     * 实现数字滚动动画效果
     * @param {number} currentValue - 当前数值
     * @param {number} targetValue - 目标数值
     * @param {number} animationDuration - 动画持续时间（毫秒）
     * @param {number} animationSteps - 动画步数
     * @param {function} callFunc - 每步收到当前数值，动画结束时收到 'end'
     */
    $.animateNumber = function(currentValue = 0, targetValue = 0, animationDuration = 1000, animationSteps = 60, callFunc) {
      // 计算每个步骤的增量
      const step = (targetValue - currentValue) / animationSteps;
      let stepCount = 0;

      // 设置定时器来执行动画步骤
      let animationInterval = setInterval(() => {
        // 如果达到了动画步数，则清除定时器
        if (stepCount >= animationSteps) {
          clearInterval(animationInterval);
          callFunc && callFunc('end');
        } else {
          // 更新当前数值
          currentValue += step;
          // 调用回调函数并传递更新后的数值
          callFunc && callFunc(Math.round(currentValue));
          stepCount++;
        }
      }, animationDuration / animationSteps);
      return animationInterval;
    }
    /**
     * 进度条动画
     * @param bar 进度条dom选择器
     * @param textEle 进度文字 dom选择器
     * @param value 新进度值
     * @param callFunc 动画完成后回调
     * @param stepFunc 每帧动画回调函数
     *
     */
    $.animateProgress = function (bar, textEle, value, callFunc, stepFunc){
        let oldValue = 0;
        textEle = $(textEle);
        bar = $(bar);

        if(bar.length){
            oldValue = parseFloat(bar.attr('animate_progress') || '0');
            let autoID = bar.attr('animate_progress_id');
            if(autoID){
                clearInterval(autoID);
                bar.removeAttr('animate_progress_id');
            }
        }
        let lastVal;
        let autoID = $.animateNumber(oldValue, value, 500, 30, function (val) {

            if(val === 'end'){
                bar.length && bar.removeAttr('animate_progress_id');

                if(value >= 100){
                    bar.removeAttr('animate_progress');
                }else{
                    bar.attr('animate_progress', value);
                }
                callFunc && callFunc();
            }else{
                if(lastVal != val){
                    if(textEle.length){
                        textEle.text(val);
                    }
                    stepFunc && stepFunc(val);
                }
                bar.length && bar.width(Math.max(val, 3)+'%');
                lastVal = val;
            }
        });
        bar.attr('animate_progress_id', autoID);
    }
    /**
     * 为颜色输入框绑定颜色选择面板
     * @param {HTMLElement|k} domEle 颜色触发输入框
     * @param {function} changeFunc 颜色变化后的回调
     */
    let activeColorPicker = null; //当前打开的颜色面板实例；用于关闭旧面板、处理外部点击和 ESC
    $.colorPicker = function(domEle, changeFunc) {
        const STORAGE_KEY = 'ksaui-color-history'; //localStorage 中保存最近颜色的键名
        const HISTORY_LIMIT = 8; //历史颜色最多展示和保存的数量，避免长期使用后无限增长
        //把数值限制在指定区间内；RGB、透明度及面板坐标共用该边界约束
        const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
        //把透明度规范到 0 至 1，并最多保留两位小数
        const roundAlpha = value => Math.round(clamp(value, 0, 1) * 100) / 100;

        //解析 RGBA 对象、HEX 或 rgba() 字符串，失败时返回 null
        const parseColor = function (value) {
            if (value && typeof value === 'object') {
                return {
                    r : clamp(Number(value.r) || 0, 0, 255),
                    g : clamp(Number(value.g) || 0, 0, 255),
                    b : clamp(Number(value.b) || 0, 0, 255),
                    a : value.a == null ? 1 : roundAlpha(Number(value.a))
                };
            }
            let str = String(value == null ? '' : value).trim().toLowerCase();
            if (!str) {
                return null;
            }
            if (/^#?[0-9a-f]{3}$/.test(str) || /^#?[0-9a-f]{6}$/.test(str) || /^#?[0-9a-f]{8}$/.test(str)) {
                try {
                    return $.hex2rgba(str);
                } catch (e) {
                    return null;
                }
            }
            const match = str.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?\s*\)$/);
            if (!match) {
                return null;
            }
            let alpha = match[4] == null ? 1 : match[4];
            if (typeof alpha === 'string' && alpha.indexOf('%') !== -1) {
                alpha = parseFloat(alpha) / 100;
            }
            const channels = [parseFloat(match[1]), parseFloat(match[2]), parseFloat(match[3]), parseFloat(alpha)];
            if(channels.some(number => !Number.isFinite(number))){
                return null;
            }
            return {
                r : clamp(channels[0], 0, 255),
                g : clamp(channels[1], 0, 255),
                b : clamp(channels[2], 0, 255),
                a : roundAlpha(channels[3])
            };
        };

        //按透明度把 RGBA 统一格式化为 HEX 或 rgba() 字符串
        const formatColor = rgba => {
            const hex = $.rgba2hex({
                r : Math.round(rgba.r),
                g : Math.round(rgba.g),
                b : Math.round(rgba.b),
                a : rgba.a
            });
            return rgba.a >= 1 ? '#' + hex.slice(0, 6).toUpperCase() : $.rgba2str({
                r : Math.round(rgba.r),
                g : Math.round(rgba.g),
                b : Math.round(rgba.b),
                a : roundAlpha(rgba.a)
            });
        };

        //读取并校验本地颜色历史，异常时返回空列表
        const readHistory = () => {
            try {
                const list = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
                return Array.isArray(list) ? list.filter(color => parseColor(color)).slice(0, HISTORY_LIMIT) : [];
            } catch (e) {
                return [];
            }
        };

        let memoryHistory = readHistory();
        //把有效颜色去重后写入历史，并限制历史数量
        const saveHistory = color => {
            const rgba = parseColor(color);
            if (!rgba) {
                return;
            }
            const canonical = formatColor(rgba);
            memoryHistory = [canonical].concat(memoryHistory.filter(item => {
                const oldColor = parseColor(item);
                return !oldColor || formatColor(oldColor).toLowerCase() !== canonical.toLowerCase();
            })).slice(0, HISTORY_LIMIT);
            try {
                window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryHistory));
            } catch (e) {
                // 隐私模式或存储已满时仅使用当前页面内历史
            }
        };

        const Picker = {
            //初始化颜色选择器状态和触发按钮事件
            init(){
                this.ele = $(domEle);
                this.changeFunc = changeFunc || function(){};
                this.layer = null;
                this.ele.click(() => this.toggle());
            },

            //切换颜色面板的打开与关闭状态
            toggle(){
                const trigger = this.ele[0];
                if (trigger.__KSA_bind_layer_id) {
                    $.layerHide(trigger.__KSA_bind_layer_id);
                    delete trigger.__KSA_bind_layer_id;
                    return;
                }
                this.open();
            },

            //创建颜色选择弹层并初始化本次颜色状态
            open(){
                // 每次打开重新读取，保证多个颜色输入框共享同一份历史
                memoryHistory = readHistory();
                const current = parseColor(this.ele.attr('value')) || {r:0,g:0,b:0,a:1};
                this.rgba = current;
                this.hsb = $.rgba2hsb(current);

                if(activeColorPicker && activeColorPicker !== this){
                    activeColorPicker.close();
                }
                activeColorPicker = this;
                const div = document.createElement('div');
                div.className = 'ks-color-picker-host';
                div.innerHTML = this.render();

                this.layer = $.layer({
                    class : 'ks-layer-color',
                    pos : this.ele[0],
                    closeBtn : 0,
                    content : div,
                    position : () => this.positionPanel(),
                    show : () => {
                        this.bindPanel(div);
                        this.syncAll();
                        this.positionPanel();
                    },
                    close : () => {
                        saveHistory(formatColor(this.rgba));
                        const trigger = this.ele[0];
                        if (trigger.__KSA_bind_layer_id) {
                            delete trigger.__KSA_bind_layer_id;
                        }
                        this.layer = null;
                        this.removeOutsideEvents();
                        if(activeColorPicker === this){
                            activeColorPicker = null;
                        }
                    }
                });
                this.ele[0].__KSA_bind_layer_id = this.layer.id;
            },

            //关闭当前颜色选择弹层
            close(){
                if (this.layer) {
                    this.layer.close();
                }
            },

            //根据触发按钮和视口边界计算颜色面板位置
            positionPanel(){
                const layerDom = this.layer && this.layer.dom;
                if (!layerDom) {
                    return;
                }
                const rect = layerDom.getBoundingClientRect();
                const triggerRect = this.ele[0].getBoundingClientRect();
                const margin = 10;
                const width = layerDom.offsetWidth;
                const height = layerDom.offsetHeight;
                let left = clamp(triggerRect.left, margin, Math.max(margin, window.innerWidth - width - margin));
                let top = triggerRect.bottom + 7;
                if (top + height > window.innerHeight - margin) {
                    const above = triggerRect.top - height - 7;
                    if (above >= margin) {
                        top = above;
                    }
                }
                top = clamp(top, margin, Math.max(margin, window.innerHeight - height - margin));
                layerDom.style.position = 'fixed';
                layerDom.style.left = Math.round(left) + 'px';
                layerDom.style.top = Math.round(top) + 'px';
                layerDom.style.right = 'auto';
                layerDom.style.bottom = 'auto';
                layerDom.style.marginLeft = '0';
                layerDom.style.marginTop = '0';
            },

            //生成颜色面板的 HTML 结构
            render(){
                const history = memoryHistory.map(color => {
                    const rgba = parseColor(color);
                    return '<button type="button" class="ks-color-history-item" data-color="' + color.replace(/"/g, '&quot;') + '" title="' + color + '" style="--history-color:' + formatColor(rgba) + '" aria-label="使用颜色 ' + color + '"></button>';
                }).join('');
                const canEyeDropper = 'EyeDropper' in window;
                return `
                    <div class="ks-layer-color-content">
                        <div class="ks-layer-color-pancel">
                            <div class="_pancel">
                                <div class="_saturation-white">
                                    <div class="_saturation-black"></div>
                                    <div class="_pickerBtn"><div></div></div>
                                </div>
                            </div>
                        </div>
                        <div class="ks-layer-color-tools">
                            <div class="ks-color-overview">
                                <div class="_showcolor">
                                    <div class="ks-color-preview-checker"><div class="_preview_color"></div></div>
                                </div>
                                <div class="ks-color-bars">
                                    <div class="_select_color">
                                        <div class="_color_selector">
                                            <div class="_color-picker _picker"><div></div></div>
                                        </div>
                                    </div>
                                    <div class="_alpha_tools">
                                        <div class="_alpha_selector">
                                            <div class="_alpha_picker _picker"><div></div></div>
                                        </div>
                                    </div>
                                </div>
                                <button type="button" class="ks-color-eyedropper" title="屏幕取色" aria-label="屏幕取色" ${canEyeDropper ? '' : 'disabled'}>
                                    <span class="ks-color-eyedropper-icon"></span>取色
                                </button>
                            </div>
                            <div class="ks-color-fields">
                                <label class="_color-input ks-color-hex-field">
                                    <input data-color-input="hex" value="${formatColor(this.rgba).slice(0, 7)}" spellcheck="false" autocomplete="off" maxlength="7" aria-label="十六进制颜色">
                                    <span>HEX</span>
                                </label>
                                ${['r','g','b','a'].map(key => `
                                    <label class="_color-input">
                                        <input data-color-input="${key}" value="${key === 'a' ? roundAlpha(this.rgba.a) : Math.round(this.rgba[key])}" spellcheck="false" autocomplete="off" inputmode="decimal" aria-label="${key.toUpperCase()} 通道">
                                        <span>${key.toUpperCase()}</span>
                                    </label>
                                `).join('')}
                            </div>
                            <div class="ks-color-history">
                                <span class="ks-color-history-title">最近</span>
                                <div class="ks-color-history-list">${history || '<span class="ks-color-history-empty">暂无历史颜色</span>'}</div>
                            </div>
                        </div>
                    </div>`;
            },

            //绑定色板、色相、透明度、输入框及外部点击事件
            bindPanel(div){
                this.panel = div;
                this.pancel = div.querySelector('._pancel');
                this.satPicker = div.querySelector('._pickerBtn');
                this.hueBar = div.querySelector('._color_selector');
                this.huePicker = div.querySelector('._color-picker');
                this.alphaBar = div.querySelector('._alpha_selector');
                this.alphaPicker = div.querySelector('._alpha_picker');
                this.preview = div.querySelector('._preview_color');

                this.bindDrag(this.pancel, event => {
                    const rect = this.pancel.getBoundingClientRect();
                    this.hsb.s = clamp((event.clientX - rect.left) / rect.width * 100, 0, 100);
                    this.hsb.b = clamp((rect.bottom - event.clientY) / rect.height * 100, 0, 100);
                    this.updateFromHsb(true);
                });
                this.bindDrag(this.hueBar, event => {
                    const rect = this.hueBar.getBoundingClientRect();
                    this.hsb.h = clamp((event.clientX - rect.left) / rect.width * 360, 0, 360);
                    this.updateFromHsb(true);
                });
                this.bindDrag(this.alphaBar, event => {
                    const rect = this.alphaBar.getBoundingClientRect();
                    this.rgba.a = roundAlpha((event.clientX - rect.left) / rect.width);
                    this.hsb.a = this.rgba.a;
                    this.updateFromHsb(true);
                });

                div.querySelectorAll('[data-color-input]').forEach(input => {
                    input.addEventListener('input', () => this.onInput(input));
                    input.addEventListener('change', () => {
                        this.syncAll();
                        saveHistory(formatColor(this.rgba));
                        this.renderHistory();
                    });
                    input.addEventListener('blur', () => {
                        input.classList.remove('ks-color-input-invalid');
                        this.syncAll();
                    });
                    input.addEventListener('keydown', event => {
                        if (event.key === 'Enter') {
                            input.blur();
                        }
                        if (event.key === 'Escape') {
                            event.preventDefault();
                            this.close();
                        }
                    });
                });

                div.querySelector('.ks-color-history-list').addEventListener('click', event => {
                    const item = event.target.closest('.ks-color-history-item');
                    if (!item) {
                        return;
                    }
                    const rgba = parseColor(item.getAttribute('data-color'));
                    if (rgba) {
                        this.setRgba(rgba);
                    }
                });

                const dropper = div.querySelector('.ks-color-eyedropper');
                dropper.addEventListener('click', async () => {
                    if (!('EyeDropper' in window)) {
                        return;
                    }
                    try {
                        const result = await new window.EyeDropper().open();
                        const rgba = parseColor(result.sRGBHex);
                        if (rgba) {
                            this.setRgba(rgba);
                        }
                    } catch (e) {
                        // 用户按 Esc 或取消取色时保留当前颜色
                    }
                });

                this.onOutsideDown = event => {
                    if (!event.target.closest('.ks-layer-color') && !event.target.closest('.ks-input-color')) {
                        this.close();
                    }
                };
                document.addEventListener('mousedown', this.onOutsideDown);
                window.addEventListener('resize', this.onResize = () => this.positionPanel());
            },

            //移除颜色面板的外部点击和窗口缩放监听
            removeOutsideEvents(){
                if (this.onOutsideDown) {
                    document.removeEventListener('mousedown', this.onOutsideDown);
                    this.onOutsideDown = null;
                }
                if (this.onResize) {
                    window.removeEventListener('resize', this.onResize);
                    this.onResize = null;
                }
            },

            //为色板、色相和透明度区域绑定指针拖动取色
            bindDrag(element, onMove){
                element.addEventListener('pointerdown', event => {
                    if(event.pointerType === 'mouse' && event.button !== 0){
                        return;
                    }
                    event.preventDefault();
                    element.setPointerCapture && element.setPointerCapture(event.pointerId);
                    onMove(event);
                    const move = moveEvent => {
                        moveEvent.preventDefault();
                        onMove(moveEvent);
                    };
                    const up = () => {
                        element.removeEventListener('pointermove', move);
                        element.removeEventListener('pointerup', up);
                        element.removeEventListener('pointercancel', up);
                        saveHistory(formatColor(this.rgba));
                        this.renderHistory();
                    };
                    element.addEventListener('pointermove', move);
                    element.addEventListener('pointerup', up);
                    element.addEventListener('pointercancel', up);
                });
            },

            //处理 RGBA/HEX 数值输入并同步颜色状态
            onInput(input){
                const key = input.getAttribute('data-color-input');
                const value = input.value.trim();
                input.classList.remove('ks-color-input-invalid');

                if (key === 'hex') {
                    if (!/^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) {
                        input.classList.toggle('ks-color-input-invalid', value.length >= 6);
                        return;
                    }
                    const rgba = parseColor(value);
                    if (rgba) {
                        this.setRgba(rgba);
                    }
                    return;
                }

                if (value === '' || value === '.' || value === '0.') {
                    return;
                }
                const number = Number(value);
                if (!Number.isFinite(number)) {
                    input.classList.add('ks-color-input-invalid');
                    return;
                }
                const max = key === 'a' ? 1 : 255;
                if (number < 0 || number > max) {
                    input.classList.add('ks-color-input-invalid');
                    return;
                }
                const rgba = Object.assign({}, this.rgba);
                rgba[key] = key === 'a' ? roundAlpha(number) : Math.round(number);
                this.setRgba(rgba);
            },

            //设置 RGBA 颜色并同步面板与外部值
            setRgba(rgba){
                this.rgba = parseColor(rgba);
                this.hsb = $.rgba2hsb(this.rgba);
                this.syncAll();
                this.emitChange();
            },

            //根据当前 HSB 状态更新 RGBA，并按需触发变更
            updateFromHsb(emit){
                const rgba = $.hsb2rgba(this.hsb);
                this.rgba = {
                    r : rgba.r,
                    g : rgba.g,
                    b : rgba.b,
                    a : this.rgba.a
                };
                if (emit) {
                    this.emitChange();
                }
                this.syncAll();
            },

            //把当前格式化颜色通知外部 changeFunc
            emitChange(){
                const value = formatColor(this.rgba);
                this.changeFunc(value);
            },

            //同步色板、滑杆、输入框和触发按钮的颜色显示
            syncAll(){
                if (!this.panel) {
                    return;
                }
                const pure = $.hsb2rgba({h:this.hsb.h,s:100,b:100,a:1});
                this.pancel.style.background = 'rgb(' + pure.r + ',' + pure.g + ',' + pure.b + ')';
                this.satPicker.style.left = clamp(this.hsb.s, 0, 100) * this.pancel.offsetWidth / 100 + 'px';
                this.satPicker.style.top = clamp(100 - this.hsb.b, 0, 100) * this.pancel.offsetHeight / 100 + 'px';
                this.huePicker.style.left = clamp(this.hsb.h, 0, 360) / 360 * this.hueBar.offsetWidth + 'px';
                this.alphaPicker.style.left = clamp(this.rgba.a, 0, 1) * this.alphaBar.offsetWidth + 'px';
                const value = formatColor(this.rgba);
                this.preview.style.background = value;
                this.alphaBar.style.setProperty('--ks-alpha-color', 'rgb(' + Math.round(this.rgba.r) + ',' + Math.round(this.rgba.g) + ',' + Math.round(this.rgba.b) + ')');

                const hexInput = this.panel.querySelector('[data-color-input="hex"]');
                if (document.activeElement !== hexInput) {
                    hexInput.value = value.slice(0, 7).replace('#', '');
                }
                ['r','g','b','a'].forEach(key => {
                    const input = this.panel.querySelector('[data-color-input="' + key + '"]');
                    if (document.activeElement !== input) {
                        input.value = key === 'a' ? roundAlpha(this.rgba.a) : Math.round(this.rgba[key]);
                        input.classList.remove('ks-color-input-invalid');
                    }
                });
                this.ele.attr('value', value);
                this.ele[0].style.setProperty('--ks-color-value', value);
            },

            //渲染最近使用的颜色历史列表
            renderHistory(){
                const list = this.panel && this.panel.querySelector('.ks-color-history-list');
                if (!list) {
                    return;
                }
                if (!memoryHistory.length) {
                    list.innerHTML = '<span class="ks-color-history-empty">暂无历史颜色</span>';
                    return;
                }
                list.innerHTML = memoryHistory.map(color => {
                    const rgba = parseColor(color);
                    return '<button type="button" class="ks-color-history-item" data-color="' + color.replace(/"/g, '&quot;') + '" title="' + color + '" style="--history-color:' + formatColor(rgba) + '" aria-label="使用颜色 ' + color + '"></button>';
                }).join('');
            }
        };
        Picker.init();
    }

    /**
     * 综合定时器
     * 综合setTimeout|setInterval特性，为你的代码减少不必要的变量定义和代码逻辑
     * -----------------------
     * 如果回调函数返回 false 则定时器会立即自销毁
     * -----------------------
     * @param func 需要执行的回调函数 回调参数=开始运行到每次回调之间的毫秒数
     * @param time 每次运行的间隔时间 (毫秒)
     * @param num  运行多少次后销毁 0=始终运行
     * @param immed 是否立即执行一次回调函数 true|false
     * @author cr180
     */
    $.timer = function (func, time=1000, num=0, immed=false) {
        if($.isFunction(func)){
            let startTime = new Date().getTime();
            let runNum = 0;
            let S = window.setInterval(function () {
                runNum ++;
                if(func(new Date().getTime() - startTime) === false || (num > 0 && runNum === num)){
                    S && clearInterval(S)
                }
            }, time);
            if(immed === true){
                func(0);
            }
            return S;
        }
    }

    /**
     * 短信验证码获取按钮逻辑绑定
     * @param sendBtn 点击获取验证码的对象 该dom会被绑定click事件
     * @param mobileInput 读取手机号的输入框对象 会从该dom读取val
     * @param type 发送短信的类型 POST: type=传入值
     * @param api 发送短信的接口地址 最终会POST：type={type}, mobile:{mobileInput的值}
     * @param callBack 回调函数，将api地址的结果直接回调给该函数
     */
    $.btnBindSMSCode = function(sendBtn, mobileInput, type, api, callBack){
        let smsTimesOut = 0;

        sendBtn = $(sendBtn);
        let sendBtnDefTxt = sendBtn.text();

        sendBtn.click(function () {
            let mobile = $(mobileInput).val();
            if(!$.checkMobile(mobile)){
                return $.toast('请填写正确的手机号');
            }
            if(smsTimesOut > 0){
                return $.toast('请('+smsTimesOut+'秒)后再获取');
            }
            sendBtn.text('请稍后').disabled(true);
            $.API(api, {
                mobile: mobile,
                type:type
            }, (res) => {
                if(res && res.sendTime){
                    smsTimesOut = res.sendTime;
                    sendBtn.text('('+smsTimesOut+')').disabled(true);
                    //开始倒计时
                    $.timer(function(){
                        if(smsTimesOut <= 1){
                            smsTimesOut = 0;
                            sendBtn.text(sendBtnDefTxt).disabled(false);
                            return false; //让定时器结束运行
                        }else{
                            smsTimesOut --;
                            sendBtn.text('('+smsTimesOut+')').disabled(true);
                        }
                    }, 1000, 0, true);
                }else{
                    sendBtn.text(sendBtnDefTxt).disabled(false);
                }
                callBack && callBack(res);
            }, function () {
                sendBtn.text(sendBtnDefTxt).disabled(false);
            });
        });
    }
    /**
     * 简单校验手机号
     * @param val
     * @param isCN
     * @returns {boolean}
     */
    $.checkMobile = function (val, isCN = true) {
        if (!val) {
            return false;
        }
        return isCN ? /^1[3-9]\d{9}$/.test(val) : /^\d{6,15}$/.test(val);
    }

    //把输入框包装为统一输入组，并处理图标、标签和单位
    function ks_input_group(ele){
        ele = $(ele);
        const attr = ele.attr();
        const dom = $(ele).wrap($.tag('ks-input-group',{class:attr.class, size:attr.size}));
        if(attr.icon){
            ele.before('<i>'+attr.icon+'</i>');
        }
        if(attr.label){
            ele.before('<i>'+attr.label+'</i>');
        }
        if(attr.unit){
            ele.after('<i>'+attr.unit+'</i>');
        }
        ele.attr({class:'', icon:''});
        return dom;
    }

    (function () {
        //保存首次渲染前的静态标签，动态 label 属性移除后可恢复原文
        const formItemState = new WeakMap();
        const cardInitialClass = new WeakMap();
        const getLabelWidth = function (form) {
            const value = form.length ? form.attr('label-width') : '';
            return value ? ($.isNumber(value) ? value + 'px' : value) : '';
        };

        //幂等规范化表单项；required 由 CSS 根据 ks-form-item 的属性统一展示
        const normalizeFormItem = function (itemEle, labelWidth) {
            const ele = $(itemEle);
            const attrs = ele.attr();
            let label = ele.children('ks-form-label').first();
            let content = ele.children('ks-form-content');
            if(!content.length){
                const labelDom = label[0] || null;
                labelDom && labelDom.remove();
                ele.wrapInner('<ks-form-content></ks-form-content>');
                labelDom && ele[0].insertBefore(labelDom, ele[0].firstChild);
                content = ele.children('ks-form-content');
            }

            let state = formItemState.get(ele[0]);
            if(!state){
                state = {
                    label : label[0] || null,
                    text : label.length ? label.text() : '',
                    fromAttr : false
                };
                formItemState.set(ele[0], state);
            }

            const hasLabelAttr = attrs.label !== undefined;
            if(hasLabelAttr){
                if(!label.length){
                    label = $('<ks-form-label data-ksa-generated></ks-form-label>');
                    ele.prepend(label);
                }
                if(label.text() !== attrs.label){
                    label.text(attrs.label);
                }
            }else if(state.fromAttr){
                if(state.label){
                    if(label[0] !== state.label){
                        label.remove();
                        label = $(state.label);
                        ele.prepend(label);
                    }
                    if(label.text() !== state.text){
                        label.text(state.text);
                    }
                }else{
                    label.remove();
                    label = $();
                }
            }
            state.fromAttr = hasLabelAttr;

            let extra = content.children('ks-form-extra');
            if(attrs.extra){
                if(!extra.length){
                    extra = $('<ks-form-extra></ks-form-extra>');
                    content.append(extra);
                }
                if(extra.text() !== attrs.extra){
                    extra.text(attrs.extra);
                }
            }else if(extra.length){
                extra.remove();
            }

            if(labelWidth && label.length){
                label.width(labelWidth);
                content.width('calc(100% - ' + labelWidth + ')');
            }else{
                label.length && label[0].style.removeProperty('width');
                content[0].style.removeProperty('width');
            }
        };

        //渲染单个表单项，并响应标签、必填和附加说明属性变化
        $.render('ks-form-item', function (ele) {
            normalizeFormItem(ele, getLabelWidth(ele.closest('ks-form')));
        }, 'attr.label attr.extra');

        //初始化表单内的所有表单项，并在结构或标签宽度变化时同步
        $.render('ks-form', function (dom, isAttrUp) {
            if(!isAttrUp){
                return;
            }
            const $dom = $(dom);
            const labelWidth = getLabelWidth($dom);
            $dom.find('ks-form-item').each(function (index, item) {
                normalizeFormItem(item, labelWidth);
            });
        }, 'attr.label-width');

        //把原生 select 初始化为模拟下拉选择，并同步值、禁用和选项变化
        $.render('select[type="ks-select"], input[ks-type="select"]', function (ele, isAttrUp, update) {
            let t = $(ele), at = t.attr();
            if (t[0].tagName != 'SELECT') {
                return;
            }
            if(!isAttrUp){
                t.removeClass('ks-select').attr({'type': '', 'ks-render-type':'select'});
                //是否存在默认值
                if(!$.isset(at.value) && at['data-value']){
                    at.value = at['data-value'];
                }
                //如果在标签属性data-value给定选中值 则处理到内部
                $.isset(at.value) && t.val(at.value);

            }

            //如果控件为展开类型 元素存在open属性
            if ($.isset(at.open)) {
                if(isAttrUp) {
                    t.next().disabled(t.disabled());
                }else{
                    const json = select_html_json(t[0]);
                    let selectList = $('<div class="ks-select-list">' + select_json_html(json, json.value, json.multiple) + '</div>');
                    selectList.children().listSelect(function (value) {
                        $(t).val(Object.keys(arguments[2])).trigger('change');
                    });
                    t.after(selectList).hide();
                    selectList.prepend(t);
                    t.next().disabled(t.disabled());
                    //绑定一个内部事件 让select表单值改变后通知父级
                    t.change('val', function () {

                        let val = $(this).val();
                        selectList.find('ks-list-item').selected(false);
                        val = !$.isArray(val) ? [val] : val;
                        $.loop(val, function (v) {
                            selectList.find('ks-list-item[value="' + v + '"]').selected(true);
                        });
                    });
                }

            } else {
                //获取select已选中文本
                function _selectText() {
                    let text = '';
                    t.find('option:selected').each(function (_, e) {
                        text += e.text ? '<span>' + e.text + '</span>' : '';
                    });
                    return text ? text : (t.attr('deftext') || '请选择');
                }

                if(isAttrUp){
                    t.parent().children('.ks-select-title').html(_selectText());
                    t.parent().disabled(t.disabled());
                    t.parent().hasClass('ks-select') && t.parent().attr('size', t.attr('size'));
                }else{
                    let tagAttr = {class:'ks-select', style : at.style, size : at.size};
                    if(t.disabled()){
                        tagAttr.disabled = true;
                    }
                    t.wrap($.tag('span',tagAttr));
                    t.after('<span class="ks-select-title">' + _selectText() + '</span>');
                    t.next().click(function () {
                        if (t.disabled()) {
                            return;
                        }
                        const optionJson = select_html_json(t[0]);
                        $(this).showSelect(optionJson, function (val, txt, valdt) {
                            t.val(Object.keys(valdt)).attr('value', val);
                            //t.next('.ks-select-title').html(_selectText());
                            //t.trigger('change'); //手动触发change事件
                        });
                    });
                    //绑定一个内部事件 让select表单值改变后通知父级
                    t.DOMchange('val', function () {
                        t.next('.ks-select-title').html(_selectText());
                        t.trigger('change'); //手动触发change事件
                    });
                    t.change(function () {
                        t.next('.ks-select-title').html(_selectText());
                    });
                }
            }


        },'attr.value attr.data-value attr.disabled, html');

        //美化单选框，并把原生选中状态同步到 DOM change 事件
        $.render('input[type="ks-radio"], input[ks-type="radio"]', function (ele) {
            const t = $(ele), at = t.attr();
            const txt = at.text ? '<em>' + at.text + '</em>' : '';
            t.attr({'type': 'radio'});
            t.wrap($.tag('label',{type : 'radio', class : 'ks-radio', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));
            t.after('<i>' + txt + '</i>');
            t.change(function () {
                $(this).trigger('KSADOMchange', ['attr.checked', this.checked]);
            });
        });

        //渲染范围滑块的进度、提示和刻度，并响应值及范围属性更新
        $.render('input[type="ks-range"], input[ks-type="range"], input[data-ksa-range-bound="1"]', function (ele) {
            if(ele.dataset.ksaRangeBound === '1'){
                ele.__ksaRangeSync && ele.__ksaRangeSync();
                ele.closest('.ks-range')?.classList.toggle('ks-range-disabled', ele.disabled);
                return;
            }
            ele.dataset.ksaRangeBound = '1';
            const t = $(ele);
            const at = t.attr();
            t.attr({'type': 'range'});
            t.wrap($.tag('label', {
                class : 'ks-range',
                icon : at.icon,
                style : at.style,
                color : at.color,
                size : at.size,
                orient : at.orient || (at.vertical !== undefined ? 'vertical' : null),
                title : null
            }));

            const wrap = ele.parentElement;
            const vertical = (at.orient || '').toLowerCase() === 'vertical' || at.vertical !== undefined;
            wrap.classList.toggle('ks-range-vertical', vertical);
            wrap.classList.toggle('ks-range-disabled', ele.disabled);
            if(at.color){
                wrap.setAttribute('color', at.color);
            }
            if(at.size){
                wrap.setAttribute('size', at.size);
            }

            const track = document.createElement('span');
            track.className = 'ks-range-track';
            const fill = document.createElement('span');
            fill.className = 'ks-range-fill';
            const thumb = document.createElement('span');
            thumb.className = 'ks-range-thumb';
            const bubble = document.createElement('span');
            bubble.className = 'ks-range-value';
            bubble.setAttribute('aria-hidden', 'true');
            track.appendChild(fill);
            track.appendChild(thumb);
            track.appendChild(bubble);
            wrap.appendChild(track);
            wrap.classList.add('ks-range-enhanced');

            // 原生 input 仅作为值载体与无障碍入口；title 由滑块值气泡统一展示，避免双重提示
            ele.setAttribute('aria-label', at.title || at.label || '范围选择');
            ele.removeAttribute('title');
            ele.tabIndex = 0;

            //读取范围输入框的最小值、最大值和有效步进
            const min = () => Number(ele.min === '' ? 0 : ele.min);
            const max = () => Number(ele.max === '' ? 100 : ele.max);
            const step = () => Number(ele.step === '' || ele.step === 'any' ? 1 : ele.step);
            //按自定义格式化函数、标题模板或步进精度生成气泡文字
            const formatValue = value => {
                if(window.KSAUI && typeof window.KSAUI.formatRangeValue === 'function'){
                    return window.KSAUI.formatRangeValue(value, ele);
                }
                if(typeof at.format === 'function'){
                    return at.format(value, ele);
                }
                if(at.format && typeof window[at.format] === 'function'){
                    return window[at.format](value, ele);
                }
                if(at['title-template']){
                    return at['title-template'].replace(/\{value\}/g, value);
                }
                const stepValue = step();
                const decimals = stepValue > 0 && stepValue < 1 ? Math.min(4, String(stepValue).split('.')[1]?.length || 0) : 0;
                return Number(value).toFixed(decimals);
            };

            let hideTimer = null;
            let dragging = false;

            //显示当前滑块的数值气泡并取消延迟隐藏
            const showBubble = () => {
                window.clearTimeout(hideTimer);
                wrap.classList.add('ks-range-value-visible');
            };
            //在失去焦点且结束拖动后延迟隐藏数值气泡
            const scheduleHide = delay => {
                window.clearTimeout(hideTimer);
                hideTimer = window.setTimeout(() => {
                    if(!dragging && document.activeElement !== ele){
                        wrap.classList.remove('ks-range-value-visible');
                    }
                }, delay == null ? 650 : delay);
            };

            //按当前值更新滑块百分比、填充、位置和气泡文本
            const render = () => {
                const low = min(), high = max();
                const value = Number(ele.value);
                const percent = high === low ? 0 : Math.max(0, Math.min(100, (value - low) / (high - low) * 100));
                wrap.style.setProperty('--ks-range-percent', percent + '%');
                wrap.setAttribute('data-value', value);
                bubble.textContent = formatValue(value);
                if(vertical){
                    fill.style.height = percent + '%';
                }else{
                    fill.style.width = percent + '%';
                }
            };

            //根据指针位置计算步进后的范围值并触发 input
            const setFromPointer = event => {
                if(ele.disabled){
                    return;
                }
                const rect = track.getBoundingClientRect();
                const low = min(), high = max();
                let ratio;
                if(vertical){
                    ratio = (rect.bottom - event.clientY) / rect.height;
                }else{
                    ratio = (event.clientX - rect.left) / rect.width;
                }
                ratio = Math.max(0, Math.min(1, ratio));
                let value = low + ratio * (high - low);
                const stepValue = step();
                if(stepValue > 0){
                    value = Math.round((value - low) / stepValue) * stepValue + low;
                    value = Number(value.toFixed(6));
                }
                value = Math.max(low, Math.min(high, value));
                if(String(value) !== ele.value){
                    ele.value = value;
                    ele.dispatchEvent(new Event('input', {bubbles : true}));
                    render();
                }
            };

            ele.addEventListener('pointerdown', event => {
                if(ele.disabled){
                    return;
                }
                dragging = true;
                showBubble();
                setFromPointer(event);
            });

            // 事件绑定在轨道上，点击 thumb 或轨道均可定位；指针捕获保证拖出控件后继续跟手
            track.addEventListener('pointerdown', event => {
                if(ele.disabled){
                    return;
                }
                event.preventDefault();
                ele.focus({preventScroll : true});
                dragging = true;
                showBubble();
                track.setPointerCapture && track.setPointerCapture(event.pointerId);
                setFromPointer(event);
            });
            track.addEventListener('pointermove', event => {
                if(dragging){
                    event.preventDefault();
                    setFromPointer(event);
                }
            });
            //结束指针拖动，释放捕获并触发 change 和延迟隐藏
            const endDrag = event => {
                if(!dragging){
                    return;
                }
                dragging = false;
                if(track.hasPointerCapture && track.hasPointerCapture(event.pointerId)){
                    track.releasePointerCapture(event.pointerId);
                }
                ele.dispatchEvent(new Event('change', {bubbles : true}));
                scheduleHide(500);
            };
            track.addEventListener('pointerup', endDrag);
            track.addEventListener('pointercancel', endDrag);

            // 覆盖原生 input 的键盘操作，确保 step/min/max 与气泡一致
            ele.addEventListener('keydown', event => {
                if(ele.disabled){
                    return;
                }
                const low = min(), high = max(), stepValue = step();
                let value = Number(ele.value);
                let handled = true;
                if(event.key === 'ArrowRight' || event.key === 'ArrowUp') value += stepValue;
                else if(event.key === 'ArrowLeft' || event.key === 'ArrowDown') value -= stepValue;
                else if(event.key === 'PageUp') value += stepValue * 10;
                else if(event.key === 'PageDown') value -= stepValue * 10;
                else if(event.key === 'Home') value = low;
                else if(event.key === 'End') value = high;
                else handled = false;
                if(handled){
                    event.preventDefault();
                    ele.value = Math.max(low, Math.min(high, Number(value.toFixed(6))));
                    ele.dispatchEvent(new Event('input', {bubbles : true}));
                    ele.dispatchEvent(new Event('change', {bubbles : true}));
                    showBubble();
                    scheduleHide(900);
                    render();
                }
            });

            ele.addEventListener('input', render);
            ele.addEventListener('change', render);
            t.DOMchange('val', render);
            ele.addEventListener('focus', showBubble);
            ele.addEventListener('blur', () => scheduleHide(120));
            wrap.addEventListener('mouseenter', showBubble);
            wrap.addEventListener('mouseleave', () => !dragging && scheduleHide(120));

            // 供外部 attr.value / disabled 更新时同步自定义视图
            ele.__ksaRangeSync = render;
            requestAnimationFrame(render);
            render();
        }, 'attr.value attr.min attr.max attr.step attr.disabled');

        //美化复选框，并同步选中状态与 change 事件
        $.render('input[type="ks-checkbox"], input[ks-type="checkbox"]', function (ele) {
            const t = $(ele), at = t.attr();
            const txt = at.text ? '<em>' + at.text + '</em>' : '';
            t.attr({'type': 'checkbox'});
            t.wrap($.tag('label',{type : 'checkbox', class : 'ks-checkbox', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));
            t.after('<i>' + txt + '</i>');
            //最大选择数量支持
            const area = t.parent().parent();
            if (area.length && area.attr('max')) {
                const max = parseInt(area.attr('max')) || 0;
                //最大选择数量限制
                if (max > 0) {
                    t.change(function () {
                        //域下相同类型的元素
                        const uN = 'input[type="checkbox"][name="' + t.attr('name') + '"]';
                        if (area.find(uN + ':checked').length == max && t.checked()) {
                            area.find(uN + ':not(:checked)').disabled(true);
                        } else {
                            area.find(uN + ':not(:checked)').disabled(false);
                        }
                    });
                }
            }
            //监听选中状态 并触发change事件
            t.DOMchange('attr.checked',function () {
                $(this).trigger('change');
            });
        });

        //渲染全选复选框，并联动同组复选框的选中状态
        $.render('input[type="ks-checkbox-all"], input[ks-type="checkbox-all"]', function (ele) {
            const t = $(ele), at = t.attr();
            const txt = at.text ? '<em>' + at.text + '</em>' : '';
            t.attr({'type': 'checkbox', 'ischeckall': 1});
            t.wrap($.tag('label',{type : 'checkbox', class : 'ks-checkbox', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));
            t.after('<i>' + txt + '</i>');


            const name = t.attr('name');
            const selector = $(t.attr('selector') || t.parents('form')[0] || t.parent().parent());
            const tParent = t.parent();
            let inputs = 'input[type="checkbox"]:not([ischeckall]):not([disabled])';
            if(name){
                inputs = 'input[type="checkbox"][name="' + name + '"]:not([ischeckall]):not([disabled])';
            }
            const indeterName = 'indeter';
            //全选事件绑定
            t.change(function () {
                //域下相同类型的元素
                selector.find(inputs).checked(this.checked);
            }).DOMchange('attr.checked',function () {
                selector.find(inputs).checked(this.checked);
            });
            t.on('changeALL', function(){
                let st = false;
                const selectedNum = selector.find(inputs + ':checked').length;
                if (selectedNum >= selector.find(inputs).length) {
                    st = true;
                    tParent.removeAttr(indeterName);
                } else if (selectedNum > 0) {
                    st = false;
                    tParent.attr(indeterName, true);
                } else if (!selectedNum) {
                    st = false;
                    tParent.removeAttr(indeterName);
                }
                t[0].checked = st;
            });

            //域下 所有的input绑定关联事件
            selector.on('change', inputs, function () {
                t.trigger('changeALL');
            })

        });

        //把复选框渲染为开关，并维护隐藏域中的 0/1 值
        $.render('input[type="ks-switch"], input[ks-type="switch"]', function (ele) {
            const t = $(ele), at = t.attr();
            const val = t.checked() ? 1 : 0;
            let txt = at.text || '';
            const name = at.name ? ' name="' + at.name + '"' : '';

            if (txt) {
                txt = txt.split('|');
                txt = $.isset(txt[1]) ? '<em>' + txt[1] + '</em><em>' + txt[0] + '</em>' : '<em>' + txt[0] + '</em>';
            }
            t.attr('type', 'checkbox').removeAttr('name');

            t.wrap($.tag('label',{type : 'switch', class : 'ks-switch', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));

            t.after('<i>' + txt + '</i><input type="hidden" ' + name + ' value="' + val + '">');

            //事件绑定
            t.change(function () {
                const cked = this.checked;
                $(this).trigger('KSADOMchange', ['attr.checked', cked]).nextAll('input[type=hidden]').val(cked ? 1 : 0)
            });
        });

        //数字输入框：处理步进按钮、最小/最大值和小数位
        $.render('input[type="ks-number"], input[ks-type="number"], input[data-ksa-number-bound="1"]', function (ele, isMonitor) {
            ele = $(ele);
            if (ele[0].dataset.ksaNumberBound === '1') {
                ele[0].__ksaNumberSync && ele[0].__ksaNumberSync();
                return;
            }
            ele[0].dataset.ksaNumberBound = '1';
            const at = ele.attr();
            ele.attr('type', 'number').addClass('ks-input');
            ele.wrap($.tag('span',{type : 'number', class : 'ks-input ks-input-arrow', size:at.size, 'icon': at.icon, 'style':at.style}));

            ele.after('<span data-digit="down" icon="subtract"></span><span data-digit="up" icon="add"></span>');

            const attrs = ele.attr();
            ele.val() == '' && !attrs.placeholder && ele.val(attrs.min || 0);
            const ef = ele.parent();
            !ef.hasClass('ks-input-arrow') && ef.addClass('ks-input-arrow');
            //计算 并写input x[0=+ 1=-]；min/max/step 在属性更新后即时读取
            function r(x) {
                const currentAttrs = ele.attr();
                const min = $.floatval(currentAttrs.min) || 0;
                const max = parseFloat(currentAttrs.max);
                const hasMax = !isNaN(max);
                const step = $.floatval(currentAttrs.step) || 0;
                const n = step && step.toString().indexOf('.') != -1 ? step.toString().split('.')[1].length : 0;
                let v =  ele.val();
                //仅保留 08 这类整数的前导零；0.2 等小数不能再补成 00.3
                const isZ = /^0\d+$/.test(v);
                v = $.floatval(v) || 0;
                if (x == 'up') {
                    if (step) {
                        v = v + step;
                    } else {
                        v++;
                    }
                } else {
                    if (step) {
                        v = v - step;
                    } else {
                        v--;
                    }
                }
                v = n > 0 ? v.toFixed(n) : v; //去踏马的精度问题 再骂一次加深印象
                v = v < min ? min : v; //最小值限制
                v = hasMax && v > max ? max : v; //最大值限制（包括 max=0）
                v = v <=9 && isZ ? '0'+v : v;
                ele.val(v).trigger('input').trigger('change');
            }

            ef.find('*[data-digit]').each(function () {
                const btn = this, $btn = $(btn);
                let delayTimer, repeatTimer;
                const stop = function () {
                    clearTimeout(delayTimer);
                    clearInterval(repeatTimer);
                    $(document).off('mouseup.ksNumberHold touchend.ksNumberHold touchcancel.ksNumberHold', stop);
                };
                $btn.on($.isMobile ? 'touchstart' : 'mousedown', function (e) {
                    const i = $btn.data('digit');
                    stop();
                    r(i);
                    delayTimer = setTimeout(function () {
                        repeatTimer = setInterval(function () { r(i); }, 60);
                    }, 250);
                    $(document).on($.isMobile ? 'touchend.ksNumberHold touchcancel.ksNumberHold' : 'mouseup.ksNumberHold', stop);
                    e.preventDefault();
                });
            });
            ele[0].__ksaNumberSync = function () {
                ef[0].classList.toggle('ks-number-disabled', !!ele[0].disabled);
            };
            ele[0].__ksaNumberSync();
        }, 'attr.value attr.min attr.max attr.step attr.disabled');

        //渲染日期输入框的图标、包装结构和日期选择入口
        $.render('input[type="ks-date"], input[ks-type="date"]' , function (ele) {
            const t = $(ele), at = t.attr();
            t.attr('type', 'text');
            t.wrap($.tag('span',{type : 'date', class : 'ks-input ks-date', size:at.size, 'icon': at.icon, 'style':at.style}));
            if (!at.icon && !at.iconleft && !at.iconright) {
                at.iconright = 'calendar';
            }
            (at.icon || at.iconleft) && t.before('<left icon="' + (at.icon || at.iconleft) + '"></left>');
            at.iconright && t.before('<right icon="' + at.iconright + '"></right>');
            $.isMobile && t.after('<i class="ks-input-cover"></i>');
            //增加事件
            t.parent().click(function () {
                $.showDate(t);
            });
        });

        //渲染文本、电话类输入框的标签、图标、单位及扩展功能
        $.render('input[type="ks-text"], input[type="ks-tel"], input[ks-type="text"], input[ks-type="tel"]', function (ele) {
            const t = $(ele), at = t.attr();
            if (at.type) t.attr('type', at.type.replace('ks-', ''));
            if(at.label || at.unit){
                ks_input_group(t);
            }
            t.wrap($.tag('label',{type : 'text', class : 'ks-input', size:at.size, 'icon': at.icon, 'style':at.style}));
            (at.icon || at.iconleft) && t.before('<left icon="' + (at.icon || at.iconleft) + '"></left>');
            at.iconright && t.before('<right icon="' + at.iconright + '"></right>');
            if($.isset(at.clear)) {
                const clearbtn = $('<right class="ks-input-clear" icon="close-circle-fill" style="z-index:99"></right>');
                t.before(clearbtn);
                clearbtn.click(function () {
                    t.val('').focus();
                    t.trigger('input').trigger('change');
                    clearbtn.active(false);
                });
                t.keyup(function () {
                    if (t.val().length > 0) {
                        clearbtn.active(true);
                    } else {
                        clearbtn.active(false);
                    }
                });
                t.parent().hover(function () {
                    $(this).find('input[type=text]').val().length > 0 && clearbtn.active(true);
                }, function () {
                    window.setTimeout(function () {
                        clearbtn.active(false);
                    }, 10)
                });
            }
            //下拉联想输入框
            if(at.api){
                let intxtS;
                let intxtLayerID;
                t.blur(function(){
                    intxtLayerID && $.layerHide(intxtLayerID);
                    intxtS && window.clearTimeout(intxtS);
                }).on('input focus', function () {
                    const inputVal = $(this).val();
                    intxtLayerID && $.layerHide(intxtLayerID);
                    intxtS && window.clearTimeout(intxtS);
                    if(inputVal.length >0){
                        intxtS = window.setTimeout(function(){
                            $.layer({
                                pos : t,
                                cover : 0,
                                content : '请稍后...',
                                closeBtn : 0,
                                bodyOver : false, //body不需要裁切
                                //联想层插入后记录 ID、请求匹配数据并渲染可选项
                                init : function (layer) {
                                    intxtLayerID = layer.layerID;
                                    $.API(at.api, {keyword:inputVal}, function(res){
                                        let h = '<div class="ks-input-smart">';
                                        $.loop(res.list, function(val){
                                            h += '<p value="'+val.value+'">'+val.title+'</p>';
                                        });
                                        h += '</div>';
                                        h = $(h);
                                        h.find('p').click(function(){
                                            t.val($(this).attr('value'));
                                            $.layerHide(intxtLayerID);
                                        });
                                        layer.find('.ks-layer-content').html(h);
                                    });
                                }
                            });
                        },300);
                    }
                });
            }
        });

        //为密码输入框添加可见性切换按钮
        $.render('input[type="ks-password"], input[ks-type="password"]', function (ele) {
            const t = $(ele), at = t.attr();
            t.attr('type', 'password');
            t.wrap($.tag('span',{type : 'password', class : 'ks-input ks-password', size:at.size, 'style':at.style})).removeAttr('icon');

            t.before('<right icon="eye-off" active></right>');
            t.prevAll('right[active]').click(function () {
                const ths = $(this);
                const input = ths.nextAll('input');
                if (input.attr('type') == 'text') {
                    input.attr('type', 'password');
                    ths.addClass('ri-eye-off').removeClass('ri-eye-fill');
                } else {
                    input.attr('type', 'text');
                    ths.addClass('ri-eye-fill').removeClass('ri-eye-off');
                }
            });
        });

        //初始化颜色输入框并绑定取色面板；同选择器只保留这一条规则
        $.render('input[type="ks-color"], input[ks-type="color"], input[data-ksa-color-bound="1"]', function (ele, isMonitor, monitorType) {
            const t = $(ele), at = t.attr();
            if (isMonitor) {
                if (monitorType === 'attr.value') {
                    const color = t.attr('value') || t.val();
                    if (t.val() !== color) t.val(color);
                    if (t.parent().attr('value') !== color) t.parent().attr('value', color);
                    t.parent().find('> span').first().css('background', color);
                }
                return;
            }
            if (t[0].dataset.ksaColorBound === '1') return;
            t[0].dataset.ksaColorBound = '1';
            if(!isMonitor){
                t.attr('type', 'text');
                if(at.label){
                    ks_input_group(t);
                }
                t.wrap($.tag('span',{type : 'text', class : 'ks-input ks-input-color', 'style':at.style, size:at.size, value:''}));

                t.before('<span role="button" tabindex="0" aria-label="选择颜色"></span>');
                let parent = t.parent();
                let color = t.val();
                if(color){
                    parent.find('span').css('background', color);
                    parent.attr('value', color);
                }
                $.colorPicker(parent, function (color) {
                    t.val(color).attr('value', color);
                    t.trigger('change');
                });
                parent.children('span').first().on('keydown', function (event) {
                    if(event.key === 'Enter' || event.key === ' '){
                        event.preventDefault();
                        parent.click();
                    }
                });

                t.change(function(){
                    let color = t.val();

                    parent.find('span').css('background', color);
                    parent.attr('value', color);
                });
            }

        }, 'attr.value');

        //渲染多行文本框，并按需处理自动增高、字数和图标
        $.render('textarea[type="ks-textarea"], textarea[ks-type="textarea"]', function (ele) {
            const t = $(ele), at = t.attr();
            t.removeAttr('type');
            t.wrap($.tag('span', {class: 'ks-input', size: at.size}));
            t.wrap('<label class="ks-pos"></label>');

            const maxlength = parseInt(t.attr('maxlength'));
            if (maxlength) {
                t.after('<span class="ks-pos-4"> <i>' + t.val().length + '</i>/' + maxlength + '</span>');
                t.keyup(function () {
                    const n = t.val().length;
                    if (n > maxlength) {
                        t.val(t.val().substr(0, maxlength));
                    }
                    t.next('.ks-pos-4').children('i').text(t.val().length);
                });
            }
            //高度自适应
            if($.isset(at.auto)){
                t.height(t[0].scrollHeight);
                t.input(function(){
                    t.height(0);
                    t.height(t[0].scrollHeight);
                });
            }
        });

        //把地区输入框初始化为省市区选择组件，并同步禁用状态
        $.render('input[type="ks-area"], input[ks-type="area"]' , function (t) {

            const Fd = ['province', 'city', 'area', 'town'];
            t = $(t);
            const name = t.attr('name');
            t.attr({
                'type' : 'hidden',
                'name' : ''
            }).wrap($.tag('ks-area', {
                disabled : t.disabled() ? true : null,
                size : t.attr('size')
            }));

            const attrs = t.attr();
            let maxlevel = attrs.maxlevel == null ? 0 : Number(attrs.maxlevel);
            let h = '';

            $.loop(Fd, function (val, k) {
                let v = attrs[val];
                const tname = name ? name + '[' + val + ']' : val;
                if (v) {
                    v = v.split(':');
                    h += '<span level="' + k + '">' +
                         '<input type="hidden" name="' + tname + '[id]" value="' + v[0] + '">' +
                         '<input type="hidden" name="' + tname + '[name]" value="' + v[1] + '">' +
                         v[1] +
                         '</span>';
                }
                if (attrs.maxlevel == null && $.isset(v)) {
                    maxlevel++;
                }
            });
            if (!maxlevel) maxlevel = 4;
            t.after(h);
            t.parent().click(function () {
                const obj = $(this);
                const input = obj.children('input[type="hidden"]');
                const attrs = input.attr();
                //禁用后不做任何操作
                if (attrs.disabled || obj.disabled()) {
                    return;
                }
                const defDt = {};

                $.loop(Fd, function (val, k) {
                    let v = attrs[val];
                    if (v) {
                        v = v.split(':');
                        defDt[k] = {id : v[0], name : v[1], level : k, field : val};
                    }
                });
                obj.area(attrs.title, defDt, function (dt) {
                    if (!dt.isEnd) {
                        return;
                    }
                    obj.removeAttr('province city area town');

                    const valueAttr = {};
                    obj.children('span[level]').remove();
                    $.loop(dt.data, function (val) {
                        const tname = name ? name + '[' + val.field + ']' : val.field;
                        valueAttr[val.field] = val.id + ':' + val.name;
                        const levelSpan = $('<span level="' + val.level + '"></span>');
                        levelSpan.html(val.name + '<input type="hidden" name="' + tname + '[id]" value="' + val.id + '"><input type="hidden" name="' + tname + '[name]" value="' + val.name + '">');
                        obj.append(levelSpan);
                    });
                    input.attr(valueAttr);
                }, maxlevel, attrs.api);
            });

            //监听属性禁用变化事件
            t.DOMchange('attr.disabled', function () {
                t.parent().disabled($(this).disabled());
            });

        });

        //渲染图片选择、预览、压缩上传及已上传图片列表
        $.render('input[type="ks-pic"], input[ks-type="pic"]', function(t){
            t = $(t);
            const attrs = t.attr();
            t.attr({type:'file', 'name':'',  accept:'image/*', value:''});
            //多图片上传模式 name最后存在[]
            const isMultiple = /^.+\[\]$/g.test(attrs.name);
            const multipleMax = isMultiple ? parseInt(attrs.maxlength || 0) : 0;
            t.wrap('<ks-pic style="--progress:0%;"></ks-pic>').wrap('<label icon="image-add"></label>');
            let parentTag = t.parents('ks-pic');


            const picObj = t.parent().parent();
            if(attrs.value){
                try {
                    //多图模式
                    if(isMultiple){
                        //解析value值 必须传入(必须单引号) {'id'123, src:'图片地址'}
                        attrs.value = JSON.parse(attrs.value.replace(/'/g,'"'));
                        let addI = 0;
                        $.loop(attrs.value, function(val){
                            if(val.id){
                                t.parent().parent().before('<ks-pic><ks-pic-thumb>'+
                                                           '<img src="'+val.src+'">'+
                                                           '<span icon="delete-bin-2-fill" delapi="'+(attrs.delapi ? attrs.delapi : '')+'" data-id="'+val.id+'"></span>'+
                                                           '<input type="hidden" name="'+attrs.name+'" value="'+val.id+'">'+
                                                           '</ks-pic-thumb></ks-pic>');
                                addI ++;
                            }
                            if(multipleMax >0 && addI >= multipleMax){
                                picObj.hide();
                            }
                        });
                        //单图模式
                    }else{
                        t.parent().before('<ks-pic-thumb><img src="'+attrs.value+'"></ks-pic-thumb>');
                    }
                }catch (e) {
                }

            }

            //把上传返回的图片列表插入预览区并维护多图数量限制
            function _inset(picList){
                let h = '';
                if(isMultiple){

                    $.loop(picList,function(value){
                        h += '<ks-pic><ks-pic-thumb>'+
                             '<img src="'+value.src+'">'+
                             '<input type="hidden" name="'+attrs.name+'" value="tmp:'+value.aid+'">'+
                             '<span icon="delete-bin-2-fill" delapi="'+attrs.api+'Del?aid='+value.aid+'" data-id="'+value.aid+'"></span>'+
                             '</ks-pic-thumb></ks-pic>';
                    });
                    picObj.before(h);
                    if(multipleMax >0 && picObj.prevAll('ks-pic').length == multipleMax){
                        picObj.hide();
                    }
                }else{
                    $.loop(picList,function(value){
                        h += '<ks-pic-thumb>'+
                             '<img src="'+value.src+'">'+
                             '<input type="hidden" name="'+attrs.name+'" value="'+value.aid+'">'+
                             '</ks-pic-thumb>';
                    });
                    const label = t.parent();
                    label.prev().remove();
                    label.before(h);
                }
                t.val('');
            }

            t.change(function(){
                //生成预览图
                const selectedFile = this.files[0];
                if (selectedFile) {
                    const reader = new FileReader();
                    reader.onload = function(event) {
                        const imageUrl = event.target.result;
                        if(!parentTag.find('span._preview').length){
                            parentTag.prepend('<span class="_preview"></span>');
                        }
                        parentTag.find('span._preview').html(`<img src="${imageUrl}">`);
                    };
                    reader.readAsDataURL(selectedFile);
                }
                if(attrs.api) {

                    //如果存在缩放属性时 则缩放后再上传
                    if (attrs.zoom || attrs.zoomwidth || attrs.zoomheight) {
                        parentTag.attr('uploading', true);
                        $.imgZoom(this, (attrs.zoomwidth || 1920), (attrs.zoomheight || 1080), function (blob) {
                            const done = function () {
                                parentTag.removeAttr('uploading');
                                parentTag.css('--progress', '0%');
                            };
                            $.upload('upload', blob, attrs.api, function (dt) {
                                done();
                                dt && $.isObject(dt) && dt.List && _inset(dt.List);
                            }, function(progress){
                                parentTag.css('--progress', progress+'%');
                            }, done);
                        });
                    } else {
                        parentTag.attr('uploading', true);
                        const done = function () {
                            parentTag.removeAttr('uploading');
                            parentTag.css('--progress', '0%');
                        };
                        $.upload('upload', t[0], attrs.api, function (dt) {
                            done();
                            t.val('');
                            dt && $.isObject(dt) && dt.List && _inset(dt.List);
                        }, function(progress){
                            parentTag.css('--progress', progress+'%');
                        }, done);
                    }
                }
            });

            t.DOMchange('val', function(val){
                !val && parentTag.find('span._preview').remove();
            });
        });

        //渲染单文件或多文件选择按钮，处理扩展名校验、上传和文件值
        $.render('input[type="ks-file"], input[type="ks-files"], input[ks-type="file"], input[ks-type="files"]', function(t, isMonitor){
            t = $(t);
            let attrs = t.attr();
            let isFiles = /files$/.test(attrs.type || attrs['ks-type'] || '');
            t.attr('type', 'file').css('display','none');
            isFiles && t.attr('multiple', true);
            let exts = '';
            let tit = attrs.text ? attrs.text : '选择文件';
            if(attrs.ext){
                exts = attrs.ext.replace(/\s+/g, ' ');
                exts = $.explode(' ', exts).map(function(v){
                    return '.'+v;
                });
                if(exts){
                    let attrExt = $.implode(', ', exts);
                    exts = '('+$.implode(' ', exts)+')';
                    t.attr('accept', attrExt);
                    tit += ' '+exts;
                }
            }
            let maxlen = attrs.maxlength ? parseInt(attrs.maxlength) : 40;
            if(!attrs.style){
                attrs.style = {};
            }
            //把上传返回的文件 ID 写入隐藏域并清空文件选择框
            function _inset(picList){

                let h = '';
                const label = t.parent();
                $.loop(picList,function(value){
                    h += '<input type="hidden" name="'+attrs.name+'" value="'+value.aid+'">';
                });
                label.find('._set_input').html(h);
                t[0].value = ''; //清空文件框的值
            }
            if(attrs.api){
                t.removeAttr('name');
            }
            attrs.style['--progress'] = '0';
            t.wrap($.tag('label',{class:'ks-file', size:attrs.size, style : attrs.style}));
            t.after('<span class="ks-input-title" icon="upload-cloud-2">'+tit+'</span><span class="_set_input"></span>');
            let parentTag = t.parents('.ks-file');
            t.change(function(){
                if (!this.files.length) {
                    t.val('');
                    return;
                }
                let name = this.files[0].name;
                if(name.length > maxlen){
                    name = '...'+name.substring(name.length - maxlen);
                }
                name += ' ('+$.byte2str(this.files[0].size)+')';
                if(this.files.length > 1){
                    name += ' 等'+this.files.length+'个';
                }
                t.next('.ks-input-title').text(name);

                if(attrs.api) {
                    parentTag.attr('uploading', true);
                    parentTag.attr('progress', '0');
                    const done = function () {
                        parentTag.removeAttr('uploading');
                        parentTag.removeAttr('progress');
                        parentTag.css('--progress', '0%');
                    };
                    $.upload('upload', t[0], attrs.api, function (dt) {
                        done();
                        dt && $.isObject(dt) && dt.List && _inset(dt.List);
                    }, function(progress){
                        parentTag.css('--progress', progress+'%');
                        parentTag.attr('progress', progress);
                    }, done);
                }
            });
            t.DOMchange('val', function(val){
                !val && t.next('span').text(tit);
            });
        });

        //上传文件删除按钮绑定事件
        $(document).on('click', 'ks-pic-thumb > span[delapi]', function(){
            const ths = $(this), delApi = ths.attr('delapi');
            $.Dialog('confirm','操作提示','确认要删除该文件吗？',function(){
                if(delApi){
                    $.API(delApi, '', function(res){
                        ths.parent().parent().nextAll('ks-pic').show();
                        res.success && ths.parent().parent().remove();
                    });
                }else{
                    ths.parent().parent().nextAll('ks-pic').show();
                    ths.parent().parent().remove();
                }
            })
        });

        //星星评分显示
        $.render('ks-star', function(ele){
            ele = $(ele);
            let attr = ele.attr(), value = parseInt(attr.value || 0);
            let h = '';
            $.loop(parseInt(attr.max || 5), function(i){
                h += '<i icon="star-fill" '+(value == i ? 'active' : '')+'></i>';
            });
            ele.html(h);

        }, 'attr.value');

        //轮播图
        $.render('.ks-slide', function (ele) {
            ele = $(ele);
            ele.slide(ele.attr());
        });

        //表格固定头部
        $.render('table.ks-table[fixed-height]', function (ele) {
            ele = $(ele);
            const fixedHeight = parseInt(ele.attr('fixed-height')) || 0;
            const thead = ele.children('thead');
            let allWidth = ele.width(true); //总宽度值
            const dom = $('<div class="ks-table-fixed-header ks-flex" vertical style="height: 100%;"><div class="ks-table-header"></div><div class="ks-table-body" style="overflow-y: scroll; flex: 1; height: 100%;"></div></div>');

            const rowCols = ele.find('tr').eq(0).children();
            const rowColsNum = rowCols.length - 1; //首行最后一个单元格索引；生成 col 和写入宽度均按原逻辑跳过它

            let colgroup = '<colgroup>';
            rowCols.each(function (index, el) {
                if (index === rowColsNum) {
                    return;
                }
                colgroup += '<col>';
            });
            colgroup += '</colgroup>';
            ele.after(dom);
            dom.find('.ks-table-header').html('<table class="'+ele.attr('class')+'">' + colgroup + '</table>').find('table').append(thead);
            dom.find('.ks-table-body').append(ele[0]).find('table').prepend(colgroup);

            const scrollWidth = dom.find('.ks-table-body').width(true) - dom.find('.ks-table-body > table').width(true); //滚动条宽度
            const scrollTd = document.createElement('td');
            scrollTd.style.width = scrollWidth + 'px';
            scrollTd.className = 'ks-td-scroll';
            dom.find('.ks-table-header > table > thead > tr').append(scrollTd);
            if(fixedHeight > 0){
                dom.find('.ks-table-body').css('max-height', fixedHeight);
            }
            {
                //按首行单元格宽度同步表格各列百分比宽度；先集中读取布局，再统一写 col，避免读写交替触发强制同步布局
                function _runFunc(){
                    const colObj = dom.find('colgroup > col');
                    allWidth = ele.width(true); //总宽度值，保持原百分比公式的分母
                    const measured = []; //{index,width} 保存首行单元格原始列序号与宽度，读取阶段不写任何列样式
                    ele.find('tr').eq(0).children().each(function (index, el) {
                        //先读取全部首行单元格（包括稍后跳过的末列），保证后续写入前完成布局读取
                        measured.push({ index : index, width : $(el).width(true) });
                    });
                    for (let i = 0; i < measured.length; i++) {
                        const item = measured[i];
                        if (item.index === rowColsNum) {
                            continue; //保持原跳过规则：最后一个单元格不参与 col 百分比写入
                        }
                        const w = item.width / allWidth * 100;
                        //dom 中表头在前，前半组 col 属于表头；按表体首行宽度同步表头，表体 colgroup 保持原样
                        colObj.eq(item.index).css('width', `${w}%`);
                    }
                    const headerTable = dom.find('.ks-table-header > table')[0];
                    if (headerTable) {
                        headerTable.style.width = ele[0].getBoundingClientRect().width + 'px';
                        headerTable.style.minWidth = ele[0].style.minWidth || '';
                    }
                }
                let resizeQueued = false; //是否已有一帧/一个延时任务等待执行，用于合并同一帧内的多次 resize
                //将窗口尺寸变化合并到下一帧；不支持 rAF 时用 setTimeout 按约一帧的间隔降级
                function _scheduleResize(){
                    if (resizeQueued) return;
                    resizeQueued = true;
                    const run = function () {
                        resizeQueued = false;
                        if (!$.isIndom(ele[0])) {
                            //表格已移除时不再读取布局，并解绑本实例的 resize 处理，避免遗留监听
                            $(window).off('resize', _scheduleResize);
                            return;
                        }
                        _runFunc();
                    };
                    if (window.requestAnimationFrame) {
                        window.requestAnimationFrame(run);
                    } else {
                        window.setTimeout(run, 16); //兼容不支持 requestAnimationFrame 的环境，16ms 约为一帧
                    }
                }
                _runFunc();
                $(window).resize(_scheduleResize);
            }
            const headerBox = dom.find('.ks-table-header')[0];
            const headerTable = headerBox.querySelector('table');
            const bodyBox = dom.find('.ks-table-body')[0];
            //表头表格保持与表体相同的内容宽度；隐藏容器不显示横向滚动条，只跟随表体滚动
            function syncHeaderWidth() {
                headerTable.style.width = ele[0].getBoundingClientRect().width + 'px';
                headerTable.style.minWidth = ele[0].style.minWidth || '';
                headerBox.scrollLeft = bodyBox.scrollLeft;
            }
            syncHeaderWidth();
            bodyBox.addEventListener('scroll', function () {
                headerBox.scrollLeft = bodyBox.scrollLeft;
            });
        });



        //自定义组件 提交按钮
        $.render('ks-btn[submit]', function (dom) {
            dom = $(dom);
            const submits = dom.attr('submit');
            const form = submits ? $(submits) : dom.parents('form');
            if (form.length) {
                dom.click(function () {
                    !dom.disabled() && form.submit();
                });
                //如果监听到确认键 直接提交
                form.keyup(function(e){
                    if(e.keyCode == 13){
                        form.submit();
                    }
                });
            }
        });

        //自定义组件 重置按钮
        $.render('ks-btn[reset]', function (dom) {
            dom = $(dom);
            if (dom[0].__ksaResetBound) return;
            dom[0].__ksaResetBound = true;
            const resets = dom.attr('reset');
            dom.removeAttr('reset');
            let form = resets ? $(resets) : dom.parents('form');
            if (!form.length) {
                form = dom.parents('ks-form');
            }
            if (form.length) {
                dom.click(function () {
                    form.find('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea').val('');
                    form.find('input[type="checkbox"], input[type="radio"]').each(function (_, ele) {
                        const input = $(ele);
                        const needNativeChange = ele.type === 'radio' || input.parent().hasClass('ks-switch');
                        input.checked(false);
                        //普通 checkbox 的 DOMchange 已转发 change；radio/switch 需补一次原生 change
                        needNativeChange && ele.dispatchEvent(new Event('change', {bubbles: true}));
                    });
                    form.find('select').each(function(_, ele){
                        ele.selectedIndex = 0; // 将选择设置回初始状态
                        let el = $(ele);
                        el.val(el.children('option').eq(0).attr('value'));
                        el.trigger('change');
                    });
                    form.find('input[type="range"]').each(function (_, ele) {
                        ele.__ksaRangeSync && ele.__ksaRangeSync();
                    });
                    form.find('.ks-input-color > input').trigger('change');
                });
            }
        });

        //自定义组件 折叠面板
        $.render('ks-collapse', function (ele) {
            $(ele).children().map(function (el) {
                el = $(el);
                const attr = el.attr();
                let title = el.children('ks-collapse-title');
                el.wrapInner('<ks-collapse-block></ks-collapse-block>').wrapInner('<ks-collapse-content></ks-collapse-content>');
                if(!title.length){
                    el.prepend('<ks-collapse-title>' + (attr.label || '') + '</ks-collapse-title>')
                    title = el.children('ks-collapse-title');
                }
                el.children('ks-collapse-content').before(title);


                const Pt = el.parent(), isAccordion = $.isset(Pt.attr('accordion'));
                const content = el.children('ks-collapse-content');
                let block = content.children('ks-collapse-block');
                //如果默认打开，必须赋予实际高度值以完成css3动画
                if (el.active()) {
                    content.height(content.children('ks-collapse-block').height(true, true));
                }
                if(attr['icon-right']){
                    title.addClass('ri-'+attr['icon-right']).attr('icon-right', true);
                }
                title.click(function () {
                    const maxH = block.height(true, true);
                    if (el.active()) {
                        content.height(0);
                        el.active(false);
                    } else {
                        content.height(maxH);
                        el.active(true);
                        const acList = isAccordion ? el.siblings() : !!0;//手风琴面板同辈
                        if (acList) {
                            acList.active(false);
                            acList.children('ks-collapse-content').height(0);
                        }
                    }
                });
            });
        });

        //自定义组件 价格标签
        $.render('ks-price', function (ele) {
            ele = $(ele);
            //格式化价格的货币符号、小数和千分位结构
            function _inup(v){
                const hasValue = v !== undefined && v !== null && v !== '';
                let txt = hasValue ? v : ele[0].textContent.trim();
                txt = txt.toString();
                //value/unit 更新时整体重建，避免旧 unit、small 和文本节点残留
                ele.empty();
                txt = txt.replace(/([^\s0-9\.]+)/gi, '<unit>$1</unit>');
                txt = txt.replace(/(\.[0-9]+)/g, '<small>$1</small>');

                if ($.isset(ele.attr('split'))) {
                    txt = txt.replace(/([0-9]+)\.?/, function (v) {
                        return $.currency(v);
                    });
                }
                ele.append(txt);
            }
            let val = ele.attr('value');
            const unit = ele.attr('unit');
            if(unit){
                val = unit+val;
            }
            _inup(val);
        }, 'attr.value attr.unit');

        //自定义组件 卡片盒子
        $.render('ks-card', function (ele, isMonitor, monitorType) {
            ele = $(ele);
            const attrs = ele.attr();
            let title = ele.children('ks-card-title');
            let content = ele.children('ks-card-content');
            //如果没有定义content则包裹
            if (!content.length) {
                ele.wrapInner('<ks-card-content></ks-card-content>');
                content = ele.children('ks-card-content');
                title.length && ele.prepend(title);
            }
            //title存在 则附加title
            if(!isMonitor || monitorType == 'attr.label') {
                if (title.length) {
                    //二次监听渲染时处理
                    if (isMonitor) {
                        if (attrs.label) {
                            title.html(attrs.label);
                        } else {
                            title.remove();
                        }
                    }
                } else if (attrs.label) {
                    ele.prepend($.tag('ks-card-title', {icon: attrs.icon}, $.tag('div', {class: 'ks-fl'}, attrs.label)));
                    title = ele.children('ks-card-title');
                }
            }
            if(!isMonitor || monitorType == 'attr.size'){
                if (!cardInitialClass.has(content[0])) {
                    cardInitialClass.set(content[0], content[0].className);
                }
                content.removeClass('ks-p ks-p2 ks-p1');
                if(attrs.size == 'small'){
                    content.addClass('ks-p2');
                    title.length && title.attr('class', 'ks-ptb1 ks-plr2 ks-f2');
                }else if(attrs.size == 'mini'){
                    content.addClass('ks-p1');
                    title.length && title.attr('class', 'ks-p1  ks-f1');
                }else{
                    const initialClass = cardInitialClass.get(content[0]);
                    initialClass && initialClass.split(/\s+/).forEach(function (name) {
                        if (name) content.addClass(name);
                    });
                    title.length && title.attr('class', 'ks-ptb2 ks-plr3 ks-f3');
                }
            }

        }, 'attr.label attr.size');

        //自定义组件 警示框渲染
        $.render('ks-alert', function (ele) {
            ele = $(ele);
            let attrs = ele.attr(), isClose = $.isset(attrs.close);
            let prehtml = '';
            if (attrs.title) {
                prehtml += '<ks-alert-title>' + attrs.title + '</ks-alert-title>';
            }
            if (isClose) {
                prehtml += '<ks-alert-close icon="close"></ks-alert-close>';
            }
            ele.prepend(prehtml);
            ele.attr('title', '');
            if (isClose) {
                ele.children('ks-alert-close').click(function () {
                    ele.css('opacity', '0');
                    window.setTimeout(function () {
                        ele.remove();
                    }, 300);
                });
            }
        });

        //自定义组件 头像组件
        $.render('ks-avatar', function (ele) {
            ele = $(ele);
            const attr = ele.attr();
            let code = '';
            const label = attr.label && !attr.src ? attr.label : null;
            if (label) {
                code = label;
            } else if (attr.src) {
                code = ('<img src="' + attr.src + '">');
            } else {
                code = '<i icon="user"></i>';
            }
            ele.html(code);
        }, 'attr.label attr.src');

        //自定义组件 分页器渲染
        $.render('ks-page', function (ele, isMonitor, monitorType) {
            let total, pageNum;
            //跳转到指定页，更新页码、按钮边界、输入框和 change 事件
            function _pgTo(val, isInit) {
                if (ele.disabled() || (!isInit && val == ele[0].value)) {
                    return;
                }
                if (val === 'prev') {
                    val = ele[0].value - 1;
                    val = val < 1 ? 1 : val;
                } else if (val === 'next') {
                    val = ele[0].value + 1;
                    val = val > total ? total : val;
                }
                val = parseInt(val);

                ele.children('ks-page-prev').disabled(val === 1);
                ele.children('ks-page-first').disabled(val < pageNum / 2);

                ele.children('ks-page-next').disabled(val === total);
                ele.children('ks-page-last').disabled(val > total - pageNum / 2);

                if (String(ele.attr('current')) !== String(val)) {
                    ele.attr('current', val);
                }
                ele[0].value = val;
                let startPg = val - ((pageNum - 1) / 2);
                const endPg = total - pageNum + 1;
                startPg = startPg > endPg ? endPg : startPg;
                startPg = startPg < 1 ? 1 : startPg;
                ele.children('a').map(function (a) {
                    $(a).attr('value', startPg).text(startPg);
                    startPg++;
                });
                ele.children('a[value="' + val + '"]').active(true).siblings('a').active(false);
                ele.find('ks-input-group > input').val(val);
                !isInit && ele.trigger('change');
            }

            ele = $(ele);
            //外部更新 current 时复用同一套页码窗口与边界同步；内部写入时新旧值相同，直接返回
            if (isMonitor && monitorType === 'attr.current') {
                total = parseInt(ele.attr('total') || 0);
                pageNum = parseInt(ele.attr('numbers') || 5);
                const now = parseInt(ele.attr('current') || 1);
                _pgTo(now, true);
                return;
            }
            total = parseInt(ele.attr('total') || 0);
            if (!total) {
                return;
            }
            const current = parseInt(ele.attr('current') || 1);
            pageNum = parseInt(ele.attr('numbers') || 5); //最多显示多少个页码

            const href = ele.attr('href');
            let pgcode = '';
            (function () {
                let start = Math.ceil(current - ((pageNum - 1) / 2));
                start = start < 1 ? 1 : start;

                const mx = Math.min(total + 1, start + pageNum);
                if (mx <= 2) {
                    return;
                }

                for (let i = start; i < mx; i++) {
                    pgcode += $.tag('a', {
                        active : current === i ? true : null,
                        value : i,
                        href : href ? href.replace(/\{\{page\}\}/g, i) : null
                    }, i);
                }
            })();
            if (!pgcode) {
                return;
            }
            let H = '<ks-page-first icon="arrow-left" value="1"></ks-page-first><ks-page-prev icon="arrow-left-s" value="prev"></ks-page-prev>';
            H += pgcode;
            H += '<ks-page-next icon="arrow-right-s" value="next"></ks-page-next><ks-page-last icon="arrow-right" value="' + total + '"></ks-page-last>';
            if ($.isset(ele.attr('quick'))) {
                H += '<ks-input-group><i>转</i><input type="text" value="' + current + '"><i>页</i></ks-input-group>';
            }

            ele.html(H);
            _pgTo(current, true);
            ele.children('*:not(ks-input-group)').click(function () {
                const el = $(this);
                if (el.disabled()) {
                    return;
                }
                _pgTo(el.attr('value'));
            });
            ele.find('ks-input-group > input').keyup(function (e) {
                if (e.keyCode === 13) {
                    _pgTo(this.value);
                }
            }).focus(function () {
                $(this).select();
            });
        }, 'attr.total attr.current');

        //自定义组件 H5主框架
        $.render('ks', function (ele) {
            ele = $(ele);
            if (ele.children('ks-side').length) {
                ele.css('flex-direction', 'row');
            }


        });

        //初始化底部导航与内容面板的联动、激活和链接跳转
        $.render('ks-navbar', function (ele) {
            ele = $(ele);
            const ks = ele.parent('ks');
            ks.attr('navbar', true);

                const navbarItem = ele.children('ks-navbar-item');
                const contents = ks.children('ks-content').children('ks-navbar-content');

                //按导航 key 切换对应内容面板
                function _navbarContentShow(el, key) {
                    contents.filter('[key="' + key + '"]').show().siblings().hide();
                }

                navbarItem.each(function (i, el) {
                    el = $(el);
                    const href = el.attr('href');

                    if(href){
                        el.click(function(){
                            window.location.href = href;
                        });
                    }
                    const skey = el.attr('key');
                    if (el.active()) {
                        _navbarContentShow(el, skey);
                    }
                    el.click(function () {
                        $(this).active(true);
                    }).DOMchange('attr.active', function () {
                        const el = $(this);
                        if (el.active()) {
                            //去掉同辈活动状态
                            el.siblings().active(false);
                            //更新content
                            _navbarContentShow(el, skey);
                        }
                    });
                });
        });

        //自定义组件 栅格
        $.render('ks-row', function (ele) {
            ele = $(ele);
            if (ele.children('ks-col').length) {
                ele.attr('flex', true);
            }
        });

        //自定义组件 tab
        $.render('ks-tab', function (ele) {
            ele = $(ele);

            //把指定索引的页签标题设为活动状态
            function _titleStatus(N) {
                N = N >= 0 ? N : 0;
                title_item.eq(N).active(true).siblings().active(false);
            }

            const isTouch = $.isset(ele.attr('touch'));
            let title = ele.children('ks-tab-title');
            let title_item = title.children('ks-tab-title-item'); //子级标题
            let contentBox = ele.children('ks-tab-content'); //主内容框
            const content_item = ele.find('ks-tab-item');
            const itemLength = content_item.length;

            //如果标题栏不存在 则新建
            if(!title.length){
                title = $('<ks-tab-title></ks-tab-title>');
                content_item.each(function (i, el) {
                    el = $(el);
                    title.append($.tag('ks-tab-title-item', {active : el.active()}, (el.attr('label') || i) ));
                });
                ele.prepend(title);
                title_item = title.children('ks-tab-title-item');
            }

            //如果主内容框不存在 则创建
            if(!contentBox.length){
                content_item.wrapAll('<ks-tab-content></ks-tab-content>');
                contentBox = ele.children('ks-tab-content');
            }


            let currIndex = title_item.filter('[active]').index() || 0;
            let moveX = 0;
            const eleWidth = ele.width(true);
            const touchMaxWidth = itemLength * eleWidth;


            contentBox.addClass('ks-clear');


            //切换到指定页签内容，触摸模式下平移内容轨道
            function  _play(N) {
                N = parseInt(N || 0);
                moveX = (0 - eleWidth * N);
                isTouch ? contentBox.removeClass('ks-no-transition').css({transform : 'translateX(' + moveX + 'px)'}) : content_item.eq(N).show().active(true).siblings().hide().active(false);
            }


            title_item.click(function () {
                if(!$(this).active()) {
                    _titleStatus($(this).index());
                }
            }).DOMchange('attr.active', function () {
                const ths = $(this);
                if(ths.active()){
                    const i = ths.index();
                    currIndex = i;
                    _play(i);
                    //ths.trigger('click'); //触发标题当前项click事件 暂时注释 会与tpl @事件冲突造成2次触发2021年1月23日 03:15:16
                }
            });

            if (isTouch) {
                contentBox.wrap('<ks-tab-touch-content></ks-tab-touch-content>')
                contentBox.width(touchMaxWidth);
                content_item.width(eleWidth);

                ele.children('ks-tab-touch-content').touch(function () {

                }, function (evn, touch) {
                    if (touch.action === 'left' || touch.action === 'right') {
                        let mx = (moveX + touch.moveX);
                        const max = 0 - (touchMaxWidth - eleWidth);
                        mx = mx > 0 ? 0 : (mx < max ?  max : mx);
                        contentBox.addClass('ks-no-transition').css({transform : 'translateX(' + mx + 'px)'})
                    }
                }, function (evn, touch) {
                    //横向移动距离超过10%才触发 x
                    if (currIndex < itemLength - 1 && touch.action == 'left') {
                        currIndex++;
                        //_play(currIndex);
                        title_item.eq(currIndex).trigger('click'); //触发标题当前项click事件
                    } else if (currIndex > 0 && touch.action == 'right') {
                        currIndex--;
                        //_play(currIndex);
                        title_item.eq(currIndex).trigger('click'); //触发标题当前项click事件
                    } else {
                        contentBox.removeClass('ks-no-transition').css({transform : 'translateX(' + moveX + 'px)'})
                    }
                }, 'X');
            }
            _play(currIndex);
            _titleStatus(currIndex);
        }, 'html');

        //自定义组件 tag标签关闭
        $.render('ks-tag[close], ks-tag[edit]', function (ele) {
            ele = $(ele);
            const attr = ele.attr();
            ele.wrapInner('<span></span>');
            if ($.isset(attr.edit)) {
                const input = $('<input type="hidden" value="' + ele.text() + '">');
                input.blur(function () {
                    const val = input.val();
                    input.attr('type', 'hidden');
                    input.prev().css('opacity', '').text(val);
                    $.callStrEvent.call(ele[0], attr.edit, val);
                }).click(function () {
                    return false;
                });
                ele.append(input);
                ele.click(function () {
                    input.prev().css('opacity', '0');
                    input.attr('type', 'text').focus().select();
                });
            }

            if ($.isset(attr.close)) {
                const btn = $('<i icon="close"></i>');
                btn.click(function (evn) {
                    let x;
                    attr.close && (x = $.callStrEvent.call(ele[0], attr.close, evn));
                    x !== false && ele.remove();
                    return false;//阻止冒泡
                });
                ele.append(btn);
            }
        });

        //title必须在最后渲染
        $.render('[title]', function (ele) {//title提示文字处理
            ele = $(ele);
            const tit = ele.attr('title');
            if (!tit) {
                return;
            }
            //title只读取一次 避免hover时反复改属性触发渲染
            ele.attr('data-ksa-title', tit).removeAttr('title').hover(function () {
                $.showTip(ele, ele.attr('data-ksa-title'));
            }, function () {});
        });

        //按 value 渲染进度条及进度文字位置，并响应进度更新
        $.render('ks-progress', function (ele) {
            let el = $(ele);
            if(!el.length){
                return;
            }
            let value = el.attr('value');
            value = value > 0 ? parseInt(value) : 0;

            let span = el.find('span');
            if(!span.length){
                el.html('<span style="width: 0;"></span><i></i>');
                span = el.find('span');
            }
            let i_dom = el.find('i');


            i_dom.text(value+'%');

            let width = Math.min(value, 100);
            width = Math.max(width, 0);
            span.css('width', width+'%');

            //用CSS定位 避免每次更新读取布局
            i_dom.css({
                left : 'clamp(1.2em, ' + width + '%, calc(100% - 1.2em))',
                transform : 'translateX(-50%)'
            });
        }, 'attr.value');

        //初始化公告滚动组件并读取滚动时间配置
        $.render('ks-announcement', function (ele) {
            let el = $(ele);
            let attr = el.attr();
            el.announcement(attr.time);
        });


        //图标转换
        $.render('[icon]', function (ele) {
            const icon = ele.attributes.icon.value;
            if (icon) {
                ele.className += ' ri-' + icon;
            }
        });


        /**
         * select联动触发
         * 当select 同时带 api 与 to 属性时
         * 选中后POST={value=值}到api指定url中，然后将url返回的列表数据填充到toselect
         * api要求返回：
         * [
         *    {id:值, value:'显示的名称'},
         *    ...
         * ]
         */
        $(document).on('change', '.ks-select > select[api]', function () {
            let ele = $(this);
            let url = ele.attr('api');
            let toselect = ele.attr('to');
            if(url && toselect){
                let val = ele.val();
                $.API(url, {value:val}, function (dt) {
                    if(dt){
                        let option = '';
                        $.loop(dt, function (v, k) {
                            option += '<option value="'+v.id+'">'+v.value+'</option>';
                        });
                        option = option ? option : '<option>暂无</option>';
                        $(toselect).html(option).trigger('change');
                    }
                });
            }
        });


    })();

    //开始渲染流程并扫描已有 DOM
    _KSArenderStart();

})(KSA);