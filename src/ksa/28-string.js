    /**
     * 从对象或数组中删除指定键；多个键名以空格分隔
     * @param {Object|Array} dt 原对象或数组
     * @param {String} keys 要删除的键名，多个以空格分隔
     * @returns {Object|Array} 处理后的原数据
     */
    $.unset = function (dt, keys) {
        if ($.isObject(dt)) {
            keys = $.explode(' ', keys, '');
            if ($.isArray(dt)) {
                keys.sort(function (a, b) { return b - a; });
                $.loop(keys, function (k) {
                    dt.splice(k, 1);
                });
            } else {
                $.loop(keys, function (k) {
                    delete dt[k];
                });
            }
        }
        return dt;
    }

    /**
     * 去除字符串首尾空白或指定字符
     * @param {*} str 待处理值，会先转为字符串
     * @param {String} [char] 指定要去除的字符；省略时使用原生 trim
     * @returns {String} 处理后的字符串
     */
    $.trim = function (str, char) {
        str = str.toString();
        if (char) {
            char = char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            str = str.replace(new RegExp('^' + char + '+|' + char + '+$', 'g'), '');
        } else {
            str = str.trim();
        }
        return str;
    }

    /**
     * 将标量或对象、数组中的每个值递归转为整数或浮点数，无法转换时为 0
     * @param {*} value 待转换的值
     * @param {Boolean} [isFloat] 为 true 时使用 parseFloat，否则使用 parseInt
     * @returns {*} 转换后的值或原容器
     */
    function _intval(value, isFloat) {
        // 数组本身也属于对象，统一交给 $.loop 原地递归转换。
        if ($.isObject(value)) {
            $.loop(value, function (v, k) {
                value[k] = _intval(v, isFloat);
            });
        } else {
            value = (isFloat ? parseFloat(value) : parseInt(value)) || 0;
        }
        return value;
    }

    /**
     * 将值或集合中的值递归转换为整数，无法转换时为 0
     * @param {*} value 待转换的值
     * @returns {*} 转换结果
     */
    $.intval = function (value) {
        return _intval(value);
    }

    /**
     * 将值或集合中的值递归转换为浮点数，无法转换时为 0
     * @param {*} value 待转换的值
     * @returns {*} 转换结果
     */
    $.floatval = function (value) {
        return _intval(value, true);
    }

    /**
     * 检查字符串中是否包含指定值或候选值数组中的任意一项
     * @param {*} str 原字符串或可转换为字符串的值
     * @param {String|Array<String>} val 要查找的值或候选值数组
     * @param {Number} [len] 大于 0 时先从该索引截取字符串
     * @returns {Boolean} 是否包含任一目标值
     */
    $.strpos = function (str, val, len) {
        str = str.toString();
        str = len > 0 ? str.substr(len) : str;

        if ($.isArray(val)) {
            let found = false;
            $.loop(val, function (v) {
                if (str.indexOf(v) !== -1) {
                    found = true;
                    return true;
                }
            });
            return found;
        }
        return str.indexOf(val) !== -1;
    }

    /**
     * 按指定小数位数四舍五入
     * @param {Number} number 待处理数字
     * @param {Number} [decimalPlaces=0] 保留的小数位数
     * @returns {Number} 四舍五入后的数字
     */
    $.round = function (number, decimalPlaces = 0) {
        const multiplier = 10 ** decimalPlaces;
        return Math.round(number * multiplier) / multiplier;
    }

    /**
     * 获取值转为字符串后的长度
     * @param {*} value 待计算的值
     * @returns {Number} 字符串长度
     */
    $.strlen = function (value) {
        return value.toString().length;
    }

    /**
     * 通过临时 textarea 将文本复制到剪贴板
     * @param {String} text 要复制的文本
     * @param {Boolean} [showTip] 为真时显示复制成功提示
     */
    $.copy = function (text, showTip) {
        const textarea = $(document.createElement('textarea'));
        let copied = false;
        $('body').append(textarea);
        try {
            textarea.val(text);
            textarea[0].select();
            textarea.css({position: 'absolute'});
            copied = document.execCommand('Copy');
        } finally {
            textarea.remove();
        }
        showTip && copied && $.toast('复制成功', 'success', '', 1);
    }

    /**
     * 绑定 focus 回调；未传回调时让集合首个元素获得焦点
     * @param {Function} [fun] focus 事件处理函数
     * @returns {$} 当前集合
     */
    K.focus = function (fun) {
        if (fun) {
            this.on('focus', fun);
        } else {
            this[0] && this[0].focus();
        }
        return this;
    }

