
    /**
     * 解析 attr/data 共用的 get/set/del 调用形态，保持原有空值与对象参数语义。
     * @param {*} key 属性名或键值对象
     * @param {*} value 属性值
     * @returns {String} get、set、del 或无法识别时的空字符串
     */
    function accessMode(key, value) {
        const isKey = $.isset(key);
        const isValue = $.isset(value);
        const keyIsObject = $.isObject(key);
        if (keyIsObject || (isKey && isValue && value !== null)) {
            return 'set';
        }
        if (isKey && value === null) {
            return 'del';
        }
        if ((!isKey || !keyIsObject) && !isValue) {
            return 'get';
        }
        return '';
    }

    /**
     * attr操作
     * 与jQuery用法相同
     * key与value都不传值时表示读取所有属性 以object方式返回
     * 读取模式只取集合中的首个元素，写入和删除会应用于集合中的所有元素
     * @param {string|object} key 属性名支持单个值、多个值(空格分开)、对象（写入模式，键名=属性名 键值=属性值）
     * @param {*} [value] 属性值；不传入为读取模式，null 或空字符串为删除模式
     * @returns {*} 读取单键返回标量，读取多键或全部属性返回对象；写入、删除时返回当前集合
     */
    K.attr = function (key, value) {
        value = value === '' ? null : value;
        const keyIsobj = $.isObject(key);
        const isKey = $.isset(key);
        const isvalue = $.isset(value);
        const md = accessMode(key, value);

        if (!keyIsobj) {
            key = $.explode(' ', key, '');
        }
        const dataAttr = {};//需要变更的-data属性
        if (md == 'get') {
            const ele = this[0];
            if (!ele) {
                return;
            }
            let attrs = {};
            //读取所有标签属性
            if (!isvalue && !isKey) {
                attrs = $.attrs(ele);
            } else {
                $.loop(key, function (k) {
                    const attrV = ele.getAttribute(k);
                    if (!$.isNull(attrV)) {
                        attrs[k] = attrV;
                    }
                });
            }
            if (key.length === 1) {
                return attrs[key[0]];
            } else {
                return attrs;
            }
            //写入模式
        } else if (md == 'set') {
            let sets;
            if (keyIsobj) {
                sets = key;
            } else {
                sets = {};
                $.loop(key, function (k) {
                    sets[k] = value;
                });
            }
            if (sets) {
                this.map(function (ele) {
                    const oldAttrs = $.attrs(ele);
                    let isUpdate;
                    $.loop(sets, function (val, k) {
                        const odV = oldAttrs[k] === '' ? true : oldAttrs[k];//如果旧值是空值 则以true表示

                        //新旧值不同才更新
                        if (!odV || val !== odV) {
                            const isBoolean = $.inArray(k, ElementAttrBooleanArr);
                            const removeAttr = val === '' || $.isNull(val) || (isBoolean && val === false);
                            if (removeAttr) {
                                ele.removeAttribute(k);
                            } else {
                                ele.setAttribute(k, val === true ? '' : val);
                            }
                            // checked/selected 在用户交互后可能已有 dirty 状态，仅删 attribute 不一定改变当前 property。
                            if (isBoolean && typeof ele[k] === 'boolean') {
                                ele[k] = !removeAttr;
                            }
                            $(ele).trigger('KSADOMchange', ['attr.' + k, val, odV]);
                            if (k.indexOf('data-') === 0) {
                                dataAttr[k.substr(5)] = val;
                            }
                            isUpdate = 1;
                        }
                    });
                    //触发ele的属性变更事件
                    isUpdate && $(ele).trigger('KSADOMchange', ['attr']);
                });
            }
            if (!$.isEmpty(dataAttr)) {
                this.data(dataAttr);
            }
            return this;

        } else if (md == 'del') {

            this.map(function (ele) {
                const attrs = $.attrs(ele);
                $.loop(key, function (k) {
                    if (k.indexOf('data-') === 0) {
                        dataAttr[k.substr(5)] = null;
                    }
                    const isBoolean = $.inArray(k, ElementAttrBooleanArr);
                    ele.removeAttribute(k);
                    if (isBoolean && typeof ele[k] === 'boolean') {
                        ele[k] = false;
                    }
                    $.isset(attrs[k]) && $(ele).trigger('KSADOMchange', ['attr.' + k]);
                });
            });
            if (!$.isEmpty(dataAttr)) {
                this.data(dataAttr);
            }
            return this;
        }
    }

    /**
     * 移除元素属性
     * 与jQuery用法相同
     * @param key
     * @returns {*}
     */
    K.removeAttr = function (key) {
        if (key) {
            this.attr(key, null);
        }
        return this;
    }

    /**
     * 设置或返回元素data-属性值
     * 与jQuery用法相同
     * @param key
     * @param value
     * @returns {{}|*}
     */
    K.data = function (key, value) {
        value = value === '' ? null : value;
        const keyIsobj = $.isObject(key);
        const md = accessMode(key, value);

        key = key && !keyIsobj ? $.explode(' ', key, '') : key;

        if (md == 'set') {
            this.map(function (ele) {
                if (!ele._KSAOS_COM_ELE_DATA) {
                    ele._KSAOS_COM_ELE_DATA = {};
                }
                const _Attrs = ele._KSAOS_COM_ELE_DATA;
                let setData = {};
                if (keyIsobj) {
                    setData = key;
                } else {
                    $.loop(key, function (k) {
                        setData[k] = value;
                    });
                }
                $.loop(setData, function (v, k) {
                    v = v === '' ? null : v;
                    const sk = 'data-' + k;
                    if (!$.isObject(v)) {
                        //值为null则删除
                        if ($.isNull(v)) {
                            ele.removeAttribute(sk);
                            $.isset(_Attrs[k]) && delete _Attrs[k];
                            $(ele).trigger('KSADOMchange', ['data.' + k]);
                            //值不同才更新
                        } else if (_Attrs[k] !== v) {
                            ele.setAttribute(sk, v);
                            $(ele).trigger('KSADOMchange', ['data.' + k, v, _Attrs[k]]);
                            _Attrs[k] = v;
                        }
                    } else {
                        _Attrs[k] = v;
                    }
                });
            });
            return this;

        } else if (md == 'get') {
            const ele = this[0];
            if (!ele) {
                return;
            }
            if (!ele._KSAOS_COM_ELE_DATA) {
                ele._KSAOS_COM_ELE_DATA = {};
            }
            const getdt = key ? {} : (ele._KSAOS_COM_ELE_DATA || {});
            if (key) {
                $.loop(key, function (k) {
                    let v = ele._KSAOS_COM_ELE_DATA[k];
                    if (!$.isset(v)) {
                        v = ele.getAttribute('data-' + k);
                    }
                    if (!$.isNull(v)) {
                        getdt[k] = v;
                    }
                });
                if (key.length === 1) {
                    return getdt[key[0]];
                } else {
                    return getdt;
                }
            } else {
                $.loop(this.attr(), function (val, k) {
                    if (k.indexOf('data-') === 0) {
                        getdt[k.substr(5)] = val;
                    }
                });
                if (!$.isEmpty(getdt)) {
                    return getdt;
                }
            }
        } else if (md === 'del') {
            this.map(function (ele) {
                const _Attrs = ele._KSAOS_COM_ELE_DATA || {};
                $.loop(key, function (k) {
                    if ($.isset(_Attrs[k]) || ele.hasAttribute('data-' + k)) {
                        const old = $.isset(_Attrs[k]) ? _Attrs[k] : ele.getAttribute('data-' + k);
                        $(ele).trigger('KSADOMchange', ['data.' + k, undefined, old]);
                        ele.removeAttribute('data-' + k);
                        delete _Attrs[k];
                    }
                });
            });
            return this;
        }

    }

    /**
     * 移除data-属性
     * 与jQuery用法相同
     * @param key
     * @returns {*}
     */
    K.removeData = function (key) {
        if (key) {
            this.data(key, null);
        }
        return this;
    }

