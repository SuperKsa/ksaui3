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

