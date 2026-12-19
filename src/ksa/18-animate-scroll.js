    /**
     * 执行一个动画
     * @param {Number|Array<Number>} numbers 需要动画的数值，数字或数字数组
     * @param {Number} Atimes 动画时间（毫秒），默认 2000
     * @param {Function} callFunc 每帧动画回调函数
     *                参数1 = 根据numbers参数回调当前帧下的动画偏移值
     *                参数2 = 当前帧顺序值
     *                参数3 = 距离上一次的时间间隔（毫秒）
     * @returns {{}}
     * @constructor
     */
    $.AnimationFrame = function (numbers, Atimes, callFunc) {
        if (!$.AnimationFrameCache) {
            $.AnimationFrameCache = {_index: 0};
        }
        if (!numbers) {
            return;
        }
        Atimes = parseInt(Atimes || 0) || 2000;
        const id = $.AnimationFrameCache._index++;
        const aObj = $.AnimationFrameCache[id] = {};
        let _Atime = 0;//每帧间隔时间
        let _Aindex = 0; //帧顺序
        const numbersIsArr = $.isArray(numbers);

        // 按当前进度占总时长的比例计算本帧数值
        function _stepVal(val, time) {
            time = parseFloat(time).toFixed(0);
            const rate = Math.min((time / Atimes).toFixed(2), 1);
            //debug('完成度：'+(rate *100)+'%');
            return parseInt(val * rate);
        }

        let lastTime;  //上一帧时间戳；首帧尚未初始化时不能直接参与减法
        // 每一帧按已进行时间计算数值，并在完成或回调要求停止时清理动画
        function _thisRun(timestamp) {
            if (!aObj.start) {
                aObj.start = timestamp;
                // 首帧没有“上一帧”，以当前时间为基准，避免 timestamp-undefined 得到 NaN
                lastTime = timestamp;
            }
            //距离第一次的时间间隔
            const progress = parseInt(timestamp - aObj.start);
            let callNumber;
            // 每帧记录与上一帧的间隔，首帧间隔为 0 时不触发业务回调
            _Atime = parseInt(timestamp - lastTime);
            let callResult;
            if (_Atime > 0) {
                _Aindex++;
                if (numbersIsArr) {
                    callNumber = [];
                    // 遍历原始数值数组，逐元素生成本帧结果；不能遍历布尔值 numbersIsArr
                    $.loop(numbers, function (value) {
                        callNumber.push(_stepVal(value, progress));
                    });
                } else {
                    callNumber = _stepVal(numbers, progress);
                }
                callResult = callFunc.call('', callNumber, _Aindex, _Atime);
            }
            // 结束帧也执行回调，由 _stepVal 限制为目标值；返回 false 或到达时长后停止
            if (callResult === false || progress >= Atimes) {
                window.cancelAnimationFrame(aObj.AnimationID);
                delete $.AnimationFrameCache[id];
            } else {
                window.cancelAnimationFrame(aObj.AnimationID);
                aObj.AnimationID = window.requestAnimationFrame(_thisRun);
            }
            lastTime = timestamp;//记录最后一次触发时间
        }

        aObj.AnimationID = window.requestAnimationFrame(_thisRun);
        return aObj;
    }


    /**
     * 读取或设置滚动位置，供 scrollTop/scrollLeft 共用。
     * @param {K} collection 当前集合
     * @param {String} property scrollTop 或 scrollLeft
     * @param {*} val 目标位置；省略时读取
     * @param {Number|Boolean} animationTime 动画时间
     * @param {Boolean} parseTarget 是否先用 parseFloat 规范化目标值
     * @returns {Number|$} 读取值或当前集合
     */
    function scrollPosition(collection, property, val, animationTime, parseTarget) {
        if (!$.isset(val)) {
            const first = collection[0];
            const dom = first === document ? document.scrollingElement : first;
            return dom ? dom[property] : 0;
        }

        collection.map(function (ele) {
            const dom = ele === document ? document.scrollingElement : ele;
            const start = dom[property];
            const target = parseTarget ? parseFloat(val) : val;
            const distance = target - start;
            // 动画时间是整次调用的配置，不能因某个元素距离较近而改写共享参数。
            const duration = animationTime && Math.abs(distance) > 5
                ? (animationTime === true ? 500 : animationTime)
                : 0;
            if (duration) {
                $.AnimationFrame(distance, duration, function (callVal) {
                    if (Math.abs(callVal) > Math.abs(distance)) {
                        return false;
                    }
                    dom[property] = start + callVal;
                });
            } else {
                // 纵向保留 start + distance 的历史运算，横向直接写入规范化后的目标值。
                dom[property] = parseTarget ? target : start + distance;
            }
        });
        return collection;
    }

    /**
     * 设定被选元素滚动条垂直坐标
     * @param val 需要设置的坐标值
     * @param AnimationTime 动画时间（毫秒）
     * @returns {*}
     */
    K.scrollTop = function (val, AnimationTime) {
        return scrollPosition(this, 'scrollTop', val, AnimationTime, false);
    }

    /**
     * 滚动到底部触发回调
     * @param callFun 回调函数
     * @param Nus 触底多少距离触发 px 默认50
     */
    K.reachBottom = function (callFun, Nus) {
        Nus = Nus ? Nus : 50; //触底距离多少开始回调
        this.map(function (ele) {
            const isDom = ele === document;
            let isCall;
            let S;
            $(ele).scroll(function () {
                const ths = $(this);
                const scrollTop = ths.scrollTop();//滚动高度
                const viewH = ths.height(true); //可见高度
                const contentH = isDom ? $('html')[0].scrollHeight : this.scrollHeight;//内容高度
                const scY = Math.abs(scrollTop - (contentH - viewH));

                if (!isCall && scY < Nus) { //进入设定的触底距离后触发回调
                    callFun.call(ele, ele);
                    isCall = true;
                } else if (scY > Nus) {
                    S && window.clearTimeout(S);
                    S = window.setTimeout(function () {
                        isCall = false;
                    }, 300); //延迟解锁 消除抖动
                }
            });
        });
    }

    /**
     * 读取或设置被选元素滚动条横向坐标
     * @param {Number} [val] 需要设置的坐标值；省略时为读取
     * @param {Number|Boolean} [AnimationTime] 动画时间（毫秒），true 时使用 500 毫秒
     * @returns {Number|$} 读取时返回横向滚动值，设置时返回当前集合
     */
    K.scrollLeft = function (val, AnimationTime) {
        return scrollPosition(this, 'scrollLeft', val, AnimationTime, true);
    }

