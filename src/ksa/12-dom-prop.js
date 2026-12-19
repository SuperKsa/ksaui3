
    /**
     * 读取或设置元素原生 property，多个属性名以空格分隔
     * @param {String} key 属性名，多个以空格分隔
     * @param {*} [value] 传入时为写入（null 或空字符串表示删除），省略时为读取
     * @returns {*} 写入时返回当前集合；读取单键返回标量，多键返回属性名与值的映射对象
     */
    K.prop = function (key, value) {
        key = $.explode(' ', key, '');
        //删除或更新
        if ($.isset(value)) {
            value = value === '' ? null : value;
            this.map(function (ele) {
                $.loop(key, function (k) {
                    //移除模式
                    if (value === null) {
                        delete ele[k];
                        //更改模式
                    } else {
                        const old = ele[k];
                        if (old !== value) {
                            ele[k] = value;
                            $(ele).trigger('KSADOMchange', ['attr.' + k, value, old]);
                        }
                    }
                });
            });
            return this;
            //读取模式
        } else {
            const ele = this[0];
            if (!ele) {
                return;
            }
            const dt = {};
            $.loop(key, function (k) {
                dt[k] = ele[k];
            });
            if (key.length === 1) {
                return dt[key[0]];
            } else {
                return dt;
            }
        }
    };


    // 这些属性存在即表示布尔真；读取时需要把空字符串和 'false' 等形式归一为布尔值
    const ElementAttrBooleanArr = ['active', 'checked', 'selected', 'async', 'autofocus', 'autoplay', 'controls', 'defer', 'disabled', 'hidden', 'ismap', 'loop', 'multiple', 'open', 'readonly', 'required', 'scoped'];

    /**
     * 读取指定元素所有 attr 属性值，布尔属性统一转换为布尔值
     * @param {Element} ele 目标元素
     * @returns {Object|undefined} 属性名与值的映射；元素不支持 attributes 时返回 undefined
     */
    $.attrs = function (ele) {
        if (!ele || !ele.attributes) {
            return;
        }
        const attrs = {};
        $.loop(ele.attributes, function (val) {
            let v = val.value;
            if ($.inArray(val.name, ElementAttrBooleanArr)) {
                v = $.inArray(val.name, ['checked', 'selected']) ? ele[val.name] : v;
                v = v === '' ? true : !!v;
            }
            attrs[val.name] = v;
        });
        return attrs;
    }

    /**
     * checked、selected、disabled、active 等布尔状态的读写辅助构造函数
     * @param {String} key 状态属性名
     * @param {*} [value] 传入时为设置，省略时为读取
     * @param {Boolean} [isCustom] 为 true 时，关闭状态会删除自定义属性
     * @returns {*} 读取时返回布尔状态；设置时返回 KSA 集合
     * @constructor
     */
    function EleAttrPropUped(key, value, isCustom) {
        const isValue = $.isset(value);
        value = !!value;
        if (!isValue) {
            const ele = this[0];
            if (!ele) {
                return;
            }
            if (ele.tagName === 'INPUT' && $.inArray(key, ['checked'])) {
                return ele[key];
            }
            let val = ele.getAttribute(key);
            if ($.isNull(val)) {
                val = ele[key];
            }
            val = val === '' ? true : val;
            return $.inArray(val, ['false', 'undefined', 'null']) ? false : !!val;
        } else {
            this.map(function (ele) {
                const old = ele[key];
                // false 时若旧 attribute 残留，即使 property 已被浏览器改为 false 也要清理；
                // true 则保持原有行为，不因用户点击后没有 attribute 而补发事件。
                if (old === value && (value || (ele.hasAttribute && !ele.hasAttribute(key)))) {
                    return;
                }
                if (value) {
                    ele[key] = value;
                    ele.setAttribute(key, key);
                } else {
                    if (isCustom) {
                        delete ele[key];
                    } else {
                        ele[key] = false;
                    }
                    ele.removeAttribute(key);
                }
                $(ele).trigger('KSADOMchange', ['attr.' + key, value, old]);
            });
            return this;
        }
    }

    /**
     * 读取或设置复选框、单选框等元素的 checked 状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.checked = function (value) {
        return EleAttrPropUped.call(this, 'checked', value);
    }

    /**
     * 读取或设置 option 等元素的 selected 状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.selected = function (value) {
        return EleAttrPropUped.call(this, 'selected', value);
    }

    /**
     * 读取或设置表单元素的 disabled 状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.disabled = function (value) {
        return EleAttrPropUped.call(this, 'disabled', value);
    }
    /**
     * 读取或设置元素的 active 自定义状态
     * @param {*} [value] 省略时读取；传入值会转换为布尔状态
     * @returns {*} 读取时返回状态，设置时返回当前集合
     */
    K.active = function (value) {
        return EleAttrPropUped.call(this, 'active', value, 1);
    }

