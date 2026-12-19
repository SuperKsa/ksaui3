    /**
     * select下拉菜单模拟
     * 触发函数
     * @param {selector} btn 触发元素dom
     * @param {json/array} data：
     ------------ JSON格式 -------------
     {
	value : '默认值', // ['默认值1','默认值2']
	multiple : 1, //是否多选
	option : [ //列表数据
	  {
		  value   :   值 必须
		  label   :   选项名称 可选
		  selected:   是否选中 可选
		  disabled:   是否禁用 可选
		  icon    :   图标名称 可选
		  style   :   样式 可选
		  option    : { //子级(如果需要) 类似select的optgroup标签
			  值同上
		  }
	  },
	  第二组,
	  第三组,
	  ...
	]
}
     ------------ Array格式 -------------
     ['名称1','名称2']

     ------------ JSON简要格式 -------------
     {key:value, key2:value2, ...}

     * @param {func} callFun 每项点击后的回调函数 1=值 2=text 3=多选值列表
     * @param {boolean} multiple 是否多选；data 为 select 配置时改由 data.multiple 决定，普通选项使用该参数
     * @param {json} layerOption layer配置参数
     */
    $.plugin.showSelect = function (data, callFun, multiple, layerOption) {
        const btn = $(this[0]), isBtnInput = this[0].tagName === 'INPUT';
        //触发按钮被禁用时不响应
        if (btn.disabled()) {
            return;
        }

        let layerID = btn.data('layer-id');
        let outsidePointerHandler = null;
        const outsideEventTypes = ['pointerdown', 'click'];

        //关闭选择弹层并清理外部点击监听和按钮激活状态
        function _close() {
            if(outsidePointerHandler){
                outsideEventTypes.forEach(type => document.removeEventListener(type, outsidePointerHandler, true));
                outsidePointerHandler = null;
            }
            const currentLayerID = layerID;
            layerID = null;
            if(currentLayerID && document.getElementById('ks-layer-' + currentLayerID)){
                $.layerHide(currentLayerID);
            }
            btn.removeData('layer-id').active(false);
        }

        //如果选择窗口存在 则关闭
        if (layerID) {
            _close();
            return;
        }
        if (isBtnInput && !data.option) {
            data = {
                value : [btn.val()],
                option : data
            };
            //简要格式支持
        } else if (!data.option) {
            data = {option : data};
        }
        data.value = data.value && !$.isArray(data.value) ? [data.value] : data.value;
        multiple = data.multiple != null ? data.multiple : multiple;
        layerOption = layerOption || {};
        layerOption = $.arrayMerge({
            title : data.label ? (data.title || data.label) : false, //弹窗标题
            pos : $.isMobile ? '8' : btn,
            cover : $.isMobile ? 2 : 0,
            content : select_json_html(data, data.value, multiple),
            closeBtn : 0,
            bodyOver : false, //body不需要裁切
            //记录选择层 ID，并初始化选项列表、定位和选择事件
            init : function (layer) {
                if (!layer.layerID) {
                    return;
                }
                layerID = layer.layerID;
                btn.data('layer-id', layerID).active(true);
                const d = layer.find('.ks-layer-content');
                //自动定位到已选择区域
                if (d.find('ks-list-item[selected]').length) {
                    d.scrollTop(d.find('ks-list-item[selected]').eq(0).offset().top - d.offset().top - d.find('ks-list-item').eq(0).height());
                }
                //选项点击事件
                $(d.find('.ks-list-select')).listSelect(function (val, txt, valdt, T, e) {
                    e.stopPropagation();//阻止冒泡
                    //多选下拉菜单
                    if (multiple) {
                        txt = '';
                        d.find('ks-list-item[selected]').each(function (i, l) {
                            txt += '<span>' + l.innerHTML + '</span>';
                        });
                        txt = txt ? txt : '请选择';
                    }

                    //触发按钮输出text
                    isBtnInput && btn.val(txt);
                    //选择后回调函数
                    callFun && callFun.call(T, val, txt, valdt, T, e);
                    //单选框选择后关闭pop层
                    if (!multiple) {
                        _close();
                    }
                });
            },
            //弹层显示后记录 ID，并在桌面端捕获外部指针事件以实现点击外侧关闭
            show : function (layer) {
                layerID = layer.layerID;
                if(!$.isMobile && !outsidePointerHandler){
                    // Retained native fix: capture composed path so stopPropagation cannot prevent outside-close.
                    outsidePointerHandler = function (event) {
                        const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
                        const layerDom = layer && layer[0];
                        if(path.indexOf(btn[0]) !== -1 || (layerDom && path.indexOf(layerDom) !== -1)){
                            return;
                        }
                        _close();
                    };
                    outsideEventTypes.forEach(type => document.addEventListener(type, outsidePointerHandler, true));
                }
            },
            hide : _close
        }, layerOption, {class : 'ks-layer-select'});
        $('.ks-layer-select').each(function () {
            const id = this.getAttribute('key');
            if (id && LayerObject[id]) {
                LayerObject[id].close();
            } else {
                this.remove();
            }
        });
        const Lay = $.layer(layerOption);
        layerID = Lay.id;
        return Lay;
    };

