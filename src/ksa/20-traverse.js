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


