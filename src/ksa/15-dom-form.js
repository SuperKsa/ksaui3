    /**
     * 获取首个表单区域中的控件数据，支持 name 以 [] 结尾的多值字段及文件
     * 必须通过$选择器触发
     * @param {Boolean} [isFormData] 公开兼容参数，保留原签名；当前统一返回 FormData
     * @returns {FormData} 原生表单数据
     */
    K.formData = function (isFormData) {
        const ele = this[0];
        if (ele.tagName === 'FORM') {
            // 真实表单直接交给浏览器，保留 form 属性关联、fieldset 禁用等原生规则。
            return new FormData(ele);
        }

        // 非 form 容器手动构建，行为与原生 FormData 对齐。
        const fd = new FormData();
        $(ele).find('input, textarea, select').each((i, el) => {
            if (el.disabled || !el.name) return;
            const type = inputType(el);
            if ((type === 'radio' || type === 'checkbox') && !el.checked) return;
            if (type === 'file') {
                for (const file of el.files) fd.append(el.name, file);
                return;
            }
            if (el.tagName === 'SELECT' && el.multiple) {
                for (const option of el.selectedOptions) fd.append(el.name, option.value);
                return;
            }
            fd.append(el.name, el.value);
        });
        return fd;
    }

    /**
     * 获得一个form的表单数据
     * 与jQuery用法相同
     * @returns {*}
     */
    K.serialize = function () {
        const dt = this.formData();
        if (!$.isFormData(dt)) {
            // 兼容业务重写 formData() 后返回普通对象的情况。
            return $.urlGetString(dt, true);
        }
        // FormData 没有可枚举键，需逐项序列化并保留同名字段。
        const params = [];
        dt.forEach(function (value, key) {
            if (value === undefined || value === null) return;
            params.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
        });
        return params.join('&');
    }

