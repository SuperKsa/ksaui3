    /**
     * 动态加载 JavaScript 文件
     * @param {String} url 脚本地址
     * @param {Function} [callFun] 加载完成后的回调
     */
    $.getScript = function (url, callFun) {
        const script = document.createElement('script');
        script.src = url;
        script.onload = function () {
            callFun && callFun();
        };
        $('head').append(script);
    }

    /**
     * 动态加载 CSS 样式文件
     * @param {String} url 样式文件地址
     * @param {Function} [callFun] 加载完成后的回调
     */
    $.getCSS = function (url, callFun) {
        const script = document.createElement('link');
        script.rel = 'stylesheet';
        script.type = 'text/css';
        script.href = url;
        script.onload = function () {
            callFun && callFun();
        };
        $('head').append(script);
    }


    /**
     * 创建临时dom并回调
     * @param {html|Node} code html或节点
     * @param {function} callback 回调函数
     * @param {boolean} reOrder 是否倒序回调
     * @returns {tempDom}
     */
    function tempDom(code, callback, reOrder) {
        let dom;
        const isFunc = $.isFunction(code);
        if (code instanceof $) {
            dom = code;
        } else if ($.isDomAll(code)) {
            dom = code instanceof NodeList ? code : [code];
        } else if ($.isArray(code)) {
            dom = code;
            //创建一个虚拟dom
        } else if ($.isString(code)) {
            dom = createDom(code);
        }
        //将传入的html或dom对象添加到虚拟dom中
        const length = this.length;
        $.loop(this, function (ele, index) {
            let isClone = index !== length - 1;
            if (isFunc) {
                dom = code.call(ele, index, ele.innerHTML);
                if ($.isString(dom)) {
                    dom = createDom(dom);
                    isClone = 0;
                }
                if (dom instanceof $) {
                    dom = [dom[0]];
                    isClone = 0;
                } else if (dom instanceof HTMLElement || dom instanceof Node) {
                    isClone = 0;
                }
                dom = $.toArray(dom);
            }
            const n = !reOrder ? dom.length : 0;
            let i = reOrder ? dom.length - 1 : 0;
            while (reOrder ? i >= 0 : i < n) {
                let eles = dom[i];
                eles = !isClone ? eles : $(eles).clone(true, true)[0];
                callback.call(ele, ele, eles);
                reOrder ? i-- : i++;
            }
        });
        return this;
    }

