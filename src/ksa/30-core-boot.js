
    // 批量生成常用事件方法：传回调时绑定事件，不传参数时触发对应事件
    $.loop(('input blur focusin focusout resize scroll click dblclick mousedown mouseup mousemove mouseover mouseout mouseenter mouseleave change keydown keypress keyup contextmenu touchstart touchmove touchend').split(' '), function (name) {
        K[name] = function (func, fn) {
            return arguments.length > 0 ? this.on(name, null, func, fn) : this.trigger(name);
        };
    });

    $(document).on('DOMContentLoaded.ksa', function () {
        $.loop(DocumentReadyFunction, function (func) {
            func();
        });
        DocumentReadyFunction = [];
        $(document).off('DOMContentLoaded.ksa');
    });
    /** 将来源对象的可枚举键合并到目标对象，等同 $.arrayMerge */
    $.extend = $.arrayMerge;
    /**
     * 读取首个元素包含 padding 和 border 的宽度，是 width(true) 的快捷方法
     * @returns {Number|undefined} 宽度值
     */
    K.innerWidth = function () {
        return this.width(true);
    }
    /**
     * 读取首个元素包含 padding 和 border 的高度，是 height(true) 的快捷方法
     * @returns {Number|undefined} 高度值
     */
    K.innerHeight = function () {
        return this.height(true);
    }
    /**
     * 读取首个元素包含 padding、border 和 margin 的宽度
     * @returns {Number|undefined} 宽度值
     */
    K.outerWidth = function () {
        return this.width(true, true);
    }
    /**
     * 读取首个元素包含 padding、border 和 margin 的高度
     * @returns {Number|undefined} 高度值
     */
    K.outerHeight = function () {
        return this.height(true, true);
    }

    //插件钩子 $.plugin.xxx = xxx;
    $.plugin = $.prototype;
