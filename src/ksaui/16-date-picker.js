    /**
     * 弹出一个日期输入框
     * @param target 触发表单
     * @param format 日期格式，仅替换每种占位符首次出现的位置，支持 Y/m/d/H/i/s 和自定义分隔符，默认 Y-m-d H:i
     * @param callFun 回调函数
     */
    $.showDate = function (target, format, callFun) {
        const $this = this;
        target = $(target);
        const input = target[0] && target[0].tagName == 'INPUT' ? target : null;
        if (target.data('layer-id')) {
            $.layerHide(target.data('layer-id'));
            return;
        }
        format = format ? format : (target.attr('format') || 'Y-m-d H:i');
        const defYmd = input ? input.val() : target.attr('value');
        //class名称
        const cl = {
            a : 'ks-calendar',
            b : 'ks-calendar-t',
            c : 'ks-calendar-ul',
            d : 'ks-calendar-b',
            e : 'ks-calendar-time',
        };
        //格式判断
        const //是否需要年月日
              isy = format.indexOf('Y') != -1,
              ismd = format.indexOf('m') != -1 && format.indexOf('d') != -1,
              isymd = isy && ismd,
              isHi = format.indexOf('H') != -1 && format.indexOf('i') != -1,
              isHis = isHi && format.indexOf('s') != -1;

        //生成指定月份的日历日期网格及年月日信息
        function monthHtml(str) {
            str = str && !ismd ? defYmd + ' ' + str : str;
            let dt = $this.times(str);
            if (!dt.Y || !dt.m) {
                dt = $this.times();
            }
            //上个月
            let Html = '',
                //今年值
                ly = dt.Y,
                lm = parseInt(dt.m) - 1; //上月值
            if (lm < 1) {
                lm = 12;
                ly--;
            }

            const lastDay = $this.days(ly, lm), week = $this.week(ly, lm, lastDay);

            //天数排列
            Html += '<em>一</em><em>二</em><em>三</em><em>四</em><em>五</em><em>六</em><em>日</em>';
            //上月处理
            let u = 0;
            for (let i = (lastDay - week + 1); i <= lastDay; i++) {
                Html += '<i class="_" data-value="' + ly + '-' + lm + '-' + i + '">' + i + '</i>';
                u++;
            }
            //当月天数
            for (let i = 1; i <= $this.days(dt.Y, dt.m); i++) {
                Html += '<i class="' + (i == dt.d ? ' a' : '') + '" data-value="' + dt.Y + '-' + dt.m + '-' + i + '">' + i + '</i>';
                u++;
            }
            //下月天数补偿 让日历始终显示6周 42天
            u = (42 - u);
            if (u > 0) {
                let ny = dt.Y, nm = dt.m;
                nm++;
                if (nm > 12) {
                    nm = 1;
                    ny++;
                }
                for (i = 1; i <= u; i++) {
                    Html += '<i class="_" data-value="' + ny + '-' + nm + '-' + i + '">' + i + '</i>';
                }
            }
            dt.html = Html;
            return dt;

        }


        const dt = monthHtml(defYmd);
        let TimeHtml = '';
        if (isHi) {
            TimeHtml = '<div class="' + cl.d + ' ks-clear">';
            TimeHtml += '<div class="' + cl.e + '">';
            TimeHtml += '<div><input type="ks-number" value="' + dt.H + '" min="0" max="23"></div>';
            TimeHtml += '<div>:</div>';
            TimeHtml += '<div><input type="ks-number" value="' + dt.i + '" min="0" max="59"></div>';
            if (isHis) {
                TimeHtml += '<div>:</div>';
                TimeHtml += '<div><input type="ks-number" value="' + dt.s + '" min="0" max="59"></div>';
            }

            TimeHtml += '</div>';
                TimeHtml += '<ks-btn color="primary">确认</ks-btn>';
            TimeHtml += '</div>';
        }

        let H = '<div class="' + cl.a + '" data-y="' + dt.Y + '" data-m="' + dt.m + '" data-d="' + dt.d + '">';
        if (isymd) {
            H += '<div class="' + cl.b + '"><i icon="arrow-left-s-fill"></i><i icon="arrow-left-s"></i><em>' + dt.Y + '年</em><em>' + dt.m + '月</em><i icon="arrow-right-s"></i><i icon="arrow-right-s-fill"></i></div><div class="' + cl.c + '">' + dt.html + '</div>';
        }
        H += TimeHtml;
        H += '</div>';

        $.layer({
            cover : !!$.isMobile,
            pos : $.isMobile ? 8 : target,
            width : $.isMobile ? '100%' : null,
            content : H,
            closeBtn : 0,
            bodyOver : false,
            //日期层显示后绑定日历操作、输入框联动、文档外部点击及滚动重定位
            show : function (layer) {
                target.data('layer-id', layer.layerID);
                //将dom pop对象转为子级日历
                const dom = layer.find('.' + cl.a);
                //阻止冒泡
                layer.click(function (e) {
                    e.stopPropagation();
                    return false;
                });
                if($.isMobile){
                    layer.find('.ks-layer-content').css('padding','0');
                    layer.find('.ks-calendar').css('width','100%');
                }

                //获取当前日历时间，按格式写入触发对象并回调
                function sput() {
                    let v = defYmd;
                    if (format.indexOf('m') != -1) {
                        v = dom.find('.' + cl.c + ' i.a').data('value');
                    }
                    if (isHi) {
                        const b = dom.find('.' + cl.e + ' input');
                        if (b.length) {
                            v += ' ' + b.eq(0).val() + ':' + b.eq(1).val();
                            if (isHis) {
                                v += ':' + b.eq(2).val();
                            }
                        }
                    }
                    const h = $this.times(v);
                    v = format.replace('Y', h.Y).replace('m', h.m).replace('d', h.d).replace('H', h.H).replace('i', h.i).replace('s', h.s);
                    if(input) {
                        input.val(v);
                        input.trigger('input').trigger('change');
                    }
                    target.attr('value', v);
                    callFun && callFun(v);
                    return v;
                }

                //为日期网格绑定选择日期和关闭弹层事件
                function ulevent() {
                    dom.find('.' + cl.c + ' i').click(function () {
                        $(this).addClass('a').siblings().removeClass('a');//当前高亮
                        !isHi && sput();//写值
                        //如果没有时分秒操作栏 则直接关闭当前窗口
                        if (!dom.find('.' + cl.d).length) {
                            layer.layer.close();
                        }
                        return false;
                    });
                }

                ulevent();
                //标题栏年月按钮事件
                dom.find('.' + cl.b + ' i').click(function () {
                    const N = $(this).index();
                    let y = parseInt(dom.data('y'));
                    let m = parseInt(dom.data('m'));
                    const d = parseInt(dom.data('d'));
                    //切换上一年
                    if (N == 0) {
                        y--;
                        //切换下一年
                    } else if (N == 5) {
                        y++;
                        //切换上月
                    } else if (N == 1) {
                        m--;
                        if (m < 1) {
                            m = 12;
                            y--;
                        }
                    } else if (N == 4) {//切换下月
                        m++;
                        if (m > 12) {
                            m = 1;
                            y++;
                        }
                    }
                    dom.data({y : y, m : m});
                    const em = $(this).siblings('em');
                    em.eq(0).text(y + '年');
                    em.eq(1).text(m + '月');
                    dom.find('.' + cl.c).html(monthHtml(y + '-' + m + '-' + d).html);
                    ulevent();
                    return false;
                });
                //确认按钮
                dom.find('ks-btn').click(function () {
                    sput();//写值
                    layer.layer.close();
                    return false;
                });

                layer.hover(function () {
                    target.attr('ks-date-show', 1);
                }, function () {
                    target.removeAttr('ks-date-show');
                });
                input && input.blur(function () {
                    !$(this).attr('ks-date-show') && $.timer(layer.layer.close, 50, 1);
                });

                //监听点击事件 自动关闭
                $(document).on('click.KSAUI-showdate', function (e) {
                    let close = false;
                    $.loop(e.path, function (el) {
                        close = !$.inArray(el, [target[0], layer[0]]);
                        if(close){
                            return false;
                        }
                    });
                    if (close) {
                        $(document).off('click.KSAUI-showdate');
                        layer && layer.layer.close();
                    }
                });
            },
            //日期层关闭后清理触发元素上的层 ID
            close : function () {
                target.removeData('layer-id');

            }
        });
    };
