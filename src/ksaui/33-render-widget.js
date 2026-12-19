        //星星评分显示
        $.render('ks-star', function(ele){
            ele = $(ele);
            let attr = ele.attr(), value = parseInt(attr.value || 0);
            let h = '';
            $.loop(parseInt(attr.max || 5), function(i){
                h += '<i icon="star-fill" '+(value == i ? 'active' : '')+'></i>';
            });
            ele.html(h);

        }, 'attr.value');

        //轮播图
        $.render('.ks-slide', function (ele) {
            ele = $(ele);
            ele.slide(ele.attr());
        });

        //表格固定头部
        $.render('table.ks-table[fixed-height]', function (ele) {
            ele = $(ele);
            const fixedHeight = parseInt(ele.attr('fixed-height')) || 0;
            const thead = ele.children('thead');
            let allWidth = ele.width(true); //总宽度值
            const dom = $('<div class="ks-table-fixed-header ks-flex" vertical style="height: 100%;"><div class="ks-table-header"></div><div class="ks-table-body" style="overflow-y: scroll; flex: 1; height: 100%;"></div></div>');

            const rowCols = ele.find('tr').eq(0).children();
            const rowColsNum = rowCols.length - 1; //首行最后一个单元格索引；生成 col 和写入宽度均按原逻辑跳过它

            let colgroup = '<colgroup>';
            rowCols.each(function (index, el) {
                if (index === rowColsNum) {
                    return;
                }
                colgroup += '<col>';
            });
            colgroup += '</colgroup>';
            ele.after(dom);
            dom.find('.ks-table-header').html('<table class="'+ele.attr('class')+'">' + colgroup + '</table>').find('table').append(thead);
            dom.find('.ks-table-body').append(ele[0]).find('table').prepend(colgroup);

            const scrollWidth = dom.find('.ks-table-body').width(true) - dom.find('.ks-table-body > table').width(true); //滚动条宽度
            const scrollTd = document.createElement('td');
            scrollTd.style.width = scrollWidth + 'px';
            scrollTd.className = 'ks-td-scroll';
            dom.find('.ks-table-header > table > thead > tr').append(scrollTd);
            if(fixedHeight > 0){
                dom.find('.ks-table-body').css('max-height', fixedHeight);
            }
            {
                //按首行单元格宽度同步表格各列百分比宽度；先集中读取布局，再统一写 col，避免读写交替触发强制同步布局
                function _runFunc(){
                    const colObj = dom.find('colgroup > col');
                    allWidth = ele.width(true); //总宽度值，保持原百分比公式的分母
                    const measured = []; //{index,width} 保存首行单元格原始列序号与宽度，读取阶段不写任何列样式
                    ele.find('tr').eq(0).children().each(function (index, el) {
                        //先读取全部首行单元格（包括稍后跳过的末列），保证后续写入前完成布局读取
                        measured.push({ index : index, width : $(el).width(true) });
                    });
                    for (let i = 0; i < measured.length; i++) {
                        const item = measured[i];
                        if (item.index === rowColsNum) {
                            continue; //保持原跳过规则：最后一个单元格不参与 col 百分比写入
                        }
                        const w = item.width / allWidth * 100;
                        //dom 中表头在前，前半组 col 属于表头；按表体首行宽度同步表头，表体 colgroup 保持原样
                        colObj.eq(item.index).css('width', `${w}%`);
                    }
                    const headerTable = dom.find('.ks-table-header > table')[0];
                    if (headerTable) {
                        headerTable.style.width = ele[0].getBoundingClientRect().width + 'px';
                        headerTable.style.minWidth = ele[0].style.minWidth || '';
                    }
                }
                let resizeQueued = false; //是否已有一帧/一个延时任务等待执行，用于合并同一帧内的多次 resize
                //将窗口尺寸变化合并到下一帧；不支持 rAF 时用 setTimeout 按约一帧的间隔降级
                function _scheduleResize(){
                    if (resizeQueued) return;
                    resizeQueued = true;
                    const run = function () {
                        resizeQueued = false;
                        if (!$.isIndom(ele[0])) {
                            //表格已移除时不再读取布局，并解绑本实例的 resize 处理，避免遗留监听
                            $(window).off('resize', _scheduleResize);
                            return;
                        }
                        _runFunc();
                    };
                    if (window.requestAnimationFrame) {
                        window.requestAnimationFrame(run);
                    } else {
                        window.setTimeout(run, 16); //兼容不支持 requestAnimationFrame 的环境，16ms 约为一帧
                    }
                }
                _runFunc();
                $(window).resize(_scheduleResize);
            }
            const headerBox = dom.find('.ks-table-header')[0];
            const headerTable = headerBox.querySelector('table');
            const bodyBox = dom.find('.ks-table-body')[0];
            //表头表格保持与表体相同的内容宽度；隐藏容器不显示横向滚动条，只跟随表体滚动
            function syncHeaderWidth() {
                headerTable.style.width = ele[0].getBoundingClientRect().width + 'px';
                headerTable.style.minWidth = ele[0].style.minWidth || '';
                headerBox.scrollLeft = bodyBox.scrollLeft;
            }
            syncHeaderWidth();
            bodyBox.addEventListener('scroll', function () {
                headerBox.scrollLeft = bodyBox.scrollLeft;
            });
        });



        //自定义组件 提交按钮
        $.render('ks-btn[submit]', function (dom) {
            dom = $(dom);
            const submits = dom.attr('submit');
            const form = submits ? $(submits) : dom.parents('form');
            if (form.length) {
                dom.click(function () {
                    !dom.disabled() && form.submit();
                });
                //如果监听到确认键 直接提交
                form.keyup(function(e){
                    if(e.keyCode == 13){
                        form.submit();
                    }
                });
            }
        });

        //自定义组件 重置按钮
        $.render('ks-btn[reset]', function (dom) {
            dom = $(dom);
            if (dom[0].__ksaResetBound) return;
            dom[0].__ksaResetBound = true;
            const resets = dom.attr('reset');
            dom.removeAttr('reset');
            let form = resets ? $(resets) : dom.parents('form');
            if (!form.length) {
                form = dom.parents('ks-form');
            }
            if (form.length) {
                dom.click(function () {
                    form.find('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea').val('');
                    form.find('input[type="checkbox"], input[type="radio"]').each(function (_, ele) {
                        const input = $(ele);
                        const needNativeChange = ele.type === 'radio' || input.parent().hasClass('ks-switch');
                        input.checked(false);
                        //普通 checkbox 的 DOMchange 已转发 change；radio/switch 需补一次原生 change
                        needNativeChange && ele.dispatchEvent(new Event('change', {bubbles: true}));
                    });
                    form.find('select').each(function(_, ele){
                        ele.selectedIndex = 0; // 将选择设置回初始状态
                        let el = $(ele);
                        el.val(el.children('option').eq(0).attr('value'));
                        el.trigger('change');
                    });
                    form.find('input[type="range"]').each(function (_, ele) {
                        ele.__ksaRangeSync && ele.__ksaRangeSync();
                    });
                    form.find('.ks-input-color > input').trigger('change');
                });
            }
        });

