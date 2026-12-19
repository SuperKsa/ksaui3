    /**
     * 本地缓存操作
     * @param Key 缓存键名
     * @param {json/string}  Val 有值=写入 ''=删除 不传值=读取
     * @param {int} outTime 可选过期秒数；写入时生成 Key_Expired，读取时过期则删除主值、JSON 标记和过期标记
     * @returns {string|boolean|json|any} 存入的是JSON则返回的就是一个对象
     * @constructor
     */
    $.Cache = function (Key, Val, outTime) {

        const timetamp = Math.round(new Date().getTime()/1000);
        if (typeof (Storage) !== "undefined") {

            if (typeof (Val) === 'string' && !Val) {//删除
                localStorage.removeItem(Key);
                localStorage.removeItem(Key + '_jsjson');
                localStorage.removeItem(Key + '_Expired');
                return true;
            } else if (typeof (Val) !== 'undefined') {//添加
                if (typeof (Val) === 'object') {
                    Val = JSON.stringify(Val);
                    localStorage.setItem(Key + '_jsjson', 1);
                } else {
                    localStorage.removeItem(Key + '_jsjson');
                }
                localStorage.setItem(Key, Val);
                outTime = parseInt(outTime);
                //存在缓存时间 则标记缓存时间 过期日期是当前时间戳+过期时间秒
                if(outTime){
                    localStorage.setItem(Key+'_Expired', (timetamp+outTime));
                } else {
                    localStorage.removeItem(Key + '_Expired');
                }
                return $.Cache(Key);
            } else {//获取
                //如果存在过期时间 则检查是否过期
                const _Expired = localStorage.getItem(Key+'_Expired');
                if(_Expired && _Expired < timetamp){
                    localStorage.removeItem(Key);
                    localStorage.removeItem(Key + '_jsjson');
                    localStorage.removeItem(Key + '_Expired');
                    return;
                }
                Val = localStorage.getItem(Key);
                if (localStorage.getItem(Key + '_jsjson') == '1') {
                    try {
                        Val = JSON.parse(Val);
                    } catch (e) {
                        $.Cache(Key, '');
                        return;
                    }
                }
                return Val;
            }
        }
    };
    /**
     * 定位浮动层 限制在当前窗口内自适应围绕
     * @param centerObj 相对DOM对象
     * @param fellows 浮动层DOM对象
     * @constructor
     */
    $.Position = function (centerObj, fellows) {
        centerObj = $(centerObj);
        fellows = $(fellows);
        const offset = {left : centerObj.offset().left, top : (centerObj.offset().top + centerObj.height(true))};
        if (offset.left > this.W - fellows.width(true)) {
            offset.left = offset.left - fellows.width(true) - centerObj.height(true);
        }
        if (offset.top > this.H - fellows.height(true)) {
            offset.top = offset.top - fellows.height(true) - centerObj.height(true);
        }
        fellows.css(offset);
    };

    /**
     * 关闭当前iframe所在的父级layer
     */
    $.layerHideF = function () {
        if (window.parent === window) {
            return;
        }
        const id = $('body').attr('parentlayerid');
        if (id) {
            window.parent.$.layerHide(id);
        }
    };

    /**
     * 同步弹层实际父容器的滚动锁定，只有不存在可见且未显式关闭 bodyOver 的弹层时才移除
     * @param {HTMLElement|k} container 弹层父容器
     */
    function syncLayerOverflow(container) {
        if (!container) {
            return;
        }
        container = container[0] || container;
        let hasLayer = false;
        const layers = $(container).children('.ks-layer');
        $.loop(layers, function (layer) {
            const style = window.getComputedStyle(layer);
            if (!layer.getClientRects().length || style.display === 'none' || style.visibility === 'hidden') {
                return;
            }
            const layerObj = LayerObject[layer.getAttribute('key')];
            if (layerObj && layerObj.option && layerObj.option.bodyOver === false) {
                return;
            }
            hasLayer = true;
            return true;
        });
        if (!hasLayer) {
            $(container).removeClass('ks-body-layer-overflow');
        }
    }

    /**
     * 清理缓存实例共享的自动关闭计时器，避免旧控制器在复用后重复关闭
     * @param {object} layerObj 全局弹层实例
     */
    function clearLayerAutoClose(layerObj) {
        clearTimeout(layerObj.autoCloseObj);
        layerObj.autoCloseObj = null;
    }

