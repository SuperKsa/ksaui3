    /**
     * html标签生成
     * 属性值不存在则不输出对应属性
     * @param {string} tp 标签名称 div/span/input
     * @param {json} dt 属性数据 {class:'test',type:'text'}
     * @param {html} txt 附加在标签中或者后面的html
     * @param {string} ed 是否不需要结尾 input等传入1
     * @returns {string} 返回一个标签html源码
     */
    $.tag = function (tp, dt, txt, ed) {
        let h = '<' + tp;
        $.loop(dt, function (v, k) {
            v = v === undefined ? null : v;
            v = v === true ? k : v;
            if($.isObject(v)){
                let t2 = []
                $.loop(v, function (v2, k2) {
                    t2.push(`${k2}:${v2}`);
                });
                v = $.implode(';', t2);
            }
            h += k && v != null ? (' ' + k + '="' + v + '"') : '';

        });
        h += '>' + (txt ? txt : '');
        if (!ed) {
            h += '</' + tp + '>';
        }
        return h;
    };


    /**
     * 初始化选择列表
     * dom结构 <ul class="ks-list"><li value="选项1-值" text="选项名称(可选)">选项1</li></ul>
     * 必须通过KSUI('xx')选择器调用
     * @param callFun 回调函数 参数1=当前值 参数2=当前文字 参数3=当前值数据 参数4=当前item对象 参数5=当前event
     */
    $.plugin.listSelect = function (callFun) {
        const $this = this;
        const isMultiple = $.isset($this.attr('multiple'));

        $this.find('ks-list-item').click(function (e) {
            if ($this.disabled()) {
                return;
            }
            const T = $(this);
            //如果当前已选择或禁用状态则不做任何响应
            if (T.hasClass('ks-select-optgroup-title') || T.disabled()) {
                return false;
            }

            //多选下拉菜单
            if (isMultiple) {
                if (T.selected()) {
                    T.selected(false);
                } else {
                    T.selected(true);
                }
            } else {
                T.selected(true).siblings().selected(false);
            }
            const txtM = {};
            $this.find('ks-list-item[selected]').each(function (_, l) {
                l = $(l);
                txtM[l.attr('value')] = l.attr('_text') || l.attr('text') || l.text();
            });
            //值回调
            $.isFunction(callFun) && callFun(T.attr('value'), (T.attr('_text') || T.attr('text') || T.text()), txtM, T, e);
            return false;
        });
        return this;
    };


    /**
     * 将select元素 或者 selectJSON 转为渲染后的html
     * @param element  select元素 或者 selectJSON
     * @param multiple 是否多选
     * @returns {[H|*|jQuery|HTMLElement, *, string]}
     */
    $.selectToHtml = function (element, multiple) {
        let data, defvalue, select, Nums = 0;
        //如果传入的是json数据
        if ($.isObjectPlain(element)) {
            data = element;
            defvalue = element.value;
            multiple = $.isset(multiple) ? multiple : element.multiple;
        } else if ($.isArray(element)) {
            data = element;
        } else {
            select = $(element);
            multiple = select.prop('multiple');
            defvalue = select.val();
            data = option2json(select);
        }

        //判断选项值是否等于当前默认值或位于默认值集合中
        function _isSelected(v) {
            return (($.isArray(defvalue) && $.inArray(v, defvalue)) || ($.isObjectPlain(defvalue) && $.isset(defvalue[v])) || v === defvalue);
        }

        //将select元素转为JSON数据
        function option2json(o) {
            let n = 0;
            const dt = [];
            o.children().each(function (i, t) {
                t = $(t);
                const attr = t.attr();
                const v = {
                    value : attr.value || '',
                    title : attr.title || '',
                    text : t.text() || '',
                    showtitle : attr.showtitle || '',
                    selected : _isSelected(attr.value) ? true : '',
                    disabled : t.disabled() || '',
                    icon : attr.icon || '',
                    style : attr.style || '',
                    n : Nums
                };

                if (t[0].tagName == 'OPTGROUP') {
                    v.text = attr.label || '';
                    v.option = option2json(t);
                } else {
                    Nums++;
                }
                dt[n] = v;
                n++;
            });
            return dt;
        }

        //将JSON数据转换为HTML菜单列表
        function options(dt) {
            let h = '';
            $.loop(dt, function (value, key) {
                if (value.option) {
                    h += '<ks-list-item class="ks-select-optgroup-title"><strong>' + (value.text) + '</strong><ks-list class="ks-list-select" ' + (multiple ? ' multiple="multiple"' : '') + '>' + options(value.option) + '</ks-list></ks-list-item>';
                } else {
                    if (!$.isObject(value) && !$.isArray(value)) {
                        value = {value : key, text : value, selected : _isSelected(key)}
                    }
                    h += $.tag('ks-list-item', {
                        selected : value.selected ? 'selected' : '',
                        disabled : value.disabled,
                        icon : value.icon,
                        style : value.style,
                        title : value.title,
                        value : value.value,
                        n : value.n,
                        _text : value.showtitle || value.text
                    }, value.text);
                }
            });
            return h;
        }

        return [select, multiple, '<ks-list class="ks-list-select" ' + (multiple ? ' multiple="multiple"' : '') + '>' + options(data) + '</ks-list>'];
    };


    //将JSON数据转换为HTML菜单列表
    function select_json_html(dt, defvalue, multiple) {
        let h = '';
        const dtArr = $.isArray(dt);
        const isSelected = false;
        $.loop(dt.option, function (value, key) {
            if (!value.option) {
                if(!multiple && value.selected){
                    defvalue = [value.value];
                    return true;
                }
            }
        });

        $.loop(dt.option, function (value, key) {
            if (value.option) {
                h += '<ks-list-item class="ks-select-optgroup-title"><strong>' + (value.label) + '</strong>' + select_json_html(value, defvalue, multiple) + '</ks-list-item>';
            } else {
                //不是对象 则认为值是字符串
                if (!$.isObject(value)) {
                    value = {value : dtArr ? value : key, label : value}
                }
                if (defvalue && $.inArray(value.value, defvalue)) {
                    value.selected = true;
                }
                if (!value.selected) {
                    value.selected = null;
                }
                const txt = $.isset(value.label) ? value.label : value.content;
                delete value.content;
                h += $.tag('ks-list-item', value, txt);
            }
        });
        return '<ks-list class="ks-list-select" ' + (multiple ? ' multiple="multiple"' : '') + '>' + h + '</ks-list>';
    };

    //递归读取 select/optgroup 的属性、选项文本和选中状态并转为 JSON
    function select_html_json(select, defValue, Nums) {
        Nums = Nums || 0;
        select = $(select);

        defValue = Nums === 0 ? select.val() : defValue;
        const json = select.attr() || {};
        json.option = [];
        select.children().map(function (el) {
            let v;
            if (el.tagName == 'OPTGROUP') {
                v = select_html_json(el, defValue, Nums);
            } else {
                v = $(el).attr() || {};
                v.n = Nums;
                v.selected = !!el.selected;
                v.content = el.text;
                Nums++;
            }
            json.option.push(v);
        });
        return json;
    };

