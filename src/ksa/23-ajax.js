// ====================== AJAX ====================== //


    /**
     * 数据 转 FormData
     * @param data json数据 或 element-form
     * @returns {FormData|null}
     */
    $.toFormData = function (data) {
        //检查this是否有表单
        if (!data || !$.isObject(data)) return null;
        if (this.isFormEle(data)) {
            return new FormData(data);
        }
        if ($.isFormData(data)) return data;
        //json转表单
        const fd = new FormData();
        $.loop(data, (val, key) => {
            if ($.isBinaryObj(val)) {
                fd.append(key, val, val.name);
            } else if ($.isObject(val)) {
                $.loop(val, function (v, k) {
                    fd.append(key + '[' + k + ']', v);
                });
            } else {
                fd.append(key, val);
            }
        });
        return fd;
    };

    /**
     * ajax 方法，API 与 jQuery.ajax 基本一致
     * 注：data 不做二次处理，直接放入 FormData 提交，POST 时支持文件与参数同时传，无需额外设置
     *
     * @param {Object} option 配置对象
     * @param {string}   [option.type='GET']     请求方法：GET / POST / JSON（JSON 表示以 application/json 发送 option.data）
     * @param {string}   option.url              请求地址
     * @param {Object|FormData} [option.data]    请求参数；对象会被自动转为 FormData（POST）或拼到 URL（GET）
     * @param {Object}   [option.header]         自定义请求头键值对（注意：不是 jQuery 的 headers）
     * @param {string}   [option.dataType='html'] 期望响应类型：html/text/xml/json
     * @param {boolean}  [option.async=true]     是否异步；false 时为同步请求
     * @param {number}   [option.timeout=0]      超时毫秒数；>0 且异步时才生效
     * @param {boolean}  [option.withCredentials=false] 是否携带跨域凭证(cookie)
     * @param {Function} [option.beforeSend]     open 和请求头设置完成后调用，可拿到 xhr，返回 false 可取消发送
     * @param {Function} [option.progress]       上传进度回调，入参 percent(0-100)
     * @param {Function} [option.downloadProgress]下载进度回调，入参 percent(0-100)
     * @param {Function} [option.success]        成功回调（2xx），this=XHR，入参 (data)；JSON 解析失败时 data=null，仍进入此回调
     * @param {Function} [option.error]          失败回调，this=XHR，入参 (data, status, statusText) 补充状态文本、区分超时标记
     * @param {Function} [option.complete]       完成回调（成功/失败/超时都触发），this=XHR，入参 (data, status, statusText)
     * @return {xhr} xhr实例，外部可主动abort取消请求
     */
    $.ajax = function (option) {
        let getType = option.type ? option.type.toUpperCase() : 'GET';
        const headers = option.header || {};
        let dataType = option.dataType ? option.dataType.toLowerCase() : 'html';

        let responseData;
        if ($.isObjectPlain(option.data)) {
            option.data = Object.assign({}, option.data);
        } else if (!option.data) {
            option.data = {};
        }
        option.async = option.async === undefined ? true : option.async;
        option.progress = option.progress ? option.progress : null;
        //默认关闭跨域凭证
        option.withCredentials = !!option.withCredentials;

        //JSON分支不再强制覆盖外部传入的dataType
        if (getType === 'POST') {
            if (!(option.data instanceof FormData)) {
                option.data = $.toFormData(option.data);
            }
        } else if (getType === 'GET') {
            option.url = $.urlAdd(option.url, option.data);
        } else if (getType === 'JSON') {
            headers['Content-Type'] = 'application/json';
            option.data = JSON.stringify(option.data);
            getType = 'POST';
        }

        const A = new XMLHttpRequest();
        //开启跨域凭证携带
        A.withCredentials = option.withCredentials;

        //上传进度
        if (A.upload) {
            A.upload.addEventListener('progress', function (event) {
                if (event.lengthComputable && option.progress) {
                    option.progress(Math.round((event.loaded / event.total) * 100));
                }
            });
        }
        //下载进度监听
        A.addEventListener('progress', function (event) {
            if (event.lengthComputable && option.downloadProgress) {
                const percent = Math.round((event.loaded / event.total) * 100);
                option.downloadProgress(percent);
            }
        });

        A.open(getType, option.url, option.async);

        $.loop(headers, function (val, k) {
            A.setRequestHeader(k, val);
        });

        //beforeSend钩子，返回false终止请求
        if ($.isFunction(option.beforeSend)) {
            const canSend = option.beforeSend.call(A, A);
            if (canSend === false) {
                return A;
            }
        }

        let timer = null;
        let isTimeout = false; //超时标记
        let result = null;
        A.onreadystatechange = function () {
            if (A.readyState !== 4) return;
            // 响应头或部分正文到达时 readyState 也会变化，只有完成后才能撤销超时保护。
            timer && clearTimeout(timer);
            result = A.responseText;
            let statusText = A.statusText;
            //超时优先标记
            if (isTimeout) {
                $.isFunction(option.error) && option.error.call(A, result, 'timeout', statusText);
            } else if (A.status >= 200 && A.status < 300) {
                if (dataType === 'xml') {
                    result = A.responseXML;
                } else if (dataType === 'json') {
                    try {
                        result = JSON.parse(result);
                    } catch (e) {
                        result = null;
                    }
                }
                $.isFunction(option.success) && option.success.call(A, result);
            } else {
                //把原生status、statusText透出
                $.isFunction(option.error) && option.error.call(A, result, A.status, statusText);
            }
            option.complete && option.complete.call(A, result, A.status, A.statusText);
        };

        //超时处理
        if (option.async !== false && option.timeout > 0) {
            timer = setTimeout(function () {
                isTimeout = true;
                A.abort();
            }, option.timeout);
        }

        A.send(option.data);
        return A;
    };

    /**
     * POST 快速ajax请求
     * @param {string} url 请求地址
     * @param {Object|FormData} [data={}] 请求参数
     * @param {Function|null} [successFunc=null] 成功回调
     * @param {Function|null} [errorFunc=null] 失败回调
     * @param {boolean} [isJson=true] 返回内容是否解析为JSON
     * @param {Function|null} [progressFunc=null] 上传进度回调
     * @param {boolean} [isSync=false] 是否同步请求
     * @param {number} [timesout=0] 超时毫秒
     * @param {boolean} [withCredentials=false] 跨域携带cookie
     * @param {Function|null} [beforeSendFunc=null] 发送前钩子
     */
    $.ajaxPost = function (url, data = {}, successFunc = null, errorFunc = null, isJson = true, progressFunc = null, isSync = false, timesout = 0, withCredentials = false, beforeSendFunc = null) {
        const opt = {
            type: 'POST',
            url: url,
            data: data,
            async: !isSync,
            dataType : isJson ? 'json' : '',
            timeout: timesout,
            progress: progressFunc,
            success: successFunc,
            error: errorFunc,
            withCredentials: withCredentials,
            beforeSend: beforeSendFunc
        };
        return $.ajax(opt);
    };

    /**
     * GET 快速ajax请求
     * @param {string} url 请求地址
     * @param {Function|null} [successFunc=null] 成功回调
     * @param {Function|null} [errorFunc=null] 失败回调
     * @param {boolean} [isJson=true] 返回内容是否解析为JSON
     * @param {boolean} [isSync=false] 是否同步请求
     * @param {number} [timesout=0] 超时毫秒
     * @param {boolean} [withCredentials=false] 跨域携带cookie
     * @param {Function|null} [beforeSendFunc=null] 发送前钩子
     */
    $.ajaxGet = function (url, successFunc = null, errorFunc = null, isJson = true, isSync = false, timesout = 0, withCredentials = false, beforeSendFunc = null) {
        const opt = {
            type: 'GET',
            url: url,
            async: !isSync,
            dataType : isJson ? 'json' : '',
            timeout: timesout,
            success: successFunc,
            error: errorFunc,
            withCredentials: withCredentials,
            beforeSend: beforeSendFunc
        };
        return $.ajax(opt);
    };


