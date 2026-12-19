    /**
     * 清空节点内容并注销后代事件，但不发送变更通知。
     * 供 empty/html 组合操作复用，避免一次 html 写入先广播空树中间态。
     * @param {HTMLElement} ele 目标元素
     */
    function emptyElement(ele) {
        // innerHTML 替换会丢弃全部后代；先注销这些节点上的 KSA 监听与登记。
        // 保留 ele 自身的事件，因为清空后父节点仍会继续使用并发送通知。
        cleanDomEventData(ele, false);
        ele.innerHTML = '';
    }

    /**
     * 清空节点
     * 与jQuery用法相同
     */
    K.empty = function () {
        this.map(function (ele) {
            const h = ele.innerHTML;
            emptyElement(ele);
            // 只通知父节点一次，不逐个触发后代 remove，避免改变既有组件观察行为。
            $(ele).trigger('KSADOMchange', ['html', '', h]);
        });
        return this;
    }

    /**
     * 获取控件规范化后的类型，兼容 ks-text、ks-checkbox 等自定义前缀。
     * @param {HTMLElement} ele 表单控件
     * @returns {String} 不含 ks- 前缀的类型
     */
    function inputType(ele) {
        const type = ele.getAttribute('type') || ele.type || 'text';
        return type.indexOf('ks-') === 0 ? type.substr(3) : type;
    }

    /**
     * 表单值的读写
     * 与jQuery用法相同；读取模式只取集合中首个可用表单元素
     * @param {*} [value] 传入且不为 null 时写入，也支持返回值的函数
     * @returns {*} 写入时返回当前集合；读取到单值时返回标量，SELECT 多选等多值场景返回数组
     */
    K.val = function (value) {
        //写入值
        if ($.isset(value) && value !== null) {
            this.map(function (ele, index) {
                if ($.inArray(ele.tagName, ['INPUT', 'SELECT', 'TEXTAREA'])) {
                    // 每个表单元素使用独立的写入值，避免函数返回值或 select 数组影响后续元素
                    let currentValue = value;
                    if ($.isFunction(value)) {
                        let oldvalue = ele.value;
                        if (ele.tagName == 'SELECT' && ele.multiple) {
                            // 多选 select 的旧值必须是全部选中项，而不是第一个 option 的值
                            oldvalue = [];
                            $.loop(ele.options, function (e) {
                                e.selected && oldvalue.push(e.value);
                            });
                        }
                        // 函数在每个元素上分别执行，this 为当前原生 DOM，并接收索引和该元素旧值
                        currentValue = value.call(ele, index, oldvalue);
                    }
                    //所有选中状态必须经过attr函数 否则无法完成变更事件触发
                    switch (ele.tagName) {
                        case 'INPUT':
                            const tp = inputType(ele);

                            if (tp === 'checkbox') {
                                const val = $(ele).attr('value');
                                if ($.isset(val)) {
                                    $(ele).checked($.isArray(currentValue) ? $.inArray(val, currentValue) : val == currentValue);
                                } else {
                                    $(ele).checked($.isObject(currentValue) ? $.isEmpty(currentValue) : !!currentValue);
                                }

                            } else if (tp === 'radio') {
                                $(ele).checked($(ele).attr('value') == currentValue);
                            } else {
                                ele.value = currentValue;
                            }
                            break;
                        case 'SELECT':
                            // 数组只在当前 select 的局部变量中规范化，不能回写到共享的 value
                            currentValue = $.isArray(currentValue) ? currentValue : [currentValue];
                            if (ele.options) {
                                $.loop(ele.options, function (option) {
                                    // inArray 默认返回 true/false；显式布尔化后再与当前状态比较。
                                    const selected = $.inArray(option.value, currentValue) !== false;
                                    // 单选时浏览器会自动把旧选项 property 改为 false，但其 attribute 可能仍残留。
                                    // 因此 property 或 attribute 任一不一致都要经过 attr() 同步并发送事件。
                                    if (selected !== option.selected || option.hasAttribute('selected') !== selected) {
                                        $(option).attr('selected', selected);
                                    }
                                });
                            }
                            $(ele).trigger('ksachange');//触发内部事件
                            break;
                        case 'TEXTAREA':
                            ele.value = currentValue;
                            break;
                        default:
                    }
                    // select 传入规范化后的数组，其他控件传入当前写入值
                    $(ele).trigger('KSADOMchange', ['val', currentValue]);
                }
            });
            return this;

            //获取值，如果有多个对象，则按数组顺序返回对应值
        } else {
            const t = [];
            const ele = this[0];
            if (!ele || ele.disabled) {
                return;
            }

            const tg = ele.tagName;
            switch (tg) {
                case 'INPUT':
                    const tp = inputType(ele);
                    if ($.inArray(tp, ['checkbox', 'radio'])) {
                        ele.checked && t.push(ele.value);
                    } else {
                        t.push(ele.value);
                    }

                    break;
                case 'SELECT':
                    $(ele).find('option:selected').map(function (e) {
                        t.push(e.value);
                    });
                    break;
                case 'TEXTAREA':
                    t.push(ele.value);
                    break;
                default:
            }
            if (t.length === 1) {
                return t[0];
            } else {
                return t;
            }
        }
    }

    /**
     * 写入或读取文本，读取时按集合顺序以换行拼接
     * 与jQuery用法相同
     * @param {String|Function} [value] 传入表示写入，函数可按索引和旧值返回文本
     * @returns {String|$} 读取时返回文本，写入时返回当前集合
     */
    K.text = function (value) {
        if ($.isset(value)) {
            this.map(function (ele, index) {
                const oldtxt = ele.textContent;
                const newtxt = $.isFunction(value) ? value.call(ele, index, oldtxt) : value;
                if (oldtxt != newtxt) {
                    ele.textContent = newtxt;
                    $(ele).trigger('KSADOMchange', ['html', newtxt, oldtxt]);
                }
            });
            return this;
        } else {
            const t = [];
            this.map(function (ele) {
                t.push(ele.textContent || '');
            });
            return t.join("\n");
        }
    };

    /**
     * 遍历所有直接子节点（包含文本节点）
     * 与jQuery用法相同
     * @returns {K} 子节点集合
     */
    K.contents = function () {
        return $(collectChildNodes(this));
    };

    /**
     * 写入或读取HTML源码
     * 与jQuery用法相同
     * @param {html|Node} value 传值表示写入
     * @returns {string|$}
     */
    K.html = function (value) {
        if ($.isset(value)) {
            this.map(function (ele, index) {
                const oldhtml = ele.innerHTML;
                const newhtml = $.isFunction(value) ? value.call(ele, index, oldhtml) : value;
                emptyElement(ele);
                $(ele).append(newhtml);
                $(ele).trigger('KSADOMchange', ['html', newhtml, oldhtml]);
            });
            return this;
        } else {
            const t = [];
            this.map(function (ele) {
                t.push(ele.innerHTML || ele.textContent);
            });
            return t.join("");
        }
    };
    /**
     * 读取集合中各元素的外层 HTML，并按集合顺序拼接
     * @returns {String} 外层 HTML 字符串
     */
    K.outerHtml = function () {
        const t = [];
        this.map(function (ele) {
            t.push(ele.outerHTML || ele.textContent);
        });
        return t.join("");
    };

