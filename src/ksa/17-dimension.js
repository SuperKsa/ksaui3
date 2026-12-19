// ====================== 尺寸 、位置 ====================== //

    /**
     * 读取首个元素的内容尺寸、外框尺寸或含 margin 的尺寸。
     * @param {K} collection 当前集合
     * @param {String} direction height 或 width
     * @param {Boolean} [outer] true 时保留 padding 和 border
     * @param {Boolean} [isMargin] true 时追加 margin
     * @returns {Number|undefined} 尺寸值，空集合返回 undefined
     */
    function readElementSize(collection, direction, outer, isMargin) {
        const dom = collection[0];
        if (!dom) {
            return;
        }
        if (dom === window || dom === document) {
            return direction === 'height'
                ? document.documentElement.clientHeight || document.body.clientHeight
                : document.documentElement.clientWidth || document.body.clientWidth;
        }

        const isHeight = direction === 'height';
        const fields = isHeight
            ? 'paddingBottom paddingTop borderBottomWidth borderTopWidth marginBottom marginTop'
            : 'paddingLeft paddingRight borderLeftWidth borderRightWidth marginLeft marginRight';
        const css = $.intval(collection.css(fields));
        let size = dom[isHeight ? 'offsetHeight' : 'offsetWidth'];
        if (!outer) {
            size -= isHeight
                ? css.paddingBottom + css.paddingTop + css.borderBottomWidth + css.borderTopWidth
                : css.paddingLeft + css.paddingRight + css.borderLeftWidth + css.borderRightWidth;
        }
        if (isMargin === true) {
            size += isHeight ? css.marginBottom + css.marginTop : css.marginLeft + css.marginRight;
        }
        return size;
    }

    /**
     * 设置返回元素高度
     * @param {boolean|number|String} [val] 省略时读取不含 padding/border 的内容高度，true 时读取外框高度；其他值为设置高度，数字自动补 px
     * @param {boolean} [isMargin] true 时读取结果包含 margin
     * @returns {number|$|undefined} 读取时返回高度，空集合返回 undefined；设置时返回当前集合
     */
    K.height = function (val, isMargin) {
        if (!$.isset(val) || val === true) {
            return readElementSize(this, 'height', val === true, isMargin);
        }
        this.css('height', $.isNumber(val) ? val + 'px' : val);
        return this;
    }

    /**
     * 设置返回元素宽度
     * @param {boolean|number|String} [val] 省略时读取不含 padding/border 的内容宽度，true 时读取外框宽度；其他值为设置宽度，数字自动补 px
     * @param {boolean} [isMargin] true 时读取结果包含 margin
     * @returns {number|$|undefined} 读取时返回宽度，空集合返回 undefined；设置时返回当前集合
     */
    K.width = function (val, isMargin) {
        if (!$.isset(val) || val === true) {
            return readElementSize(this, 'width', val === true, isMargin);
        }
        this.css('width', $.isNumber(val) ? val + 'px' : val);
        return this;
    }

    /**
     * 返回元素坐标
     * 用法与jQuery相同
     * @returns {{top: number, left: number}}
     */
    K.offset = function () {
        const ele = this[0];
        if (!ele) {
            return;
        }
        if (!ele.getClientRects().length) {
            return {
                top: 0,
                left: 0
            };
        }

        const rect = ele.getBoundingClientRect();
        const win = ele.ownerDocument.defaultView;
        return {
            top: rect.top + win.pageYOffset,
            left: rect.left + win.pageXOffset
        };
    }

    /**
     * 显示一个元素
     * 不支持任何参数
     * @returns {*}
     */
    K.show = function () {
        this.map(function (e) {

            e.style.display = '';
            const isnone = document.defaultView.getComputedStyle(e, null).display === 'none';
            e.style.display = isnone ? "block" : '';
            $(e).trigger('KSADOMchange', ['show']);
        });
        return this;
    }

    /**
     * 隐藏一个元素
     * 不支持任何参数
     * @returns {*}
     */
    K.hide = function () {
        this.map(function (e) {
            e.style.display = "none";
            $(e).trigger('KSADOMchange', ['hide']);
        });
        return this;
    }

