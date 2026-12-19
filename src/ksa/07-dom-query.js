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

