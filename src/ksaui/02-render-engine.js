    $.ksauiRenderTree = {};
    let rebuildRenderIndex = null; //引擎启动后由 _KSArenderStart 注入，用于重建选择器索引

    /**
     * 启动内部 DOM 渲染引擎：建立规则索引、注册 MutationObserver，并扫描已有 DOM。
     * 启动后向外部注入 rebuildRenderIndex，使后续单次 $.render 仍可立即更新索引。
     * @private
     */
    function _KSArenderStart() {
        const tagIndex = Object.create(null);  //标签名到规则列表的索引，用于快速筛选新增节点
        const attrIndex = Object.create(null); //监听属性名到规则列表的索引，同时决定 MutationObserver 的属性过滤范围
        const htmlRules = [];                  //声明 monitorHtml 的规则，子树变化时按 closest 找最近祖先
        const complexRules = [];               //首个片段无法按标签索引的规则，每次渲染需单独匹配
        const pending = new Set();             //本轮及后续突变积累的待渲染根节点，Set 可合并重复入队
        const htmlPending = new Set();         //子节点发生变化的观察目标，flush 时再映射到各规则的最近祖先
        let combinedSelector = '';             //所有注册选择器的并集，用于判断根节点及其后代是否需要扫描
        let scheduled = false;                 //微任务是否已排队；flush 开始时复位，执行期间的新变更可重新调度
        let observer = null;                   //监听文档子树和注册属性的 MutationObserver 实例

        //取选择器首个标签名 非标签选择器返回空
        function tagOf(selector) {
            const m = /^([a-zA-Z][\w-]*)/.exec(selector.trim());
            return m ? m[1].toUpperCase() : '';
        }

        //拆分逗号选择器 全部可索引才返回标签列表
        function tagsOf(selector) {
            const tags = [];
            const parts = selector.split(',');
            for (let i = 0; i < parts.length; i++) {
                const tag = tagOf(parts[i]);
                if (!tag) return [];
                if (tags.indexOf(tag) === -1) tags.push(tag);
            }
            return tags;
        }

        //根据当前注册树重建标签、属性、HTML 监控及复杂选择器索引；批量注册结束后只调用一次
        function buildIndex() {
            for (const k in tagIndex) delete tagIndex[k];
            for (const k in attrIndex) delete attrIndex[k];
            htmlRules.length = 0;
            complexRules.length = 0;

            for (const selector in $.ksauiRenderTree) {
                const rule = $.ksauiRenderTree[selector];
                if (!rule || !rule.monitorAttrs) continue;
                rule.monitorAttrs.forEach(name => {
                    (attrIndex[name] || (attrIndex[name] = [])).push(rule);
                });
                if (rule.monitorHtml) htmlRules.push(rule);
                const tags = tagsOf(selector);
                if (tags.length) {
                    for (let i = 0; i < tags.length; i++) {
                        (tagIndex[tags[i]] || (tagIndex[tags[i]] = [])).push(rule);
                    }
                } else {
                    complexRules.push(rule);
                }
            }

            combinedSelector = Object.keys($.ksauiRenderTree).join(',');
            observer && observe();
        }

        //按已注册的属性监听器启动或更新 DOM 观察
        function observe() {
            const names = Object.keys(attrIndex);
            observer.observe(document.documentElement, names.length ? {
                childList : true,
                subtree : true,
                attributes : true,
                attributeFilter : names
            } : {
                childList : true,
                subtree : true
            });
        }

        function renderCall(rule, ele, arg1, arg2) {
            try {
                rule.callback.call(ele, ele, arg1, arg2);
                return true;
            } catch (e) {
                console.error('KSAUI render error:', ele, e);
            }
        }

        //单元素首次渲染 幂等；失败不标记成功，也不阻断同批其他组件
        function renderOne(rule, ele) {
            if (rule.rendered.has(ele)) return;
            if (renderCall(rule, ele)) rule.rendered.add(ele);
        }

        //命中一个元素的所有规则
        function renderElement(ele) {
            const rules = tagIndex[ele.tagName];
            if (rules) {
                for (let i = 0; i < rules.length; i++) {
                    const rule = rules[i];
                    if (!rule.rendered.has(ele) && ele.matches(rule.selector)) renderOne(rule, ele);
                }
            }
            for (let i = 0; i < complexRules.length; i++) {
                const rule = complexRules[i];
                if (!rule.rendered.has(ele) && ele.matches(rule.selector)) renderOne(rule, ele);
            }
        }

        //渲染一个根节点及其后代
        function renderRoot(root) {
            if (!root || root.nodeType !== 1 || !combinedSelector) return;
            if (root.matches(combinedSelector)) renderElement(root);
            const list = root.querySelectorAll(combinedSelector);
            for (let i = 0; i < list.length; i++) renderElement(list[i]);
        }

        //属性变化 直接命中目标元素
        function dispatchAttr(ele, name) {
            const rules = attrIndex[name];
            if (!rules) return;
            const monitor = 'attr.' + name;
            for (let i = 0; i < rules.length; i++) {
                const rule = rules[i];
                if (!ele.matches(rule.selector)) continue;
                if (rule.rendered.has(ele)) {
                    renderCall(rule, ele, true, monitor);
                } else {
                    renderOne(rule, ele);
                }
            }
        }

        //子节点变化 通知最近的父级组件
        function queueHtml(target) {
            if (!htmlRules.length || !target || !target.closest) return;
            htmlPending.add(target);
            schedule();
        }

        //批量处理待渲染节点和待通知的 HTML 变化；本轮开始后新增的变更留在队列中等待下一轮
        function flush() {
            scheduled = false;
            const roots = Array.from(pending);
            pending.clear();
            for (let i = 0; i < roots.length; i++) {
                //已从文档移除的节点不再渲染；规则的 WeakSet 负责避免重复初始化
                $.isIndom(roots[i]) && renderRoot(roots[i]);
            }

            const targets = Array.from(htmlPending);
            htmlPending.clear();
            const done = new Map(); //按“规则 -> 已通知祖先集合”去重，避免同一祖先的多条规则互相吞掉通知
            for (let i = 0; i < targets.length; i++) {
                const target = targets[i];
                for (let j = 0; j < htmlRules.length; j++) {
                    const rule = htmlRules[j];
                    const ele = target.closest(rule.selector);
                    if (!ele || !rule.rendered.has(ele) || !$.isIndom(ele)) continue;
                    let notified = done.get(rule);
                    if (!notified) {
                        notified = new Set();
                        done.set(rule, notified);
                    }
                    if (!notified.has(ele)) {
                        notified.add(ele);
                        renderCall(rule, ele, true, 'html');
                    }
                }
            }
            if (pending.size || htmlPending.size) schedule();
        }

        //将渲染处理合并到当前任务结束后的微任务中执行
        function schedule() {
            if (scheduled) return;
            scheduled = true;
            if (window.queueMicrotask) {
                queueMicrotask(flush);
            } else {
                Promise.resolve().then(flush);
            }
        }

        //把新增元素加入待渲染队列并调度批量处理
        function queueRoot(ele) {
            if (ele && ele.nodeType === 1) {
                pending.add(ele);
                schedule();
            }
        }

        //统一消费 DOM 突变：属性变化立即分发，节点新增进入 pending，结构变化进入 htmlPending
        observer = new MutationObserver(function (records) {
            for (let i = 0; i < records.length; i++) {
                const record = records[i];
                if (record.type === 'attributes') {
                    dispatchAttr(record.target, record.attributeName);
                } else if (record.type === 'childList') {
                    const added = record.addedNodes;
                    if (added.length > 4 && record.target.nodeType === 1) {
                        queueRoot(record.target); //批量插入只扫父级一次
                    } else {
                        for (let j = 0; j < added.length; j++) queueRoot(added[j]);
                    }
                    if (added.length || record.removedNodes.length) queueHtml(record.target);
                }
            }
        });

        rebuildRenderIndex = buildIndex;
        buildIndex();
        renderRoot(document.documentElement); //先扫描已有节点
    }

