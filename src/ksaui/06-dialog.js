    /**
     * 对话框操作 (基于layer层)
     * 参数介绍：
     * 普通        参数：    1=标题 2=内容 3=自动关闭时间 4=按钮文字 5=按钮回调函数 6=关闭回调函数
     * 成功|失败|警告    参数：    1=success|error|warning|info 2=标题 3=提示内容；第3项也可传关闭回调，此时第4项为按钮文字（以分支实现为准）
     * 确认框    参数：    1=confirm 2=标题 3=内容 4=确认回调函数 5=按钮文字
     * 表单框    参数：    1=form 2=标题 3=数据 4=确认回调函数 5=按钮文字
     */
    $.Dialog = function (type) {
        const p = arguments;
        const op = {class : 'ks-Dialog ks-Dialog'};
        let callFun;
        switch (true) {
            //系统提示：内容可传字符串；若此处传关闭回调，则下一参数可传按钮文字
            case $.inArray(type, ['success', 'error', 'warning', 'info']):
                const btnTxtMap = {
                    'success' : {success:'好的:green'},
                    'error' : {error:'确认:orange'},
                    'warning' : {warning:'确认:red'},
                    'info' : {info:'好的:blue'}
                };
                const conf = {
                    title : p[1],
                    msg : '',
                    close : null,
                    btn : null
                }

                if ($.isFunction(p[2])) {
                    conf.close = p[2];
                    conf.btn = p[3];
                } else {
                    conf.msg = p[2] == null ? '' : p[2];
                    if ($.isFunction(p[3])) {
                        conf.close = p[3];
                        conf.btn = p[4];
                    } else {
                        conf.btn = p[3];
                    }
                }
                if(!conf.msg || (type == 'warning' || type == 'error')){
                    conf.msg += '<p>本次提示时间：'+$.times(null, 'Y-m-d H:i:s')+'</p>';
                }
                if(!conf.btn){
                    conf.btn = btnTxtMap[type];
                }
                op.content = '<div class="_sys_title">'+conf.title+'</div><div class="_sys_message">'+conf.msg+'</div>';
                op.close = conf.close;

                op.btn = conf.btn;
                op.class += '_' + type+' ks-Dialog-systemMsg';
                op.closeBtn = 0;
                //op.outTime = 3;
                op.cover = type =='warning' || type == 'error' ? 1 : 2;
                op.backEvent = false;
                if(type == 'warning'){
                    if($.player){
                        op.show = function(){
                            $.player.play('warning', -1);
                        };
                        op.close = function(){
                            $.player.stop('warning');
                        };
                    }
                    op.coverClass = '_warning';
                }
                if(type == 'error' && $.player){
                    op.show = function(){
                        $.player.play('warning2', 1);
                    };
                    op.close = function(){
                        $.player.stop('warning2');
                    };
                }
                break;

            //确认 参数： 2=标题 3=内容 4=确认回调函数 5=按钮文字
            case type == 'confirm':
                let btn = p[4];
                callFun = p[3];
                btn = btn && $.isString(btn) ? {'confirm' : btn} : (btn || {'cancel' : '取消', 'confirm' : '确认:primary'});
                op.title = p[1];
                op.content = p[2];
                op.close = null;
                op.btn = btn;
                op.outTime = 0;
                op.cover = 1;
                op.maxWidth = '80%';
                op.btnFun = function (a, layer) {
                    if (a == 'confirm' && typeof (callFun) == 'function') {
                        return callFun.apply(layer, [layer]);
                    }
                };
                op.class += '_' + type;
                op.closeBtn = 0;
                break;
            /**
             * 带输入框的确认框 参数
             * 1=prompt
             * 2=标题
             * 3=输入框提示文字
             * 4=输入框内容
             * 5=回调函数
             * 6=附加类型（0=默认text 1=textarea 2=textarea自动增高 3=两次确认密码框 4=带旧密码的两次确认输入框）
             *
             */
            case type =='prompt':
                callFun = p[4];
                op.title = p[1];
                const tpes = ['text','textarea','textarea','password'];
                const p6 = p[5] || 0;
                const ty = tpes[p6];
                const isArea = $.inArray(p6, [1,2]);
                if(isArea){
                    op.content = $.tag(ty, {type:'ks-'+ty, placeholder:p[2], auto: p6 == 2 }, p[3]);
                }else{
                    op.content = '';

                    op.content += $.tag('input', {type:'ks-'+ty, placeholder:p[2], value:p[3]}, '', true);
                    if(p6 == 3){
                        op.content += $.tag('input', {type:'ks-'+ty, placeholder:'再次输入新密码', class:'ks-mt3'}, '', true);
                        op.content += $.tag('input', {type:'ks-'+ty, placeholder:'请输入旧密码', name:'old', value:'', class:'ks-mt3'}, '', true);
                    }

                }

                op.close = null;
                op.btn = {'cancel' : '取消', 'confirm' : '确认:primary'};
                op.outTime = 0;
                op.cover = 1;
                op.maxWidth = '80%';
                op.btnFun = function (a, d) {
                    if (a == 'confirm' && typeof (callFun) == 'function') {
                        const inpt = d.find(isArea ? 'textarea' : 'input');
                        let val = inpt.eq(0).val();
                        val = val ? val : '';
                        if(p6 == 3){
                            const in2val = inpt.eq(1).val();
                            if(!val || !in2val || val !== in2val){
                                $.toast('请输入密码，且两次须相同');
                                return false;
                            }
                            const oldval = inpt.eq(2).val();
                            if(!oldval){
                                $.toast('请输入旧密码');
                                return false;
                            }
                            return callFun.apply(this, [val, oldval, d]);
                        }
                        return callFun.apply(this, [val, d]);
                    }
                };
                op.class += '_' + type;
                op.closeBtn = 1;
                if($.isMobile){
                    op.pos = '8';
                }
                break;
            /*表单弹窗 第三个参数：
            [
                {name:'字段名', type:'展现类型select/radio/checkbox/switch/text', text:'表单标题名称', value:'默认值', option:[多个选项列表键名=值 键值=名称]},
                ...
            ]
        */
            case type == 'form':
                const H = $.createForm(p[2]);
                let submitConfirm = p[2].confirm;

                callFun = p[3];
                op.title = p[1];
                op.content = H;
                op.close = null;
                op.btn = {'cancel' : '取消', 'confirm' : (p[4] ? p[4] : '确认')};
                op.outTime = 0;
                op.cover = 1;
                op.btnFun = function (a, layer) {
                    //按是否配置 action 执行远程提交或本地确认回调
                    function callf(){
                        if(p[2].action){
                            layer.find('form').formSubmit(function(res, sdt){
                                let callR;
                                if(callFun) {
                                    callR = callFun.apply(layer, arguments);
                                }

                                if(callR !== false && sdt.success){
                                    $.layerHide(layer.layerID);
                                }
                            });
                            return false;
                        }else{
                            if(callFun){
                                return callFun.apply(layer, [layer.find('form').formData(), layer]);
                            }
                        }
                    }

                    if (a == 'confirm') {
                        if(submitConfirm){
                            submitConfirm = submitConfirm === true ? '确认要进行该操作吗？' : submitConfirm;
                            $.Dialog('confirm', submitConfirm,  '', function(){
                                callf();
                                return true;
                            });
                            return false;
                        }else{
                            return callf();
                        }
                    }
                };
                op.class += '_' + type;
                op.closeBtn = 1;
                op.maxHeight = '80%';
                op.show = function (layer) {
                    layer.find('form').submit(function (e) {
                        e.stop();
                        /*
                        const ts = this;
                        $(ts).formSubmit(function (d, sdt) {
                            callFun && callFun.apply(ts, arguments);
                            if (sdt.success) {
                                $.layerHide(layer.layerID);
                            }
                        });

                         */
                    });
                };
                op.pos = 5;
                if($.isMobile){
                    op.pos = 8;
                    op.width = '100%';
                }
                break;
            case type == 'smscode' :
                const param = p[2];
                op.title = '请输入短信验证码';
                op.content = '';
                if(p[1]){
                    op.content += '<div class="ks-mb">'+p[1]+'</div>';
                }
                op.content += '<div><ks-input-group><input type="ks-text" name="code" value="" placeholder="请输入"><ks-btn>重新发送</ks-btn></ks-input-group></div>';
                let callData = {};
                let smsTimer = null;
                op.close = function () {
                    window.clearInterval(smsTimer);
                    smsTimer = null;
                };
                op.init = function(ly){
                    const btn = ly.find('.ks-layer-content ks-btn');
                    const input = ly.find('input[name=code]');
                    const _send = function(){
                        if(btn.disabled()){
                            return;
                        }

                        btn.disabled(true).text('发送中');
                        $.API(param.api, param.post, function(res){
                            if(res.success){
                                input.val('');
                                callData = res;
                                let sendTime = res.sendTime;
                                sendTime --;
                                btn.disabled(true).text('重新发送('+sendTime+'秒)');
                                ly.layer.pos();
                                window.clearInterval(smsTimer);
                                smsTimer = window.setInterval(function(){
                                    if(sendTime === 0 ){
                                        window.clearInterval(smsTimer);
                                        smsTimer = null;
                                        btn.disabled(false).text('重新发送');
                                        ly.layer.pos();
                                    }else{
                                        sendTime --;
                                        btn.disabled(true).text('重新发送('+sendTime+'秒)');
                                    }
                                }, 1000);
                            }else{
                                btn.disabled(false).text('重新发送');
                            }
                        }, function(){
                            btn.disabled(false).text('重新发送');
                        });
                    };
                    btn.click(_send);
                    _send();
                }
                callFun = p[3];
                op.btn = {cancel:'取消', confirm:'确认'};
                op.btnFun = function(a, ly){
                    const input = ly.find('input[name=code]');
                    if (a == 'confirm' && typeof (callFun) == 'function') {
                        callData.code = input.val() || '';
                        if(!callData.code){
                            $.toast('请输入短信验证码');
                            return false;
                        }
                        return callFun.call(ly, callData);
                    }
                };
                op.cover = 1;
                break;
            //默认 参数： 1=标题 2=内容 3=自动关闭时间 4=按钮文字 5=按钮回调函数 6=关闭回调函数
            default:
                op.title = p[0];
                op.content = p[1];
                op.outTime = p[2];
                op.btn = p[3];
                op.btnFun = p[4];
                op.close = p[5];
                op.cover = 1;
                op.pos = 5;
                break;
        }
        return $.layer(op);
    };

