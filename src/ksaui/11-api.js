    /**
     * AJAX请求
     * @param {url} url 请求地址（末尾自动追加ajax=1）
     * @param {json} postdata 请求数据；contentType=GET 且存在 postdata 时会按现有实现改为 POST
     * @param {func} fun 回调函数(API必须返回result字段) 参数1=result值, 参数2=原始返回
     * @param {func} errfun 请求错误时的回调函数(通讯不畅、非标准API返回等底层级错误返回)
     * @param {string} datatype 请求结果数据格式 (默认json)
     * @param {boolean|function} isBflow 是否以表单数据流提交；传入函数时作为上传进度回调
     * @param {string} contentType 请求方式 GET POST JSON
     * @returns {Boolean}
     */
    $.API = function (url, postdata, fun, errfun, datatype, isBflow, contentType='POST') {
        datatype = datatype ? datatype : 'json';
        url = $.urlAdd(url, {ajax:1});
        fun = fun ? fun : new Function();
        errfun = errfun ? errfun : new Function();
        if(postdata && contentType == 'GET'){
            contentType = 'POST';
        }
        const option = {
            type : contentType,
            url : url,
            dataType : datatype,
            data : postdata,
            //请求成功：按 API 协议处理 KSAUI 指令、消息确认、跳转及业务回调
            success : function (s) {
                if (s && typeof (s) == 'object') {
                    //成功回调函数 只在API返回result字段时回调
                    if ($.isset(s.result)) {
                        if (s.result.KSAUI) {
                            if(s.result.KSAUI.type == 'Dialog'){

                                s.result.KSAUI.param.push(function(s){
                                    return fun ? fun(s) : true;
                                });

                                $.Dialog.apply('', s.result.KSAUI.param)
                            }else{
                                $[s.result.KSAUI.type].apply('', s.result.KSAUI.param)
                            }

                        }
                        if ($.isset(s.msg) && s.msg) {
                            if(s.confirm){
                                $.Dialog('confirm',  '提示信息', s.msg, function () {
                                    fun(s.result, s);
                                    if (s.success && s.locationUrl) {
                                        window.location.href = s.locationUrl;
                                    }
                                }, '确认');
                            }else{
                                if (s.success) {
                                    $.toast(s.msg, 'success', function () {

                                        if (s.success && s.locationUrl) {
                                            window.location.href = s.locationUrl;
                                        }
                                    });
                                } else {
                                    $.toast(s.msg, 'error');
                                }
                                fun(s.result, s);
                            }
                        }else{
                            fun(s.result, s);
                        }

                    } else {
                        console.log('%cKSAUI-AJAX-ERROR API异常返回！URL：' + url + "\n", 'background:#f00; color:#fff', s);//debug
                        errfun(s);
                    }



                } else {
                    $.toast('ajax远端系统错误', 'error');
                    errfun(s, 'error', this.statusText);
                }
            },
            //请求失败：提示远端错误、记录状态码并交给调用方错误回调
            error : function (data, status) {
                console.log('%cKSAUI-AJAX-ERROR (Code:' + (this.status || status) + ')', 'background:#f00; color:#fff', 'URL:' + url);//debug
                $.toast('ajax远端系统错误', 'error');
                errfun(data, status, this.statusText);
            }
        };
        if (isBflow) {
            option.processData = false;
            option.contentType = false;
            if($.isFunction(isBflow)){
                option.progress = isBflow;
            }
        }
        $.ajax(option);
        return false;
    };
    /**
     * 发送JSON请求 $.API底层封装
     * @param url
     * @param postdata
     * @param fun
     * @param errfun
     * @param datatype
     * @param isBflow
     * @returns {Boolean|*}
     * @constructor
     */
    $.APIJSON = function (url, postdata, fun, errfun, datatype, isBflow){
        return $.API(url, postdata, fun, errfun, datatype, isBflow, 'JSON');
    }

    /**
     * AJAX url 并弹出一个远端内容框
     * @param {type} tit
     * @param {type} url
     * @returns {undefined}
     */
    $.ajaxWin = function (tit, url) {
        return $.API(url, '', function (data) {
            $.layer({
                title : tit,
                content : data,
                cover : 1
            });
        });
    };

    /**
     * 对象转表单提交对象  Ajax用
     * @param postData post的对象数据
     * @param parentKey 父级表单名 默认留空
     * @param formData 表单对象 默认留空
     * @returns {*}
     */
    $.objectToFormData = function (postData, parentKey = '', formData = null) {
        if (!formData) {
            formData = new FormData();
        }
        if (Array.isArray(postData) && parentKey) {
            // 如果是数组，则遍历数组并递归处理每个元素
            postData.forEach((item, index) => {
                $.objectToFormData(item, `${parentKey}[${index}]`, formData);
            });
        } else if (typeof postData === 'object' && postData !== null && !(postData instanceof Date)) {

            $.loop(postData, function (value, name) {
                let formKey = parentKey ? `${parentKey}[${name}]` : name;
                if (Object.prototype.toString.call(value) === '[object FileList]') {
                    if (!value.length) {
                        return;
                    }
                    if (formKey.indexOf('[]') === -1) {
                        formKey += '[]';
                    }
                    $.loop(value, function (val) {
                        if (val.size && val.type) {
                            formData.append(formKey, val);
                        }
                    });
                } else if ($.isObject(value)) {
                    $.objectToFormData(value, formKey, formData);
                } else {
                    formData.append(formKey, value);
                }
            });
        } else if (parentKey) {
            // 处理基本类型和Date对象
            formData.append(parentKey, postData);
        }
        return formData;
    }
    /**
     * KsaUI AjaxPost 2.0版本
     * @author cr180<cr180@cr180.com>
     * @param url post地址
     * @param postData object post数据
     * @param callFun 请求成功回调函数
     * @param progressFunc 进度回调
     * @param errFunc 错误回调
     * @constructor
     */
    $.APIPOST = function (url, postData, callFun, progressFunc, errFunc) {
        postData = postData ? $.objectToFormData(postData) : '';
        $.API(url, postData, function () {
            callFun && callFun.apply([], arguments);
        }, errFunc, 'json', progressFunc ? progressFunc : 1);
    }
    /**
     * 图片加载回调器，加载成功返回图片对象，失败返回 null
     * @author cr180<cr180@cr180.com>
     * @param src 图片地址
     * @param {function} callFunc 加载完成回调，失败时参数为 null
     * @constructor
     */
    $.ImageLoadCall = function (src, callFunc) {
        const img = new Image();
        img.src = src;
        img.onload = function(){
            callFunc && callFunc(img);
        }
        img.onerror = function(){
            callFunc && callFunc(null);
        }
    }
