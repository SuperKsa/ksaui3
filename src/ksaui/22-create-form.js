    /**
     * 创建内置组件 - form表单
     * @param {JSON} option 配置参数参考：
     {
			action : '', //form action （可选）
			field : [
				//一组一个表单
				{
					name:'sex', //字段名
					type:'select', //展现类型select/radio/checkbox/switch/text/date
					label:'性别', //表单标题名称
					value:'2', //表单值
					option:{ //多个选项列表 键名=值 键值=名称
						'0' : '不填写',
						'male' : '男',
						'female' : '女'
					}
				},
				...
				...
			]
		}
     * @returns {html}
     */
    $.createForm = function (option) {
        option = $.isArray(option) ? {action:'', field:option} : option;
        let H = $.tag('form', {action:option.action, class:option.class}, '', true);
        H += '<ks-form>';
        $.loop(option.field, function (value, key) {
            if (value && $.isObject(value)) {
                value.value = value.value != null ? value.value : '';
                value.name = value.name ? value.name : key;
                value.placeholder = value.placeholder ? value.placeholder : '请输入...';
                value.style = value.style ? ' style="' + value.style + '"' : '';
                if (value.type === 'hidden') {
                    H += $.tag('input', {type : 'hidden', name : value.name, value : value.value}, '', true);
                } else {
                    H += $.tag('ks-form-item', {label : value.label, required : value.required, extra: value.extra}, '', true);
                    if (value.after || value.before) {
                        H += '<ks-input-group>';
                        H += value.before ? value.before : '';
                    }
                    //数字 普通输入框 密码框
                    if ($.inArray(value.type, ['number', 'text', 'password', 'tel', 'color'])) {
                        value.type = 'ks-'+value.type;
                        delete value.label;

                        H += $.tag('input', value, '', 1);

                        //多行输入框
                    } else if ($.inArray(value.type, ['textarea'])) {
                        value.type = 'ks-'+value.type;
                        const v = value.value;
                        delete value.value;
                        H += $.tag('textarea', value, v);
                        //开关
                    } else if (value.type == 'switch') {
                        value.value = value.value ? value.value : '';
                        H += $.tag('input', {
                            type : 'ks-switch',
                            name : value.name,
                            value : value.value,
                            text : (value.text ? value.text : '是'),
                            style : value.style,
                            checked : (value.value == 1 ? ' checked' : null)
                        }, '', 1);
                        //单选框
                    } else if (value.type == 'radio') {
                        $.loop(value.option, function (v, k) {
                            H += $.tag('input', {
                                type : 'ks-radio',
                                name : value.name,
                                value : k,
                                text : v,
                                checked : (value.value == k ? ' checked' : null),
                                style : value.style
                            }, '', 1);
                        });
                        //多选框
                    } else if (value.type == 'checkbox') { //checkbox 字段名会自动追加[]
                        (function () {
                            //递归生成复选框分组及选项 HTML
                            function check_x(checklist) {
                                let ch = '';
                                $.loop(checklist, function (v, k) {
                                    if ($.isObject(v)) {
                                        ch += '<div class="ks-mb2"><p class="ks-fw3 ks-mb1">' + k + '</p>';
                                        ch += '<p>';
                                        ch += check_x(v);
                                        ch += '</p></div>';
                                    } else {
                                        ch += ' ' + $.tag('input', {
                                            type : 'ks-checkbox',
                                            name : value.name + '[]',
                                            value : k,
                                            text : v,
                                            checked : (value.value == k || $.inArray(k, value.value) ? ' checked' : null),
                                            style : value.style
                                        }, '', 1);
                                    }
                                });
                                return ch;
                            }

                            H += check_x(value.option);
                        })();

                        //下拉选择
                    } else if (value.type == 'select') {

                        let opth = '';
                        $.loop(value.option, function (v, k) {
                            if($.isObject(v)){
                                k = v.id;
                                v = v.value;
                            }
                            opth += $.tag('option', {value:k}, v);
                        });
                        value.type = 'ks-'+value.type;
                        delete value.option;
                        H += $.tag('select', value, opth);

                    //日期
                    } else if (value.type == 'date') {
                        H += $.tag('input', {
                            type : 'ks-date',
                            name : value.name,
                            value : value.value,
                            title : value.title,
                            placeholder : value.placeholder,
                            style : value.style,
                            format : value.format
                        }, '', 1);
                        //地区选择
                    } else if (value.type == 'area') {
                        const areaVal = value.value || {};
                        H += $.tag('input', {
                            'type' : 'ks-area',
                            'name' : value.name,
                            'province' : areaVal.province,
                            'city' : areaVal.city,
                            'area' : areaVal.area,
                            'town' : areaVal.town,
                            'maxlevel' : areaVal.maxlevel || 4
                        }, '', 1);
                        if ($.isset(areaVal.address)) {
                            H += '<input type="text" name="address"  value="' + areaVal.address + '" placeholder="请输入街道地址" class="ks-input ks-mt1">';
                        }
                    }else if($.inArray(value.type, ['pic','file'])){
                        value.type = 'ks-'+value.type;
                        H += $.tag('input', value, '', 1);
                        //HTML
                    } else {
                        H += value.value;
                    }
                    if (value.after || value.before) {
                        H += value.after ? value.after : '';
                        H += '</ks-input-group>';
                    }

                    H += '</ks-form-item>';
                }
            } else if (value && $.isString(value)) {
                H += '<ks-form-title>' + value + '</ks-form-title>';
            }
        });
        H += '</ks-form></form>';
        return H;
    };

