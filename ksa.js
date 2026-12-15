/**
 * KSA前端底层驱动 V2.0
 *
 * 目前版本还处于开发中，请勿保存并用于生产环境！
 *
 * ---------------------------------------
 * 待正式发布版本后，源代码将会公开开源
 *
 * Author : ksaos.com && cr180.com(Mr Wu -  ChenJun)
 * Update : 2020年7月29日
 */
/**
 * 输出调试日志，参数与 console.log 一致
 * @param {...*} data 需要输出的内容
 */
function debug(data) {
    console.log.apply(this, arguments);//debug
}

const consoleGroupN = Object.create(null);

/**
 * 开始计时，并返回结束计时函数；相同 key 的多次调用分别编号
 * @param {String} key 计时标识
 * @returns {Function} 调用后结束并输出计时
 */
function debugTime(key) {
    consoleGroupN[key] = consoleGroupN[key] >= 0 ? consoleGroupN[key] + 1 : 0;
    key = key + '-' + consoleGroupN[key];
    console.time(key);
    return function () {
        console.timeEnd(key);
    };
}

/**
 * 创建 KSA 选择器、实例方法与静态工具方法
 * @param {Document} document 当前文档对象
 * @param {undefined} undefined 固定为 undefined，避免旧环境改写
 * @param {Object} K 实例方法承载对象，函数内部会初始化为原型对象
 * @returns {Function} $ 选择器及工具函数
 */
function $_KSA_$(document, undefined, K) {
    "use strict";
    // on 绑定事件时的登记表：DOM/对象 -> 完整事件名（含命名空间）-> 监听记录
    const bindEventData = new WeakMap();
    const objectIDs = new WeakMap();

    /**
     * 移除节点上由 KSA 登记的事件
     * @param {HTMLElement} ele 目标元素
     */
    function cleanNodeEventData(ele) {
        // 清理是只读查询：从未绑定事件的节点无需创建登记项。
        const events = bindEventData.get(ele);
        if (events) {
            for (const eventName in events) {
                const eventType = nativeEventName(eventName);
                const listeners = events[eventName];
                for (let i = 0; i < listeners.length; i++) {
                    const record = listeners[i];
                    if (record) {
                        ele.removeEventListener(eventType, record.listener, record.useCapture);
                    }
                }
            }
            bindEventData.delete(ele);
        }
        delete ele.KSADOMchangeEvent;
    }

    /**
     * 清理后代节点的 KSA 事件，remove 时同时清理根节点
     * @param {HTMLElement} root 遍历根节点
     * @param {Boolean} includeRoot 是否包含根节点
     */
    function cleanDomEventData(root, includeRoot) {
        const nodes = root.nodeType === 1 ? $(root).find('*') : $();
        includeRoot && nodes.push(root);
        nodes.each(function () {
            cleanNodeEventData(this);
        });
    }

    /**
     * 给事件对象统一加上阻止冒泡事件
     * @param events
     * @returns {*}
     */
    function eventAddstopPropagation(events) {
        if (events) {
            events.isStop = false;
            events.stop = function () {
                this.stopPropagation();
                this.preventDefault();
                this.isStop = true;
            }
        }
        return events;
    }

    //浏览器不会单独解析table某个标签，它们必须有规则的在一起
    //所以需要针对table做单独的处理
    const wrapMap = {
        thead: [1, "<table>", "</table>"],
        col: [2, "<table><colgroup>", "</colgroup></table>"],
        tr: [2, "<table><tbody>", "</tbody></table>"],
        td: [3, "<table><tbody><tr>", "</tr></tbody></table>"],
        _default: [0, "", ""]
    };
    wrapMap.tbody = wrapMap.tfoot = wrapMap.colgroup = wrapMap.caption = wrapMap.thead;
    wrapMap.th = wrapMap.td;
    // 从 HTML 片段中提取首个标签名，供 wrapMap 选择正确的表格/列表包裹结构
    const rtagName = (/<([a-z][^\/>\x20\t\r\n\f]*)/i);

    /**
     * 将 HTML 字符串转换为 DOM 节点数组，并处理其中的 script 标签
     * @param {String} code HTML 源码
     * @param {Boolean} [isEle] 为 true 时过滤文本节点和注释节点
     * @returns {Array<Node>} 创建出的节点数组
     */
    function createDom(code, isEle) {
        const tag = (rtagName.exec(code) || ["", ""])[1].toLowerCase();
        const wrap = wrapMap[tag] || wrapMap._default;
        // 创建临时容器并写入字符串；返回前只保留目标节点。
        let dom = document.createElement("div");
        dom.innerHTML = wrap[1] + code + wrap[2];
        let j = wrap[0];
        while (j--) {
            dom = dom.lastChild;
        }

        //script的处理
        const //等待上一次script标签完成加载后需要执行的code
            globalScriptEvent = {}; //上一次存在src属性的script标签标记

        const //存在src属性的script标签 队列，load成功后自动删除
            scriptLoadCallback = {};

        let scriptSrcLastID;
        $(dom).find('script').map(function (ele) {
            const script = document.createElement('script');
            $.loop($.attrs(ele), function (v, k) {
                script[k] = v;
            });
            const scriptID = $.objectID(script);
            if (ele.src) {
                scriptLoadCallback[scriptID] = ele;
                script.onload = function () {
                    delete scriptLoadCallback[scriptID];
                    //如果队列为空
                    if ($.isEmpty(scriptLoadCallback)) {
                        $.loop(globalScriptEvent[scriptID], function (elArr) {
                            elArr[0].text = elArr[1];
                        });
                    }
                };
                scriptSrcLastID = scriptID;
            }
            if (scriptSrcLastID) {
                if (ele.text) {
                    globalScriptEvent[scriptSrcLastID] = globalScriptEvent[scriptSrcLastID] ? globalScriptEvent[scriptSrcLastID] : [];
                    globalScriptEvent[scriptSrcLastID].push([script, ele.text]);
                }
            } else {
                script.text = ele.text;
            }
            $(ele).after(script).remove();
        });


        const eles = [];
        $.loop(dom.childNodes, function (e) {
            if (!isEle || (e.nodeType !== 3 && e.nodeType !== 8)) {
                eles.push(e);
            }
        });
        return eles;
    }

    /**
     * 动态加载 JavaScript 文件
     * @param {String} url 脚本地址
     * @param {Function} [callFun] 加载完成后的回调
     */
    $.getScript = function (url, callFun) {
        const script = document.createElement('script');
        script.src = url;
        script.onload = function () {
            callFun && callFun();
        };
        $('head').append(script);
    }

    /**
     * 动态加载 CSS 样式文件
     * @param {String} url 样式文件地址
     * @param {Function} [callFun] 加载完成后的回调
     */
    $.getCSS = function (url, callFun) {
        const script = document.createElement('link');
        script.rel = 'stylesheet';
        script.type = 'text/css';
        script.href = url;
        script.onload = function () {
            callFun && callFun();
        };
        $('head').append(script);
    }


    /**
     * 创建临时dom并回调
     * @param {html|Node} code html或节点
     * @param {function} callback 回调函数
     * @param {boolean} reOrder 是否倒序回调
     * @returns {tempDom}
     */
    function tempDom(code, callback, reOrder) {
        let dom;
        const isFunc = $.isFunction(code);
        if (code instanceof $) {
            dom = code;
        } else if ($.isDomAll(code)) {
            dom = code instanceof NodeList ? code : [code];
        } else if ($.isArray(code)) {
            dom = code;
            //创建一个虚拟dom
        } else if ($.isString(code)) {
            dom = createDom(code);
        }
        //将传入的html或dom对象添加到虚拟dom中
        const length = this.length;
        $.loop(this, function (ele, index) {
            let isClone = index !== length - 1;
            if (isFunc) {
                dom = code.call(ele, index, ele.innerHTML);
                if ($.isString(dom)) {
                    dom = createDom(dom);
                    isClone = 0;
                }
                if (dom instanceof $) {
                    dom = [dom[0]];
                    isClone = 0;
                } else if (dom instanceof HTMLElement || dom instanceof Node) {
                    isClone = 0;
                }
                dom = $.toArray(dom);
            }
            const n = !reOrder ? dom.length : 0;
            let i = reOrder ? dom.length - 1 : 0;
            while (reOrder ? i >= 0 : i < n) {
                let eles = dom[i];
                eles = !isClone ? eles : $(eles).clone(true, true)[0];
                callback.call(ele, ele, eles);
                reOrder ? i-- : i++;
            }
        });
        return this;
    }

    /**
     * 检查指定元素是否被选择器选择
     * @param ele 需要检查的元素
     * @param selector 选择器
     * @returns {boolean|number|*}
     */
    function isSelectDom(ele, selector) {
        if (!selector || !ele || ele.nodeType !== 1) {
            return false
        }
        const matchesSelector = ele.matches || ele.matchesSelector || ele.webkitMatchesSelector || ele.mozMatchesSelector || ele.msMatchesSelector || ele.oMatchesSelector;
        try {
            return matchesSelector.call(ele, selectorStr(selector));
        } catch (e) {
            console.error(new Error('选择器语法可能有错误：' + selector));
        }
    }

    /**
     * 递归遍历DOM节点
     * @param element 需遍历的dom
     * @param key 需遍历的节点
     * @param selector 选择器
     * @returns {[]}
     */
    function dir(element, key, selector) {
        const rdom = [];
        $.loop(element, function (el) {
            while ((el = el[key])) {
                if (!selector || isSelectDom(el, selector)) {
                    rdom.push(el);
                }
            }
        });
        return rdom;
    }

    /**
     * 按集合顺序收集所有直接子节点，包含文本和注释节点。
     * @param {K|Array} elements 父节点集合
     * @returns {Array<Node>} 子节点数组
     */
    function collectChildNodes(elements) {
        const nodes = [];
        $.loop(elements, function (ele) {
            $.loop(ele.childNodes, function (node) {
                nodes.push(node);
            });
        });
        return nodes;
    }

    /**
     * 统一整理选择器语法，将 :selected 转为浏览器支持的 :checked
     * @param {String} selector 原始选择器
     * @returns {String} 处理后的选择器
     */
    function selectorStr(selector) {
        if (selector) {
            selector = selector.trim();
            selector = selector.replace(/(:selected)/g, ':checked');//option需要使用checked选中
        }
        return selector;
    }

    /**
     * 在指定节点内查询全部匹配元素，支持 > 开头的直接子级选择器
     * @param {Document|Element} dom 查询范围
     * @param {String} selector CSS 选择器或 ks-selector 名称
     * @returns {NodeList} 匹配节点集合
     */
    function selectorAll(dom, selector) {
        selector = selectorStr(selector);
        if (selector.substr(0, 1) == '>') {
            selector = ':scope ' + selector;
        }
        let ele = dom.querySelectorAll(selector);
        //如果选择器没有找到 尝试查找ks-selector属性
        if (!ele.length && selector.indexOf('[') === -1) {
            ele = dom.querySelectorAll('[ks-selector="' + selector + '"]');
        }
        return ele;
    }

    /**
     * 创建 KSA 集合的快捷入口
     * @param {String|Node|NodeList|Array|Function|$} [selector] 选择器、DOM、HTML、集合或 ready 回调
     * @returns {K_S_A} KSA 实例集合
     */
    function $(selector) {
        return new K_S_A(selector);
    }

    /**
     * KSA 集合构造函数，将选择器、DOM 或类数组转换为带 length 的实例
     * @param {*} [selector] 选择器、HTML、DOM、类数组、已有集合或 ready 回调
     * @constructor
     */
    function K_S_A(selector) {
        if (selector) {
            if (selector instanceof $) {
                return selector;
            } else if ($.isWindow(selector) || ($.isDomAll(selector) && selector.nodeType)) {
                selector = [selector];

            } else if ($.isString(selector)) {
                selector = selectorStr(selector);
                //选择器存在左尖括号并且大于3个字符 则认为是html源码 = 创建虚拟dom
                if (selector.indexOf('<') === 0 && selector.length >= 3) {
                    selector = createDom(selector, true);
                } else {
                    selector = [].slice.call(selectorAll(document, selector));
                }

            } else if ($.isFunction(selector)) {
                $(document).ready(selector);
                return;
            }
            const length = selector.length;
            const obj = {};
            $.loop(selector, function (ele, key) {
                obj[key] = ele;
            });
            selector = obj;
            selector.length = length;
        } else {
            selector = {length: 0};
        }

        this.length = selector.length || 0;
        if (selector.length) {
            $.arrayMerge(this, selector);
        }
        return this;
    }

    K_S_A.prototype = $.prototype = K = {};

    /** document/window 的就绪回调队列，避免重复触发 */
    let DocumentReadyFunction = [];
    /**
     * 文档加载完成后执行代码
     * 与jQuery用法相同
     * @param {Function} callback 就绪回调
     * @returns {$} 当前集合
     */
    K.ready = function (callback) {
        this.map(function (ele) {
            //如果是document与window的事件 则送到队列中 防止多次触发
            if (ele === document || ele === window) {
                const ready = function () { callback.call(ele); };
                if (document.readyState === 'loading') {
                    DocumentReadyFunction.push(ready);
                } else {
                    setTimeout(ready, 0);
                }
            } else {
                ele.addEventListener('DOMContentLoaded', function () {
                    callback.call(ele);
                }, false);
            }
        });
        return this;
    }


    /**
     * 监听一个或多个 KSA DOM 属性变化动作（仅在 KSA 语法中有效）
     * @param {String} action 动作名，多个以空格分隔，如 val、attr.checked
     * @param {Function} Callback 变化回调，参数依次为新值和旧值
     * @returns {$} 当前集合
     */
    K.DOMchange = function (action, Callback) {
        this.map(function (ele) {
            const isBindEvent = ele.KSADOMchangeEvent ? true : false;
            if (!ele.KSADOMchangeEvent) {
                ele.KSADOMchangeEvent = {};
            }
            $.loop($.explode(' ', action, ''), function (ac) {
                ac = ac.toLowerCase();
                if (!ele.KSADOMchangeEvent[ac]) {
                    ele.KSADOMchangeEvent[ac] = [];
                }
                ele.KSADOMchangeEvent[ac].push(Callback);
            });
            //如果已经绑定过事件，则不再绑定
            if (isBindEvent) {
                return;
            }
            $(ele).on('KSADOMchange', function (e) {
                const ths = this, Arg = e.KSAcallbackArgs;
                Arg[0] = Arg[0].toLowerCase();
                //Arg参数 1=动作 2=新值 3=旧值
                if (!this.KSADOMchangeEvent || !this.KSADOMchangeEvent[Arg[0]]) {
                    return;
                }
                $.loop(this.KSADOMchangeEvent[Arg[0]], function (fun) {
                    fun.apply(ths, [Arg[1], Arg[2]]);
                });
            });
        });
        return this;
    }

    /**
     * 克隆一个元素
     * 与jQuery用法相同
     * @param {boolean} withs 是否深克隆子节点，对应 cloneNode 的深度参数
     * @param {boolean} deepWith 是否同时复制通过 on 绑定的事件
     * @returns {K} 克隆节点组成的新集合
     */
    K.clone = function (withs, deepWith) {
        const newObj = $();
        this.each(function (index, ele) {
            const events = bindEventData.get(ele);
            const newEle = ele.cloneNode(withs);
            // WeakMap 中的 ID 不会随 cloneNode 复制，无需清理旧 expando。
            //复制事件
            if (deepWith && events) {
                const $newEle = $(newEle);
                $.loop(events, function (evn, evnName) {
                    $.loop(evn, function (ev) {
                        ev && $newEle.on(evnName, ev.selector, ev.callback);
                    })
                });
            }
            newObj.push(newEle);
        });
        return newObj;
    }


// ====================== 创建虚拟DOM ====================== //
    /**
     * 将 HTML 字符串转换为单个 DOM；多个根节点时返回节点数组
     * @param {String} code HTML 源码
     * @returns {Node|Array<Node>} 单节点或节点数组
     */
    $.dom = function (code) {
        const dom = createDom(code);
        return dom.length === 1 ? dom[0] : dom;
    }

// ====================== 文档操作 ====================== //

    /**
     * 更新元素的class值
     * @param ele 元素对象
     * @param inClass 需要处理的class 多个以空格分割
     * @param isDel 是否为删除
     * @param ms 是否需要延迟 毫秒
     */
    function eleUpdateClass(ele, inClass, isDel, ms) {
        if (!inClass) {
            return;
        }

        // 合并并去重 class，再按新增或删除模式写回
        function _clsrun() {
            const className = ele.getAttribute('class') || '';
            let newClass = {};
            $.loop($.explode(' ', (className + ' ' + inClass), ''), function (val) {
                val = val.trim();
                if (val) {
                    newClass[val] = 1;
                }
            });

            if (isDel) {
                inClass = $.explode(' ', inClass, '');
                $.loop(newClass, function (val, key) {
                    if ($.inArray(key, inClass)) {
                        delete newClass[key];
                    }
                });
            }
            newClass = $.implode(' ', Object.keys(newClass));

            if (newClass && newClass != className) {
                ele.className = newClass;
            } else if (!newClass) {
                ele.removeAttribute('class');
            }
        }

        if (ms > 0) {
            window.setTimeout(_clsrun, ms);
        } else {
            _clsrun();
        }
    }

    /**
     * 添加class
     * 最后更新 : 2020年6月19日 20:01:50
     * 与jQuery用法相同
     * @param name 需要添加的class值，多个以空格分割
     * @param ms 延迟多少毫秒后添加
     * @returns {$}
     */
    K.addClass = function (name, ms) {
        if (name) {
            const msArr = ms && $.isArray(ms) ? ms : null;
            this.each(function (index, ele) {
                const inms = msArr ? msArr[index] : ms;
                eleUpdateClass(ele, name, false, inms);
            });
        }
        return this;
    }

    /**
     * 删除class
     * 最后更新 : 2020年6月19日 20:01:50
     * 与jQuery用法相同
     * @param name 需要删除的class值，多个以空格分割
     * @param ms 多少毫秒后删除
     * @returns {$}
     */
    K.removeClass = function (name, ms) {
        if (name) {
            const msArr = ms && $.isArray(ms) ? ms : null;

            this.each(function (index, ele) {
                const inms = msArr ? msArr[index] : ms;
                eleUpdateClass(ele, name, true, inms);
            });
        }
        return this;
    }

    /**
     * 检查被选元素集合中是否存在指定class
     * 与jQuery用法相同
     * @param cls
     * @returns {boolean}
     */
    K.hasClass = function (cls) {
        let ele, i = 0;
        while ((ele = this[i++])) {
            if (ele.nodeType === 1) {
                const cl = ele.getAttribute('class');
                if (cl && cl.length && $.inArray(cls, $.explode(' ', cl, ''))) {
                    return true;
                }
            }
        }

        return false;
    }


    /**
     * 读取或设置元素原生 property，多个属性名以空格分隔
     * @param {String} key 属性名，多个以空格分隔
     * @param {*} [value] 传入时为写入（null 或空字符串表示删除），省略时为读取
     * @returns {*} 写入时返回当前集合；读取单键返回标量，多键返回属性名与值的映射对象
     */
    K.prop = function (key, value) {
        key = $.explode(' ', key, '');
        //删除或更新
        if ($.isset(value)) {
            value = value === '' ? null : value;
            this.map(function (ele) {
                $.loop(key, function (k) {
                    //移除模式
                    if (value === null) {
                        delete ele[k];
                        //更改模式
                    } else {
                        const old = ele[k];
                        if (old !== value) {
                            ele[k] = value;
                            $(ele).trigger('KSADOMchange', ['attr.' + k, value, old]);
                        }
                    }
                });
            });
            return this;
            //读取模式
        } else {
            const ele = this[0];
            if (!ele) {
                return;
            }
            const dt = {};
            $.loop(key, function (k) {
                dt[k] = ele[k];
            });
            if (key.length === 1) {
                return dt[key[0]];
            } else {
                return dt;
            }
        }
    };


    // 这些属性存在即表示布尔真；读取时需要把空字符串和 'false' 等形式归一为布尔值
    const ElementAttrBooleanArr = ['active', 'checked', 'selected', 'async', 'autofocus', 'autoplay', 'controls', 'defer', 'disabled', 'hidden', 'ismap', 'loop', 'multiple', 'open', 'readonly', 'required', 'scoped'];

    /**
     * 读取指定元素所有 attr 属性值，布尔属性统一转换为布尔值
     * @param {Element} ele 目标元素
     * @returns {Object|undefined} 属性名与值的映射；元素不支持 attributes 时返回 undefined
     */
    $.attrs = function (ele) {
        if (!ele || !ele.attributes) {
            return;
        }
        const attrs = {};
        $.loop(ele.attributes, function (val) {
            let v = val.value;
            if ($.inArray(val.name, ElementAttrBooleanArr)) {
                v = $.inArray(val.name, ['checked', 'selected']) ? ele[val.name] : v;
                v = v === '' ? true : !!v;
            }
            attrs[val.name] = v;
        });
        return attrs;
    }

    /**
     * checked、selected、disabled、active 等布尔状态的读写辅助构造函数
     * @param {String} key 状态属性名
     * @param {*} [value] 传入时为设置，省略时为读取
     * @param {Boolean} [isCustom] 为 true 时，关闭状态会删除自定义属性
     * @returns {*} 读取时返回布尔状态；设置时返回 KSA 集合
     * @constructor
     */
    function EleAttrPropUped(key, value, isCustom) {
        const isValue = $.isset(value);
        value = !!value;
        if (!isValue) {
            const ele = this[0];
            if (!ele) {
                return;
            }
            if (ele.tagName === 'INPUT' && $.inArray(key, ['checked'])) {
                return ele[key];
            }
            let val = ele.getAttribute(key);
            if ($.isNull(val)) {
                val = ele[key];
            }
            val = val === '' ? true : val;
            return $.inArray(val, ['false', 'undefined', 'null']) ? false : !!val;
        } else {
            this.map(function (ele) {
                const old = ele[key];
                // false 时若旧 attribute 残留，即使 property 已被浏览器改为 false 也要清理；
                // true 则保持原有行为，不因用户点击后没有 attribute 而补发事件。
                if (old === value && (value || (ele.hasAttribute && !ele.hasAttribute(key)))) {
                    return;
                }
                if (value) {
                    ele[key] = value;
                    ele.setAttribute(key, key);
                } else {
                    if (isCustom) {
                        delete ele[key];
                    } else {
                        ele[key] = false;
                    }
                    ele.removeAttribute(key);
                }
                $(ele).trigger('KSADOMchange', ['attr.' + key, value, old]);
            });
            return this;
        }
    }

    /**
     * 读取或设置复选框、单选框等元素的 checked 状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.checked = function (value) {
        return EleAttrPropUped.call(this, 'checked', value);
    }

    /**
     * 读取或设置 option 等元素的 selected 状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.selected = function (value) {
        return EleAttrPropUped.call(this, 'selected', value);
    }

    /**
     * 读取或设置表单元素的 disabled 状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.disabled = function (value) {
        return EleAttrPropUped.call(this, 'disabled', value);
    }
    /**
     * 读取或设置元素的 active 自定义状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.active = function (value) {
        return EleAttrPropUped.call(this, 'active', value, 1);
    }


    /**
     * 解析 attr/data 共用的 get/set/del 调用形态，保持原有空值与对象参数语义。
     * @param {*} key 属性名或键值对象
     * @param {*} value 属性值
     * @returns {String} get、set、del 或无法识别时的空字符串
     */
    function accessMode(key, value) {
        const isKey = $.isset(key);
        const isValue = $.isset(value);
        const keyIsObject = $.isObject(key);
        if (keyIsObject || (isKey && isValue && value !== null)) {
            return 'set';
        }
        if (isKey && value === null) {
            return 'del';
        }
        if ((!isKey || !keyIsObject) && !isValue) {
            return 'get';
        }
        return '';
    }

    /**
     * attr操作
     * 与jQuery用法相同
     * key与value都不传值时表示读取所有属性 以object方式返回
     * 读取模式只取集合中的首个元素，写入和删除会应用于集合中的所有元素
     * @param {string|object} key 属性名支持单个值、多个值(空格分开)、对象（写入模式，键名=属性名 键值=属性值）
     * @param {*} [value] 属性值；不传入为读取模式，null 或空字符串为删除模式
     * @returns {*} 读取单键返回标量，读取多键或全部属性返回对象；写入、删除时返回当前集合
     */
    K.attr = function (key, value) {
        value = value === '' ? null : value;
        const keyIsobj = $.isObject(key);
        const isKey = $.isset(key);
        const isvalue = $.isset(value);
        const md = accessMode(key, value);

        if (!keyIsobj) {
            key = $.explode(' ', key, '');
        }
        const dataAttr = {};//需要变更的-data属性
        if (md == 'get') {
            const ele = this[0];
            if (!ele) {
                return;
            }
            let attrs = {};
            //读取所有标签属性
            if (!isvalue && !isKey) {
                attrs = $.attrs(ele);
            } else {
                $.loop(key, function (k) {
                    const attrV = ele.getAttribute(k);
                    if (!$.isNull(attrV)) {
                        attrs[k] = attrV;
                    }
                });
            }
            if (key.length === 1) {
                return attrs[key[0]];
            } else {
                return attrs;
            }
            //写入模式
        } else if (md == 'set') {
            let sets;
            if (keyIsobj) {
                sets = key;
            } else {
                sets = {};
                $.loop(key, function (k) {
                    sets[k] = value;
                });
            }
            if (sets) {
                this.map(function (ele) {
                    const oldAttrs = $.attrs(ele);
                    let isUpdate;
                    $.loop(sets, function (val, k) {
                        const odV = oldAttrs[k] === '' ? true : oldAttrs[k];//如果旧值是空值 则以true表示

                        //新旧值不同才更新
                        if (!odV || val !== odV) {
                            const isBoolean = $.inArray(k, ElementAttrBooleanArr);
                            const removeAttr = val === '' || $.isNull(val) || (isBoolean && val === false);
                            if (removeAttr) {
                                ele.removeAttribute(k);
                            } else {
                                ele.setAttribute(k, val === true ? '' : val);
                            }
                            // checked/selected 在用户交互后可能已有 dirty 状态，仅删 attribute 不一定改变当前 property。
                            if (isBoolean && typeof ele[k] === 'boolean') {
                                ele[k] = !removeAttr;
                            }
                            $(ele).trigger('KSADOMchange', ['attr.' + k, val, odV]);
                            if (k.indexOf('data-') === 0) {
                                dataAttr[k.substr(5)] = val;
                            }
                            isUpdate = 1;
                        }
                    });
                    //触发ele的属性变更事件
                    isUpdate && $(ele).trigger('KSADOMchange', ['attr']);
                });
            }
            if (!$.isEmpty(dataAttr)) {
                this.data(dataAttr);
            }
            return this;

        } else if (md == 'del') {

            this.map(function (ele) {
                const attrs = $.attrs(ele);
                $.loop(key, function (k) {
                    if (k.indexOf('data-') === 0) {
                        dataAttr[k.substr(5)] = null;
                    }
                    const isBoolean = $.inArray(k, ElementAttrBooleanArr);
                    ele.removeAttribute(k);
                    if (isBoolean && typeof ele[k] === 'boolean') {
                        ele[k] = false;
                    }
                    $.isset(attrs[k]) && $(ele).trigger('KSADOMchange', ['attr.' + k]);
                });
            });
            if (!$.isEmpty(dataAttr)) {
                this.data(dataAttr);
            }
            return this;
        }
    }

    /**
     * 移除元素属性
     * 与jQuery用法相同
     * @param key
     * @returns {*}
     */
    K.removeAttr = function (key) {
        if (key) {
            this.attr(key, null);
        }
        return this;
    }

    /**
     * 设置或返回元素data-属性值
     * 与jQuery用法相同
     * @param key
     * @param value
     * @returns {{}|*}
     */
    K.data = function (key, value) {
        value = value === '' ? null : value;
        const keyIsobj = $.isObject(key);
        const md = accessMode(key, value);

        key = key && !keyIsobj ? $.explode(' ', key, '') : key;

        if (md == 'set') {
            this.map(function (ele) {
                if (!ele._KSAOS_COM_ELE_DATA) {
                    ele._KSAOS_COM_ELE_DATA = {};
                }
                const _Attrs = ele._KSAOS_COM_ELE_DATA;
                let setData = {};
                if (keyIsobj) {
                    setData = key;
                } else {
                    $.loop(key, function (k) {
                        setData[k] = value;
                    });
                }
                $.loop(setData, function (v, k) {
                    v = v === '' ? null : v;
                    const sk = 'data-' + k;
                    if (!$.isObject(v)) {
                        //值为null则删除
                        if ($.isNull(v)) {
                            ele.removeAttribute(sk);
                            $.isset(_Attrs[k]) && delete _Attrs[k];
                            $(ele).trigger('KSADOMchange', ['data.' + k]);
                            //值不同才更新
                        } else if (_Attrs[k] !== v) {
                            ele.setAttribute(sk, v);
                            $(ele).trigger('KSADOMchange', ['data.' + k, v, _Attrs[k]]);
                            _Attrs[k] = v;
                        }
                    } else {
                        _Attrs[k] = v;
                    }
                });
            });
            return this;

        } else if (md == 'get') {
            const ele = this[0];
            if (!ele) {
                return;
            }
            if (!ele._KSAOS_COM_ELE_DATA) {
                ele._KSAOS_COM_ELE_DATA = {};
            }
            const getdt = key ? {} : (ele._KSAOS_COM_ELE_DATA || {});
            if (key) {
                $.loop(key, function (k) {
                    let v = ele._KSAOS_COM_ELE_DATA[k];
                    if (!$.isset(v)) {
                        v = ele.getAttribute('data-' + k);
                    }
                    if (!$.isNull(v)) {
                        getdt[k] = v;
                    }
                });
                if (key.length === 1) {
                    return getdt[key[0]];
                } else {
                    return getdt;
                }
            } else {
                $.loop(this.attr(), function (val, k) {
                    if (k.indexOf('data-') === 0) {
                        getdt[k.substr(5)] = val;
                    }
                });
                if (!$.isEmpty(getdt)) {
                    return getdt;
                }
            }
        } else if (md === 'del') {
            this.map(function (ele) {
                const _Attrs = ele._KSAOS_COM_ELE_DATA || {};
                $.loop(key, function (k) {
                    if ($.isset(_Attrs[k]) || ele.hasAttribute('data-' + k)) {
                        const old = $.isset(_Attrs[k]) ? _Attrs[k] : ele.getAttribute('data-' + k);
                        $(ele).trigger('KSADOMchange', ['data.' + k, undefined, old]);
                        ele.removeAttribute('data-' + k);
                        delete _Attrs[k];
                    }
                });
            });
            return this;
        }

    }

    /**
     * 移除data-属性
     * 与jQuery用法相同
     * @param key
     * @returns {*}
     */
    K.removeData = function (key) {
        if (key) {
            this.data(key, null);
        }
        return this;
    }

    /**
     * 清空节点内容并注销后代事件，但不发送变更通知。
     * 供 empty/html 组合操作复用，避免一次 html 写入先广播空树中间态。
     * @param {HTMLElement} ele 目标元素
     */
    function emptyElement(ele) {
        // innerHTML 替换会丢弃全部后代；先注销这些节点上的 KSA 监听与登记。
        // 保留 ele 自身的事件，因为清空后父节点仍会继续使用并发送通知。
        cleanDomEventData(ele, false);
        ele.innerHTML = '';
    }

    /**
     * 清空节点
     * 与jQuery用法相同
     */
    K.empty = function () {
        this.map(function (ele) {
            const h = ele.innerHTML;
            emptyElement(ele);
            // 只通知父节点一次，不逐个触发后代 remove，避免改变既有组件观察行为。
            $(ele).trigger('KSADOMchange', ['html', '', h]);
        });
        return this;
    }

    /**
     * 获取控件规范化后的类型，兼容 ks-text、ks-checkbox 等自定义前缀。
     * @param {HTMLElement} ele 表单控件
     * @returns {String} 不含 ks- 前缀的类型
     */
    function inputType(ele) {
        const type = ele.getAttribute('type') || ele.type || 'text';
        return type.indexOf('ks-') === 0 ? type.substr(3) : type;
    }

    /**
     * 表单值的读写
     * 与jQuery用法相同；读取模式只取集合中首个可用表单元素
     * @param {*} [value] 传入且不为 null 时写入，也支持返回值的函数
     * @returns {*} 写入时返回当前集合；读取到单值时返回标量，SELECT 多选等多值场景返回数组
     */
    K.val = function (value) {
        //写入值
        if ($.isset(value) && value !== null) {
            this.map(function (ele, index) {
                if ($.inArray(ele.tagName, ['INPUT', 'SELECT', 'TEXTAREA'])) {
                    // 每个表单元素使用独立的写入值，避免函数返回值或 select 数组影响后续元素
                    let currentValue = value;
                    if ($.isFunction(value)) {
                        let oldvalue = ele.value;
                        if (ele.tagName == 'SELECT' && ele.multiple) {
                            // 多选 select 的旧值必须是全部选中项，而不是第一个 option 的值
                            oldvalue = [];
                            $.loop(ele.options, function (e) {
                                e.selected && oldvalue.push(e.value);
                            });
                        }
                        // 函数在每个元素上分别执行，this 为当前原生 DOM，并接收索引和该元素旧值
                        currentValue = value.call(ele, index, oldvalue);
                    }
                    //所有选中状态必须经过attr函数 否则无法完成变更事件触发
                    switch (ele.tagName) {
                        case 'INPUT':
                            const tp = inputType(ele);

                            if (tp === 'checkbox') {
                                const val = $(ele).attr('value');
                                if ($.isset(val)) {
                                    $(ele).checked($.isArray(currentValue) ? $.inArray(val, currentValue) : val == currentValue);
                                } else {
                                    $(ele).checked($.isObject(currentValue) ? $.isEmpty(currentValue) : !!currentValue);
                                }

                            } else if (tp === 'radio') {
                                $(ele).checked($(ele).attr('value') == currentValue);
                            } else {
                                ele.value = currentValue;
                            }
                            break;
                        case 'SELECT':
                            // 数组只在当前 select 的局部变量中规范化，不能回写到共享的 value
                            currentValue = $.isArray(currentValue) ? currentValue : [currentValue];
                            if (ele.options) {
                                $.loop(ele.options, function (option) {
                                    // inArray 默认返回 true/false；显式布尔化后再与当前状态比较。
                                    const selected = $.inArray(option.value, currentValue) !== false;
                                    // 单选时浏览器会自动把旧选项 property 改为 false，但其 attribute 可能仍残留。
                                    // 因此 property 或 attribute 任一不一致都要经过 attr() 同步并发送事件。
                                    if (selected !== option.selected || option.hasAttribute('selected') !== selected) {
                                        $(option).attr('selected', selected);
                                    }
                                });
                            }
                            $(ele).trigger('ksachange');//触发内部事件
                            break;
                        case 'TEXTAREA':
                            ele.value = currentValue;
                            break;
                        default:
                    }
                    // select 传入规范化后的数组，其他控件传入当前写入值
                    $(ele).trigger('KSADOMchange', ['val', currentValue]);
                }
            });
            return this;

            //获取值，如果有多个对象，则按数组顺序返回对应值
        } else {
            const t = [];
            const ele = this[0];
            if (!ele || ele.disabled) {
                return;
            }

            const tg = ele.tagName;
            switch (tg) {
                case 'INPUT':
                    const tp = inputType(ele);
                    if ($.inArray(tp, ['checkbox', 'radio'])) {
                        ele.checked && t.push(ele.value);
                    } else {
                        t.push(ele.value);
                    }

                    break;
                case 'SELECT':
                    $(ele).find('option:selected').map(function (e) {
                        t.push(e.value);
                    });
                    break;
                case 'TEXTAREA':
                    t.push(ele.value);
                    break;
                default:
            }
            if (t.length === 1) {
                return t[0];
            } else {
                return t;
            }
        }
    }

    /**
     * 写入或读取文本，读取时按集合顺序以换行拼接
     * 与jQuery用法相同
     * @param {String|Function} [value] 传入表示写入，函数可按索引和旧值返回文本
     * @returns {String|$} 读取时返回文本，写入时返回当前集合
     */
    K.text = function (value) {
        if ($.isset(value)) {
            this.map(function (ele, index) {
                const oldtxt = ele.textContent;
                const newtxt = $.isFunction(value) ? value.call(ele, index, oldtxt) : value;
                if (oldtxt != newtxt) {
                    ele.textContent = newtxt;
                    $(ele).trigger('KSADOMchange', ['html', newtxt, oldtxt]);
                }
            });
            return this;
        } else {
            const t = [];
            this.map(function (ele) {
                t.push(ele.textContent || '');
            });
            return t.join("\n");
        }
    };

    /**
     * 遍历所有直接子节点（包含文本节点）
     * 与jQuery用法相同
     * @returns {K} 子节点集合
     */
    K.contents = function () {
        return $(collectChildNodes(this));
    };

    /**
     * 写入或读取HTML源码
     * 与jQuery用法相同
     * @param {html|Node} value 传值表示写入
     * @returns {string|$}
     */
    K.html = function (value) {
        if ($.isset(value)) {
            this.map(function (ele, index) {
                const oldhtml = ele.innerHTML;
                const newhtml = $.isFunction(value) ? value.call(ele, index, oldhtml) : value;
                emptyElement(ele);
                $(ele).append(newhtml);
                $(ele).trigger('KSADOMchange', ['html', newhtml, oldhtml]);
            });
            return this;
        } else {
            const t = [];
            this.map(function (ele) {
                t.push(ele.innerHTML || ele.textContent);
            });
            return t.join("");
        }
    };
    /**
     * 读取集合中各元素的外层 HTML，并按集合顺序拼接
     * @returns {String} 外层 HTML 字符串
     */
    K.outerHtml = function () {
        const t = [];
        this.map(function (ele) {
            t.push(ele.outerHTML || ele.textContent);
        });
        return t.join("");
    };

    /**
     * 获取首个表单区域中的控件数据，支持 name 以 [] 结尾的多值字段及文件
     * 必须通过$选择器触发
     * @param {Boolean} [isFormData] 公开兼容参数，保留原签名；当前统一返回 FormData
     * @returns {FormData} 原生表单数据
     */
    K.formData = function (isFormData) {
        const ele = this[0];
        if (ele.tagName === 'FORM') {
            // 真实表单直接交给浏览器，保留 form 属性关联、fieldset 禁用等原生规则。
            return new FormData(ele);
        }

        // 非 form 容器手动构建，行为与原生 FormData 对齐。
        const fd = new FormData();
        $(ele).find('input, textarea, select').each((i, el) => {
            if (el.disabled || !el.name) return;
            const type = inputType(el);
            if ((type === 'radio' || type === 'checkbox') && !el.checked) return;
            if (type === 'file') {
                for (const file of el.files) fd.append(el.name, file);
                return;
            }
            if (el.tagName === 'SELECT' && el.multiple) {
                for (const option of el.selectedOptions) fd.append(el.name, option.value);
                return;
            }
            fd.append(el.name, el.value);
        });
        return fd;
    }

    /**
     * 获得一个form的表单数据
     * 与jQuery用法相同
     * @returns {*}
     */
    K.serialize = function () {
        const dt = this.formData();
        if (!$.isFormData(dt)) {
            // 兼容业务重写 formData() 后返回普通对象的情况。
            return $.urlGetString(dt, true);
        }
        // FormData 没有可枚举键，需逐项序列化并保留同名字段。
        const params = [];
        dt.forEach(function (value, key) {
            if (value === undefined || value === null) return;
            params.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
        });
        return params.join('&');
    }


    /**
     * 移除节点
     * 与jQuery用法相同
     * @returns {$}
     */
    K.remove = function () {
        this.map(function (ele) {
            const parent = ele.parentNode;
            if (parent) {
                parent.removeChild(ele);
                $(ele).trigger('KSADOMchange', ['remove']);
                // 移除后 ele.parentNode 已为空，必须通知移除前保存的父节点。
                $(parent).trigger('KSADOMchange', ['html']);
            }
            // remove 回调执行完后再注销事件，避免回调中的事件订阅被立即清掉
            cleanDomEventData(ele, true);
        });
        return this;
    }

    /**
     * 在节点之后添加
     * 与jQuery用法相同
     * @param {html|Node} html
     * @returns {this}
     */
    K.after = function (html) {
        return tempDom.call(this, html, function (ele, node) {
            if (ele.parentNode) {
                ele.parentNode.insertBefore(node, ele.nextSibling);
                $(ele).trigger('KSADOMchange', ['after', html]);
                //通知父级HTML变更
                $(ele.parentNode).trigger('KSADOMchange', ['html']);
            }
        }, true);
    }

    /**
     * 在节点之前添加
     * 与jQuery用法相同
     * @param {html|Node} html
     * @returns {this}
     */
    K.before = function (html) {
        return tempDom.call(this, html, function (ele, node) {
            if (ele.parentNode) {
                ele.parentNode.insertBefore(node, ele);
                $(ele).trigger('KSADOMchange', ['before', html]);
            }
        });
    }

    /**
     * 在节点内部最后添加
     * 与jQuery用法相同
     * @param {html|Node} html
     * @returns {this}
     */
    K.append = function (html) {
        return tempDom.call(this, html, function (ele, node) {
            if (!node) {
                return;
            }
            ele.appendChild(node);
            $(ele).trigger('KSADOMchange', ['append', html]);
        });
    }

    /**
     * 在节点内部最前面添加
     * 与jQuery用法相同
     * @param {html|Node} html
     * @returns {this}
     */
    K.prepend = function (html) {
        return tempDom.call(this, html, function (ele, node) {
            ele.insertBefore(node, ele.firstChild);
            $(ele).trigger('KSADOMchange', ['prepend', html]);
        }, true);
    }

    /**
     * 用指定dom包裹集合中的每个元素
     * 与jQuery用法相同
     * @param html
     * @returns {*}
     */
    K.wrap = function (html) {
        this.map(function (e, index) {
            const dom = $.dom($.isFunction(html) ? html.call(e, index) : html);
            $(e).after(dom);
            $(dom).html(e);
        });

        return this;
    }

    /**
     * 将集合中所有元素包裹在一个节点中（第一个顺序位置）
     * 与jQuery用法相同
     * @param html
     * @returns {*}
     */
    K.wrapAll = function (html) {
        // 空集合没有可包裹的第一个 DOM；直接返回，避免读取 undefined 或执行回调
        if (!this.length) {
            return this;
        }
        const first = this[0];
        // 函数回调与 wrap 一致：this 为当前原生 DOM；wrapAll 只处理第一个元素，因此索引固定为 0
        const content = $.isFunction(html) ? html.call(first, 0) : html;
        const dom = $(content);
        $(first).before(dom);
        // 把整个集合依次移入同一个包裹节点，而不是为每个元素分别创建包裹节点
        dom.html(this);
        return this;
    }

    /**
     * 将集合元素内部用指定节点包裹
     * 与jQuery用法相同
     * @param html
     * @returns {*}
     */
    K.wrapInner = function (html) {
        this.map(function (ele, index) {
            const $ele = $(ele);
            // 回调必须以当前原生 DOM 为 this；若传 KSA 对象，函数内将无法按 wrap 系列约定直接操作节点
            const content = $.isFunction(html) ? html.call(ele, index) : html;
            const dom = $(content);
            // 先取出原全部子节点（含文本节点）放入新包裹节点，再用包裹节点替换原内容
            dom.html($ele.contents());
            $ele.html(dom);
        });
        return this;
    }
// ====================== 尺寸 、位置 ====================== //

    /**
     * 读取首个元素的内容尺寸、外框尺寸或含 margin 的尺寸。
     * @param {K} collection 当前集合
     * @param {String} direction height 或 width
     * @param {Boolean} [outer] true 时保留 padding 和 border
     * @param {Boolean} [isMargin] true 时追加 margin
     * @returns {Number|undefined} 尺寸值，空集合返回 undefined
     */
    function readElementSize(collection, direction, outer, isMargin) {
        const dom = collection[0];
        if (!dom) {
            return;
        }
        if (dom === window || dom === document) {
            return direction === 'height'
                ? document.documentElement.clientHeight || document.body.clientHeight
                : document.documentElement.clientWidth || document.body.clientWidth;
        }

        const isHeight = direction === 'height';
        const fields = isHeight
            ? 'paddingBottom paddingTop borderBottomWidth borderTopWidth marginBottom marginTop'
            : 'paddingLeft paddingRight borderLeftWidth borderRightWidth marginLeft marginRight';
        const css = $.intval(collection.css(fields));
        let size = dom[isHeight ? 'offsetHeight' : 'offsetWidth'];
        if (!outer) {
            size -= isHeight
                ? css.paddingBottom + css.paddingTop + css.borderBottomWidth + css.borderTopWidth
                : css.paddingLeft + css.paddingRight + css.borderLeftWidth + css.borderRightWidth;
        }
        if (isMargin === true) {
            size += isHeight ? css.marginBottom + css.marginTop : css.marginLeft + css.marginRight;
        }
        return size;
    }

    /**
     * 设置返回元素高度
     * @param {boolean|number|String} [val] 省略时读取不含 padding/border 的内容高度，true 时读取外框高度；其他值为设置高度，数字自动补 px
     * @param {boolean} [isMargin] true 时读取结果包含 margin
     * @returns {number|$|undefined} 读取时返回高度，空集合返回 undefined；设置时返回当前集合
     */
    K.height = function (val, isMargin) {
        if (!$.isset(val) || val === true) {
            return readElementSize(this, 'height', val === true, isMargin);
        }
        this.css('height', $.isNumber(val) ? val + 'px' : val);
        return this;
    }

    /**
     * 设置返回元素宽度
     * @param {boolean|number|String} [val] 省略时读取不含 padding/border 的内容宽度，true 时读取外框宽度；其他值为设置宽度，数字自动补 px
     * @param {boolean} [isMargin] true 时读取结果包含 margin
     * @returns {number|$|undefined} 读取时返回宽度，空集合返回 undefined；设置时返回当前集合
     */
    K.width = function (val, isMargin) {
        if (!$.isset(val) || val === true) {
            return readElementSize(this, 'width', val === true, isMargin);
        }
        this.css('width', $.isNumber(val) ? val + 'px' : val);
        return this;
    }

    /**
     * 返回元素坐标
     * 用法与jQuery相同
     * @returns {{top: number, left: number}}
     */
    K.offset = function () {
        const ele = this[0];
        if (!ele) {
            return;
        }
        if (!ele.getClientRects().length) {
            return {
                top: 0,
                left: 0
            };
        }

        const rect = ele.getBoundingClientRect();
        const win = ele.ownerDocument.defaultView;
        return {
            top: rect.top + win.pageYOffset,
            left: rect.left + win.pageXOffset
        };
    }

    /**
     * 显示一个元素
     * 不支持任何参数
     * @returns {*}
     */
    K.show = function () {
        this.map(function (e) {

            e.style.display = '';
            const isnone = document.defaultView.getComputedStyle(e, null).display === 'none';
            e.style.display = isnone ? "block" : '';
            $(e).trigger('KSADOMchange', ['show']);
        });
        return this;
    }

    /**
     * 隐藏一个元素
     * 不支持任何参数
     * @returns {*}
     */
    K.hide = function () {
        this.map(function (e) {
            e.style.display = "none";
            $(e).trigger('KSADOMchange', ['hide']);
        });
        return this;
    }

    /**
     * 执行一个动画
     * @param {Number|Array<Number>} numbers 需要动画的数值，数字或数字数组
     * @param {Number} Atimes 动画时间（毫秒），默认 2000
     * @param {Function} callFunc 每帧动画回调函数
     *                参数1 = 根据numbers参数回调当前帧下的动画偏移值
     *                参数2 = 当前帧顺序值
     *                参数3 = 距离上一次的时间间隔（毫秒）
     * @returns {{}}
     * @constructor
     */
    $.AnimationFrame = function (numbers, Atimes, callFunc) {
        if (!$.AnimationFrameCache) {
            $.AnimationFrameCache = {_index: 0};
        }
        if (!numbers) {
            return;
        }
        Atimes = parseInt(Atimes || 0) || 2000;
        const id = $.AnimationFrameCache._index++;
        const aObj = $.AnimationFrameCache[id] = {};
        let _Atime = 0;//每帧间隔时间
        let _Aindex = 0; //帧顺序
        const numbersIsArr = $.isArray(numbers);

        // 按当前进度占总时长的比例计算本帧数值
        function _stepVal(val, time) {
            time = parseFloat(time).toFixed(0);
            const rate = Math.min((time / Atimes).toFixed(2), 1);
            //debug('完成度：'+(rate *100)+'%');
            return parseInt(val * rate);
        }

        let lastTime;  //上一帧时间戳；首帧尚未初始化时不能直接参与减法
        // 每一帧按已进行时间计算数值，并在完成或回调要求停止时清理动画
        function _thisRun(timestamp) {
            if (!aObj.start) {
                aObj.start = timestamp;
                // 首帧没有“上一帧”，以当前时间为基准，避免 timestamp-undefined 得到 NaN
                lastTime = timestamp;
            }
            //距离第一次的时间间隔
            const progress = parseInt(timestamp - aObj.start);
            let callNumber;
            // 每帧记录与上一帧的间隔，首帧间隔为 0 时不触发业务回调
            _Atime = parseInt(timestamp - lastTime);
            let callResult;
            if (_Atime > 0) {
                _Aindex++;
                if (numbersIsArr) {
                    callNumber = [];
                    // 遍历原始数值数组，逐元素生成本帧结果；不能遍历布尔值 numbersIsArr
                    $.loop(numbers, function (value) {
                        callNumber.push(_stepVal(value, progress));
                    });
                } else {
                    callNumber = _stepVal(numbers, progress);
                }
                callResult = callFunc.call('', callNumber, _Aindex, _Atime);
            }
            // 结束帧也执行回调，由 _stepVal 限制为目标值；返回 false 或到达时长后停止
            if (callResult === false || progress >= Atimes) {
                window.cancelAnimationFrame(aObj.AnimationID);
                delete $.AnimationFrameCache[id];
            } else {
                window.cancelAnimationFrame(aObj.AnimationID);
                aObj.AnimationID = window.requestAnimationFrame(_thisRun);
            }
            lastTime = timestamp;//记录最后一次触发时间
        }

        aObj.AnimationID = window.requestAnimationFrame(_thisRun);
        return aObj;
    }


    /**
     * 读取或设置滚动位置，供 scrollTop/scrollLeft 共用。
     * @param {K} collection 当前集合
     * @param {String} property scrollTop 或 scrollLeft
     * @param {*} val 目标位置；省略时读取
     * @param {Number|Boolean} animationTime 动画时间
     * @param {Boolean} parseTarget 是否先用 parseFloat 规范化目标值
     * @returns {Number|$} 读取值或当前集合
     */
    function scrollPosition(collection, property, val, animationTime, parseTarget) {
        if (!$.isset(val)) {
            const first = collection[0];
            const dom = first === document ? document.scrollingElement : first;
            return dom ? dom[property] : 0;
        }

        collection.map(function (ele) {
            const dom = ele === document ? document.scrollingElement : ele;
            const start = dom[property];
            const target = parseTarget ? parseFloat(val) : val;
            const distance = target - start;
            // 动画时间是整次调用的配置，不能因某个元素距离较近而改写共享参数。
            const duration = animationTime && Math.abs(distance) > 5
                ? (animationTime === true ? 500 : animationTime)
                : 0;
            if (duration) {
                $.AnimationFrame(distance, duration, function (callVal) {
                    if (Math.abs(callVal) > Math.abs(distance)) {
                        return false;
                    }
                    dom[property] = start + callVal;
                });
            } else {
                // 纵向保留 start + distance 的历史运算，横向直接写入规范化后的目标值。
                dom[property] = parseTarget ? target : start + distance;
            }
        });
        return collection;
    }

    /**
     * 设定被选元素滚动条垂直坐标
     * @param val 需要设置的坐标值
     * @param AnimationTime 动画时间（毫秒）
     * @returns {*}
     */
    K.scrollTop = function (val, AnimationTime) {
        return scrollPosition(this, 'scrollTop', val, AnimationTime, false);
    }

    /**
     * 滚动到底部触发回调
     * @param callFun 回调函数
     * @param Nus 触底多少距离触发 px 默认50
     */
    K.reachBottom = function (callFun, Nus) {
        Nus = Nus ? Nus : 50; //触底距离多少开始回调
        this.map(function (ele) {
            const isDom = ele === document;
            let isCall;
            let S;
            $(ele).scroll(function () {
                const ths = $(this);
                const scrollTop = ths.scrollTop();//滚动高度
                const viewH = ths.height(true); //可见高度
                const contentH = isDom ? $('html')[0].scrollHeight : this.scrollHeight;//内容高度
                const scY = Math.abs(scrollTop - (contentH - viewH));

                if (!isCall && scY < Nus) { //进入设定的触底距离后触发回调
                    callFun.call(ele, ele);
                    isCall = true;
                } else if (scY > Nus) {
                    S && window.clearTimeout(S);
                    S = window.setTimeout(function () {
                        isCall = false;
                    }, 300); //延迟解锁 消除抖动
                }
            });
        });
    }

    /**
     * 读取或设置被选元素滚动条横向坐标
     * @param {Number} [val] 需要设置的坐标值；省略时为读取
     * @param {Number|Boolean} [AnimationTime] 动画时间（毫秒），true 时使用 500 毫秒
     * @returns {Number|$} 读取时返回横向滚动值，设置时返回当前集合
     */
    K.scrollLeft = function (val, AnimationTime) {
        return scrollPosition(this, 'scrollLeft', val, AnimationTime, true);
    }

    const cssNumber = new Set([
        'animation-iteration-count', 'column-count', 'fill-opacity', 'flex-grow', 'flex-shrink', 'font-weight', 'grid-area', 'grid-column', 'grid-column-end', 'grid-column-start', 'grid-row', 'grid-row-end', 'grid-row-start', 'line-height', 'opacity', 'order', 'orphans', 'widows', 'z-index', 'zoom'
    ]);

    /**
     * 将 JS 风格 CSS 名转为连字符形式；-- 开头的自定义属性区分大小写，必须原样保留。
     * @param {String} key 原始样式名
     * @returns {String} CSS 属性名
     */
    function cssPropName(key) {
        return key.indexOf('--') === 0 ? key : key.replace(/[A-Z]/g, function (s) {
            return '-' + s.toLowerCase();
        });
    }

    /**
     * 设置或返回一个元素的css样式
     * 用法与jQuery相同
     * @param key css名称
     * @param value css值
     * @returns {{}|unknown}
     */
    K.css = function (key, value) {
        value = value === '' ? null : value;
        let sets;
        const gets = {};
        const keyIsObj = $.isObject(key);
        const isValue = $.isset(value);
        if (key) {
            if (!isValue && keyIsObj) {
                sets = key;
            } else if (isValue) {
                sets = {};
                sets[key] = value;
            }
            if (sets) {
                const styles = [];
                $.loop(sets, function (v, k) {
                    const property = cssPropName(k);
                    const sourceName = property.replace(/^(-moz-|-ms-|-webkit-|-o-|\+|_|\*)/ig, '');
                    const isCustomProperty = property.indexOf('--') === 0;
                    if (!isCustomProperty && !cssNumber.has(sourceName) && $.isNumber(v)) {
                        v = v + 'px';
                    }
                    styles.push({name: k, property: property, value: v});
                });
                this.map(function (e) {
                    let isEdit;
                    $.loop(styles, function (style) {
                        const oldv = e.style.getPropertyValue(style.property);
                        if (oldv != style.value) {
                            e.style.setProperty(style.property, style.value);
                            $(e).trigger('KSADOMchange', ['css.' + style.name, style.value, oldv]);
                            isEdit = 1;
                        }
                    });
                    isEdit && $(e).trigger('KSADOMchange', ['css']);
                });
                return this;
            }
            if (this[0]) {
                const getkeys = $.explode(' ', key, '');
                const sty = window.getComputedStyle(this[0], null);
                $.loop(getkeys, function (val) {
                    gets[val] = val.indexOf('--') === 0 ? sty.getPropertyValue(val) : sty[val];
                });
                if (getkeys.length === 1) {
                    return gets[getkeys[0]];
                }
                return gets;
            }
        }
    }

// ====================== 遍历 ====================== //

    /**
     * 循环函数
     * @param {object/array/NodeList/Number} dt
     * @param {function} fun 每次循环函数(value, key, index)
     * @param {string} actions 取值动作 first=只取第一个 last=只取最后一个
     * @returns {*}
     */
    $.loop = function (dt, fun, actions) {
        if (!dt) {
            return;
        }
        let i, val;
        if (dt instanceof $ || $.isArrayLike(dt)) {
            const length = dt.length;
            if (!length) {
                return;
            }
            for (i = 0; i < dt.length; i++) {
                val = dt[i];
                if ((actions && (actions === 'first' || (actions === 'last' && i === length - 1))) || fun(val, i, i) === true) {
                    return val;
                }
            }

        } else if ($.isNumber(dt)) {
            dt = Number(dt);
            const last = Math.floor(dt);
            for (i = 1; i <= dt; i++) {
                if ((actions && (actions === 'first' || (actions === 'last' && i === last))) || fun(i, i - 1, i - 1) === true) {
                    return i;
                }
            }
        } else if ($.isObject(dt)) {
            const keys = Object.keys(dt);
            const len = keys.length;
            for (i = 0; i < len; i++) {
                const k = keys[i];
                val = dt[k];
                if ((actions && (actions === 'first' || (actions === 'last' && i === len - 1))) || fun(val, k, i) === true) {
                    return val;
                }
            }
        }
    }

    /**
     * 遍历当前集合，回调中的 this 指向当前元素
     * @param {Function} callback 回调函数，参数为索引和当前元素
     * @returns {$} 当前集合
     */
    K.each = function (callback) {
        $.loop(this, function (ele, index) {
            callback && callback.call(ele, index, ele);
        });
        return this;
    }

    /**
     * 遍历集合并收集非 null、非 undefined 的回调结果；作为 K.map 且省略 elements 时返回 KSA 集合
     * @param {*} [elements] 待遍历集合；实例调用时可只传 callback
     * @param {Function} callback 回调函数，参数为值、键和序号
     * @returns {Array|K} 静态调用返回数组，实例调用返回 KSA 集合
     */
    $.map = K.map = function (elements, callback) {
        let isThis = false;
        if (!callback && $.isFunction(elements)) {
            callback = elements;
            elements = this;
            isThis = true;
        }
        let newArr = [], i = 0;
        $.loop(elements, function (val, k) {
            const r = callback.call(isThis ? val : window, val, k, i);
            if (r !== null && $.isset(r)) {
                newArr.push(r);
            }
            i++;
        });
        if (isThis) {
            newArr = $(newArr);
        }
        return newArr;
    }

    /**
     * 按数组 slice 参数截取当前集合
     * @param {...Number} [args] 开始索引和结束索引
     * @returns {K} 截取后的 KSA 集合
     */
    $.slice = K.slice = function () {
        return $([].slice.apply(this, arguments));
    }

    /**
     * 向当前集合末尾追加 DOM、KSA 集合或数组中的元素
     * @param {Node|$|Array} ele 要追加的元素或集合
     * @returns {$} 当前集合
     */
    K.push = function (ele) {
        const ths = this;
        const items = ele instanceof $ || $.isArray(ele) ? ele : [ele];
        let length = ths.length || 0;
        $.loop(items, function (item) {
            ths[length++] = item;
        });
        if (length) {
            ths.length = length;
        }
        return ths;
    }

    /**
     * 取匹配集合 顺序为n的节点
     * 支持以数字数组方式取
     * 与jquery用法相同
     * @param {number/array} n
     * @returns {*}
     */
    K.eq = function (n) {
        const isArr = $.isArray(n);

        const obj = $();
        this.map(function (e, i) {
            if ((isArr && $.inArray(i, n)) || (!isArr && i == n)) {
                obj.push(e);
            }
        });
        return obj;
    }

    /**
     * 获取指定元素在父级下的索引顺序值
     * 该方法不接受任何参数
     * @returns {number}
     */
    K.index = function () {
        const ele = this[0];
        const parent = ele && ele.parentNode;
        // 原实现的 parent()/children() 只接受元素节点，DocumentFragment 等父级仍返回 -1。
        if (parent && parent.nodeType === 1) {
            return Array.prototype.indexOf.call(parent.children, ele);
        }
        return -1;
    }

    /**
     * 取匹配集合第一个
     * 与jquery用法相同
     * @returns {any}
     */
    K.first = function () {
        return $(this[0]);
    }

    /**
     * 取匹配集合最后一个
     * 与jquery用法相同
     * @returns {any}
     */
    K.last = function () {
        const n = this.length > 1 ? this.length - 1 : 0;
        return $(this[n]);
    }

    /**
     * 检查集合中是否存在选择器范围
     * 与jquery用法相同
     * @param selector
     * @returns {boolean} 返回 false | true
     */
    K.is = function (selector) {
        let matched = false;
        $.loop(this, function (ele) {
            if (isSelectDom(ele, selector)) {
                matched = true;
                return true;
            }
        });
        return matched;
    }

    /**
     * 子孙遍历
     * 与jquery用法相同
     * @param selector
     * @returns
     */
    K.find = function (selector) {
        selector = selector || '*';
        const rdom = $();
        this.map(function (ele) {
            $.loop(selectorAll(ele, selector), function (el) {
                rdom.push(el);
            });
        });
        return rdom;
    }

    /**
     * 筛选集合中匹配选择器的元素并生成新集合
     * @param {String} [selector] 过滤选择器，默认 '*'
     * @returns {K} 匹配元素组成的新集合
     */
    K.filter = function (selector) {
        selector = selector || '*';
        return this.map(function (ele) {
            if (isSelectDom(ele, selector)) {
                return ele;
            }
        });
    }

    /**
     * 遍历直接子元素并按选择器筛选
     * 与jquery用法相同
     * @param {String} [selector] 过滤选择器，默认 '*'
     * @returns {K} 子元素集合
     */
    K.children = function (selector) {
        selector = selector || '*';
        const rdom = $();
        this.map(function (ele) {
            $.loop(ele.childNodes, function (el) {
                if (isSelectDom(el, selector)) {
                    rdom.push(el);
                }
            });
        });
        return rdom;
    }

    /**
     * 遍历集合中每个元素的全部直接子节点（包括文本节点）
     * @returns {K} 子节点集合
     */
    K.childAll = function () {
        return $(collectChildNodes(this));
    }

    /**
     * 所有同辈
     * 与jquery用法相同
     * @param selector
     * @returns {*}
     */
    K.siblings = function (selector) {
        selector = selector || '*';
        const rdom = $();
        this.map(function (ele) {
            // 脱离文档或已移除的节点没有父级，同辈集合为空。
            if (!ele.parentNode) {
                return;
            }
            //同父级下所有直接子级（不包含自己）
            $.loop(ele.parentNode.childNodes, function (el) {
                if (el != ele && isSelectDom(el, selector)) {
                    rdom.push(el);
                }
            });
        });
        return rdom;
    }

    /**
     * 父级
     * 与jquery用法相同
     * @param selector
     * @returns {*}
     */
    K.parent = function (selector) {
        selector = selector || '*';
        const rdom = $();
        this.map(function (ele) {
            const el = ele.parentNode;
            if (el !== ele && isSelectDom(el, selector)) {
                rdom.push(el);
            }
        });
        return rdom;
    }

    /**
     * 遍历所有祖先节点，并按选择器筛选
     * 与jquery用法相同
     * @param {String} [selector] 过滤选择器，省略时不过滤
     * @returns {K} 祖先节点集合
     */
    K.parents = function (selector) {
        return $(dir(this, 'parentNode', selector));
    }

    /**
     * 前一个元素
     * 与jquery用法相同
     * @param selector
     * @returns {*}
     */
    K.prev = function (selector) {
        selector = selector || '*';
        const rdom = $();
        this.map(function (ele) {
            if (isSelectDom(ele.previousElementSibling, selector)) {
                rdom.push(ele.previousElementSibling);
            }
        });
        return rdom;
    }

    /**
     * 往前所有元素
     * @param selector
     * @returns {*}
     */
    K.prevAll = function (selector, isAll) {
        return $(dir(this, isAll ? 'previousSibling' : 'previousElementSibling', selector));
    }

    /**
     * 下一个元素
     * 与jquery用法相同
     * @param selector
     * @returns {*}
     */
    K.next = function (selector) {
        selector = selector || '*';
        const rdom = $();
        this.map(function (ele) {
            if (isSelectDom(ele.nextElementSibling, selector)) {
                rdom.push(ele.nextElementSibling);
            }
        });
        return rdom;
    }

    /**
     * 之后所有元素
     * @param selector
     * @returns {*}
     */
    K.nextAll = function (selector, isAll) {
        return $(dir(this, isAll ? 'nextSibling' : 'nextElementSibling', selector));
    }


// ====================== 事件处理 ====================== //
    /**
     * 去掉事件名中的命名空间，得到原生事件名。
     * @param {String} eventName 完整事件名
     * @returns {String} 原生事件名
     */
    function nativeEventName(eventName) {
        return eventName.replace(/\..*/, '');
    }

    /**
     * 绑定事件
     * @param event 事件名称, 每个事件以空格分开，每个事件支持命名空间click.xx
     * @param selector
     * @param callback
     * @returns {$}
     */
    K.on = function (event, selector, callback) {
        if ($.isFunction(selector) && !callback) {
            callback = selector;
            selector = null;
        }
        callback = callback ? callback : function () {
            return false
        };
        event = event.split(/\s/);
        return this.each(function (_, ele) {
            let events = bindEventData.get(ele);

            $.loop(event, function (evn) {

                if (evn == 'ready') {
                    return $(document).ready(callback);
                }
                if (!events) {
                    events = {};
                    bindEventData.set(ele, events);
                }
                const useCapture = false;
                // 原生监听器负责路径补齐、禁用按钮拦截和委托匹配。
                const listener = function (e) {
                    //注册冒泡事件 e.stop
                    eventAddstopPropagation(e);
                    let target = e.target;
                    // Firefox 等环境没有 e.path；从 target 自身开始补齐祖先路径，
                    // 脱离文档的节点也必须包含 target，不能因没有 parentNode 而得到空数组。
                    if (!e.path || !e.path.length) {
                        e.path = [];
                        while (target) {
                            e.path.push(target);
                            target = target.parentNode;
                        }
                        if (e.path[e.path.length - 1] === document) {
                            e.path.push(window);
                        }
                    }

                    if (e.isStop) {
                        return false;
                    }
                    // 从实际点击目标向上找最近的按钮；不能等遍历到按钮后才记录，
                    // 否则先匹配到内部图标时，禁用判断会被选择器层级绕过。
                    for (let i = 0; i < e.path.length; i++) {
                        if (e.path[i].nodeName === 'KS-BTN') {
                            if ($(e.path[i]).disabled()) {
                                return false;
                            }
                            break;
                        }
                    }
                    const args = arguments;
                    //如果存在选择器则遍历所有触发路径
                    if (selector) {
                        const els = selectorAll(ele, selector);
                        for (let i = 0; i < e.path.length; i++) {
                            const val = e.path[i];
                            if (e.isStop) break;
                            if ($.inArray(val, els)) {
                                if (callback.apply(val, args) === false) {
                                    e.stop();
                                }
                            }
                        }
                    } else {
                        if (callback.apply(ele, args) === false) {
                            e.stop();
                        }
                    }
                };
                if (!events[evn]) {
                    events[evn] = [];
                }
                events[evn].push({
                    callback: callback,
                    selector: selector,
                    useCapture: useCapture,
                    listener: listener
                });
                /*
				addEventListener
				参数1 = 事件名称
				参数2 = 回调函数
				参数3 = true = 事件句柄在捕获阶段执行 false = 默认。事件句柄在冒泡阶段执行
				 */
                ele.addEventListener(nativeEventName(evn), listener, useCapture);
            })
        });
    };
    /**
     * 解除绑定事件
     * @param event 事件名称 on绑定的事件名称
     * @param callback
     * @returns {$}
     */
    K.off = function (event, callback) {
        const isCall = callback ? 1 : 0;
        callback = callback ? callback : function () {
            return false
        };
        event = $.explode(' ', event, '');
        this.map(function (ele) {
            const events = bindEventData.get(ele);
            $.loop(event, function (evn) {
                const eventKey = evn; //登记表保留完整事件名，原生监听才去掉命名空间
                const evnDt = events && events[eventKey] ? events[eventKey] : null;
                evn = nativeEventName(evn);
                if (evnDt) {
                    //如果没有指定 需删除的事件 则遍历删除所有
                    let hasListener = false;
                    $.loop(evnDt, function (val, i) {
                        if (val && (!isCall || val.callback === callback)) {
                            ele.removeEventListener(evn, val.listener, val.useCapture);
                            evnDt[i] = null;
                        } else if (val) {
                            hasListener = true;
                        }
                    });
                    if (!hasListener) {
                        delete events[eventKey];
                    }
                } else {
                    ele.removeEventListener(evn, callback, false);
                    ele.removeEventListener(evn, callback, true);
                }
            })
            if (events && $.isEmpty(events)) {
                bindEventData.delete(ele);
            }

        });
        return this;
    };
    /**
     * hover事件
     * @param a
     * @param b
     * @returns {*}
     */
    K.hover = function (a, b) {
        return this.mouseenter(a).mouseleave(b || a);
    }
    /**
     * 绑定只触发一次的事件，事件字符串中的每个事件名分别计数
     * @param {String} event 事件名称，多个以空格分隔，支持命名空间
     * @param {Function} callback 首次触发时执行的回调
     * @returns {$} 当前集合
     */
    K.one = function (event, callback) {
        callback = callback ? callback : function () {
            return false;
        };
        const events = $.explode(' ', event, '');
        this.each(function (_, ele) {
            $.loop(events, function (evn) {
                const handler = function () {
                    // 只解除当前元素、当前事件对应的本次包装监听
                    $(ele).off(evn, handler);
                    return callback.apply(this, arguments);
                };
                $(ele).on(evn, handler);
            });
        });
        return this;
    }
    /**
     * 绑定 select 事件；不传函数时触发首个元素的 select 方法
     * @param {Function} [func] 事件回调，第二个参数为当前选中的文本
     */
    K.select = function (func) {
        if ($.isset(func)) {
            if (!$.isFunction(func)) {
                return;
            }
            this.on('select', function (evn) {

                const txt = window.getSelection ? window.getSelection().toString() : document.selection.createRange().text;
                func.call(this, evn, txt);
            });
        } else {
            this.map(function (ele) {
                if ($.isFunction(ele.select)) {
                    ele.select();
                }
            });
        }
    }

    /**
     * 长按事件（移动端）
     * Author: cr180.com <cr180@cr180.com>
     */
    K.touchlong = function (fun, moveFun, endFun) {
        let S, x = 0, y = 0;
        let lastX = 0, lastY = 0;
        this.on('touchstart touchmove touchend mousedown mouseup mouseout mouseleave', function (e) {

            if ($.inArray(e.type, ['touchstart', 'mousedown'])) {
                if (e.type == 'touchstart') {
                    x = (e.targetTouches ? e.targetTouches[0].pageX : e.pageX) || 0;
                    y = (e.targetTouches ? e.targetTouches[0].pageY : e.pageY) || 0;
                }
                e.stop();
                S = setTimeout(function () {
                    e.ksaX = x;
                    e.ksaY = y;
                    fun.call(e.target, e);
                    //移动事件
                    $(document).on('touchmove.touchlong mouseleave.touchlong', function (me) {
                        lastX = (me.targetTouches ? me.targetTouches[0].pageX : me.pageX) || 0;
                        lastY = (me.targetTouches ? me.targetTouches[0].pageY : me.pageY) || 0;
                        me.ksaX = lastX;
                        me.ksaY = lastY;
                        moveFun && moveFun.call(e.target, me); //this指向触发元素 回调参数为当前坐标最顶层DOM
                    });

                    //结束
                    $(document).on('touchend.touchlong mouseup.touchlong', function (de) {

                        const _dom = document.elementFromPoint(lastX, lastY);
                        de.ksaX = lastX;
                        de.ksaY = lastY;
                        endFun && endFun.call(e.target, de); //this指向触发元素 回调参数为当前坐标最顶层DOM
                        $(document).off('touchmove.touchlong mouseleave.touchlong touchend.touchlong mouseup.touchlong');
                    });
                }, 400);
            } else if ($.inArray(e.type, ['touchmove', 'mouseleave'])) {
                const x1 = (e.changedTouches ? e.changedTouches[0].pageX : e.pageX) || 0;
                const y1 = (e.changedTouches ? e.changedTouches[0].pageY : e.pageY) || 0;
                if (Math.abs(x1 - x) > 25 || Math.abs(y1 - y) > 25) {
                    clearTimeout(S);
                }
            } else {
                clearTimeout(S);
            }
        });
        return this;
    }

    /**
     * 触摸过程回调
     * @param startFun 触摸开始回调函数
     * @param moveFun 触摸过程回调函数
     * @param endFun 触摸结束回调函数
     * @param path 触摸方向控制 X=仅横向 Y=仅纵向 null=不控制
     * @returns {*}
     */
    K.touch = function (startFun, moveFun, endFun, path) {
        let X = 0, Y = 0, action, isRun, moveTime;
        const touchNames = 'ontouchstart' in document.documentElement ? 'touchstart touchmove touchend' : 'mousedown mousemove mouseup';
        let startEvent;
        this.on(touchNames, function (e) {
            startEvent = e;
            let ex = 0, ey = 0, cx = 0, cy = 0;
            //鼠标或手指按下
            if ($.inArray(e.type, ['touchstart', 'mousedown'])) {
                X = ex = (e.targetTouches ? e.targetTouches[0].pageX : e.pageX) || 0;
                Y = ey = (e.targetTouches ? e.targetTouches[0].pageY : e.pageY) || 0;
                startFun && startFun.call('', e, {currentX: ex, currentY: ey, startX: X, startY: Y});
                isRun = true;
                moveTime = e.timeStamp;
                //鼠标或手指在元素上移动
            } else if (isRun && $.inArray(e.type, ['touchmove', 'mousemove'])) {
                ex = (e.targetTouches ? e.targetTouches[0].pageX : e.pageX) || 0;
                ey = (e.targetTouches ? e.targetTouches[0].pageY : e.pageY) || 0;


                cx = ex - X;
                cy = ey - Y; //得到xy终点坐标
                //滑动距离必须超过10个像素时才触发
                if (!action && (Math.abs(cx) > 8 || Math.abs(cy) > 8)) {
                    const ages = $.rightTriangleAge(cx, cy);
                    //滑动角度判断 15度以内为左右滑动
                    if (ages.scale < 15) {
                        action = cx > 0 ? 'right' : 'left';
                    } else {
                        action = cy > 0 ? 'down' : 'up';
                    }
                }
                //动作存在 回调
                if (action) {
                    moveFun && moveFun.call('', e, {
                        action: action,
                        moveX: cx,
                        moveY: cy,
                        currentX: ex,
                        currentY: ey,
                        startX: X,
                        startY: Y
                    });
                }
                //阻止冒泡
                if (!path || (path === 'X' && $.inArray(action, ['left', 'right'])) || path === 'Y' && $.inArray(action, ['up', 'down'])) {
                    return false;
                }

                //鼠标或手指在元素上释放（离开）
            } else if (isRun) {
                ex = (e.changedTouches ? e.changedTouches[0].pageX : e.pageX) || 0;
                ey = (e.changedTouches ? e.changedTouches[0].pageY : e.pageY) || 0;
                cx = ex - X;
                cy = ey - Y; //得到xy终点坐标
                const mTime = e.timeStamp - moveTime;//整个触摸过程的时间
                const isX = $.inArray(action, ['left', 'right']), isY = $.inArray(action, ['up', 'down']);
                const //横向移动比例
                    scaleX = (Math.abs(cx) / $(this).width(true) * 100),
                    scaleY = (Math.abs(cy) / $(this).height(true) * 100); //纵向移动比例
                //如果触摸时间超过800ms 移动比例必须超过50%才算一个动作
                if (mTime >= 800 && ((isX && scaleX < 50) || (isY && scaleY < 50))) {
                    action = '';
                }
                if (!path || (path === 'X' && isX) || path === 'Y' && isY) {
                    endFun && endFun.call('', e, {
                        action: action,
                        moveX: cx,
                        moveY: cy,
                        currentX: ex,
                        currentY: ey,
                        startX: X,
                        startY: Y,
                        scaleX: scaleX,
                        scaleY: scaleY
                    });
                }


                X = 0;
                Y = 0;
                action = null;
                isRun = null;

            }
        });
        return this;
    }

    /**
     * 创建一个自定义事件
     * @param name
     * @constructor
     */
    $.Event = function (name) {
        let events;
        try {
            events = new Event(name, {bubbles: true, cancelable: true});
        } catch (e) {
            events = document.createEvent('Events');
            events.initEvent(name, true, true);
        }
        eventAddstopPropagation(events);
        return events;
    }

    /**
     * 给指定元素绑定一个自定义事件
     * @param name 事件名称
     * @param func 回调函数
     * @param useCapture  addEventListener第三个参数
     * @param isRun 是否立即执行
     * @param runDel 立即执行后是否删除
     */
    K.addEvent = function (name, func, useCapture, isRun, runDel) {
        this.map(function (ele) {
            const eEvn = $.Event(name);
            ele.addEventListener(name, func, useCapture);
            if (isRun) {
                ele.dispatchEvent(eEvn);
            }
            if (runDel) {
                $(ele).removeEvent(name, func, useCapture);
            }
        });
        return this;
    }

    /**
     * 从集合中的每个元素移除原生事件监听
     * @param {String} name 绑定时使用的事件名称
     * @param {Function} func 绑定时的触发函数
     * @param {Boolean} useCapture addEventListener 第三个参数
     */
    K.removeEvent = function (name, func, useCapture) {
        this.map(function (ele) {
            ele.removeEventListener(name, func, useCapture);
        });
    }

    /**
     * 在集合每个元素上触发事件，可携带 KSA 自定义回调参数
     * @param {String} event 事件名称
     * @param {*} [args] 写入事件对象 KSAcallbackArgs 的附加参数
     * @returns {$} 当前集合
     */
    K.trigger = function (event, args) {
        this.map(function (ele) {
            if ($.isFunction(ele[event.type])) {
                ele[event.type]();
            } else {
                const e = $.Event(event);
                e.KSAcallbackArgs = args;
                ele.dispatchEvent(e);
            }
        });
        return this;
    }

    /**
     * 绑定 submit 回调，或在未传回调时触发 submit
     * @param {Function} [callFun] submit 事件处理函数
     * @returns {$} 当前集合
     */
    K.submit = function (callFun) {
        if (callFun) {
            return this.on('submit', callFun);
        } else {
            return this.trigger('submit');
        }
    }

    /**
     * 根据两个直角边长推测三角度数
     * 必须是直角
     * @param {Number} a 一条直角边长度或横向位移
     * @param {Number} b 另一条直角边长度或纵向位移
     * @returns {Object} 包含 scale、三边长度 c 及各角度 age 的结果
     */
    $.rightTriangleAge = function (a, b) {
        //已知四个坐标组成直角四边形 根据勾股定理推测出直角三角形后得到每个角的角度
        a = Math.abs(a); //取绝对值
        b = Math.abs(b); // 取绝对值
        const c = Math.sqrt(a * a + b * b); //求c边长
        //余弦定理 求bc的弧度
        let bc = Math.acos((a * a + c * c - b * b) / (2.0 * a * c));
        //bc弧度转角度 得到结束坐标端三角度数
        bc = parseInt((bc / Math.PI * 180) * 10000) / 10000;
        //ac角度 = 90 - bc角度
        const ac = 90 - bc;
        return {scale: bc, a: a, b: b, c: c, age: {ab: 90, ac: ac, bc: bc}};
    }
    /**
     * 解析当前或指定 URL，可选合并查询参数并重新生成 url
     * @param {String} [url] 待解析地址，省略时使用 location.href
     * @param {String|Object} [param] 需要合并的查询参数
     * @returns {Object} 包含 origin、pathname、search、hash、paths、get 等字段的解析结果
     */
    $.url = function (url, param) {
        const raw = url || location.href;              // 空则取当前地址，统一按绝对地址处理

        // 先切 hash、search，剩下的 pathPart 含 authority + pathname
        const hi = raw.indexOf('#');
        const noHash = hi < 0 ? raw : raw.slice(0, hi);
        const qi = noHash.indexOf('?');
        const pathPart = qi < 0 ? noHash : noHash.slice(0, qi);

        const P = {
            url: raw,
            origin: '', https: false, host: '', port: '',
            pathname: pathPart,                         // 默认按相对地址处理
            search: qi < 0 ? '' : noHash.slice(qi),
            paths: [], get: {},
            hash: hi < 0 ? '' : raw.slice(hi)
        };

        // authority 前缀：scheme://host 或 //host；没匹配上说明是相对地址
        const m = pathPart.match(/^((?:[a-z][a-z0-9+.-]*:)?\/\/[^/?#]+)/i);
        let prefix = '';
        if (m) {
            prefix = m[1];
            const u = new URL(raw, location.origin);
            const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);   // 区分显式 scheme 与协议相对
            P.host = u.hostname;
            P.port = u.port;
            P.https = hasScheme && u.protocol === 'https:';
            P.origin = hasScheme ? u.origin : '//' + u.host;
            P.pathname = pathPart.slice(prefix.length);           // 去掉 authority，剩下路径
        }

        P.get = $.urlGetObject(P.search);
        if (param && !$.isEmpty(param)) {
            param = $.isString(param) ? $.urlGetObject(param) : param;
            P.get = $.arrayMerge(P.get, param);
            P.search = $.isEmpty(P.get) ? '' : '?' + $.urlGetString(P.get, true);
            P.url = prefix + P.pathname + P.search + P.hash;      // 相对地址 prefix 为空，原样保留
        }

        P.paths = P.pathname.split('/').filter(Boolean);
        return P;
    };
    /**
     * 合并查询参数并返回新的 URL
     * @param {String} url 需要添加参数的 URL
     * @param {String|Object} query 查询参数字符串或对象
     * @returns {String} 处理后的 URL
     */
    $.urlAdd = function (url, query) {
        return $.url(url, query).url;
    }

    /**
     * URL GET条件转对象
     * @param url
     * @returns {{}}
     */
    $.urlGetObject = function (url) {
        const param = {};
        if ($.isString(url)) {
            // 只去掉开头一个 ?，不解析完整 URL；urlAdd 的字符串参数也可能直接传入 a=1
            if (url.substr(0, 1) == '?') {
                url = url.substr(1);
            }
            $.loop(url.split("&"), function (item) {
                const equalIndex = item.indexOf('=');
                // 无 '=' 或等号后为空的项继续忽略；键名不做解码
                if (equalIndex === -1 || equalIndex === item.length - 1) {
                    return;
                }
                const key = decodeURIComponent(item.slice(0, equalIndex));
                // 第一个 '=' 后的内容全部保留；重复键由后者覆盖
                param[key] = decodeURIComponent(item.slice(equalIndex + 1));
            });
        }
        return param;
    }

    /**
     * 对象转为url GET条件
     * @param {Object} url 待序列化的查询参数对象
     * @param {Boolean} [isEncode] 是否对参数值执行 encodeURIComponent
     * @returns {String} 不含开头问号的查询字符串
     */
    $.urlGetString = function (url, isEncode) {
        let str = '';
        if ($.isObject(url)) {
            const u = [];
            $.loop(url, function (value, key) {
                if (value === undefined || value === null) return;
                if (isEncode) {
                    key = encodeURIComponent(key);
                    value = encodeURIComponent(value);
                }
                key && u.push(key + "=" + value);
            });
            str = $.implode('&', u);
        }
        return str;
    }

// ====================== AJAX ====================== //


    /**
     * 数据 转 FormData
     * @param data json数据 或 element-form
     * @returns {FormData|null}
     */
    $.toFormData = function (data) {
        //检查this是否有表单
        if (!data || !$.isObject(data)) return null;
        if (this.isFormEle(data)) {
            return new FormData(data);
        }
        if ($.isFormData(data)) return data;
        //json转表单
        const fd = new FormData();
        $.loop(data, (val, key) => {
            if ($.isBinaryObj(val)) {
                fd.append(key, val, val.name);
            } else if ($.isObject(val)) {
                $.loop(val, function (v, k) {
                    fd.append(key + '[' + k + ']', v);
                });
            } else {
                fd.append(key, val);
            }
        });
        return fd;
    };

    /**
     * ajax 方法，API 与 jQuery.ajax 基本一致
     * 注：data 不做二次处理，直接放入 FormData 提交，POST 时支持文件与参数同时传，无需额外设置
     *
     * @param {Object} option 配置对象
     * @param {string}   [option.type='GET']     请求方法：GET / POST / JSON（JSON 表示以 application/json 发送 option.data）
     * @param {string}   option.url              请求地址
     * @param {Object|FormData} [option.data]    请求参数；对象会被自动转为 FormData（POST）或拼到 URL（GET）
     * @param {Object}   [option.header]         自定义请求头键值对（注意：不是 jQuery 的 headers）
     * @param {string}   [option.dataType='html'] 期望响应类型：html/text/xml/json
     * @param {boolean}  [option.async=true]     是否异步；false 时为同步请求
     * @param {number}   [option.timeout=0]      超时毫秒数；>0 且异步时才生效
     * @param {boolean}  [option.withCredentials=false] 是否携带跨域凭证(cookie)
     * @param {Function} [option.beforeSend]     open 和请求头设置完成后调用，可拿到 xhr，返回 false 可取消发送
     * @param {Function} [option.progress]       上传进度回调，入参 percent(0-100)
     * @param {Function} [option.downloadProgress]下载进度回调，入参 percent(0-100)
     * @param {Function} [option.success]        成功回调（2xx），this=XHR，入参 (data)；JSON 解析失败时 data=null，仍进入此回调
     * @param {Function} [option.error]          失败回调，this=XHR，入参 (data, status, statusText) 补充状态文本、区分超时标记
     * @param {Function} [option.complete]       完成回调（成功/失败/超时都触发），this=XHR，入参 (data, status, statusText)
     * @return {xhr} xhr实例，外部可主动abort取消请求
     */
    $.ajax = function (option) {
        let getType = option.type ? option.type.toUpperCase() : 'GET';
        const headers = option.header || {};
        let dataType = option.dataType ? option.dataType.toLowerCase() : 'html';

        let responseData;
        if ($.isObjectPlain(option.data)) {
            option.data = Object.assign({}, option.data);
        } else if (!option.data) {
            option.data = {};
        }
        option.async = option.async === undefined ? true : option.async;
        option.progress = option.progress ? option.progress : null;
        //默认关闭跨域凭证
        option.withCredentials = !!option.withCredentials;

        //JSON分支不再强制覆盖外部传入的dataType
        if (getType === 'POST') {
            if (!(option.data instanceof FormData)) {
                option.data = $.toFormData(option.data);
            }
        } else if (getType === 'GET') {
            option.url = $.urlAdd(option.url, option.data);
        } else if (getType === 'JSON') {
            headers['Content-Type'] = 'application/json';
            option.data = JSON.stringify(option.data);
            getType = 'POST';
        }

        const A = new XMLHttpRequest();
        //开启跨域凭证携带
        A.withCredentials = option.withCredentials;

        //上传进度
        if (A.upload) {
            A.upload.addEventListener('progress', function (event) {
                if (event.lengthComputable && option.progress) {
                    option.progress(Math.round((event.loaded / event.total) * 100));
                }
            });
        }
        //下载进度监听
        A.addEventListener('progress', function (event) {
            if (event.lengthComputable && option.downloadProgress) {
                const percent = Math.round((event.loaded / event.total) * 100);
                option.downloadProgress(percent);
            }
        });

        A.open(getType, option.url, option.async);

        $.loop(headers, function (val, k) {
            A.setRequestHeader(k, val);
        });

        //beforeSend钩子，返回false终止请求
        if ($.isFunction(option.beforeSend)) {
            const canSend = option.beforeSend.call(A, A);
            if (canSend === false) {
                return A;
            }
        }

        let timer = null;
        let isTimeout = false; //超时标记
        let result = null;
        A.onreadystatechange = function () {
            if (A.readyState !== 4) return;
            // 响应头或部分正文到达时 readyState 也会变化，只有完成后才能撤销超时保护。
            timer && clearTimeout(timer);
            result = A.responseText;
            let statusText = A.statusText;
            //超时优先标记
            if (isTimeout) {
                $.isFunction(option.error) && option.error.call(A, result, 'timeout', statusText);
            } else if (A.status >= 200 && A.status < 300) {
                if (dataType === 'xml') {
                    result = A.responseXML;
                } else if (dataType === 'json') {
                    try {
                        result = JSON.parse(result);
                    } catch (e) {
                        result = null;
                    }
                }
                $.isFunction(option.success) && option.success.call(A, result);
            } else {
                //把原生status、statusText透出
                $.isFunction(option.error) && option.error.call(A, result, A.status, statusText);
            }
            option.complete && option.complete.call(A, result, A.status, A.statusText);
        };

        //超时处理
        if (option.async !== false && option.timeout > 0) {
            timer = setTimeout(function () {
                isTimeout = true;
                A.abort();
            }, option.timeout);
        }

        A.send(option.data);
        return A;
    };

    /**
     * POST 快速ajax请求
     * @param {string} url 请求地址
     * @param {Object|FormData} [data={}] 请求参数
     * @param {Function|null} [successFunc=null] 成功回调
     * @param {Function|null} [errorFunc=null] 失败回调
     * @param {boolean} [isJson=true] 返回内容是否解析为JSON
     * @param {Function|null} [progressFunc=null] 上传进度回调
     * @param {boolean} [isSync=false] 是否同步请求
     * @param {number} [timesout=0] 超时毫秒
     * @param {boolean} [withCredentials=false] 跨域携带cookie
     * @param {Function|null} [beforeSendFunc=null] 发送前钩子
     */
    $.ajaxPost = function (url, data = {}, successFunc = null, errorFunc = null, isJson = true, progressFunc = null, isSync = false, timesout = 0, withCredentials = false, beforeSendFunc = null) {
        const opt = {
            type: 'POST',
            url: url,
            data: data,
            async: !isSync,
            dataType : isJson ? 'json' : '',
            timeout: timesout,
            progress: progressFunc,
            success: successFunc,
            error: errorFunc,
            withCredentials: withCredentials,
            beforeSend: beforeSendFunc
        };
        return $.ajax(opt);
    };

    /**
     * GET 快速ajax请求
     * @param {string} url 请求地址
     * @param {Function|null} [successFunc=null] 成功回调
     * @param {Function|null} [errorFunc=null] 失败回调
     * @param {boolean} [isJson=true] 返回内容是否解析为JSON
     * @param {boolean} [isSync=false] 是否同步请求
     * @param {number} [timesout=0] 超时毫秒
     * @param {boolean} [withCredentials=false] 跨域携带cookie
     * @param {Function|null} [beforeSendFunc=null] 发送前钩子
     */
    $.ajaxGet = function (url, successFunc = null, errorFunc = null, isJson = true, isSync = false, timesout = 0, withCredentials = false, beforeSendFunc = null) {
        const opt = {
            type: 'GET',
            url: url,
            async: !isSync,
            dataType : isJson ? 'json' : '',
            timeout: timesout,
            success: successFunc,
            error: errorFunc,
            withCredentials: withCredentials,
            beforeSend: beforeSendFunc
        };
        return $.ajax(opt);
    };


// ====================== 元素监听 ====================== //


    /**
     * 获取调用此函数的参数名与参数值
     * @param Args
     */
    $.getIncludeFunc = function (Args) {
        let argsNames = Args.callee.toString().match(/^function(\s[^(]+)?\(([^)]+)?\){/);
        if (argsNames && argsNames[2]) {
            const dt = {};
            argsNames = $.explode(',', argsNames[2], '');
            $.loop(argsNames, function (v, k) {
                v = v.trim();
                dt[v] = Args[k];
            });
            return dt;
        }
    }

    /***
     * setTimeout防重复
     * @param skey 唯一标示，作为防重复依据
     * @param func 回调函数
     * @param time 时间
     */
    $.setTimeout = function (skey, func, time) {
        if (!this.setTimeoutMap) {
            this.setTimeoutMap = {};
        }
        if (this.setTimeoutMap[skey]) {
            window.clearTimeout(this.setTimeoutMap[skey]);
            delete this.setTimeoutMap[skey];
        }
        this.setTimeoutMap[skey] = window.setTimeout(func, time);
    }

    // 按业务 key 保存自增序号；不同 key 独立计数，用于生成进度条、动画等局部唯一标识
    const autoIDMap = Object.create(null);
    /**
     * 根据key获得一个自增ID
     * @param key
     * @returns {number}
     */
    $.autoID = function (key) {
        if (!autoIDMap[key]) {
            autoIDMap[key] = 0;
        }
        return autoIDMap[key]++;
    };

    /**
     * 对象的唯一ID累加变量
     */
    let _KSAobjectIDIndex = 1;

    /**
     * 获取、设置或删除对象的唯一 ID，支持 DOM、普通对象、数组和函数
     * @param {*} obj 目标对象
     * @param {*} [newID] 传入时设置新 ID；传入空字符串时删除已有 ID
     * @returns {Number|undefined} 对象当前的 ID；部分不支持的类型或删除路径可能返回 undefined
     */
    $.objectID = function (obj, newID) {
        if ($.isWindow(obj)) {
            return 0;
        }
        if (!obj || (typeof obj !== 'object' && typeof obj !== 'function')) {
            return;
        }
        if (newID === '') {
            objectIDs.delete(obj);
            return;
        }
        if ($.isset(newID)) {
            objectIDs.set(obj, newID);
            return newID;
        }
        if (!objectIDs.has(obj)) {
            objectIDs.set(obj, _KSAobjectIDIndex++);
        }
        return objectIDs.get(obj);
    }
// ====================== TPL模板语法 ====================== //
    /**
     * 调用 Vue.set 为响应式对象新增或更新属性，参数与 Vue.set 一致
     */
    $.tplSet = function () {
        Vue.set.apply(Vue, arguments);
    }
    /**
     * 调用 Vue.delete 删除响应式对象属性，参数与 Vue.delete 一致
     */
    $.tplDelete = function () {
        Vue.delete.apply(Vue, arguments);
    }

    /**
     * 初始化 KSA 模板，转换 if/loop 等模板语法并交给 Vue 渲染
     * @param {Object} Config Vue 配置，另支持 el、tpl、init 等 KSA 约定字段
     * @returns {Object} Vue 实例
     */
    $.tpl = function (Config) {
        if (!$.__VUEignoredElements) {
            $.__VUEignoredElements = true;
            Vue.config.ignoredElements = [
                'ks-collapse', 'ks-collapse-title', 'ks-card', 'ks-card-title',
                'ks-input-group', 'ks-btn', 'ks-tag', 'ks-form', 'ks-form-item',
                'ks-row', 'ks-col', 'ks-empty', 'ks-page', 'ks-drop', 'ks-tab',
                'ks-tab-item', 'ks-alert', 'ks-progress', 'ks-price', 'ks-star',
                'ks-announcement'
            ];
            // 注册一个全局自定义指令 `v-ks-select`
            Vue.directive('ks-select', {
                // 当被绑定的元素插入到 DOM 中时……
                inserted(el, binding, vnode) {
                    // $(el).trigger('input').trigger('change').trigger('KSADOMchange', ['attr.val', binding.value, '']);
                },
                componentUpdated(el, binding, vnode) {
                    if (binding.value != binding.oldValue) {
                        $(el).trigger('input').trigger('change').trigger('KSADOMchange', ['attr.val', binding.value, binding.oldValue]);
                    }
                }
            });
        }
        let originalEL; //原始节点
        let eleIsSript;
        if (Config.el) {
            originalEL = $(Config.el);
            eleIsSript = originalEL[0].tagName === 'SCRIPT';
            if (!Config.tpl) {
                Config.tpl = originalEL.html();
            }
        }
        Config.methods = Config.methods ? Config.methods : {};
        const renderFunc = Config.render;
        delete Config.render;
        const _Rn = {
            Template: Config.tpl.trim(),
            el: '',
            // 先转换模板，再创建 Vue 实例并在渲染完成后移除非包裹节点
            init: function () {
                const ts = this;
                ts.formatHTML();
                Config.mounted = function () {

                    Config.methods.$data = Config.data;

                    this.methods = Config.methods;

                    Config.init && Config.init.apply(this, [Config, originalEL]);

                    Config.el = originalEL;

                    this.$nextTick(function () {
                        const eles = [].slice.call(this.$el.childNodes);
                        $(this.$el).after(eles).remove(); //渲染完成
                        renderFunc && renderFunc.call(Config, originalEL);
                    });
                }
                Config.el = this.el;
                return new Vue(Config);
            },
            // 将 KSA 的 if、loop、else 等简写转换为 Vue 模板指令
            formatHTML: function () {
                let code = '<div>' + this.Template + '</div>';
                //规整语法 去掉{{}}里面的空白字符
                code = code.replace(/{{(.*?)}}/g, function () {
                    let str = arguments[1].trim();
                    str = str.replace('&lt;', '<');
                    str = str.replace('&gt;', '>');
                    str = str.replace('&amp;', '&');
                    str = str.replace('&quot;', '"');
                    str = str.replace('&nbsp;', ' ');
                    return '{{' + str + '}}';
                });
                code = code.replace(/(<select.*?v-model=["'](.*?)["'])/ig, function () {
                    return `${arguments[0]} v-ks-select="${arguments[2]}"`;
                });

                code = code.replace(/{{(((if|loop)(\s+.*?))|(\/(if|loop)))}}/g, function () {
                    const arg = arguments;
                    if (arg[1].substr(0, 1) === '/') {
                        // {{/if}}、{{/loop}} → </template>
                        return `</template>`;
                    } else {
                        arg[4] = arg[4].trim();
                        if (arg[3] === 'loop') {
                            const st = arg[4].split(' ');
                            if (st[2]) {
                                return `<template v-for="(${st[2]}, ${st[1]}) in ${st[0]}">`;
                            } else {
                                return `<template v-for="${st[1]} in ${st[0]}">`;
                            }
                        } else {
                            return `<template v-if="${arg[4]}">`;
                        }
                    }
                });

                code = code.replace(/{{elseif\s(.*?)}}/g, function () {
                    return `</template><template v-else-if="${arguments[1]}">`;
                });

                code = code.replace(/{{else}}/g, function () {
                    return `</template><template v-else>`;
                });

                const el = document.createRange().createContextualFragment(code);
                this.el = el.childNodes[0];
                this.el.style.display = 'none';
                if (eleIsSript) {
                    originalEL.after(this.el).remove();
                    originalEL = this.el;
                } else {
                    originalEL.html(this.el);
                }
            }
        };
        return _Rn.init();
    }

// ====================== 判断与重写函数类 ====================== //

    /**
     * 判断对象是否为 window
     * @param {*} obj 待判断的值
     * @returns {*} 通常作为布尔结果使用；obj 为假值时可能原样返回该假值
     */
    $.isWindow = function isWindow(obj) {
        return $.isObject(obj) && obj === obj.window;
    };

    /**
     * 判断对象是否为 document 节点
     * @param {*} obj 待判断的值
     * @returns {*} 通常作为布尔结果使用；obj 为假值时可能原样返回该假值
     */
    $.isDocument = function (obj) {
        return $.isObject(obj) && obj.nodeType == obj.DOCUMENT_NODE;
    }

    /**
     * 判断值是否为当前环境中的 DOM Node
     * @param {*} value 待判断的值
     * @returns {Boolean}
     */
    $.isNode = function (value) {
        return typeof Node !== 'undefined' && value instanceof Node;
    }

    /**
     * 判断值是否为数组
     * @param {*} v 待判断的值
     * @returns {*} 数组返回 true，否则通常为 false；v 为假值时可能原样返回该假值
     */
    $.isArray = Array.isArray;

    /**
     * 检查元素是否为form表单对象
     * @param el 可选传入元素
     * @returns {boolean}
     */
    $.isFormEle = function (el) {
        el = el ?? this[0];
        return el instanceof HTMLFormElement;
    }
    /**
     * 检查值是否为 Blob 对象
     * @param v
     * @returns {boolean}
     */
    $.isBlobObj = function (v) {
        return typeof Blob !== 'undefined' && v instanceof Blob;
    };
    /**
     * 检查值是否为 File 对象
     * @param v
     * @returns {boolean}
     */
    $.isFileObj = function (v) {
        return typeof File !== 'undefined' && v instanceof File;
    };
    /**
     * 检查值是否为 二进制 对象
     * @param v
     * @returns {boolean}
     */
    $.isBinaryObj = function (v) {
        return $.isBlobObj(v) || $.isFileObj(v);
    }

    /**
     * 检查值是否为 Date 对象
     * @param v
     * @returns {boolean}
     */
    $.isDate = function (v) {
        try {
            return Object.prototype.toString.call(v) === '[object Date]';
        } catch (e) {
            return false;
        }
    };

    /**
     * 判断值是否为 FormData 对象
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isFormData = function (v) {
        return v instanceof FormData;
    }

    /**
     * 判断变量是否已定义；提供第二参时改为判断字符串中是否不包含该子串
     * @param {*} key 待检测变量，或第二参存在时的原字符串
     * @param {String} [str] 需要排除的子串
     * @returns {boolean} 未传第二参时，仅 undefined 返回 false；null 仍算已定义
     */
    $.isset = function (key, str) {
        if (str !== undefined) {
            return key.indexOf(str) === -1;
        } else {
            return typeof (key) !== 'undefined';
        }
    }
    /**
     * 判断值是否严格等于 true
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isTrue = function (v) {
        return v === true;
    }
    /**
     * 判断值是否严格等于 false
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isFalse = function (v) {
        return v === false;
    }
    /**
     * 判断值是否为数组或具有有效 length 的类数组对象，排除函数、window、字符串和数字
     * @param {*} obj 待判断的值
     * @returns {Boolean}
     */
    $.isArrayLike = function (obj) {
        if ($.isFunction(obj) || $.isWindow(obj) || $.isString(obj) || $.isNumber(obj) || !obj) {
            return false;
        }
        if (typeof NodeList !== 'undefined' && (obj instanceof NodeList || obj instanceof HTMLCollection)) {
            return true;
        }
        const length = obj.length;
        return Array.isArray(obj) || length === 0 || (typeof length === 'number' && length > 0 && (length - 1) in obj);
    };

    /**
     * 判断值是否具有可循环的数组或类数组 length 结构
     * @param {*} obj 待判断的值
     * @returns {Boolean}
     */
    $.isLoop = function (obj) {
        const length = !!obj && "length" in obj && obj.length, type = typeof (obj);
        return type === "array" || length === 0 || (typeof length === "number" && length > 0 && (length - 1) in obj);
    };

    /**
     * 判断值是否为数字或可转换为数字的字符串
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isNumber = function (v) {
        return ((typeof v === 'string' && v.trim() !== '') || typeof v === 'number') && Number.isFinite(Number(v));
    }

    /**
     * 判断值是否为布尔类型
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isBool = function (v) {
        return typeof (v) === 'boolean';
    }

    /**
     * 判断值是否为非 null 的对象（含数组）
     * @param {*} v 待判断的值
     * @returns {*} 对象返回 true；v 为假值时原样返回该假值，其他非对象值返回 false
     */
    $.isObject = function (v) {
        return v && typeof (v) === 'object';
    }

    /**
     * 判断值是否为普通对象，即原型为 Object.prototype 且不是 window
     * @param {*} v 待判断的值
     * @returns {*} 普通对象返回 true，否则通常为 false；v 为假值时可能原样返回该假值
     */
    $.isObjectPlain = function (v) {
        if (!$.isObject(v) || $.isWindow(v)) return false;
        const proto = Object.getPrototypeOf(v);
        return proto === null || Object.getPrototypeOf(proto) === null;
    }

    /**
     * 判断值是否为字符串类型
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isString = function (v) {
        return typeof (v) === 'string';
    }
    /**
     * 判断值是否为函数
     * @param {*} v 待判断的值
     * @returns {*} 函数返回 true；非函数的真值返回 false，假值入参可能原样返回
     */
    $.isFunction = function (v) {
        return v && typeof (v) === 'function';
    }


    /**
     * 判断对象是否没有可枚举键，或值是否为空字符串、undefined
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isEmpty = function (v) {
        if ($.isObject(v)) {
            return Object.keys(v).length === 0;
        } else {
            return v === '' || v === undefined;
        }
    }

    /**
     * 判断是否为 HTMLElement、Node、NodeList，或具有 nodeType/nodeName 的类 DOM 对象
     * @param {*} dom 待判断的值；字符串和空值返回假值
     * @returns {Boolean|undefined} 是否为支持的 DOM 数据，提前排除时返回 undefined
     */
    $.isDomAll = function (dom) {
        if (!dom || $.isString(dom)) {
            return;
        }
        return dom instanceof HTMLElement ||
            dom instanceof Node ||
            dom instanceof NodeList ||
            ($.isObject(dom) && dom.nodeType && $.isString(dom.nodeName))
    }

    /**
     * 判断元素节点是否在当前document中
     * @param e
     * @returns {*|boolean}
     */
    $.isIndom = function (e) {
        return !!(e && e.nodeType === 1 && document.documentElement.contains(e));
    }

    /**
     * 判断值是否严格等于 null
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isNull = function (v) {
        return v === null;
    }

    /**
     * 按宽松比较查找值是否存在于集合；val 为数组时，判断集合项是否存在于该数组中
     * @param {*} val 要查找的值或候选值数组
     * @param {Array|Object} dt 被查找的集合
     * @param {Boolean} [rkey] 为真时返回首次命中的键名
     * @returns {*} 未命中返回 false；rkey 为真时返回首次命中的键名，否则返回 true
     */
    $.inArray = function (val, dt, rkey) {
        let S = false;
        const valisArr = $.isArray(val);
        $.loop(dt, function (v, k) {
            if ((valisArr && $.inArray(v, val)) || (!valisArr && val == v)) {
                S = rkey ? k : true;
                // 返回 true 中止 $.loop，确保保留首次命中结果
                return true;
            }
        });
        return S;
    }

    /**
     * 统计集合数量：数组及类数组沿用 length，普通对象统计可枚举键，非对象返回 0
     * @param {*} dt 待统计的数据
     * @returns {Number} 数量
     */
    $.count = function (dt) {
        if (!$.isObject(dt)) {
            return 0;
        }
        // 可按类数组遍历的对象沿用 length；普通对象及稀疏数组按实际可枚举键计数。
        return $.isArrayLike(dt) ? dt.length : Object.keys(dt).length;
    }

    /**
     * 将第二个及之后对象的键值依次合并到第一个对象，也作为 $.extend 使用
     * @param {Object} [target] 合并目标，省略时新建对象
     * @param {...Object} [sources] 一个或多个来源对象
     * @returns {Object} 合并后的目标对象
     */
    $.arrayMerge = function () {
        const arr = arguments[0] || {};
        for (let i = 1; i < arguments.length; i++) {
            const value = arguments[i];
            // 保留 $.loop 的原有遍历规则：普通对象取键，数组/类数组按索引。
            if ($.isObject(value)) {
                $.loop(value, function (val, k) {
                    arr[k] = val;
                });
            }
        }
        return arr;
    }

    /**
     * 将数组、DOM、NodeList、KSA 集合或标量转换为数组
     * @param {*} dt 待转换的数据
     * @returns {Array|undefined} 转换后的数组；不支持的对象类型返回 undefined
     */
    $.toArray = function (dt) {
        const tp = typeof (dt);
        if ($.isArray(dt)) {
            return dt;
        } else if (tp === 'object') {
            if (dt instanceof Node) {
                return [dt];
            } else if (dt instanceof $) {
                return [].slice.call(dt);
            } else if ($.isArrayLike(dt)) {
                return [].slice.call(dt);
            }
        } else {
            return [dt];
        }
    }

    /**
     * 字符串转数组
     * @param ft 分隔符
     * @param str 需要转换的字符串
     * @param notemp 需要排除的值
     * @returns {[]}
     */
    $.explode = function (ft, str, notemp) {
        str = ft && str ? str.toString().split(ft) : [];
        if (!str.length) {
            return [];
        }
        //如果需要排除空值
        if ($.isset(notemp)) {
            const news = [];
            $.loop(str, function (v) {
                if (v != notemp) {
                    news.push(v);
                }
            });
            str = news;
        }
        return str;
    }

    /**
     * 使用指定连接符将数组或集合的值拼接为字符串
     * @param {String} n 连接符
     * @param {Array|Object} arr 待拼接集合
     * @returns {String} 拼接结果
     */
    $.implode = function (n, arr) {
        let s = '', str = '';
        $.loop(arr, function (v) {
            str += s + v;
            s = n;
        });
        return str;
    }

    /**
     * 从对象或数组中删除指定键；多个键名以空格分隔
     * @param {Object|Array} dt 原对象或数组
     * @param {String} keys 要删除的键名，多个以空格分隔
     * @returns {Object|Array} 处理后的原数据
     */
    $.unset = function (dt, keys) {
        if ($.isObject(dt)) {
            keys = $.explode(' ', keys, '');
            if ($.isArray(dt)) {
                keys.sort(function (a, b) { return b - a; });
                $.loop(keys, function (k) {
                    dt.splice(k, 1);
                });
            } else {
                $.loop(keys, function (k) {
                    delete dt[k];
                });
            }
        }
        return dt;
    }

    /**
     * 去除字符串首尾空白或指定字符
     * @param {*} str 待处理值，会先转为字符串
     * @param {String} [char] 指定要去除的字符；省略时使用原生 trim
     * @returns {String} 处理后的字符串
     */
    $.trim = function (str, char) {
        str = str.toString();
        if (char) {
            char = char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            str = str.replace(new RegExp('^' + char + '+|' + char + '+$', 'g'), '');
        } else {
            str = str.trim();
        }
        return str;
    }

    /**
     * 将标量或对象、数组中的每个值递归转为整数或浮点数，无法转换时为 0
     * @param {*} value 待转换的值
     * @param {Boolean} [isFloat] 为 true 时使用 parseFloat，否则使用 parseInt
     * @returns {*} 转换后的值或原容器
     */
    function _intval(value, isFloat) {
        // 数组本身也属于对象，统一交给 $.loop 原地递归转换。
        if ($.isObject(value)) {
            $.loop(value, function (v, k) {
                value[k] = _intval(v, isFloat);
            });
        } else {
            value = (isFloat ? parseFloat(value) : parseInt(value)) || 0;
        }
        return value;
    }

    /**
     * 将值或集合中的值递归转换为整数，无法转换时为 0
     * @param {*} value 待转换的值
     * @returns {*} 转换结果
     */
    $.intval = function (value) {
        return _intval(value);
    }

    /**
     * 将值或集合中的值递归转换为浮点数，无法转换时为 0
     * @param {*} value 待转换的值
     * @returns {*} 转换结果
     */
    $.floatval = function (value) {
        return _intval(value, true);
    }

    /**
     * 检查字符串中是否包含指定值或候选值数组中的任意一项
     * @param {*} str 原字符串或可转换为字符串的值
     * @param {String|Array<String>} val 要查找的值或候选值数组
     * @param {Number} [len] 大于 0 时先从该索引截取字符串
     * @returns {Boolean} 是否包含任一目标值
     */
    $.strpos = function (str, val, len) {
        str = str.toString();
        str = len > 0 ? str.substr(len) : str;

        if ($.isArray(val)) {
            let found = false;
            $.loop(val, function (v) {
                if (str.indexOf(v) !== -1) {
                    found = true;
                    return true;
                }
            });
            return found;
        }
        return str.indexOf(val) !== -1;
    }

    /**
     * 按指定小数位数四舍五入
     * @param {Number} number 待处理数字
     * @param {Number} [decimalPlaces=0] 保留的小数位数
     * @returns {Number} 四舍五入后的数字
     */
    $.round = function (number, decimalPlaces = 0) {
        const multiplier = 10 ** decimalPlaces;
        return Math.round(number * multiplier) / multiplier;
    }

    /**
     * 获取值转为字符串后的长度
     * @param {*} value 待计算的值
     * @returns {Number} 字符串长度
     */
    $.strlen = function (value) {
        return value.toString().length;
    }

    /**
     * 通过临时 textarea 将文本复制到剪贴板
     * @param {String} text 要复制的文本
     * @param {Boolean} [showTip] 为真时显示复制成功提示
     */
    $.copy = function (text, showTip) {
        const textarea = $(document.createElement('textarea'));
        let copied = false;
        $('body').append(textarea);
        try {
            textarea.val(text);
            textarea[0].select();
            textarea.css({position: 'absolute'});
            copied = document.execCommand('Copy');
        } finally {
            textarea.remove();
        }
        showTip && copied && $.toast('复制成功', 'success', '', 1);
    }

    /**
     * 绑定 focus 回调；未传回调时让集合首个元素获得焦点
     * @param {Function} [fun] focus 事件处理函数
     * @returns {$} 当前集合
     */
    K.focus = function (fun) {
        if (fun) {
            this.on('focus', fun);
        } else {
            this[0] && this[0].focus();
        }
        return this;
    }

    /**
     * 提取循环列表中指定字段的 truthy 值，并以“字段值 => 字段值”去重
     * 用法：
     *      const [uids, goodsIDs] = loopFieldValue(list, ['uid','goodsID']);
     *      const uids = loopFieldValue(list, 'uid');
     *
     * @param {Array|Object} data 循环列表数据，普通对象按其值遍历
     * @param {Array|String} keys 需要提取的字段 key 或 [key1,key2]
     * @return {Array<Object>|Object} keys 为数组时，按 key 顺序返回映射对象数组，每项可直接按位置解构；keys 为字符串时返回单个映射对象
     */
    $.loopFieldValue = function (data = [], keys = []) {
        const isKeysArr = Array.isArray(keys);
        // 多键时先按 key 顺序初始化，避免收集时访问未定义的映射对象
        const dt = isKeysArr ? keys.map(() => ({})) : {};
        const list = Array.isArray(data) ? data : (typeof data === 'object' ? Object.values(data) : []);
        const collect = function (value) {
            if (isKeysArr) {
                keys.forEach((key, index) => {
                    const fieldValue = value[key];
                    // 仅收集 truthy 字段值，相同字段值只保留一个键
                    if (fieldValue) {
                        dt[index][fieldValue] = fieldValue;
                    }
                });
            } else if (value[keys]) {
                dt[value[keys]] = value[keys];
            }
        };
        // 数组与普通对象的数据都通过同一收集逻辑处理
        list.forEach(collect);
        return dt;
    }

    /**
     * 提取一个数组中的键值对
     * 用法：
     *      const uids = ArrayFieldValue(list, 'uid', 'name');
     *
     * @param {Array|Object} data 循环列表数据，普通对象按其值遍历
     * @param {String} key 作为结果键名的字段
     * @param {String} valueKey 作为结果值的字段
     * @return {Object} 以 key 字段值为键、valueKey 字段值为值的映射
     */
    $.ArrayFieldValue = function (data = [], key = '', valueKey = '') {
        const dt = {};
        const list = Array.isArray(data) ? data : (typeof data === 'object' ? Object.values(data) : []);
        list.forEach(value => {
            if (value[key] && value[valueKey]) {
                dt[value[key]] = value[valueKey];
            }
        });
        return dt;
    }

    /**
     * 触发一个JS字符串代码
     * 必须通过apply|call触发才能正确调整this指向
     *
     * @param code 需要触发的代码
     * @param param 传递的参数 支持数组
     * @returns {*}
     */
    $.callStrEvent = function (code, param) {
        code = code.trim();
        const fun = window[code] ? window[code] : new Function('return ' + code);
        return fun && $.isArray(param) ? fun.apply(this, param) : fun.call(this, param);
    }

    // 批量生成常用事件方法：传回调时绑定事件，不传参数时触发对应事件
    $.loop(('input blur focusin focusout resize scroll click dblclick mousedown mouseup mousemove mouseover mouseout mouseenter mouseleave change keydown keypress keyup contextmenu touchstart touchmove touchend').split(' '), function (name) {
        K[name] = function (func, fn) {
            return arguments.length > 0 ? this.on(name, null, func, fn) : this.trigger(name);
        };
    });

    $(document).on('DOMContentLoaded.ksa', function () {
        $.loop(DocumentReadyFunction, function (func) {
            func();
        });
        DocumentReadyFunction = [];
        $(document).off('DOMContentLoaded.ksa');
    });
    /** 将来源对象的可枚举键合并到目标对象，等同 $.arrayMerge */
    $.extend = $.arrayMerge;
    /**
     * 读取首个元素包含 padding 和 border 的宽度，是 width(true) 的快捷方法
     * @returns {Number|undefined} 宽度值
     */
    K.innerWidth = function () {
        return this.width(true);
    }
    /**
     * 读取首个元素包含 padding 和 border 的高度，是 height(true) 的快捷方法
     * @returns {Number|undefined} 高度值
     */
    K.innerHeight = function () {
        return this.height(true);
    }
    /**
     * 读取首个元素包含 padding、border 和 margin 的宽度
     * @returns {Number|undefined} 宽度值
     */
    K.outerWidth = function () {
        return this.width(true, true);
    }
    /**
     * 读取首个元素包含 padding、border 和 margin 的高度
     * @returns {Number|undefined} 高度值
     */
    K.outerHeight = function () {
        return this.height(true, true);
    }

    //插件钩子 $.plugin.xxx = xxx;
    $.plugin = $.prototype;

    // 当前 ksa.js 的 script 节点：优先 currentScript，普通脚本执行期间也可回退到最后一个 script
    const requireScript = document.currentScript ? document.currentScript : document.scripts[document.scripts.length - 1];
    // 以 ksa.js 所在目录作为扩展资源基准路径，保证 module 属性加载不依赖当前页面 URL
    const requireDir = requireScript.src.substr(0, requireScript.src.lastIndexOf('/') + 1);

    $.requireDir = requireDir;
    /**
     * 从当前脚本所在目录的 module/ 下同步加载 JavaScript 或异步插入 CSS
     * @param {String|Array<String>} [srcs] 模块名或相对路径，多个可用空格分隔；省略时读取当前脚本的 module 属性
     * @param {Boolean} [refresh] 为 true 时给模块地址追加时间戳以避免缓存
     */
    $.require = function (srcs, refresh) {
        if (!arguments.length) {
            srcs = $.explode(' ', requireScript.getAttribute('module'), '');
            refresh = requireScript.getAttribute('refresh') !== null;
        }
        if (!$.isArray(srcs)) {
            srcs = $.explode(' ', srcs, '');
        }
        $.loop(srcs, function (value) {
            if (!value) {
                return;
            }
            const path = value.split(/[?#]/)[0];
            const ext = (path.match(/\.[^./]+$/) || [''])[0].toLowerCase();
            const isCSS = ext === '.css';
            value = 'module/' + (ext ? value : value.replace(/([^?#]*)(.*)$/, '$1.js$2'));

            const file = document.createElement(isCSS ? 'link' : 'script');
            if (refresh) {
                value += '?' + (new Date().getTime())
            }
            if (isCSS) {
                file.href = requireDir + value;
                file.type = 'text/css';
                file.rel = 'stylesheet';
                $(requireScript).after(file);
            } else {
                $.ajax({
                    url: requireDir + value,
                    type: 'GET',
                    async: false,
                    dataType: 'html',
                    success: function (res) {
                        file.text = res;
                        file.type = 'text/javascript';

                        $(requireScript).after(file);
                        $(file).remove();
                    }
                });
            }
        });
    }
    $.require(requireScript.getAttribute('module'), requireScript.getAttribute('refresh') !== null);

    return $;
}

const KSA = $_KSA_$(document);
KSA.debug = debug;
KSA.debugTime = debugTime;

window.KSA = window.$ = KSA;
globalThis.KSA = globalThis.$ = KSA;