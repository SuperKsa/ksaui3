    (function () {
        //保存首次渲染前的静态标签，动态 label 属性移除后可恢复原文
        const formItemState = new WeakMap();
        const cardInitialClass = new WeakMap();
        const getLabelWidth = function (form) {
            const value = form.length ? form.attr('label-width') : '';
            return value ? ($.isNumber(value) ? value + 'px' : value) : '';
        };

        //幂等规范化表单项；required 由 CSS 根据 ks-form-item 的属性统一展示
        const normalizeFormItem = function (itemEle, labelWidth) {
            const ele = $(itemEle);
            const attrs = ele.attr();
            let label = ele.children('ks-form-label').first();
            let content = ele.children('ks-form-content');
            if(!content.length){
                const labelDom = label[0] || null;
                labelDom && labelDom.remove();
                ele.wrapInner('<ks-form-content></ks-form-content>');
                labelDom && ele[0].insertBefore(labelDom, ele[0].firstChild);
                content = ele.children('ks-form-content');
            }

            let state = formItemState.get(ele[0]);
            if(!state){
                state = {
                    label : label[0] || null,
                    text : label.length ? label.text() : '',
                    fromAttr : false
                };
                formItemState.set(ele[0], state);
            }

            const hasLabelAttr = attrs.label !== undefined;
            if(hasLabelAttr){
                if(!label.length){
                    label = $('<ks-form-label data-ksa-generated></ks-form-label>');
                    ele.prepend(label);
                }
                if(label.text() !== attrs.label){
                    label.text(attrs.label);
                }
            }else if(state.fromAttr){
                if(state.label){
                    if(label[0] !== state.label){
                        label.remove();
                        label = $(state.label);
                        ele.prepend(label);
                    }
                    if(label.text() !== state.text){
                        label.text(state.text);
                    }
                }else{
                    label.remove();
                    label = $();
                }
            }
            state.fromAttr = hasLabelAttr;

            let extra = content.children('ks-form-extra');
            if(attrs.extra){
                if(!extra.length){
                    extra = $('<ks-form-extra></ks-form-extra>');
                    content.append(extra);
                }
                if(extra.text() !== attrs.extra){
                    extra.text(attrs.extra);
                }
            }else if(extra.length){
                extra.remove();
            }

            if(labelWidth && label.length){
                label.width(labelWidth);
                content.width('calc(100% - ' + labelWidth + ')');
            }else{
                label.length && label[0].style.removeProperty('width');
                content[0].style.removeProperty('width');
            }
        };

        //渲染单个表单项，并响应标签、必填和附加说明属性变化
        $.render('ks-form-item', function (ele) {
            normalizeFormItem(ele, getLabelWidth(ele.closest('ks-form')));
        }, 'attr.label attr.extra');

        //初始化表单内的所有表单项，并在结构或标签宽度变化时同步
        $.render('ks-form', function (dom, isAttrUp) {
            if(!isAttrUp){
                return;
            }
            const $dom = $(dom);
            const labelWidth = getLabelWidth($dom);
            $dom.find('ks-form-item').each(function (index, item) {
                normalizeFormItem(item, labelWidth);
            });
        }, 'attr.label-width');

