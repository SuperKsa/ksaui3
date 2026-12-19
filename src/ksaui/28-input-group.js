    //把输入框包装为统一输入组，并处理图标、标签和单位
    function ks_input_group(ele){
        ele = $(ele);
        const attr = ele.attr();
        const dom = $(ele).wrap($.tag('ks-input-group',{class:attr.class, size:attr.size}));
        if(attr.icon){
            ele.before('<i>'+attr.icon+'</i>');
        }
        if(attr.label){
            ele.before('<i>'+attr.label+'</i>');
        }
        if(attr.unit){
            ele.after('<i>'+attr.unit+'</i>');
        }
        ele.attr({class:'', icon:''});
        return dom;
    }

