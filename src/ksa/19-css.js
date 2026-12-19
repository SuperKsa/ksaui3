    const cssNumber = new Set([
        'animation-iteration-count', 'column-count', 'fill-opacity', 'flex-grow', 'flex-shrink', 'font-weight', 'grid-area', 'grid-column', 'grid-column-end', 'grid-column-start', 'grid-row', 'grid-row-end', 'grid-row-start', 'line-height', 'opacity', 'order', 'orphans', 'widows', 'z-index', 'zoom'
    ]);

    /**
     * 将 JS 风格 CSS 名转为连字符形式；-- 开头的自定义属性区分大小写，必须原样保留。
     * @param {String} key 原始样式名
     * @returns {String} CSS 属性名
     */
    function cssPropName(key) {
        return key.indexOf('--') === 0 ? key : key.replace(/[A-Z]/g, function (s) {
            return '-' + s.toLowerCase();
        });
    }

    /**
     * 设置或返回一个元素的css样式
     * 用法与jQuery相同
     * @param key css名称
     * @param value css值
     * @returns {{}|unknown}
     */
    K.css = function (key, value) {
        value = value === '' ? null : value;
        let sets;
        const gets = {};
        const keyIsObj = $.isObject(key);
        const isValue = $.isset(value);
        if (key) {
            if (!isValue && keyIsObj) {
                sets = key;
            } else if (isValue) {
                sets = {};
                sets[key] = value;
            }
            if (sets) {
                const styles = [];
                $.loop(sets, function (v, k) {
                    const property = cssPropName(k);
                    const sourceName = property.replace(/^(-moz-|-ms-|-webkit-|-o-|\+|_|\*)/ig, '');
                    const isCustomProperty = property.indexOf('--') === 0;
                    if (!isCustomProperty && !cssNumber.has(sourceName) && $.isNumber(v)) {
                        v = v + 'px';
                    }
                    styles.push({name: k, property: property, value: v});
                });
                this.map(function (e) {
                    let isEdit;
                    $.loop(styles, function (style) {
                        const oldv = e.style.getPropertyValue(style.property);
                        if (oldv != style.value) {
                            e.style.setProperty(style.property, style.value);
                            $(e).trigger('KSADOMchange', ['css.' + style.name, style.value, oldv]);
                            isEdit = 1;
                        }
                    });
                    isEdit && $(e).trigger('KSADOMchange', ['css']);
                });
                return this;
            }
            if (this[0]) {
                const getkeys = $.explode(' ', key, '');
                const sty = window.getComputedStyle(this[0], null);
                $.loop(getkeys, function (val) {
                    gets[val] = val.indexOf('--') === 0 ? sty.getPropertyValue(val) : sty[val];
                });
                if (getkeys.length === 1) {
                    return gets[getkeys[0]];
                }
                return gets;
            }
        }
    }

