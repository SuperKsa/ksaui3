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

