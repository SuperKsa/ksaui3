    /**
     * 表单AJAX提交
     * 实例化后使用
     * @param {type} callFun 回调函数
     * @returns {Boolean}
     */
    $.plugin.formSubmit = function (callFun) {
        const ths = this, obj = ths.eq(0);
        if(!obj.length){
            return false;
        }
        let confirmTxt = obj.attr('confirm');
        if(confirmTxt ===''){
            confirmTxt = '确认要提交该信息吗？';
        }

        //执行表单提交、按钮状态切换及结果回调
        const _submit = function(){
                const btn = obj.find('button[type=submit], input[type=submit], ks-btn[submit]');
                const btnTxt = btn.html();
                if (obj.data('ksa-submitting')) return false;
                obj.data('ksa-submitting', true);
                btn.addClass('btn-load').disabled(true).text(btnTxt);
                const formData = obj.formData(true);
                if (obj.attr('id')) {
                    formData.append('FORMID', obj.attr('id'));
                }
                const loadingLayerObj = $.toast('loading');
                let finished = false;
                const finish = function () {
                    if(finished){
                        return;
                    }
                    finished = true;
                    loadingLayerObj.close();
                    obj.removeData('ksa-submitting');
                    btn.removeClass('btn-load').disabled(false).html(btnTxt);
                };
                $.API($.urlAdd(obj.attr('action'), 'formsubmit=true'), formData, function (dt, sdt) {
                    finish();
                    //如果回调函数返回false则直接跳出
                    if (callFun && callFun.apply(obj[0], arguments) === false) {
                        return false;
                    }
                    //如果当前是一个iframeLayer 则关闭当前layer
                    if($.isObject(dt) && sdt.success && $('body').attr('parentlayerid')){
                        $.layerHideF();
                    }
                }, finish, 'json', 1);
                /*
                //30秒后解除提交按钮限制
                setTimeout(function () {
                    btn.removeClass('btn-load').disabled(false).html(btnTxt);
                }, 30 * 1000);
                */
        };
        if(confirmTxt){
            $.Dialog('confirm', '操作提示', confirmTxt, _submit);
        }else{
            _submit();
        }


        return false;
    };

    /**
     * 快速上传函数
     * @param {string} name 传递给后端的表单名称
     * @param {document} files inputDOM 或 input.files对象
     * @param {url} url 上传地址
     * @param {func} callFun 上传后回调函数
     * @param {func} progressFunc 上传进度回调函数
     * @param {func} errFunc 上传错误回调函数
     */
    $.upload = function (name, files, url, callFun, progressFunc, errFunc) {
        name = name ? name : 'upload';
        const formData = new FormData();
        if(files instanceof Blob) {
            formData.append(name, files);
        }else{
            files = files.files || files;
            if (!files || !files.length) return;
            if (files.length > 1 && name.indexOf('[]') === -1) {
                name += '[]';
            }
            $.loop(files, function (val) {
                if (val instanceof Blob) {
                    formData.append(name, val, val.name);
                }
            });
        }


        this.API(url, formData, function (data) {
            callFun && callFun(data);
        }, errFunc, 'json', progressFunc ? progressFunc : 1);
    };

