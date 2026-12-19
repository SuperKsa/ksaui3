        //渲染日期输入框的图标、包装结构和日期选择入口
        $.render('input[type="ks-date"], input[ks-type="date"]' , function (ele) {
            const t = $(ele), at = t.attr();
            t.attr('type', 'text');
            t.wrap($.tag('span',{type : 'date', class : 'ks-input ks-date', size:at.size, 'icon': at.icon, 'style':at.style}));
            if (!at.icon && !at.iconleft && !at.iconright) {
                at.iconright = 'calendar';
            }
            (at.icon || at.iconleft) && t.before('<left icon="' + (at.icon || at.iconleft) + '"></left>');
            at.iconright && t.before('<right icon="' + at.iconright + '"></right>');
            $.isMobile && t.after('<i class="ks-input-cover"></i>');
            //增加事件
            t.parent().click(function () {
                $.showDate(t);
            });
        });

        //渲染文本、电话类输入框的标签、图标、单位及扩展功能
        $.render('input[type="ks-text"], input[type="ks-tel"], input[ks-type="text"], input[ks-type="tel"]', function (ele) {
            const t = $(ele), at = t.attr();
            if (at.type) t.attr('type', at.type.replace('ks-', ''));
            if(at.label || at.unit){
                ks_input_group(t);
            }
            t.wrap($.tag('label',{type : 'text', class : 'ks-input', size:at.size, 'icon': at.icon, 'style':at.style}));
            (at.icon || at.iconleft) && t.before('<left icon="' + (at.icon || at.iconleft) + '"></left>');
            at.iconright && t.before('<right icon="' + at.iconright + '"></right>');
            if($.isset(at.clear)) {
                const clearbtn = $('<right class="ks-input-clear" icon="close-circle-fill" style="z-index:99"></right>');
                t.before(clearbtn);
                clearbtn.click(function () {
                    t.val('').focus();
                    t.trigger('input').trigger('change');
                    clearbtn.active(false);
                });
                t.keyup(function () {
                    if (t.val().length > 0) {
                        clearbtn.active(true);
                    } else {
                        clearbtn.active(false);
                    }
                });
                t.parent().hover(function () {
                    $(this).find('input[type=text]').val().length > 0 && clearbtn.active(true);
                }, function () {
                    window.setTimeout(function () {
                        clearbtn.active(false);
                    }, 10)
                });
            }
            //下拉联想输入框
            if(at.api){
                let intxtS;
                let intxtLayerID;
                t.blur(function(){
                    intxtLayerID && $.layerHide(intxtLayerID);
                    intxtS && window.clearTimeout(intxtS);
                }).on('input focus', function () {
                    const inputVal = $(this).val();
                    intxtLayerID && $.layerHide(intxtLayerID);
                    intxtS && window.clearTimeout(intxtS);
                    if(inputVal.length >0){
                        intxtS = window.setTimeout(function(){
                            $.layer({
                                pos : t,
                                cover : 0,
                                content : '请稍后...',
                                closeBtn : 0,
                                bodyOver : false, //body不需要裁切
                                //联想层插入后记录 ID、请求匹配数据并渲染可选项
                                init : function (layer) {
                                    intxtLayerID = layer.layerID;
                                    $.API(at.api, {keyword:inputVal}, function(res){
                                        let h = '<div class="ks-input-smart">';
                                        $.loop(res.list, function(val){
                                            h += '<p value="'+val.value+'">'+val.title+'</p>';
                                        });
                                        h += '</div>';
                                        h = $(h);
                                        h.find('p').click(function(){
                                            t.val($(this).attr('value'));
                                            $.layerHide(intxtLayerID);
                                        });
                                        layer.find('.ks-layer-content').html(h);
                                    });
                                }
                            });
                        },300);
                    }
                });
            }
        });

        //为密码输入框添加可见性切换按钮
        $.render('input[type="ks-password"], input[ks-type="password"]', function (ele) {
            const t = $(ele), at = t.attr();
            t.attr('type', 'password');
            t.wrap($.tag('span',{type : 'password', class : 'ks-input ks-password', size:at.size, 'style':at.style})).removeAttr('icon');

            t.before('<right icon="eye-off" active></right>');
            t.prevAll('right[active]').click(function () {
                const ths = $(this);
                const input = ths.nextAll('input');
                if (input.attr('type') == 'text') {
                    input.attr('type', 'password');
                    ths.addClass('ri-eye-off').removeClass('ri-eye-fill');
                } else {
                    input.attr('type', 'text');
                    ths.addClass('ri-eye-fill').removeClass('ri-eye-off');
                }
            });
        });

        //初始化颜色输入框并绑定取色面板；同选择器只保留这一条规则
        $.render('input[type="ks-color"], input[ks-type="color"], input[data-ksa-color-bound="1"]', function (ele, isMonitor, monitorType) {
            const t = $(ele), at = t.attr();
            if (isMonitor) {
                if (monitorType === 'attr.value') {
                    const color = t.attr('value') || t.val();
                    if (t.val() !== color) t.val(color);
                    if (t.parent().attr('value') !== color) t.parent().attr('value', color);
                    t.parent().find('> span').first().css('background', color);
                }
                return;
            }
            if (t[0].dataset.ksaColorBound === '1') return;
            t[0].dataset.ksaColorBound = '1';
            if(!isMonitor){
                t.attr('type', 'text');
                if(at.label){
                    ks_input_group(t);
                }
                t.wrap($.tag('span',{type : 'text', class : 'ks-input ks-input-color', 'style':at.style, size:at.size, value:''}));

                t.before('<span role="button" tabindex="0" aria-label="选择颜色"></span>');
                let parent = t.parent();
                let color = t.val();
                if(color){
                    parent.find('span').css('background', color);
                    parent.attr('value', color);
                }
                $.colorPicker(parent, function (color) {
                    t.val(color).attr('value', color);
                    t.trigger('change');
                });
                parent.children('span').first().on('keydown', function (event) {
                    if(event.key === 'Enter' || event.key === ' '){
                        event.preventDefault();
                        parent.click();
                    }
                });

                t.change(function(){
                    let color = t.val();

                    parent.find('span').css('background', color);
                    parent.attr('value', color);
                });
            }

        }, 'attr.value');

        //渲染多行文本框，并按需处理自动增高、字数和图标
        $.render('textarea[type="ks-textarea"], textarea[ks-type="textarea"]', function (ele) {
            const t = $(ele), at = t.attr();
            t.removeAttr('type');
            t.wrap($.tag('span', {class: 'ks-input', size: at.size}));
            t.wrap('<label class="ks-pos"></label>');

            const maxlength = parseInt(t.attr('maxlength'));
            if (maxlength) {
                t.after('<span class="ks-pos-4"> <i>' + t.val().length + '</i>/' + maxlength + '</span>');
                t.keyup(function () {
                    const n = t.val().length;
                    if (n > maxlength) {
                        t.val(t.val().substr(0, maxlength));
                    }
                    t.next('.ks-pos-4').children('i').text(t.val().length);
                });
            }
            //高度自适应
            if($.isset(at.auto)){
                t.height(t[0].scrollHeight);
                t.input(function(){
                    t.height(0);
                    t.height(t[0].scrollHeight);
                });
            }
        });

