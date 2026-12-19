        //title必须在最后渲染
        $.render('[title]', function (ele) {//title提示文字处理
            ele = $(ele);
            const tit = ele.attr('title');
            if (!tit) {
                return;
            }
            //title只读取一次 避免hover时反复改属性触发渲染
            ele.attr('data-ksa-title', tit).removeAttr('title').hover(function () {
                $.showTip(ele, ele.attr('data-ksa-title'));
            }, function () {});
        });

        //按 value 渲染进度条及进度文字位置，并响应进度更新
        $.render('ks-progress', function (ele) {
            let el = $(ele);
            if(!el.length){
                return;
            }
            let value = el.attr('value');
            value = value > 0 ? parseInt(value) : 0;

            let span = el.find('span');
            if(!span.length){
                el.html('<span style="width: 0;"></span><i></i>');
                span = el.find('span');
            }
            let i_dom = el.find('i');


            i_dom.text(value+'%');

            let width = Math.min(value, 100);
            width = Math.max(width, 0);
            span.css('width', width+'%');

            //用CSS定位 避免每次更新读取布局
            i_dom.css({
                left : 'clamp(1.2em, ' + width + '%, calc(100% - 1.2em))',
                transform : 'translateX(-50%)'
            });
        }, 'attr.value');

        //初始化公告滚动组件并读取滚动时间配置
        $.render('ks-announcement', function (ele) {
            let el = $(ele);
            let attr = el.attr();
            el.announcement(attr.time);
        });


        //图标转换
        $.render('[icon]', function (ele) {
            const icon = ele.attributes.icon.value;
            if (icon) {
                ele.className += ' ri-' + icon;
            }
        });


        /**
         * select联动触发
         * 当select 同时带 api 与 to 属性时
         * 选中后POST={value=值}到api指定url中，然后将url返回的列表数据填充到toselect
         * api要求返回：
         * [
         *    {id:值, value:'显示的名称'},
         *    ...
         * ]
         */
        $(document).on('change', '.ks-select > select[api]', function () {
            let ele = $(this);
            let url = ele.attr('api');
            let toselect = ele.attr('to');
            if(url && toselect){
                let val = ele.val();
                $.API(url, {value:val}, function (dt) {
                    if(dt){
                        let option = '';
                        $.loop(dt, function (v, k) {
                            option += '<option value="'+v.id+'">'+v.value+'</option>';
                        });
                        option = option ? option : '<option>暂无</option>';
                        $(toselect).html(option).trigger('change');
                    }
                });
            }
        });


    })();

    //开始渲染流程并扫描已有 DOM
    _KSArenderStart();

})(KSA);