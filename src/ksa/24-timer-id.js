// ====================== 元素监听 ====================== //


    /**
     * 获取调用此函数的参数名与参数值
     * @param Args
     */
    $.getIncludeFunc = function (Args) {
        let argsNames = Args.callee.toString().match(/^function(\s[^(]+)?\(([^)]+)?\){/);
        if (argsNames && argsNames[2]) {
            const dt = {};
            argsNames = $.explode(',', argsNames[2], '');
            $.loop(argsNames, function (v, k) {
                v = v.trim();
                dt[v] = Args[k];
            });
            return dt;
        }
    }

    /***
     * setTimeout防重复
     * @param skey 唯一标示，作为防重复依据
     * @param func 回调函数
     * @param time 时间
     */
    $.setTimeout = function (skey, func, time) {
        if (!this.setTimeoutMap) {
            this.setTimeoutMap = {};
        }
        if (this.setTimeoutMap[skey]) {
            window.clearTimeout(this.setTimeoutMap[skey]);
            delete this.setTimeoutMap[skey];
        }
        this.setTimeoutMap[skey] = window.setTimeout(func, time);
    }

    // 按业务 key 保存自增序号；不同 key 独立计数，用于生成进度条、动画等局部唯一标识
    const autoIDMap = Object.create(null);
    /**
     * 根据key获得一个自增ID
     * @param key
     * @returns {number}
     */
    $.autoID = function (key) {
        if (!autoIDMap[key]) {
            autoIDMap[key] = 0;
        }
        return autoIDMap[key]++;
    };

    /**
     * 对象的唯一ID累加变量
     */
    let _KSAobjectIDIndex = 1;

    /**
     * 获取、设置或删除对象的唯一 ID，支持 DOM、普通对象、数组和函数
     * @param {*} obj 目标对象
     * @param {*} [newID] 传入时设置新 ID；传入空字符串时删除已有 ID
     * @returns {Number|undefined} 对象当前的 ID；部分不支持的类型或删除路径可能返回 undefined
     */
    $.objectID = function (obj, newID) {
        if ($.isWindow(obj)) {
            return 0;
        }
        if (!obj || (typeof obj !== 'object' && typeof obj !== 'function')) {
            return;
        }
        if (newID === '') {
            objectIDs.delete(obj);
            return;
        }
        if ($.isset(newID)) {
            objectIDs.set(obj, newID);
            return newID;
        }
        if (!objectIDs.has(obj)) {
            objectIDs.set(obj, _KSAobjectIDIndex++);
        }
        return objectIDs.get(obj);
    }
