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

