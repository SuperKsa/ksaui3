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

