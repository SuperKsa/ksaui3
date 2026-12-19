    /**
     * 地区选择组件
     * @author cr180<cr180@cr180.com>
     * @summary 函数中所有地区level值 0=1省份 1=市区 2=区县 3=城镇
     * @param {string} tit 标题
     * @param {JSON} defDt 默认选中了的地区数据 - 格式如下：
     *      {
     *          level层级id :{id:地区ID, name:地区名称, upid:上级ID, level:地区层级},
     *          ...
     *      }
     *
     * @param {func} callFun 回调函数 - 每次选择都会回调
     *      {
     *          current:{}, //参考defDt格式
     *          data:{ //所有已选择地区数组对象，每个对象参数参考defDt
     *              0 : {参考defDt},
     *              1 : {...},
     *              ...
     *          }
     *      }
     * @param {int} maxLevel 需要选择的地区层数：1=仅省，2=省市，3=省市区，4=省市区乡镇；默认 4，不是 level 最大下标
     * @param {url} apiUrl API接口地址 - 默认 common/area，请求参数为 {id: 上级地区ID, level: 当前层级 0-3}，返回该层级的地区列表
     */
    $.plugin.area = function (tit, defDt, callFun, maxLevel, apiUrl) {
        const btn = $(this[0]);
        let layerID = 0;
        if (btn.data('layer-id')) {
            layerID = btn.data('layer-id');
            _close();
            return;
        }

        tit = tit ? tit : '设置地区信息';
        const _APIurl = apiUrl ? apiUrl : 'common/area';
        maxLevel = maxLevel >= 0 && maxLevel < 4 ? maxLevel : 4;
        const Ts = ['选择省份/地区', '选择城市', '选择区/县', '选择城镇', '选择街道'];
        const Fk = ['province', 'city', 'area', 'town'];
        let level = 0;

        let Dom;

        //关闭地区弹层并清理按钮状态
        function _close() {
            $.layerHide(layerID);
            btn.removeData('layer-id').active(false);
        }

        //获取当前已选择地区数据并组合为JSON 回调给callFun
        function __callDt(currID, end) {
            const dt = {current : {}, data : {}, isEnd : end ? 1 : 0};
            Dom.find('.ks-area-layer-btn p').each(function (i, ele) {
                ele = $(ele);
                const f = ele.attr('field');
                if (ele.attr('val')) {
                    const v = {id : ele.attr('val'), name : ele.text(), level : i, field : f};
                    if (currID && currID == ele.attr('val')) {
                        dt.current = v;
                    }
                    dt.data[f] = v;
                }
            });
            $.isFunction(callFun) && callFun(dt);
        }


        let requestSequence = 0;
        //从API获取数据
        function g(upID, currID) {
            upID = upID ? upID : '';
            const requestLevel = level;
            const requestID = ++requestSequence;
            $.API(_APIurl, {id : upID, level : requestLevel}, function (data) {
                //快速切换层级后丢弃旧响应，避免列表与当前面包屑错位
                if (requestID !== requestSequence) return;
                let H = '';
                $.loop(data, function (val) {
                    H += $.tag('ks-list-item', {
                        upid : upID,
                        val : val.id,
                        selected : (currID && currID == val.id ? 'selected' : null)
                    }, val.name);
                });
                //如果没有地区数据 则直接关闭
                if (!H) {
                    $.layerHide(layerID);
                    btn.removeData('layer-id').active(false);
                } else {
                    H = '<ks-list class="ks-list-select">' + H + '</ks-list>';
                    Dom.find('.ks-area-layer-c').html(H);
                    //计算地区列表区域的高度 以适应滚动窗口
                    (function () {
                        const h = Dom.height(true);
                        const o = Dom.find('.ks-area-layer-c');
                        o.height(h - Dom.find('.ks-area-layer-btn').height(true));

                        const p = o.find('ks-list-item[selected]');
                        if (p.length) {
                            o.scrollTop(p.index() * p.height(true));
                        } else {
                            o.scrollTop(0);
                        }
                    })();
                    //列表选项 点击事件
                    Dom.find('.ks-list-select').listSelect(function (val, txt, valdata, t, e) {
                        const id = t.attr('val');
                        t.selected(true).siblings().removeAttr('selected');
                        const bt = Dom.find('.ks-area-layer-btn').find('p').eq(level);
                        bt.text(txt).attr({upid : t.attr('upid'), 'val' : id, 'field' : Fk[level]}).show();
                        bt.next().attr('upid', id).html('<span class="ks-text-gray">' + Ts[level + 1] + '</span>').show();

                        //选择达到最后一级 关闭窗口
                        if (level == maxLevel - 1) {
                            $.layerHide(layerID);
                            btn.removeData('layer-id').active(true);
                            __callDt(id, 1);
                        } else if (level < maxLevel - 1) {
                            level++;
                            g(id);
                            __callDt(id);
                        }
                    });
                }
            });
        }

        //底层弹出菜单
        $.layer({
            pos : $.isMobile ? 8 : btn,
            cover : $.isMobile ? 2 : 0,
            width : $.isMobile ? '100%' : '',
            height : $.isMobile ? '75%' : '',
            class : 'ks-area-layer',
            content : '<div class="ks-area-layer-btn"><p><span class="ks-text-gray">' + Ts[0] + '</span></p><p></p><p></p><p></p></div><div class="ks-area-layer-c">请稍后...</div>',
            closeBtn : false,
            bodyOver : false,
            //保存地区层实例，并恢复默认地区、加载地区列表
            init : function (layer, id) {
                Dom = layer;
                layerID = id;
                btn.data('layer-id', id).active(true);

                //阻止冒泡
                layer.click(function () {
                    return false;
                });

                //每次打开从第一级开始；有默认数据时再恢复到默认层级
                level = 0;
                if (defDt) {
                    const p = layer.find('.ks-area-layer-btn p');
                    let defEnd = {};
                    let upid = 0;
                    $.loop(defDt, function (val, k) {
                        upid = k > 0 ? defDt[(k - 1)].id : 0;
                        p.eq(val.level).text(val.name).attr({
                            'upid' : upid,
                            'val' : val.id,
                            'field' : val.field
                        }).show();
                        if (level < val.level) {
                            level = val.level;
                            defEnd = val;
                        }
                    });
                    g(upid, defEnd.id);
                } else {
                    g();
                }

                //已选择地区增加点击事件 点击后选择下级地区
                layer.find('.ks-area-layer-btn p').click(function () {
                    const t = $(this);
                    level = t.index();
                    t.nextAll().text('').removeClass('a').attr('upid', '').attr('val', '').hide();
                    g(t.attr('upid'), t.attr('val'));
                    __callDt(t.attr('val'));
                });
            },
            //地区层显示后监听外部点击，选择完成或点击外侧时关闭并清理状态
            show : function (layer) {
                //监听点击事件 自动关闭
                $(document).on('click.KSAUI-area', function (e) {
                    if (!$.inArray(e.target, [btn[0], layer[0], layer.next('[data-layer-key="' + layer.layerID + '"]')[0]])) {
                        $(document).off('click.KSAUI-area');
                        $.layerHide(layer.layerID);
                        btn.removeData('layer-id').active(false);
                    }
                });
            }
        });
    };
