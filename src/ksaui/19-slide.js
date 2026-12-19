    /**
     * 幻灯轮播；每个元素只初始化一次，首末页之间不生成克隆循环页
     * @param {Object} options auto=自动播放间隔秒数，空值默认 5，0 关闭；card/control/status 为对应展示开关
     * @returns {$.plugin} 当前实例集合
     */
    $.plugin.slide = function (options) {
        options = options || {};
        options = {
            auto : $.isset(options.auto) ? $.floatval(options.auto === '' ? 5 : options.auto) : 5,
            card : $.isset(options.card),
            control : $.isset(options.control),
            status : $.isset(options.status),
            progress : options.progress
        };
        options.auto = options.auto ? ($.floatval(options.auto) * 1000) : 0;
        this.map(function (ele) {
            if (ele._KSAUI_slideRender) {
                return;
            }
            ele._KSAUI_slideRender = true;
            _Run(ele);

        });

        //初始化单个轮播容器的布局、切换、触摸与自动播放逻辑
        function _Run(ele) {
            ele = $(ele);
            //ele.children('.ks-slide-c').height(ele.height(true));
            const E = {
                id : $.objectID(ele[0]),
                width : ele.width(true),
                height : ele.height(true),
                item : ele.children(),
                itemC : '',
                MX : 0,
                num : 0,
                playIndex : 0, //当前播放索引值
                //构建轮播结构、控制按钮、状态条及触摸事件
                init : function () {
                    const ths = this;

                    ths.num = this.item.length - 1;
                    let widthC = 0;

                    ths.item.each(function(_, e){
                        e = $(e);
                        const mw = e.width(true, true);
                        const w = e.width(true);
                        e.addClass('ks-slide-item');
                        e.data('width', w).width(w);
                        widthC += mw;
                    });
                    const newDom = $('<div class="ks-slide-c" style="width:'+(widthC + 10)+'px; height:100%"></div>');
                    newDom.html(this.item);
                    ele.html(newDom);
                    ths.itemC = newDom;

                    //组件
                    let h = '';
                    //左右切换按钮 带属性：data-slide-btn
                    if (options.control) {
                        h += '<div class="ks-slide-control-prev" icon="arrow-left-s"></div><div class="ks-slide-control-next" icon="arrow-right-s"></div>';
                    }
                    //状态栏 带属性：data-slide-status
                    if (options.status) {
                        h += '<div class="ks-slide-status">';
                        $.loop(ths.num + 1, function () {
                            h += '<span></span>';
                        });
                        h += '</div>';
                    }
                    //进度条 带属性：data-slide-progress
                    if (options.progress) {
                        h += '<div class="ks-slide-progress"><span ' + (options.progress != 1 ? ' class="ks-bg-' + options.progress.trim() + '"' : '') + '></span></div>';
                    }
                    if (h) {
                        ele.append(h);
                    }
                    if (options.control) {
                        ele.find('.ks-slide-control-prev').click(function () {
                            E.play('prev');
                        });
                        ele.find('.ks-slide-control-next').click(function () {
                            E.play('next');
                        });
                    }
                    if (options.status) {
                        ele.find('.ks-slide-status span').click(function () {
                            const v = $(this).index();
                            if (v == ths.playIndex) {
                                return;
                            }
                            let tp = 'next';
                           if (v < ths.playIndex) {
                                tp = 'prev';
                            }
                            ths.play(tp, v);
                            $(this).addClass('a').siblings().removeClass('a');
                        });
                    }


                    ths.playIndex = ths.num;
                    ths.play('next', 0);

                    //触摸事件
                    const slideC = ths.itemC;
                    ele.touch(function () {
                        slideC.addClass('_a');
                    }, function (evn, touch) {
                        if (touch.action === 'left' || touch.action === 'right') {

                            slideC.css({
                                transform : 'translateX(' + (touch.moveX + ths.MX) + 'px) scale(1)',
                            });
                        }
                    }, function (evn, touch) {
                        slideC.removeClass('_a');
                        if( (touch.action ==='right' && ths.playIndex <=0) || (touch.action ==='left' && ths.playIndex >= ths.num) ){
                            ths.move(ths.playIndex);
                            return;
                        }
                        //横向移动距离超过10%才触发
                        if (touch.action == 'left') {
                            E.play('next');
                        } else if (touch.action == 'right') {

                            E.play('prev');
                        }
                    }, 'X');

                },
                //把轮播轨道平移到指定索引位置
                move : function (i) {
                    const mX = 0-(this.item.eq(i).data('width') * i);
                    this.itemC.css({
                        transform : 'translateX('+mX+'px) scale(1)',
                    }).attr('index' , i);
                    this.MX = mX;
                },
                //切换上一张、下一张或指定页，并安排自动播放
                play : function (tp, index) {
                    const ths = this;
                    if ($.isset(index)) {
                        index = parseInt(index);
                    } else {
                        index = ths.playIndex;
                        if (tp == 'prev') {
                            index--;
                        } else if (tp == 'next') {
                            index++;
                        }
                    }
                    index = index < 0 ? 0 : (index > ths.num ? 0 : index);

                    ele.attr({'playerindex' : index, 'playeraction' : tp});
                    ths.move(index);
                    ths.playIndex = index;
                    if (options.auto) {
                        $.setTimeout('ksauiSlide' + ths.id, function () {
                            ths.play(tp);
                        }, options.auto);
                    }
                    options.status && ele.find('.ks-slide-status span').removeClass('a').eq(index).addClass('a');

                }
            };

            E.init();


        }

        return this;
    };

