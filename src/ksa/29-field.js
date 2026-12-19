    /**
     * 提取循环列表中指定字段的 truthy 值，并以“字段值 => 字段值”去重
     * 用法：
     *      const [uids, goodsIDs] = loopFieldValue(list, ['uid','goodsID']);
     *      const uids = loopFieldValue(list, 'uid');
     *
     * @param {Array|Object} data 循环列表数据，普通对象按其值遍历
     * @param {Array|String} keys 需要提取的字段 key 或 [key1,key2]
     * @return {Array<Object>|Object} keys 为数组时，按 key 顺序返回映射对象数组，每项可直接按位置解构；keys 为字符串时返回单个映射对象
     */
    $.loopFieldValue = function (data = [], keys = []) {
        const isKeysArr = Array.isArray(keys);
        // 多键时先按 key 顺序初始化，避免收集时访问未定义的映射对象
        const dt = isKeysArr ? keys.map(() => ({})) : {};
        const list = Array.isArray(data) ? data : (typeof data === 'object' ? Object.values(data) : []);
        const collect = function (value) {
            if (isKeysArr) {
                keys.forEach((key, index) => {
                    const fieldValue = value[key];
                    // 仅收集 truthy 字段值，相同字段值只保留一个键
                    if (fieldValue) {
                        dt[index][fieldValue] = fieldValue;
                    }
                });
            } else if (value[keys]) {
                dt[value[keys]] = value[keys];
            }
        };
        // 数组与普通对象的数据都通过同一收集逻辑处理
        list.forEach(collect);
        return dt;
    }

    /**
     * 提取一个数组中的键值对
     * 用法：
     *      const uids = ArrayFieldValue(list, 'uid', 'name');
     *
     * @param {Array|Object} data 循环列表数据，普通对象按其值遍历
     * @param {String} key 作为结果键名的字段
     * @param {String} valueKey 作为结果值的字段
     * @return {Object} 以 key 字段值为键、valueKey 字段值为值的映射
     */
    $.ArrayFieldValue = function (data = [], key = '', valueKey = '') {
        const dt = {};
        const list = Array.isArray(data) ? data : (typeof data === 'object' ? Object.values(data) : []);
        list.forEach(value => {
            if (value[key] && value[valueKey]) {
                dt[value[key]] = value[valueKey];
            }
        });
        return dt;
    }

    /**
     * 触发一个JS字符串代码
     * 必须通过apply|call触发才能正确调整this指向
     *
     * @param code 需要触发的代码
     * @param param 传递的参数 支持数组
     * @returns {*}
     */
    $.callStrEvent = function (code, param) {
        code = code.trim();
        const fun = window[code] ? window[code] : new Function('return ' + code);
        return fun && $.isArray(param) ? fun.apply(this, param) : fun.call(this, param);
    }
