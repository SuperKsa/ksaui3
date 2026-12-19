    /**
     * mini提示框
     * @param {html} msg 提示内容
     * @param {success/error/info/warning/loading} tps 状态 info=普通 success=成功 error=错误 warning=系统警告 loading=加载中
     * @param {func} callFun 窗口关闭后回调函数
     * @param {number} outTime 关闭时间(秒) 0=一直显示
     * @param {number} cover layer遮罩值
     * @param {boolean|string} stack 为 true 或 stack 时使用堆积模式
     * @returns {object} 弹层实例或堆积消息实例
     */
    $.toast = function (msg, tps, callFun, outTime, cover, stack) {
        // 第六个参数显式开启堆积模式，老调用仍保持单条替换
        if (stack === true || stack === 'stack') {
            return $.toast.stack(msg, tps, callFun, outTime, cover);
        }
        $.toastHide();
        outTime = outTime == null ? 2 : outTime;
        cover = cover == null ? 0 : cover;
        if(tps == 'loading'){
            outTime = 0;
            cover = 1;
        }
        if (!tps) {
            tps = 'info';
        }
        if(tps == 'loading' || tps == 'warning'){
            outTime = 0;
        }
        return $.layer({
            content : msg,
            pos : 2,
            class : 'ks-Dialog_toast',
            type : tps,
            cover : cover,
            close : callFun,
            outTime : outTime,
            backEvent : false,
            bodyOver : false,
            cancel : false,
            show(dom){
                if(outTime == 0 && tps != 'loading'){
                    dom.click(function(){
                        dom.layer.close();
                    });
                }
            }
        });
    };

    // Toast 堆积模式：每条独立计时，新消息追加在旧消息下方
    const toastStack = {
        container : null,
        records : new Map(),
        seed : 0,
        zIndex : 0,

        //获取或创建堆积消息的外层容器
        ensureContainer(){
            if(this.container && document.body.contains(this.container)){
                return this.container;
            }
            const container = document.createElement('div');
            container.className = 'ks-toast-stack';
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-label', '消息提示');
            this.zIndex = ($.ZINDEX || 9000) + 100;
            $.ZINDEX = this.zIndex;
            container.style.zIndex = this.zIndex;
            document.body.appendChild(container);
            this.container = container;
            return container;
        },

        //关闭指定消息，播放退出动画后移除节点并回调
        close(id){
            const record = this.records.get(id);
            if(!record || record.closed){
                return;
            }
            record.closed = true;
            window.clearTimeout(record.timer);
            record.timer = null;
            record.startedAt = 0;
            record.item.classList.add('ks-toast-leave');
            record.cover && record.cover.classList.add('ks-anim-fadeout');

            window.setTimeout(() => {
                // 删除前记录其他消息位置，删除后用 FLIP 动画平滑上移
                const oldTops = new Map();
                Array.from(this.container.children).forEach(slot => {
                    oldTops.set(slot, slot.getBoundingClientRect().top);
                });
                record.slot.remove();
                if(record.cover){
                    record.cover.remove();
                }
                this.records.delete(id);
                if(typeof record.callFun === 'function'){
                    record.callFun();
                }

                oldTops.forEach((oldTop, slot) => {
                    if(slot === record.slot || !slot.isConnected){
                        return;
                    }
                    const delta = oldTop - slot.getBoundingClientRect().top;
                    if(Math.abs(delta) > 1 && typeof slot.animate === 'function'){
                        slot.animate([
                            { transform : 'translateY(' + delta + 'px)' },
                            { transform : 'translateY(0)' }
                        ], {
                            duration : 220,
                            easing : 'cubic-bezier(.22, 1, .36, 1)'
                        });
                    }
                });

                if(this.records.size === 0){
                    const emptyContainer = this.container;
                    if(emptyContainer && !emptyContainer.children.length){
                        emptyContainer.remove();
                        this.container = null;
                    }
                }
            }, 180);
        },

        //关闭当前全部堆积消息
        closeAll(){
            Array.from(this.records.keys()).forEach(id => this.close(id));
        }
    };

    /**
     * 以堆积模式显示一条独立 Toast 消息
     * @param {html} msg 消息内容
     * @param {string} tps 消息类型
     * @param {function} callFun 关闭后的回调
     * @param {number} outTime 自动关闭秒数，0 表示不自动关闭
     * @param {number} cover 遮罩类型
     * @returns {object} 包含 id、dom 和 close 的消息实例
     */
    $.toast.stack = function (msg, tps, callFun, outTime, cover) {
        tps = tps || 'info';
        const hasExplicitTime = outTime != null && outTime !== '';
        outTime = hasExplicitTime ? outTime : 2;
        cover = cover == null ? 0 : cover;
        // 堆积消息默认统一自动关闭；只有 loading 默认常驻
        if(tps === 'loading'){
            if(!hasExplicitTime){
                outTime = 0;
            }
            cover = 1;
        }

        const container = toastStack.ensureContainer();
        const id = ++toastStack.seed;
        const slot = document.createElement('div');
        slot.className = 'ks-toast-stack-slot';
        const item = document.createElement('div');
        item.className = 'ks-layer ks-Dialog_toast ks-toast-stack-item';
        item.setAttribute('type', tps);
        item.setAttribute('role', 'alert');
        item.setAttribute('tabindex', '0');
        item.setAttribute('active', '');
        const content = document.createElement('div');
        content.className = 'ks-layer-content';
        content.innerHTML = msg;
        const closeButton = document.createElement('span');
        closeButton.className = 'ks-layer-close ks-toast-stack-close';
        closeButton.setAttribute('icon', 'close');
        closeButton.setAttribute('role', 'button');
        closeButton.setAttribute('aria-label', '关闭提示');
        closeButton.addEventListener('click', event => {
            event.stopPropagation();
            instance.close();
        });
        item.appendChild(content);
        item.appendChild(closeButton);
        slot.appendChild(item);
        container.appendChild(slot);

        let coverDom = null;
        if(cover){
            coverDom = document.createElement('div');
            coverDom.className = 'ks-layer-cover ks-toast-stack-cover';
            coverDom.style.zIndex = String(toastStack.zIndex - 1);
            coverDom.addEventListener('click', () => {
                if(Number(cover) >= 2){
                    instance.close();
                }
            });
            document.body.appendChild(coverDom);
        }

        const record = {
            id,
            slot,
            item,
            cover : coverDom,
            callFun,
            duration : Math.max(0, Number(outTime) || 0) * 1000,
            remaining : 0,
            startedAt : 0,
            timer : null,
            closed : false
        };
        record.remaining = record.duration;
        toastStack.records.set(id, record);

        //按剩余时间启动消息自动关闭计时器
        const startTimer = () => {
            if(record.closed || record.duration <= 0){
                return;
            }
            record.startedAt = Date.now();
            window.clearTimeout(record.timer);
            record.timer = window.setTimeout(() => instance.close(), record.remaining + 50);
        };
        //暂停自动关闭并记录剩余时间
        const pauseTimer = () => {
            const hovering = record.item.matches(':hover');
            const focused = record.item.contains(document.activeElement);
            if(record.closed || record.duration <= 0 || (!hovering && !focused) || !record.startedAt){
                return;
            }
            window.clearTimeout(record.timer);
            record.timer = null;
            record.remaining = Math.max(0, record.remaining - (Date.now() - record.startedAt));
            record.startedAt = 0;
        };

        item.addEventListener('mouseenter', pauseTimer);
        item.addEventListener('mouseleave', startTimer);
        item.addEventListener('focusin', pauseTimer);
        item.addEventListener('focusout', startTimer);
        item.addEventListener('keydown', event => {
            if(event.target === closeButton){
                return;
            }
            if(event.key === 'Escape' || (event.key === 'Enter' && record.duration === 0)){
                event.preventDefault();
                instance.close();
            }
        });
        if(record.duration === 0 && tps !== 'loading'){
            item.classList.add('ks-toast-clickable');
            item.addEventListener('click', () => instance.close());
        }

        const instance = {
            id,
            dom : item,
            //关闭当前堆积消息
            close(){
                toastStack.close(id);
            }
        };
        startTimer();
        return instance;
    };

    // 供外部主动清理全部堆积消息
    $.toast.stack.closeAll = function () {
        toastStack.closeAll();
    };

    //关闭普通及堆积模式的全部 Toast
    $.toastHide = function(){
        // 堆积提示走统一关闭流程，避免遗留计时器与回调
        if($.toast.stack){
            $.toast.stack.closeAll();
        }
        // 普通 toast 走原 layer 关闭流程，保留关闭回调与退出动画
        $('.ks-layer.ks-Dialog_toast:not(.ks-toast-stack-item)').each(function () {
            const id = this.getAttribute('key');
            if(id && LayerObject[id]){
                LayerObject[id].close();
            }else{
                const cover = $(this).next('.ks-layer-cover');
                cover.length && cover.remove();
                this.remove();
            }
        });
    }

