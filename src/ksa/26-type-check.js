// ====================== 判断与重写函数类 ====================== //

    /**
     * 判断对象是否为 window
     * @param {*} obj 待判断的值
     * @returns {*} 通常作为布尔结果使用；obj 为假值时可能原样返回该假值
     */
    $.isWindow = function isWindow(obj) {
        return $.isObject(obj) && obj === obj.window;
    };

    /**
     * 判断对象是否为 document 节点
     * @param {*} obj 待判断的值
     * @returns {*} 通常作为布尔结果使用；obj 为假值时可能原样返回该假值
     */
    $.isDocument = function (obj) {
        return $.isObject(obj) && obj.nodeType == obj.DOCUMENT_NODE;
    }

    /**
     * 判断值是否为当前环境中的 DOM Node
     * @param {*} value 待判断的值
     * @returns {Boolean}
     */
    $.isNode = function (value) {
        return typeof Node !== 'undefined' && value instanceof Node;
    }

    /**
     * 判断值是否为数组
     * @param {*} v 待判断的值
     * @returns {*} 数组返回 true，否则通常为 false；v 为假值时可能原样返回该假值
     */
    $.isArray = Array.isArray;

    /**
     * 检查元素是否为form表单对象
     * @param el 可选传入元素
     * @returns {boolean}
     */
    $.isFormEle = function (el) {
        el = el ?? this[0];
        return el instanceof HTMLFormElement;
    }
    /**
     * 检查值是否为 Blob 对象
     * @param v
     * @returns {boolean}
     */
    $.isBlobObj = function (v) {
        return typeof Blob !== 'undefined' && v instanceof Blob;
    };
    /**
     * 检查值是否为 File 对象
     * @param v
     * @returns {boolean}
     */
    $.isFileObj = function (v) {
        return typeof File !== 'undefined' && v instanceof File;
    };
    /**
     * 检查值是否为 二进制 对象
     * @param v
     * @returns {boolean}
     */
    $.isBinaryObj = function (v) {
        return $.isBlobObj(v) || $.isFileObj(v);
    }

    /**
     * 检查值是否为 Date 对象
     * @param v
     * @returns {boolean}
     */
    $.isDate = function (v) {
        try {
            return Object.prototype.toString.call(v) === '[object Date]';
        } catch (e) {
            return false;
        }
    };

    /**
     * 判断值是否为 FormData 对象
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isFormData = function (v) {
        return v instanceof FormData;
    }

    /**
     * 判断变量是否已定义；提供第二参时改为判断字符串中是否不包含该子串
     * @param {*} key 待检测变量，或第二参存在时的原字符串
     * @param {String} [str] 需要排除的子串
     * @returns {boolean} 未传第二参时，仅 undefined 返回 false；null 仍算已定义
     */
    $.isset = function (key, str) {
        if (str !== undefined) {
            return key.indexOf(str) === -1;
        } else {
            return typeof (key) !== 'undefined';
        }
    }
    /**
     * 判断值是否严格等于 true
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isTrue = function (v) {
        return v === true;
    }
    /**
     * 判断值是否严格等于 false
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isFalse = function (v) {
        return v === false;
    }
    /**
     * 判断值是否为数组或具有有效 length 的类数组对象，排除函数、window、字符串和数字
     * @param {*} obj 待判断的值
     * @returns {Boolean}
     */
    $.isArrayLike = function (obj) {
        if ($.isFunction(obj) || $.isWindow(obj) || $.isString(obj) || $.isNumber(obj) || !obj) {
            return false;
        }
        if (typeof NodeList !== 'undefined' && (obj instanceof NodeList || obj instanceof HTMLCollection)) {
            return true;
        }
        const length = obj.length;
        return Array.isArray(obj) || length === 0 || (typeof length === 'number' && length > 0 && (length - 1) in obj);
    };

    /**
     * 判断值是否具有可循环的数组或类数组 length 结构
     * @param {*} obj 待判断的值
     * @returns {Boolean}
     */
    $.isLoop = function (obj) {
        const length = !!obj && "length" in obj && obj.length, type = typeof (obj);
        return type === "array" || length === 0 || (typeof length === "number" && length > 0 && (length - 1) in obj);
    };

    /**
     * 判断值是否为数字或可转换为数字的字符串
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isNumber = function (v) {
        return ((typeof v === 'string' && v.trim() !== '') || typeof v === 'number') && Number.isFinite(Number(v));
    }

    /**
     * 判断值是否为布尔类型
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isBool = function (v) {
        return typeof (v) === 'boolean';
    }

    /**
     * 判断值是否为非 null 的对象（含数组）
     * @param {*} v 待判断的值
     * @returns {*} 对象返回 true；v 为假值时原样返回该假值，其他非对象值返回 false
     */
    $.isObject = function (v) {
        return v && typeof (v) === 'object';
    }

    /**
     * 判断值是否为普通对象，即原型为 Object.prototype 且不是 window
     * @param {*} v 待判断的值
     * @returns {*} 普通对象返回 true，否则通常为 false；v 为假值时可能原样返回该假值
     */
    $.isObjectPlain = function (v) {
        if (!$.isObject(v) || $.isWindow(v)) return false;
        const proto = Object.getPrototypeOf(v);
        return proto === null || Object.getPrototypeOf(proto) === null;
    }

    /**
     * 判断值是否为字符串类型
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isString = function (v) {
        return typeof (v) === 'string';
    }
    /**
     * 判断值是否为函数
     * @param {*} v 待判断的值
     * @returns {*} 函数返回 true；非函数的真值返回 false，假值入参可能原样返回
     */
    $.isFunction = function (v) {
        return v && typeof (v) === 'function';
    }


    /**
     * 判断对象是否没有可枚举键，或值是否为空字符串、undefined
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isEmpty = function (v) {
        if ($.isObject(v)) {
            return Object.keys(v).length === 0;
        } else {
            return v === '' || v === undefined;
        }
    }

    /**
     * 判断是否为 HTMLElement、Node、NodeList，或具有 nodeType/nodeName 的类 DOM 对象
     * @param {*} dom 待判断的值；字符串和空值返回假值
     * @returns {Boolean|undefined} 是否为支持的 DOM 数据，提前排除时返回 undefined
     */
    $.isDomAll = function (dom) {
        if (!dom || $.isString(dom)) {
            return;
        }
        return dom instanceof HTMLElement ||
            dom instanceof Node ||
            dom instanceof NodeList ||
            ($.isObject(dom) && dom.nodeType && $.isString(dom.nodeName))
    }

    /**
     * 判断元素节点是否在当前document中
     * @param e
     * @returns {*|boolean}
     */
    $.isIndom = function (e) {
        return !!(e && e.nodeType === 1 && document.documentElement.contains(e));
    }

    /**
     * 判断值是否严格等于 null
     * @param {*} v 待判断的值
     * @returns {Boolean}
     */
    $.isNull = function (v) {
        return v === null;
    }

    /**
     * 按宽松比较查找值是否存在于集合；val 为数组时，判断集合项是否存在于该数组中
     * @param {*} val 要查找的值或候选值数组
     * @param {Array|Object} dt 被查找的集合
     * @param {Boolean} [rkey] 为真时返回首次命中的键名
     * @returns {*} 未命中返回 false；rkey 为真时返回首次命中的键名，否则返回 true
     */
    $.inArray = function (val, dt, rkey) {
        let S = false;
        const valisArr = $.isArray(val);
        $.loop(dt, function (v, k) {
            if ((valisArr && $.inArray(v, val)) || (!valisArr && val == v)) {
                S = rkey ? k : true;
                // 返回 true 中止 $.loop，确保保留首次命中结果
                return true;
            }
        });
        return S;
    }

