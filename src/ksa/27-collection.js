    /**
     * 统计集合数量：数组及类数组沿用 length，普通对象统计可枚举键，非对象返回 0
     * @param {*} dt 待统计的数据
     * @returns {Number} 数量
     */
    $.count = function (dt) {
        if (!$.isObject(dt)) {
            return 0;
        }
        // 可按类数组遍历的对象沿用 length；普通对象及稀疏数组按实际可枚举键计数。
        return $.isArrayLike(dt) ? dt.length : Object.keys(dt).length;
    }

    /**
     * 将第二个及之后对象的键值依次合并到第一个对象，也作为 $.extend 使用
     * @param {Object} [target] 合并目标，省略时新建对象
     * @param {...Object} [sources] 一个或多个来源对象
     * @returns {Object} 合并后的目标对象
     */
    $.arrayMerge = function () {
        const arr = arguments[0] || {};
        for (let i = 1; i < arguments.length; i++) {
            const value = arguments[i];
            // 保留 $.loop 的原有遍历规则：普通对象取键，数组/类数组按索引。
            if ($.isObject(value)) {
                $.loop(value, function (val, k) {
                    arr[k] = val;
                });
            }
        }
        return arr;
    }

    /**
     * 将数组、DOM、NodeList、KSA 集合或标量转换为数组
     * @param {*} dt 待转换的数据
     * @returns {Array|undefined} 转换后的数组；不支持的对象类型返回 undefined
     */
    $.toArray = function (dt) {
        const tp = typeof (dt);
        if ($.isArray(dt)) {
            return dt;
        } else if (tp === 'object') {
            if (dt instanceof Node) {
                return [dt];
            } else if (dt instanceof $) {
                return [].slice.call(dt);
            } else if ($.isArrayLike(dt)) {
                return [].slice.call(dt);
            }
        } else {
            return [dt];
        }
    }

    /**
     * 字符串转数组
     * @param ft 分隔符
     * @param str 需要转换的字符串
     * @param notemp 需要排除的值
     * @returns {[]}
     */
    $.explode = function (ft, str, notemp) {
        str = ft && str ? str.toString().split(ft) : [];
        if (!str.length) {
            return [];
        }
        //如果需要排除空值
        if ($.isset(notemp)) {
            const news = [];
            $.loop(str, function (v) {
                if (v != notemp) {
                    news.push(v);
                }
            });
            str = news;
        }
        return str;
    }

    /**
     * 使用指定连接符将数组或集合的值拼接为字符串
     * @param {String} n 连接符
     * @param {Array|Object} arr 待拼接集合
     * @returns {String} 拼接结果
     */
    $.implode = function (n, arr) {
        let s = '', str = '';
        $.loop(arr, function (v) {
            str += s + v;
            s = n;
        });
        return str;
    }

