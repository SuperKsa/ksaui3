    /**
     * 弹出菜单
     * @param {document} obj 触发元素
     * @param {html/document} content 菜单内容
     * @param {string} title 菜单名称
     */


    /**
     * 绑定下拉菜单
     * @param action 触发动作名称 hover/click/...
     * @param options 下拉菜单内容 html/json
     [
     {
			label : '设置',
			url : '', //链接
			icon : '', //icon
			style : '',//style
			event : '', //被点击触发的事件
		},
     ...
     ]
     */
    $.plugin.showMenu = function (action, options) {
        const btns = this;

        //创建并显示菜单弹层，同时绑定触发按钮的激活状态
        function _funShow() {
            if (btns.active()) {
                return;
            }
            btns.active(true);
            $.layer({
                pos : btns,
                cover : 0,
                content : content,
                closeBtn : 0,
                bodyOver : false, //body不需要裁切
                //初始化菜单样式及 hover 触发时的延迟关闭逻辑
                init : function (layer) {
                    layer.addClass('ks-layer-showmenu');
                    //监听点击事件 自动关闭
                    if (action === 'hover') {
                        let layerCloseEvn;
                        btns.push(layer).hover(function () {
                            layerCloseEvn && window.clearTimeout(layerCloseEvn);
                        }, function () {
                            layerCloseEvn = window.setTimeout(function () {
                                $.layerHide(layer.layerID);
                            }, 100);
                        });
                    }
                },
                //菜单显示后按 click/hover 模式绑定外部点击关闭与延迟隐藏逻辑
                show : function (layer) {
                    if (action !== 'hover') {
                        //监听点击事件 自动关闭
                        $(document).on('click.KSAUI-dropdown', function (e) {
                            if (e.target !== layer[0]) {
                                $.layerHide(layer.layerID);
                                $(document).off('click.KSAUI-dropdown');
                            }
                        });
                    }
                },
                //菜单关闭后复位触发按钮的激活状态
                close : function () {
                    btns.active(false);
                }
            });
        }

        const isHtml = $.isString(options);
        let content = '';
        if (isHtml) {
            content = options;
        } else {
            content = '';
            $.loop(options, function (val, key) {
                if ($.isString(val)) {
                    content += val;
                } else {
                    content += $.tag(val.url ? 'a' : 'p', {
                        style : val.style,
                        href : val.url,
                        icon : val.icon,
                        'dropdown-event-key' : key
                    }, val.label);
                }
            });
            content = $(content);
            content.filter('[dropdown-event-key]').map(function (ele) {
                ele = $(ele);
                const key = ele.attr('dropdown-event-key');
                const op = options[key];
                if (op) {
                    op.event && ele.click(op.event);
                }
            });
        }

        this.on(action === 'hover' ? 'mouseenter' : action, _funShow);
    };

