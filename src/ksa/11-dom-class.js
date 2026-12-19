// ====================== 文档操作 ====================== //

    /**
     * 更新元素的class值
     * @param ele 元素对象
     * @param inClass 需要处理的class 多个以空格分割
     * @param isDel 是否为删除
     * @param ms 是否需要延迟 毫秒
     */
    function eleUpdateClass(ele, inClass, isDel, ms) {
        if (!inClass) {
            return;
        }

        // 合并并去重 class，再按新增或删除模式写回
        function _clsrun() {
            const className = ele.getAttribute('class') || '';
            let newClass = {};
            $.loop($.explode(' ', (className + ' ' + inClass), ''), function (val) {
                val = val.trim();
                if (val) {
                    newClass[val] = 1;
                }
            });

            if (isDel) {
                inClass = $.explode(' ', inClass, '');
                $.loop(newClass, function (val, key) {
                    if ($.inArray(key, inClass)) {
                        delete newClass[key];
                    }
                });
            }
            newClass = $.implode(' ', Object.keys(newClass));

            if (newClass && newClass != className) {
                ele.className = newClass;
            } else if (!newClass) {
                ele.removeAttribute('class');
            }
        }

        if (ms > 0) {
            window.setTimeout(_clsrun, ms);
        } else {
            _clsrun();
        }
    }

    /**
     * 添加class
     * 最后更新 : 2020年6月19日 20:01:50
     * 与jQuery用法相同
     * @param name 需要添加的class值，多个以空格分割
     * @param ms 延迟多少毫秒后添加
     * @returns {$}
     */
    K.addClass = function (name, ms) {
        if (name) {
            const msArr = ms && $.isArray(ms) ? ms : null;
            this.each(function (index, ele) {
                const inms = msArr ? msArr[index] : ms;
                eleUpdateClass(ele, name, false, inms);
            });
        }
        return this;
    }

    /**
     * 删除class
     * 最后更新 : 2020年6月19日 20:01:50
     * 与jQuery用法相同
     * @param name 需要删除的class值，多个以空格分割
     * @param ms 多少毫秒后删除
     * @returns {$}
     */
    K.removeClass = function (name, ms) {
        if (name) {
            const msArr = ms && $.isArray(ms) ? ms : null;

            this.each(function (index, ele) {
                const inms = msArr ? msArr[index] : ms;
                eleUpdateClass(ele, name, true, inms);
            });
        }
        return this;
    }

    /**
     * 检查被选元素集合中是否存在指定class
     * 与jQuery用法相同
     * @param cls
     * @returns {boolean}
     */
    K.hasClass = function (cls) {
        let ele, i = 0;
        while ((ele = this[i++])) {
            if (ele.nodeType === 1) {
                const cl = ele.getAttribute('class');
                if (cl && cl.length && $.inArray(cls, $.explode(' ', cl, ''))) {
                    return true;
                }
            }
        }

        return false;
    }

