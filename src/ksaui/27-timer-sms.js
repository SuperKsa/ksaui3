    /**
     * 综合定时器
     * 综合setTimeout|setInterval特性，为你的代码减少不必要的变量定义和代码逻辑
     * -----------------------
     * 如果回调函数返回 false 则定时器会立即自销毁
     * -----------------------
     * @param func 需要执行的回调函数 回调参数=开始运行到每次回调之间的毫秒数
     * @param time 每次运行的间隔时间 (毫秒)
     * @param num  运行多少次后销毁 0=始终运行
     * @param immed 是否立即执行一次回调函数 true|false
     * @author cr180
     */
    $.timer = function (func, time=1000, num=0, immed=false) {
        if($.isFunction(func)){
            let startTime = new Date().getTime();
            let runNum = 0;
            let S = window.setInterval(function () {
                runNum ++;
                if(func(new Date().getTime() - startTime) === false || (num > 0 && runNum === num)){
                    S && clearInterval(S)
                }
            }, time);
            if(immed === true){
                func(0);
            }
            return S;
        }
    }

    /**
     * 短信验证码获取按钮逻辑绑定
     * @param sendBtn 点击获取验证码的对象 该dom会被绑定click事件
     * @param mobileInput 读取手机号的输入框对象 会从该dom读取val
     * @param type 发送短信的类型 POST: type=传入值
     * @param api 发送短信的接口地址 最终会POST：type={type}, mobile:{mobileInput的值}
     * @param callBack 回调函数，将api地址的结果直接回调给该函数
     */
    $.btnBindSMSCode = function(sendBtn, mobileInput, type, api, callBack){
        let smsTimesOut = 0;

        sendBtn = $(sendBtn);
        let sendBtnDefTxt = sendBtn.text();

        sendBtn.click(function () {
            let mobile = $(mobileInput).val();
            if(!$.checkMobile(mobile)){
                return $.toast('请填写正确的手机号');
            }
            if(smsTimesOut > 0){
                return $.toast('请('+smsTimesOut+'秒)后再获取');
            }
            sendBtn.text('请稍后').disabled(true);
            $.API(api, {
                mobile: mobile,
                type:type
            }, (res) => {
                if(res && res.sendTime){
                    smsTimesOut = res.sendTime;
                    sendBtn.text('('+smsTimesOut+')').disabled(true);
                    //开始倒计时
                    $.timer(function(){
                        if(smsTimesOut <= 1){
                            smsTimesOut = 0;
                            sendBtn.text(sendBtnDefTxt).disabled(false);
                            return false; //让定时器结束运行
                        }else{
                            smsTimesOut --;
                            sendBtn.text('('+smsTimesOut+')').disabled(true);
                        }
                    }, 1000, 0, true);
                }else{
                    sendBtn.text(sendBtnDefTxt).disabled(false);
                }
                callBack && callBack(res);
            }, function () {
                sendBtn.text(sendBtnDefTxt).disabled(false);
            });
        });
    }
    /**
     * 简单校验手机号
     * @param val
     * @param isCN
     * @returns {boolean}
     */
    $.checkMobile = function (val, isCN = true) {
        if (!val) {
            return false;
        }
        return isCN ? /^1[3-9]\d{9}$/.test(val) : /^\d{6,15}$/.test(val);
    }

