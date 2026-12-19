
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
