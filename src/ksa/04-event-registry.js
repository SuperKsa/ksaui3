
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

