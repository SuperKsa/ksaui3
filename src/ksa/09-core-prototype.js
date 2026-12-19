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


