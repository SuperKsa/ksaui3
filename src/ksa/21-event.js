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

