        //自定义组件 折叠面板
        $.render('ks-collapse', function (ele) {
            $(ele).children().map(function (el) {
                el = $(el);
                const attr = el.attr();
                let title = el.children('ks-collapse-title');
                el.wrapInner('<ks-collapse-block></ks-collapse-block>').wrapInner('<ks-collapse-content></ks-collapse-content>');
                if(!title.length){
                    el.prepend('<ks-collapse-title>' + (attr.label || '') + '</ks-collapse-title>')
                    title = el.children('ks-collapse-title');
                }
                el.children('ks-collapse-content').before(title);


                const Pt = el.parent(), isAccordion = $.isset(Pt.attr('accordion'));
                const content = el.children('ks-collapse-content');
                let block = content.children('ks-collapse-block');
                //如果默认打开，必须赋予实际高度值以完成css3动画
                if (el.active()) {
                    content.height(content.children('ks-collapse-block').height(true, true));
                }
                if(attr['icon-right']){
                    title.addClass('ri-'+attr['icon-right']).attr('icon-right', true);
                }
                title.click(function () {
                    const maxH = block.height(true, true);
                    if (el.active()) {
                        content.height(0);
                        el.active(false);
                    } else {
                        content.height(maxH);
                        el.active(true);
                        const acList = isAccordion ? el.siblings() : !!0;//手风琴面板同辈
                        if (acList) {
                            acList.active(false);
                            acList.children('ks-collapse-content').height(0);
                        }
                    }
                });
            });
        });

        //自定义组件 价格标签
        $.render('ks-price', function (ele) {
            ele = $(ele);
            //格式化价格的货币符号、小数和千分位结构
            function _inup(v){
                const hasValue = v !== undefined && v !== null && v !== '';
                let txt = hasValue ? v : ele[0].textContent.trim();
                txt = txt.toString();
                //value/unit 更新时整体重建，避免旧 unit、small 和文本节点残留
                ele.empty();
                txt = txt.replace(/([^\s0-9\.]+)/gi, '<unit>$1</unit>');
                txt = txt.replace(/(\.[0-9]+)/g, '<small>$1</small>');

                if ($.isset(ele.attr('split'))) {
                    txt = txt.replace(/([0-9]+)\.?/, function (v) {
                        return $.currency(v);
                    });
                }
                ele.append(txt);
            }
            let val = ele.attr('value');
            const unit = ele.attr('unit');
            if(unit){
                val = unit+val;
            }
            _inup(val);
        }, 'attr.value attr.unit');

        //自定义组件 卡片盒子
        $.render('ks-card', function (ele, isMonitor, monitorType) {
            ele = $(ele);
            const attrs = ele.attr();
            let title = ele.children('ks-card-title');
            let content = ele.children('ks-card-content');
            //如果没有定义content则包裹
            if (!content.length) {
                ele.wrapInner('<ks-card-content></ks-card-content>');
                content = ele.children('ks-card-content');
                title.length && ele.prepend(title);
            }
            //title存在 则附加title
            if(!isMonitor || monitorType == 'attr.label') {
                if (title.length) {
                    //二次监听渲染时处理
                    if (isMonitor) {
                        if (attrs.label) {
                            title.html(attrs.label);
                        } else {
                            title.remove();
                        }
                    }
                } else if (attrs.label) {
                    ele.prepend($.tag('ks-card-title', {icon: attrs.icon}, $.tag('div', {class: 'ks-fl'}, attrs.label)));
                    title = ele.children('ks-card-title');
                }
            }
            if(!isMonitor || monitorType == 'attr.size'){
                if (!cardInitialClass.has(content[0])) {
                    cardInitialClass.set(content[0], content[0].className);
                }
                content.removeClass('ks-p ks-p2 ks-p1');
                if(attrs.size == 'small'){
                    content.addClass('ks-p2');
                    title.length && title.attr('class', 'ks-ptb1 ks-plr2 ks-f2');
                }else if(attrs.size == 'mini'){
                    content.addClass('ks-p1');
                    title.length && title.attr('class', 'ks-p1  ks-f1');
                }else{
                    const initialClass = cardInitialClass.get(content[0]);
                    initialClass && initialClass.split(/\s+/).forEach(function (name) {
                        if (name) content.addClass(name);
                    });
                    title.length && title.attr('class', 'ks-ptb2 ks-plr3 ks-f3');
                }
            }

        }, 'attr.label attr.size');

        //自定义组件 警示框渲染
        $.render('ks-alert', function (ele) {
            ele = $(ele);
            let attrs = ele.attr(), isClose = $.isset(attrs.close);
            let prehtml = '';
            if (attrs.title) {
                prehtml += '<ks-alert-title>' + attrs.title + '</ks-alert-title>';
            }
            if (isClose) {
                prehtml += '<ks-alert-close icon="close"></ks-alert-close>';
            }
            ele.prepend(prehtml);
            ele.attr('title', '');
            if (isClose) {
                ele.children('ks-alert-close').click(function () {
                    ele.css('opacity', '0');
                    window.setTimeout(function () {
                        ele.remove();
                    }, 300);
                });
            }
        });

        //自定义组件 头像组件
        $.render('ks-avatar', function (ele) {
            ele = $(ele);
            const attr = ele.attr();
            let code = '';
            const label = attr.label && !attr.src ? attr.label : null;
            if (label) {
                code = label;
            } else if (attr.src) {
                code = ('<img src="' + attr.src + '">');
            } else {
                code = '<i icon="user"></i>';
            }
            ele.html(code);
        }, 'attr.label attr.src');

