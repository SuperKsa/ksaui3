    /**
     * 关闭弹出层：缓存实例隐藏保留，非缓存实例在动画结束后移除
     * @param {number} Id 弹出层ID
     * @param {function} Fun 本次关闭动画结束后的显式回调
     */
    $.layerHide = function (Id, Fun) {
        let o;
        if (!Id) {
            return;
        }
        o = $('#ks-layer-' + Id);
        if (!o.length) {
            return;
        }
        const layerObj = LayerObject[Id];
        if (o.hasClass('ks-anim-hide')) {
            return;
        }
        let hideToken = 0; //本次关闭的显示版本，动画期间重新 show 后用于中止旧的隐藏流程
        if (layerObj) {
            hideToken = layerObj.showToken = (layerObj.showToken || 0) + 1;
            clearLayerAutoClose(layerObj);
        }
        const option = layerObj ? layerObj.option : {};
        if (Id) {
            const coverEle = o.next('[data-layer-key="' + Id + '"]');
            o.addClass('ks-anim-hide');
            coverEle.addClass('ks-anim-fadeout');
            if($.layerHideBackEvent === undefined || $.layerHideBackEvent) {
                option.backEvent && $.BackEvent('KsaLayer' + Id);
            }
            setTimeout(function () {
                if (layerObj && layerObj.showToken !== hideToken) {
                    //关闭期间重新显示后，旧动画结束不能再执行关闭回调或隐藏实例
                    return;
                }
                o.active(false);
                Fun && Fun(Id);
                const currentLayerObj = LayerObject[Id];
                const currentOption = currentLayerObj ? currentLayerObj.option : option;
                !currentOption.cancel && currentOption.close && currentOption.close();
                currentOption.hide && currentOption.hide();
                if (layerObj && layerObj.showToken !== hideToken) {
                    //close/hide 回调中若已重新显示，则不能继续隐藏或删除新实例
                    syncLayerOverflow(o.parent());
                    return;
                }
                const container = o.parent();
                if (currentOption.cache) {
                    coverEle.length && coverEle.hide();
                    o.hide();
                } else {
                    coverEle.length && coverEle.remove();
                    o.remove();
                    delete LayerObject[Id];
                }
                syncLayerOverflow(container);
            }, 200);
        }
    };

    // 弹层 ID -> 实例配置、DOM、控制器和缓存状态；缓存关闭后保留，非缓存销毁时删除
    const LayerObject = {};

    /**
     * 创建一个弹窗（所有弹出层 底层驱动）
     * @param {JSON/html/document} option 窗口HTML内容 或 JSON配置参数 或 jquery元素对象
     * @param {number} pos 窗口定位 （可选，可在参数1通过json配置）
     *                        00 : 从右到左滑出一个全屏（移动端适用 cover参数固定为0）
     *                    自动定位传值： jQ选择器 (根据元素坐标相对定位 适合各种下拉菜单、提示框)
     *                    指定定位传值：
     *                            1 2 3
     *                            4 5 6
     *                            7 8 9
     * @param {number} cover 是否遮罩层 0=否 1=是 2=是（带点击关闭窗口事件） 3=是（带双击关闭窗口事件）
     * @param {func} showFun 弹窗显示后回调（可选，可在参数1通过json配置）
     * @param {func} closeFun 弹窗关闭后回调（可选，可在参数1通过json配置）
     * @param {func} btnFun 底部按钮点击回调（可选，可在参数1通过json配置）
     * @param {func} initFun 初始化后回调函数（可选，可在参数1通过json配置）
     * @returns {object} 弹层实例对象，包含 id、dom、option、close、show、resize 等
     */
    $.layer = function (option, pos, cover, showFun, closeFun, btnFun, initFun) {

        const EL = $(option.el || 'body');
        const ELoffset = EL.offset();
        //EL尺寸与位置
        const ELSize = {W : EL.width(true), H : EL.height(true), L : ELoffset.left, T : ELoffset.top};

        //layer动画样式名称
        const layerAnim = {
            0 : 'ks-anim-up',
            1 : 'ks-anim-right',
            2 : 'ks-anim-down',
            3 : 'ks-anim-left',
            4 : 'ks-anim-right',
            5 : 'ks-anim-scale',
            6 : 'ks-anim-left',
            7 : 'ks-anim-right',
            8 : 'ks-anim-up',
            9 : 'ks-anim-left',
            '00' : 'ks-anim-left',
        };

        const R = {
            ID : 1,
            layer : null, //当前layer KSA对象
            obj : {},
            isCache : false,
            //初始化新弹层或恢复缓存弹层
            init : function(){
                const _this = this;
                if(option.cache){
                    //从缓存抽取layer
                    $.loop(LayerObject, function(val){
                        if(val.cache === option.cache){
                            _this.obj = val;
                            _this.isCache = true;
                            _this.layer = $(_this.obj.dom);
                        }
                    });
                }
                _this.optionInit();
                _this.viewOption = _this.isCache ? _this.obj.viewOption : option;
                if (_this.isCache) {
                    //缓存复用内容与骨架，仅更新本次行为配置和控制器
                    const oldParent = _this.layer.parent();
                    clearLayerAutoClose(_this.obj);
                    _this.ID = _this.obj.id;
                    _this.layer.layerID = _this.ID;
                    _this.obj.option = option;
                    _this.obj.cache = option.cache;
                    _this.obj.pos = $.isObject(option.pos) ? 0 : option.pos;
                    _this.obj.controller = _this;
                    _this.obj.close = function () {
                        _this.close();
                    };
                    _this.obj.show = function () {
                        _this.show();
                    };
                    _this.obj.resize = function () {
                        _this.pos();
                    };
                    _this.layer.layer = _this;
                    _this.layer.close = function () { _this.close(); };
                    _this.layer[0].layer = _this;
                    _this.layer.attr('pos', _this.obj.pos);
                    //清除上次定位和动画状态，随后由本次 pos 重新计算
                    const layerStyle = _this.layer[0].style;
                    layerStyle.removeProperty('left');
                    layerStyle.removeProperty('top');
                    layerStyle.removeProperty('right');
                    layerStyle.removeProperty('bottom');
                    layerStyle.removeProperty('margin-left');
                    layerStyle.removeProperty('margin-top');
                    _this.layer.removeClass('ks-anim-up ks-anim-right ks-anim-down ks-anim-left ks-anim-scale');
                    if (!oldParent.length || oldParent[0] !== EL[0]) {
                        //只移动已有DOM，不重建缓存内容；遮罩随弹层一起迁移
                        $(EL).append(_this.layer);
                        _this.obj.coverDom && _this.layer.after(_this.obj.coverDom);
                        oldParent.length && syncLayerOverflow(oldParent);
                    }
                } else {
                    _this.createDom();
                }

                if (_this.isCache) {
                    //缓存层先恢复显示再量尺寸，避免 display:none 时标题和按钮高度为 0
                    this.show();
                    _this.sizeInit();
                } else {
                    _this.sizeInit();
                    this.show();
                }

                if (!_this.isCache && option.ajaxUrl) {
                    $.API(option.ajaxUrl, option.ajaxPost, function (d) {
                        _this.layer.children('.ks-layer-content').html(d);
                        option.ajaxCall && option.ajaxCall.call(_this.layer, _this.layer.children('.ks-layer-content').children('*'));
                        window.setTimeout(function(){
                            _this.pos();
                        });
                    });
                }
                return this.obj;
            },
            //配置初始化
            optionInit : function(){
                if (typeof (option) == 'string' || (option instanceof $ && option[0].innerHTML)) {
                    option = {content : option};
                }
                //如果layer是一个远程url 则提示稍后
                if(option.ajaxUrl){
                    option.content = '<div class="ks-loading"></div>';
                }
                option = $.arrayMerge({
                    el : $.layerEL || 'body', //弹窗位置被限制在哪个元素中
                    title : null, //弹窗标题
                    content : null, //弹窗内容
                    class : '', //附加class 可以自定义样式
                    iframe : null, //iframe框架URL地址
                    ajaxUrl : null, //ajax地址 （注意ajax类型窗口调用不会返回任何数据）
                    ajaxPost : null,//ajaxPost 数据
                    type : '', //弹窗类型 与class组合 {class}_{type}
                    pos : pos ? pos : 5, //弹窗位置 参考layer pos介绍
                    btn : null, //按钮名称 数组
                    btnFun : btnFun, //按钮点击后回调 参数[index=按钮序号, txt=按钮文字, btnobj=按钮dom对象, dom=整个KSAUI对象]
                    cover : $.isset(cover) ? cover : 0, //是否遮罩层 0=否 1=是 2=是（带点击关闭窗口事件） 3=是（带双击关闭窗口事件） 坐标={top:0,right:0,bottom:0,left:0,event:click|dblclick}
                    coverClass : null, //遮罩层附加class
                    outTime : 0,//自动关闭时间 秒
                    init : initFun, //初始化回调（还未添加到body中） 参数[layerDom]
                    show : showFun, //弹出后回调 参数[layerDom]
                    close : closeFun, //关闭后回调 无参数
                    closeBtn : 1, //是否需要右上角关闭按钮 1=是 0=否
                    backEvent : null, //是否需要监听后退事件 1=是 0=否
                    cache : null, //是否缓存 传入唯一缓存键名
                    maxHeight : 0, //内容区最大高度
                    height : null, //内容区固定高度

                }, option);

                //手机端默认监听后退事件
                if (option.backEvent === null && $.isMobile) {
                    option.backEvent = 1;
                }
                if(option.type){
                    option.type = $.trim(option.type);
                    option.class += ' '+option.class+'_'+option.type;
                }
                option.cache = option.cache ? option.cache : null;
                if (option.iframe) {
                    option.class += ' ks-layer-iframe';
                    option.content = '<div class="ks-loading"></div><iframe src="' + option.iframe + '" width="100%" height="100%"></iframe>';
                }
            },
            //layer 尺寸、位置处理
            pos : function() {

                const _this = this;
                const style = {};
                const pos = option.pos;
                _this.countSize();
                const w = _this.obj.width, h = _this.obj.height;
                if ($.inArray(pos, ['00', 1, 2, 3, 4, 5, 6, 7, 8, 9])) {
                    if ($.inArray(pos, [1, 4, 7])) {
                        style.left = 0;
                    }
                    if ($.inArray(pos, [1, 2, 3])) {
                        style.top = 0;
                    }
                    //X轴居中
                    if ($.inArray(pos, [2, 5, 8])) {
                        style['margin-left'] = $.intval(0 - w / 2);
                    }
                    //X轴居右
                    if ($.inArray(pos, [3, 6, 9])) {
                        style.right = 0;
                        style.left = 'initial';
                    }
                    //Y轴居中
                    if ($.inArray(pos, [4, 5, 6])) {
                        style['margin-top'] = $.intval(0 - h / 2);
                    }
                    //Y轴底部
                    if ($.inArray(pos, [7, 8, 9])) {
                        style.top = 'initial';
                        style.bottom = '0';
                    }
                    //全屏
                    if (pos == '00') {
                        style.top = '0';
                        style.bottom = '0';
                        style['margin-left'] = '-100%';
                    }
                    //如果定位不是既定位置 则认为是一个选择器 自适应定位
                } else {
                    const trigger = $(pos), teiggerW = trigger.width(true), teiggerH = trigger.height(true), layerW = this.layer.width(true), layerH = this.layer.height(true);
                    style.left = trigger.offset().left;
                    style.top = trigger.offset().top + teiggerH;

                    const seH = trigger.offset().top - $(document).scrollTop() + teiggerH + layerH;
                    if (ELSize.W - (style.left + layerW) < 0) {
                        style.left = style.left - layerW + teiggerW;
                    }
                    //如果弹出层Y坐标与自身高度超出可视区 则定位到基点上方
                    if ($.H - seH < 0) {
                        style.top = trigger.offset().top - layerH;
                        _this.obj.pos = 2;
                    } else {
                        _this.obj.pos = 8;
                    }
                }
                this.layer.css(style);
                $.isFunction(option.position) && option.position(_this.layer);
            },
            //关闭弹层；缓存被新调用复用后，旧控制器会转交给当前控制器
            close : function(){
                //旧按钮或遮罩可能持有首次控制器，统一转交给缓存实例当前控制器
                const current = this.obj && this.obj.controller;
                if (current && current !== this) {
                    current.close();
                    return;
                }
                clearLayerAutoClose(this.obj);
                $.layerHide(this.ID);
            },
            //创建DOM
            createDom : function(){
                const _this = this;
                $.ZINDEX += 10;
                const id = $.ZINDEX;
                let dom = '';
                //关闭按钮
                if (option.closeBtn) {
                    dom += '<span class="ks-layer-close" icon="close"></span>';
                }
                //标题栏
                if (option.title) {
                    dom += '<div class="ks-layer-title">' + option.title + '</div>';
                }
                dom += '<div class="ks-layer-content"></div>';
                //按钮处理
                if (option.btn) {
                    let s = '';
                    if ($.isString(option.btn)) {
                        s += $.tag('ks-btn', {'data-btn-index' : 0}, option.btn);
                    } else {
                        $.loop(option.btn, function (val, k) {
                            val = val.split(':');
                            s += $.tag('ks-btn', {class : '_' + k, 'data-btn-index' : k, color : val[1], cap:$.isMobile}, val[0]);
                        });
                    }
                    dom += s ? '<div class="ks-layer-bottom">' + s + '</div>' : '';
                }

                const pos = $.isObject(option.pos) ? 0 : option.pos;
                dom = $.tag('div', {
                    class : ('ks-layer ' + option.class),
                    pos : pos,
                    id : 'ks-layer-' + id,
                    style : 'z-index:' + id,
                    key : id,
                    type : option.type
                }, dom);
                dom = $(dom);
                dom.find('.ks-layer-content').html(option.content);

                //创建当前layer对象到全局变量
                LayerObject[id] = this.obj = {
                    dom : dom[0],
                    coverDom : '',
                    id : id,
                    selector : '#ks-layer-'+id,
                    option : option,
                    viewOption : option,
                    width : 0,
                    height : 0,
                    cache : option.cache,
                    pos : pos,
                    controller : this,
                    autoCloseObj : null, //当前自动关闭计时器，缓存复用时由新旧控制器共同清理
                    showToken : 0, //显示代际令牌；每次 show/hide 递增，防止旧延迟任务操作新实例
                    //供外部通过实例对象重新定位
                    resize : function(){
                        _this.pos();
                    },
                    //供外部通过实例对象关闭，转发给当前控制器
                    close : function(){
                        _this.close();
                    },
                    //供缓存实例重新显示，转发给当前控制器
                    show : function(){
                        _this.show();
                    }
                };

                _this.ID = id;
                _this.layer = dom;
                //添加layerID
                _this.layer.layerID = id;
                //DOM插入到前台
                $(EL).append(dom);

                //iframe body加当前ID
                if (option.iframe) {
                    dom.iframe = null;
                    dom.find('iframe')[0].onload = function () {
                        dom.iframe = $(this.contentWindow.document.body);
                        dom.iframe.attr('parentlayerid', id);
                        dom.find('.ks-loading').remove();
                    };
                }
                if (option.closeBtn) {
                    //关闭事件 右上角按钮
                    dom.find('.ks-layer-close').click(function () {
                        _this.close();
                    });
                }
                //底部按钮处理
                if (option.btn) {
                    dom.find('.ks-layer-bottom > ks-btn').click(function () {
                        const t = $(this);
                        //缓存复用后旧按钮也要使用本次 btnFun、cancel 和关闭控制器
                        const currentOption = _this.obj.option || option;
                        const controller = _this.obj.controller || _this;
                        if (!t.disabled() && (!currentOption.btnFun || (typeof (currentOption.btnFun) == 'function' && currentOption.btnFun.call(controller, t.data('btn-index'), dom) !== false))) {
                            currentOption.cancel = t.data('btn-index') ==='cancel';
                            controller.close();
                        }
                    }).filter('ks-btn:last-child:not([color])').attr('color', 'primary');
                }

                //遮罩层点击关闭事件
                if (option.cover) {
                    if(option.coverClass){
                        option.coverClass = ' '+option.coverClass;
                    }
                    const cover = $('<div class="ks-layer-cover'+(option.coverClass ? option.coverClass : '')+'" data-layer-key="' + id + '" style="z-index: ' + (id - 5) + '"></div>');
                    _this.obj.coverDom = cover[0];
                    cover.css($.arrayMerge({
                        top : 0,
                        right : 0,
                        bottom : 0,
                        left : 0
                    }, $.isObject(option.cover) ? option.cover : {}));
                    if(option.cover >1){
                        const coverEvent = ($.isMobile ? 'touchend' : option.cover == 3 ? 'dblclick' : option.cover == 2 ? 'click' : '');
                        //触发事件
                        coverEvent && cover.on(coverEvent, function () {
                                _this.close();
                        });
                    }
                    _this.layer.after(cover);
                }
                //重新计算尺寸
                dom.layer = _this;
                dom.close = function () { _this.close(); };
                //初始化回调
                $.isFunction(option.init) && option.init(dom, id);
            },
            //按最近一次配置初始化内容区尺寸，百分比尺寸基于当前可用区域换算
            sizeInit : function () {
                const style = {};
                const viewOption = this.viewOption || option;
                const content = this.layer.children('.ks-layer-content');
                const contentStyle = content[0].style;
                contentStyle.removeProperty('height');
                contentStyle.removeProperty('max-height');
                contentStyle.removeProperty('max-width');
                contentStyle.removeProperty('width');

                //内容区最大高度按实际存在的标题和底栏计算
                let cententMaxH = $.H;
                cententMaxH -= this.layer.children('.ks-layer-title').height(true, true) || 0;
                cententMaxH -= this.layer.children('.ks-layer-bottom').height(true, true) || 0;

                if (viewOption.height) {
                    style.height = viewOption.height;
                    if ($.strpos(style.height, '%')) {
                        style.height = cententMaxH * $.floatval(style.height) / 100;
                    }
                }
                if (viewOption.maxHeight) {
                    style['max-height'] = viewOption.maxHeight;
                    if ($.isString(style['max-height']) && style['max-height'].indexOf('%') !== -1) {
                        style['max-height'] = cententMaxH * $.floatval(style['max-height']) / 100;
                    }
                }
                if (viewOption.maxWidth) {
                    style['max-width'] = viewOption.maxWidth;
                }
                if (viewOption.width) {
                    style.width = viewOption.width;
                    if ($.isString(style.width) && style.width.indexOf('%') !== -1) {
                        style.width = ELSize.W * $.floatval(style.width) / 100;
                    }
                }
                content.css(style);
            },
            //显示弹层，并处理延迟定位、自动关闭和本次 show 回调
            show : function() {
                const _this = this;

                const pos = _this.obj.pos, id = _this.ID;
                const showToken = (_this.obj.showToken || 0) + 1;
                _this.obj.showToken = showToken;
                clearLayerAutoClose(_this.obj);

                if (!$.isset(option.bodyOver) || option.bodyOver) {
                    $(EL).addClass('ks-body-layer-overflow');
                }
                this.layer.removeClass('ks-anim-hide').show();
                const cover = $(this.obj.coverDom);
                if (this.obj.viewOption && this.obj.viewOption.cover) {
                    cover.removeClass('ks-anim-fadeout').show();
                } else {
                    cover.hide();
                }
                if (option.bodyOver === false) {
                    //缓存复用为 bodyOver=false 时，及时清除自身旧配置留下的滚动锁
                    syncLayerOverflow(EL);
                }
                //延迟show 防止回调函数中click 同步响应
                window.setTimeout(function () {
                    if (!LayerObject[id] || _this.obj.showToken !== showToken) {
                        return;
                    }
                    layerAnim[pos] && _this.layer.addClass(layerAnim[pos]);
                    _this.layer.active(true);
                    //后退事件监听
                    option.backEvent && $.BackEvent('KsaLayer' + id, '#ks-layer-' + id);



                    //N秒自动关闭，计时器同时保存到共享实例供新旧控制器清理
                    if (option.outTime > 0) {
                        const autoCloseObj = setTimeout(function () {
                            if (_this.obj.showToken === showToken) {
                                _this.close();
                            }
                        }, option.outTime * 1000 + 50);
                        _this.obj.autoCloseObj = autoCloseObj;
                    }
                    _this.pos(); //显示后先定位一次；200ms 后在内容稳定时再次定位
                    window.setTimeout(function(){
                        if (!LayerObject[id] || _this.obj.showToken !== showToken) {
                            return;
                        }
                        _this.pos();
                        //show回调函数
                        $.isFunction(option.show) && option.show(_this.layer, id);
                    }, 200);


                });



                //按ESC键处理：从后向前选择当前可见的弹层，跳过缓存隐藏和正在关闭的节点
                $(document).off('keydown.ks-layer').on('keydown.ks-layer', function (e) {
                    if (e.keyCode == 27) {
                        const layers = document.querySelectorAll('.ks-layer');
                        for (let i = layers.length - 1; i >= 0; i--) {
                            const layer = layers[i];
                            const style = window.getComputedStyle(layer);
                            if (layer.classList.contains('ks-anim-hide') || !layer.getClientRects().length || style.visibility === 'hidden') {
                                continue;
                            }
                            $.layerHide(layer.getAttribute('key'));
                            break;
                        }
                    }
                });
                return _this.layer;
            },
            //计算当前layer宽高并写入obj
            countSize : function(){
                this.obj.width = this.layer.width(true);
                this.obj.height = this.layer.height(true);
            }
        };


        return R.init();
    };

