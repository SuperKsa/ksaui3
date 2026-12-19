(function ($) {
    $.ZINDEX = 999;
    $.WINID = 1; //弹窗层初始ID
    $.W = 0; //当前窗口宽度
    $.H = 0; //当前窗口高度
    $.mouseX = 0;
    $.mouseY = 0;
    $.device = 'PC'; //设备类型 PC MOBILE
    $.deviceView = 0; //横屏竖屏 0=横屏 1=竖屏


    // 原始 UserAgent 字符串，供 IE/Trident 等兼容环境检测使用
    const UserAgent = navigator.userAgent;
    //低版本IE给html增加 .ks-ie9
    $.IE = _getIEversion();
    $.IE > 0 && $('html').addClass('ks-ie' + $.IE + ' ks-ie');

    //解析 UserAgent 中的 IE 版本，非 IE 浏览器返回 0
    function _getIEversion() {
        const ie = UserAgent.match(/msie\s([\d.]+)/i);
        const ie11 = UserAgent.match(/trident\/([\d.]+)/i);
        return parseInt(ie && ie[1] ? ie[1] : (ie11 && ie11[1] ? '11' : '0'));
    }

    $.isMobile = false;
    $.isWechat = false;
    $.W = window.innerWidth;
    $.H = window.innerHeight;

    // 小写 UA，供移动端、微信等设备类型判断复用，避免每个分支重复转换
    const agent = navigator.userAgent.toLowerCase();
    //判断是否移动端
    if (/android|ipad|iphone/.test(agent) || (/mac os/.test(agent) && $.W < $.H)) {
        $.device = 'MOBILE';
        $.isMobile = true;
        $('html').attr('mobile', 'true').attr('device', 'mobile');
        $.isWechat = /microMessenger/i.test(agent);
    }
    if ($.device == 'PC') {
        //监听鼠标坐标
        $(document).on('mousemove', function (e) {
            $.mouseX = e.x || e.layerX || 0;
            $.mouseY = e.y || e.layerY || 0;
        });
        $('html').attr('device', 'pc');
    }
    $(window).resize(function () {
        $.W = window.innerWidth;
        $.H = window.innerHeight;
    });

