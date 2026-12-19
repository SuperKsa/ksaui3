    /**
     * 创建一个新的全屏页面
     * @param option 参数同layer
     */
    $.openWindow = function (option) {
        let h = '<div class="ks-hdbar">';
        if (option.backBtn === null || option.backBtn !== false) {
            h += '<span icon="back" onclick="window.history.go(-1);"></span>';
        }
        h += '<div class="ks-hdbar-title">' + option.title + '</div>';
        h += '</div>';

        return this.layer($.arrayMerge(option, {
            title : h,
            content : option.content || '<div class="layer-loading"><i icon="loading"></i>加载中</div>',
            width : '100%',
            height : '100%',
            maxHeight : false,
            pos : '00',
            class : 'openWindow'
        }));
    };


