        //自定义组件 分页器渲染
        $.render('ks-page', function (ele, isMonitor, monitorType) {
            let total, pageNum;
            //跳转到指定页，更新页码、按钮边界、输入框和 change 事件
            function _pgTo(val, isInit) {
                if (ele.disabled() || (!isInit && val == ele[0].value)) {
                    return;
                }
                if (val === 'prev') {
                    val = ele[0].value - 1;
                    val = val < 1 ? 1 : val;
                } else if (val === 'next') {
                    val = ele[0].value + 1;
                    val = val > total ? total : val;
                }
                val = parseInt(val);

                ele.children('ks-page-prev').disabled(val === 1);
                ele.children('ks-page-first').disabled(val < pageNum / 2);

                ele.children('ks-page-next').disabled(val === total);
                ele.children('ks-page-last').disabled(val > total - pageNum / 2);

                if (String(ele.attr('current')) !== String(val)) {
                    ele.attr('current', val);
                }
                ele[0].value = val;
                let startPg = val - ((pageNum - 1) / 2);
                const endPg = total - pageNum + 1;
                startPg = startPg > endPg ? endPg : startPg;
                startPg = startPg < 1 ? 1 : startPg;
                ele.children('a').map(function (a) {
                    $(a).attr('value', startPg).text(startPg);
                    startPg++;
                });
                ele.children('a[value="' + val + '"]').active(true).siblings('a').active(false);
                ele.find('ks-input-group > input').val(val);
                !isInit && ele.trigger('change');
            }

            ele = $(ele);
            //外部更新 current 时复用同一套页码窗口与边界同步；内部写入时新旧值相同，直接返回
            if (isMonitor && monitorType === 'attr.current') {
                total = parseInt(ele.attr('total') || 0);
                pageNum = parseInt(ele.attr('numbers') || 5);
                const now = parseInt(ele.attr('current') || 1);
                _pgTo(now, true);
                return;
            }
            total = parseInt(ele.attr('total') || 0);
            if (!total) {
                return;
            }
            const current = parseInt(ele.attr('current') || 1);
            pageNum = parseInt(ele.attr('numbers') || 5); //最多显示多少个页码

            const href = ele.attr('href');
            let pgcode = '';
            (function () {
                let start = Math.ceil(current - ((pageNum - 1) / 2));
                start = start < 1 ? 1 : start;

                const mx = Math.min(total + 1, start + pageNum);
                if (mx <= 2) {
                    return;
                }

                for (let i = start; i < mx; i++) {
                    pgcode += $.tag('a', {
                        active : current === i ? true : null,
                        value : i,
                        href : href ? href.replace(/\{\{page\}\}/g, i) : null
                    }, i);
                }
            })();
            if (!pgcode) {
                return;
            }
            let H = '<ks-page-first icon="arrow-left" value="1"></ks-page-first><ks-page-prev icon="arrow-left-s" value="prev"></ks-page-prev>';
            H += pgcode;
            H += '<ks-page-next icon="arrow-right-s" value="next"></ks-page-next><ks-page-last icon="arrow-right" value="' + total + '"></ks-page-last>';
            if ($.isset(ele.attr('quick'))) {
                H += '<ks-input-group><i>转</i><input type="text" value="' + current + '"><i>页</i></ks-input-group>';
            }

            ele.html(H);
            _pgTo(current, true);
            ele.children('*:not(ks-input-group)').click(function () {
                const el = $(this);
                if (el.disabled()) {
                    return;
                }
                _pgTo(el.attr('value'));
            });
            ele.find('ks-input-group > input').keyup(function (e) {
                if (e.keyCode === 13) {
                    _pgTo(this.value);
                }
            }).focus(function () {
                $(this).select();
            });
        }, 'attr.total attr.current');

        //自定义组件 H5主框架
        $.render('ks', function (ele) {
            ele = $(ele);
            if (ele.children('ks-side').length) {
                ele.css('flex-direction', 'row');
            }


        });

        //初始化底部导航与内容面板的联动、激活和链接跳转
        $.render('ks-navbar', function (ele) {
            ele = $(ele);
            const ks = ele.parent('ks');
            ks.attr('navbar', true);

                const navbarItem = ele.children('ks-navbar-item');
                const contents = ks.children('ks-content').children('ks-navbar-content');

                //按导航 key 切换对应内容面板
                function _navbarContentShow(el, key) {
                    contents.filter('[key="' + key + '"]').show().siblings().hide();
                }

                navbarItem.each(function (i, el) {
                    el = $(el);
                    const href = el.attr('href');

                    if(href){
                        el.click(function(){
                            window.location.href = href;
                        });
                    }
                    const skey = el.attr('key');
                    if (el.active()) {
                        _navbarContentShow(el, skey);
                    }
                    el.click(function () {
                        $(this).active(true);
                    }).DOMchange('attr.active', function () {
                        const el = $(this);
                        if (el.active()) {
                            //去掉同辈活动状态
                            el.siblings().active(false);
                            //更新content
                            _navbarContentShow(el, skey);
                        }
                    });
                });
        });

        //自定义组件 栅格
        $.render('ks-row', function (ele) {
            ele = $(ele);
            if (ele.children('ks-col').length) {
                ele.attr('flex', true);
            }
        });

        //自定义组件 tab
        $.render('ks-tab', function (ele) {
            ele = $(ele);

            //把指定索引的页签标题设为活动状态
            function _titleStatus(N) {
                N = N >= 0 ? N : 0;
                title_item.eq(N).active(true).siblings().active(false);
            }

            const isTouch = $.isset(ele.attr('touch'));
            let title = ele.children('ks-tab-title');
            let title_item = title.children('ks-tab-title-item'); //子级标题
            let contentBox = ele.children('ks-tab-content'); //主内容框
            const content_item = ele.find('ks-tab-item');
            const itemLength = content_item.length;

            //如果标题栏不存在 则新建
            if(!title.length){
                title = $('<ks-tab-title></ks-tab-title>');
                content_item.each(function (i, el) {
                    el = $(el);
                    title.append($.tag('ks-tab-title-item', {active : el.active()}, (el.attr('label') || i) ));
                });
                ele.prepend(title);
                title_item = title.children('ks-tab-title-item');
            }

            //如果主内容框不存在 则创建
            if(!contentBox.length){
                content_item.wrapAll('<ks-tab-content></ks-tab-content>');
                contentBox = ele.children('ks-tab-content');
            }


            let currIndex = title_item.filter('[active]').index() || 0;
            let moveX = 0;
            const eleWidth = ele.width(true);
            const touchMaxWidth = itemLength * eleWidth;


            contentBox.addClass('ks-clear');


            //切换到指定页签内容，触摸模式下平移内容轨道
            function  _play(N) {
                N = parseInt(N || 0);
                moveX = (0 - eleWidth * N);
                isTouch ? contentBox.removeClass('ks-no-transition').css({transform : 'translateX(' + moveX + 'px)'}) : content_item.eq(N).show().active(true).siblings().hide().active(false);
            }


            title_item.click(function () {
                if(!$(this).active()) {
                    _titleStatus($(this).index());
                }
            }).DOMchange('attr.active', function () {
                const ths = $(this);
                if(ths.active()){
                    const i = ths.index();
                    currIndex = i;
                    _play(i);
                    //ths.trigger('click'); //触发标题当前项click事件 暂时注释 会与tpl @事件冲突造成2次触发2021年1月23日 03:15:16
                }
            });

            if (isTouch) {
                contentBox.wrap('<ks-tab-touch-content></ks-tab-touch-content>')
                contentBox.width(touchMaxWidth);
                content_item.width(eleWidth);

                ele.children('ks-tab-touch-content').touch(function () {

                }, function (evn, touch) {
                    if (touch.action === 'left' || touch.action === 'right') {
                        let mx = (moveX + touch.moveX);
                        const max = 0 - (touchMaxWidth - eleWidth);
                        mx = mx > 0 ? 0 : (mx < max ?  max : mx);
                        contentBox.addClass('ks-no-transition').css({transform : 'translateX(' + mx + 'px)'})
                    }
                }, function (evn, touch) {
                    //横向移动距离超过10%才触发 x
                    if (currIndex < itemLength - 1 && touch.action == 'left') {
                        currIndex++;
                        //_play(currIndex);
                        title_item.eq(currIndex).trigger('click'); //触发标题当前项click事件
                    } else if (currIndex > 0 && touch.action == 'right') {
                        currIndex--;
                        //_play(currIndex);
                        title_item.eq(currIndex).trigger('click'); //触发标题当前项click事件
                    } else {
                        contentBox.removeClass('ks-no-transition').css({transform : 'translateX(' + moveX + 'px)'})
                    }
                }, 'X');
            }
            _play(currIndex);
            _titleStatus(currIndex);
        }, 'html');

        //自定义组件 tag标签关闭
        $.render('ks-tag[close], ks-tag[edit]', function (ele) {
            ele = $(ele);
            const attr = ele.attr();
            ele.wrapInner('<span></span>');
            if ($.isset(attr.edit)) {
                const input = $('<input type="hidden" value="' + ele.text() + '">');
                input.blur(function () {
                    const val = input.val();
                    input.attr('type', 'hidden');
                    input.prev().css('opacity', '').text(val);
                    $.callStrEvent.call(ele[0], attr.edit, val);
                }).click(function () {
                    return false;
                });
                ele.append(input);
                ele.click(function () {
                    input.prev().css('opacity', '0');
                    input.attr('type', 'text').focus().select();
                });
            }

            if ($.isset(attr.close)) {
                const btn = $('<i icon="close"></i>');
                btn.click(function (evn) {
                    let x;
                    attr.close && (x = $.callStrEvent.call(ele[0], attr.close, evn));
                    x !== false && ele.remove();
                    return false;//阻止冒泡
                });
                ele.append(btn);
            }
        });

