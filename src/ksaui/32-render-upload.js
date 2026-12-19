        //把地区输入框初始化为省市区选择组件，并同步禁用状态
        $.render('input[type="ks-area"], input[ks-type="area"]' , function (t) {

            const Fd = ['province', 'city', 'area', 'town'];
            t = $(t);
            const name = t.attr('name');
            t.attr({
                'type' : 'hidden',
                'name' : ''
            }).wrap($.tag('ks-area', {
                disabled : t.disabled() ? true : null,
                size : t.attr('size')
            }));

            const attrs = t.attr();
            let maxlevel = attrs.maxlevel == null ? 0 : Number(attrs.maxlevel);
            let h = '';

            $.loop(Fd, function (val, k) {
                let v = attrs[val];
                const tname = name ? name + '[' + val + ']' : val;
                if (v) {
                    v = v.split(':');
                    h += '<span level="' + k + '">' +
                         '<input type="hidden" name="' + tname + '[id]" value="' + v[0] + '">' +
                         '<input type="hidden" name="' + tname + '[name]" value="' + v[1] + '">' +
                         v[1] +
                         '</span>';
                }
                if (attrs.maxlevel == null && $.isset(v)) {
                    maxlevel++;
                }
            });
            if (!maxlevel) maxlevel = 4;
            t.after(h);
            t.parent().click(function () {
                const obj = $(this);
                const input = obj.children('input[type="hidden"]');
                const attrs = input.attr();
                //禁用后不做任何操作
                if (attrs.disabled || obj.disabled()) {
                    return;
                }
                const defDt = {};

                $.loop(Fd, function (val, k) {
                    let v = attrs[val];
                    if (v) {
                        v = v.split(':');
                        defDt[k] = {id : v[0], name : v[1], level : k, field : val};
                    }
                });
                obj.area(attrs.title, defDt, function (dt) {
                    if (!dt.isEnd) {
                        return;
                    }
                    obj.removeAttr('province city area town');

                    const valueAttr = {};
                    obj.children('span[level]').remove();
                    $.loop(dt.data, function (val) {
                        const tname = name ? name + '[' + val.field + ']' : val.field;
                        valueAttr[val.field] = val.id + ':' + val.name;
                        const levelSpan = $('<span level="' + val.level + '"></span>');
                        levelSpan.html(val.name + '<input type="hidden" name="' + tname + '[id]" value="' + val.id + '"><input type="hidden" name="' + tname + '[name]" value="' + val.name + '">');
                        obj.append(levelSpan);
                    });
                    input.attr(valueAttr);
                }, maxlevel, attrs.api);
            });

            //监听属性禁用变化事件
            t.DOMchange('attr.disabled', function () {
                t.parent().disabled($(this).disabled());
            });

        });

        //渲染图片选择、预览、压缩上传及已上传图片列表
        $.render('input[type="ks-pic"], input[ks-type="pic"]', function(t){
            t = $(t);
            const attrs = t.attr();
            t.attr({type:'file', 'name':'',  accept:'image/*', value:''});
            //多图片上传模式 name最后存在[]
            const isMultiple = /^.+\[\]$/g.test(attrs.name);
            const multipleMax = isMultiple ? parseInt(attrs.maxlength || 0) : 0;
            t.wrap('<ks-pic style="--progress:0%;"></ks-pic>').wrap('<label icon="image-add"></label>');
            let parentTag = t.parents('ks-pic');


            const picObj = t.parent().parent();
            if(attrs.value){
                try {
                    //多图模式
                    if(isMultiple){
                        //解析value值 必须传入(必须单引号) {'id'123, src:'图片地址'}
                        attrs.value = JSON.parse(attrs.value.replace(/'/g,'"'));
                        let addI = 0;
                        $.loop(attrs.value, function(val){
                            if(val.id){
                                t.parent().parent().before('<ks-pic><ks-pic-thumb>'+
                                                           '<img src="'+val.src+'">'+
                                                           '<span icon="delete-bin-2-fill" delapi="'+(attrs.delapi ? attrs.delapi : '')+'" data-id="'+val.id+'"></span>'+
                                                           '<input type="hidden" name="'+attrs.name+'" value="'+val.id+'">'+
                                                           '</ks-pic-thumb></ks-pic>');
                                addI ++;
                            }
                            if(multipleMax >0 && addI >= multipleMax){
                                picObj.hide();
                            }
                        });
                        //单图模式
                    }else{
                        t.parent().before('<ks-pic-thumb><img src="'+attrs.value+'"></ks-pic-thumb>');
                    }
                }catch (e) {
                }

            }

            //把上传返回的图片列表插入预览区并维护多图数量限制
            function _inset(picList){
                let h = '';
                if(isMultiple){

                    $.loop(picList,function(value){
                        h += '<ks-pic><ks-pic-thumb>'+
                             '<img src="'+value.src+'">'+
                             '<input type="hidden" name="'+attrs.name+'" value="tmp:'+value.aid+'">'+
                             '<span icon="delete-bin-2-fill" delapi="'+attrs.api+'Del?aid='+value.aid+'" data-id="'+value.aid+'"></span>'+
                             '</ks-pic-thumb></ks-pic>';
                    });
                    picObj.before(h);
                    if(multipleMax >0 && picObj.prevAll('ks-pic').length == multipleMax){
                        picObj.hide();
                    }
                }else{
                    $.loop(picList,function(value){
                        h += '<ks-pic-thumb>'+
                             '<img src="'+value.src+'">'+
                             '<input type="hidden" name="'+attrs.name+'" value="'+value.aid+'">'+
                             '</ks-pic-thumb>';
                    });
                    const label = t.parent();
                    label.prev().remove();
                    label.before(h);
                }
                t.val('');
            }

            t.change(function(){
                //生成预览图
                const selectedFile = this.files[0];
                if (selectedFile) {
                    const reader = new FileReader();
                    reader.onload = function(event) {
                        const imageUrl = event.target.result;
                        if(!parentTag.find('span._preview').length){
                            parentTag.prepend('<span class="_preview"></span>');
                        }
                        parentTag.find('span._preview').html(`<img src="${imageUrl}">`);
                    };
                    reader.readAsDataURL(selectedFile);
                }
                if(attrs.api) {

                    //如果存在缩放属性时 则缩放后再上传
                    if (attrs.zoom || attrs.zoomwidth || attrs.zoomheight) {
                        parentTag.attr('uploading', true);
                        $.imgZoom(this, (attrs.zoomwidth || 1920), (attrs.zoomheight || 1080), function (blob) {
                            const done = function () {
                                parentTag.removeAttr('uploading');
                                parentTag.css('--progress', '0%');
                            };
                            $.upload('upload', blob, attrs.api, function (dt) {
                                done();
                                dt && $.isObject(dt) && dt.List && _inset(dt.List);
                            }, function(progress){
                                parentTag.css('--progress', progress+'%');
                            }, done);
                        });
                    } else {
                        parentTag.attr('uploading', true);
                        const done = function () {
                            parentTag.removeAttr('uploading');
                            parentTag.css('--progress', '0%');
                        };
                        $.upload('upload', t[0], attrs.api, function (dt) {
                            done();
                            t.val('');
                            dt && $.isObject(dt) && dt.List && _inset(dt.List);
                        }, function(progress){
                            parentTag.css('--progress', progress+'%');
                        }, done);
                    }
                }
            });

            t.DOMchange('val', function(val){
                !val && parentTag.find('span._preview').remove();
            });
        });

        //渲染单文件或多文件选择按钮，处理扩展名校验、上传和文件值
        $.render('input[type="ks-file"], input[type="ks-files"], input[ks-type="file"], input[ks-type="files"]', function(t, isMonitor){
            t = $(t);
            let attrs = t.attr();
            let isFiles = /files$/.test(attrs.type || attrs['ks-type'] || '');
            t.attr('type', 'file').css('display','none');
            isFiles && t.attr('multiple', true);
            let exts = '';
            let tit = attrs.text ? attrs.text : '选择文件';
            if(attrs.ext){
                exts = attrs.ext.replace(/\s+/g, ' ');
                exts = $.explode(' ', exts).map(function(v){
                    return '.'+v;
                });
                if(exts){
                    let attrExt = $.implode(', ', exts);
                    exts = '('+$.implode(' ', exts)+')';
                    t.attr('accept', attrExt);
                    tit += ' '+exts;
                }
            }
            let maxlen = attrs.maxlength ? parseInt(attrs.maxlength) : 40;
            if(!attrs.style){
                attrs.style = {};
            }
            //把上传返回的文件 ID 写入隐藏域并清空文件选择框
            function _inset(picList){

                let h = '';
                const label = t.parent();
                $.loop(picList,function(value){
                    h += '<input type="hidden" name="'+attrs.name+'" value="'+value.aid+'">';
                });
                label.find('._set_input').html(h);
                t[0].value = ''; //清空文件框的值
            }
            if(attrs.api){
                t.removeAttr('name');
            }
            attrs.style['--progress'] = '0';
            t.wrap($.tag('label',{class:'ks-file', size:attrs.size, style : attrs.style}));
            t.after('<span class="ks-input-title" icon="upload-cloud-2">'+tit+'</span><span class="_set_input"></span>');
            let parentTag = t.parents('.ks-file');
            t.change(function(){
                if (!this.files.length) {
                    t.val('');
                    return;
                }
                let name = this.files[0].name;
                if(name.length > maxlen){
                    name = '...'+name.substring(name.length - maxlen);
                }
                name += ' ('+$.byte2str(this.files[0].size)+')';
                if(this.files.length > 1){
                    name += ' 等'+this.files.length+'个';
                }
                t.next('.ks-input-title').text(name);

                if(attrs.api) {
                    parentTag.attr('uploading', true);
                    parentTag.attr('progress', '0');
                    const done = function () {
                        parentTag.removeAttr('uploading');
                        parentTag.removeAttr('progress');
                        parentTag.css('--progress', '0%');
                    };
                    $.upload('upload', t[0], attrs.api, function (dt) {
                        done();
                        dt && $.isObject(dt) && dt.List && _inset(dt.List);
                    }, function(progress){
                        parentTag.css('--progress', progress+'%');
                        parentTag.attr('progress', progress);
                    }, done);
                }
            });
            t.DOMchange('val', function(val){
                !val && t.next('span').text(tit);
            });
        });

        //上传文件删除按钮绑定事件
        $(document).on('click', 'ks-pic-thumb > span[delapi]', function(){
            const ths = $(this), delApi = ths.attr('delapi');
            $.Dialog('confirm','操作提示','确认要删除该文件吗？',function(){
                if(delApi){
                    $.API(delApi, '', function(res){
                        ths.parent().parent().nextAll('ks-pic').show();
                        res.success && ths.parent().parent().remove();
                    });
                }else{
                    ths.parent().parent().nextAll('ks-pic').show();
                    ths.parent().parent().remove();
                }
            })
        });

