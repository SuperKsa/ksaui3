        //把原生 select 初始化为模拟下拉选择，并同步值、禁用和选项变化
        $.render('select[type="ks-select"], input[ks-type="select"]', function (ele, isAttrUp, update) {
            let t = $(ele), at = t.attr();
            if (t[0].tagName != 'SELECT') {
                return;
            }
            if(!isAttrUp){
                t.removeClass('ks-select').attr({'type': '', 'ks-render-type':'select'});
                //是否存在默认值
                if(!$.isset(at.value) && at['data-value']){
                    at.value = at['data-value'];
                }
                //如果在标签属性data-value给定选中值 则处理到内部
                $.isset(at.value) && t.val(at.value);

            }

            //如果控件为展开类型 元素存在open属性
            if ($.isset(at.open)) {
                if(isAttrUp) {
                    t.next().disabled(t.disabled());
                }else{
                    const json = select_html_json(t[0]);
                    let selectList = $('<div class="ks-select-list">' + select_json_html(json, json.value, json.multiple) + '</div>');
                    selectList.children().listSelect(function (value) {
                        $(t).val(Object.keys(arguments[2])).trigger('change');
                    });
                    t.after(selectList).hide();
                    selectList.prepend(t);
                    t.next().disabled(t.disabled());
                    //绑定一个内部事件 让select表单值改变后通知父级
                    t.change('val', function () {

                        let val = $(this).val();
                        selectList.find('ks-list-item').selected(false);
                        val = !$.isArray(val) ? [val] : val;
                        $.loop(val, function (v) {
                            selectList.find('ks-list-item[value="' + v + '"]').selected(true);
                        });
                    });
                }

            } else {
                //获取select已选中文本
                function _selectText() {
                    let text = '';
                    t.find('option:selected').each(function (_, e) {
                        text += e.text ? '<span>' + e.text + '</span>' : '';
                    });
                    return text ? text : (t.attr('deftext') || '请选择');
                }

                if(isAttrUp){
                    t.parent().children('.ks-select-title').html(_selectText());
                    t.parent().disabled(t.disabled());
                    t.parent().hasClass('ks-select') && t.parent().attr('size', t.attr('size'));
                }else{
                    let tagAttr = {class:'ks-select', style : at.style, size : at.size};
                    if(t.disabled()){
                        tagAttr.disabled = true;
                    }
                    t.wrap($.tag('span',tagAttr));
                    t.after('<span class="ks-select-title">' + _selectText() + '</span>');
                    t.next().click(function () {
                        if (t.disabled()) {
                            return;
                        }
                        const optionJson = select_html_json(t[0]);
                        $(this).showSelect(optionJson, function (val, txt, valdt) {
                            t.val(Object.keys(valdt)).attr('value', val);
                            //t.next('.ks-select-title').html(_selectText());
                            //t.trigger('change'); //手动触发change事件
                        });
                    });
                    //绑定一个内部事件 让select表单值改变后通知父级
                    t.DOMchange('val', function () {
                        t.next('.ks-select-title').html(_selectText());
                        t.trigger('change'); //手动触发change事件
                    });
                    t.change(function () {
                        t.next('.ks-select-title').html(_selectText());
                    });
                }
            }


        },'attr.value attr.data-value attr.disabled, html');

        //美化单选框，并把原生选中状态同步到 DOM change 事件
        $.render('input[type="ks-radio"], input[ks-type="radio"]', function (ele) {
            const t = $(ele), at = t.attr();
            const txt = at.text ? '<em>' + at.text + '</em>' : '';
            t.attr({'type': 'radio'});
            t.wrap($.tag('label',{type : 'radio', class : 'ks-radio', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));
            t.after('<i>' + txt + '</i>');
            t.change(function () {
                $(this).trigger('KSADOMchange', ['attr.checked', this.checked]);
            });
        });

        //渲染范围滑块的进度、提示和刻度，并响应值及范围属性更新
        $.render('input[type="ks-range"], input[ks-type="range"], input[data-ksa-range-bound="1"]', function (ele) {
            if(ele.dataset.ksaRangeBound === '1'){
                ele.__ksaRangeSync && ele.__ksaRangeSync();
                ele.closest('.ks-range')?.classList.toggle('ks-range-disabled', ele.disabled);
                return;
            }
            ele.dataset.ksaRangeBound = '1';
            const t = $(ele);
            const at = t.attr();
            t.attr({'type': 'range'});
            t.wrap($.tag('label', {
                class : 'ks-range',
                icon : at.icon,
                style : at.style,
                color : at.color,
                size : at.size,
                orient : at.orient || (at.vertical !== undefined ? 'vertical' : null),
                title : null
            }));

            const wrap = ele.parentElement;
            const vertical = (at.orient || '').toLowerCase() === 'vertical' || at.vertical !== undefined;
            wrap.classList.toggle('ks-range-vertical', vertical);
            wrap.classList.toggle('ks-range-disabled', ele.disabled);
            if(at.color){
                wrap.setAttribute('color', at.color);
            }
            if(at.size){
                wrap.setAttribute('size', at.size);
            }

            const track = document.createElement('span');
            track.className = 'ks-range-track';
            const fill = document.createElement('span');
            fill.className = 'ks-range-fill';
            const thumb = document.createElement('span');
            thumb.className = 'ks-range-thumb';
            const bubble = document.createElement('span');
            bubble.className = 'ks-range-value';
            bubble.setAttribute('aria-hidden', 'true');
            track.appendChild(fill);
            track.appendChild(thumb);
            track.appendChild(bubble);
            wrap.appendChild(track);
            wrap.classList.add('ks-range-enhanced');

            // 原生 input 仅作为值载体与无障碍入口；title 由滑块值气泡统一展示，避免双重提示
            ele.setAttribute('aria-label', at.title || at.label || '范围选择');
            ele.removeAttribute('title');
            ele.tabIndex = 0;

            //读取范围输入框的最小值、最大值和有效步进
            const min = () => Number(ele.min === '' ? 0 : ele.min);
            const max = () => Number(ele.max === '' ? 100 : ele.max);
            const step = () => Number(ele.step === '' || ele.step === 'any' ? 1 : ele.step);
            //按自定义格式化函数、标题模板或步进精度生成气泡文字
            const formatValue = value => {
                if(window.KSAUI && typeof window.KSAUI.formatRangeValue === 'function'){
                    return window.KSAUI.formatRangeValue(value, ele);
                }
                if(typeof at.format === 'function'){
                    return at.format(value, ele);
                }
                if(at.format && typeof window[at.format] === 'function'){
                    return window[at.format](value, ele);
                }
                if(at['title-template']){
                    return at['title-template'].replace(/\{value\}/g, value);
                }
                const stepValue = step();
                const decimals = stepValue > 0 && stepValue < 1 ? Math.min(4, String(stepValue).split('.')[1]?.length || 0) : 0;
                return Number(value).toFixed(decimals);
            };

            let hideTimer = null;
            let dragging = false;

            //显示当前滑块的数值气泡并取消延迟隐藏
            const showBubble = () => {
                window.clearTimeout(hideTimer);
                wrap.classList.add('ks-range-value-visible');
            };
            //在失去焦点且结束拖动后延迟隐藏数值气泡
            const scheduleHide = delay => {
                window.clearTimeout(hideTimer);
                hideTimer = window.setTimeout(() => {
                    if(!dragging && document.activeElement !== ele){
                        wrap.classList.remove('ks-range-value-visible');
                    }
                }, delay == null ? 650 : delay);
            };

            //按当前值更新滑块百分比、填充、位置和气泡文本
            const render = () => {
                const low = min(), high = max();
                const value = Number(ele.value);
                const percent = high === low ? 0 : Math.max(0, Math.min(100, (value - low) / (high - low) * 100));
                wrap.style.setProperty('--ks-range-percent', percent + '%');
                wrap.setAttribute('data-value', value);
                bubble.textContent = formatValue(value);
                if(vertical){
                    fill.style.height = percent + '%';
                }else{
                    fill.style.width = percent + '%';
                }
            };

            //根据指针位置计算步进后的范围值并触发 input
            const setFromPointer = event => {
                if(ele.disabled){
                    return;
                }
                const rect = track.getBoundingClientRect();
                const low = min(), high = max();
                let ratio;
                if(vertical){
                    ratio = (rect.bottom - event.clientY) / rect.height;
                }else{
                    ratio = (event.clientX - rect.left) / rect.width;
                }
                ratio = Math.max(0, Math.min(1, ratio));
                let value = low + ratio * (high - low);
                const stepValue = step();
                if(stepValue > 0){
                    value = Math.round((value - low) / stepValue) * stepValue + low;
                    value = Number(value.toFixed(6));
                }
                value = Math.max(low, Math.min(high, value));
                if(String(value) !== ele.value){
                    ele.value = value;
                    ele.dispatchEvent(new Event('input', {bubbles : true}));
                    render();
                }
            };

            ele.addEventListener('pointerdown', event => {
                if(ele.disabled){
                    return;
                }
                dragging = true;
                showBubble();
                setFromPointer(event);
            });

            // 事件绑定在轨道上，点击 thumb 或轨道均可定位；指针捕获保证拖出控件后继续跟手
            track.addEventListener('pointerdown', event => {
                if(ele.disabled){
                    return;
                }
                event.preventDefault();
                ele.focus({preventScroll : true});
                dragging = true;
                showBubble();
                track.setPointerCapture && track.setPointerCapture(event.pointerId);
                setFromPointer(event);
            });
            track.addEventListener('pointermove', event => {
                if(dragging){
                    event.preventDefault();
                    setFromPointer(event);
                }
            });
            //结束指针拖动，释放捕获并触发 change 和延迟隐藏
            const endDrag = event => {
                if(!dragging){
                    return;
                }
                dragging = false;
                if(track.hasPointerCapture && track.hasPointerCapture(event.pointerId)){
                    track.releasePointerCapture(event.pointerId);
                }
                ele.dispatchEvent(new Event('change', {bubbles : true}));
                scheduleHide(500);
            };
            track.addEventListener('pointerup', endDrag);
            track.addEventListener('pointercancel', endDrag);

            // 覆盖原生 input 的键盘操作，确保 step/min/max 与气泡一致
            ele.addEventListener('keydown', event => {
                if(ele.disabled){
                    return;
                }
                const low = min(), high = max(), stepValue = step();
                let value = Number(ele.value);
                let handled = true;
                if(event.key === 'ArrowRight' || event.key === 'ArrowUp') value += stepValue;
                else if(event.key === 'ArrowLeft' || event.key === 'ArrowDown') value -= stepValue;
                else if(event.key === 'PageUp') value += stepValue * 10;
                else if(event.key === 'PageDown') value -= stepValue * 10;
                else if(event.key === 'Home') value = low;
                else if(event.key === 'End') value = high;
                else handled = false;
                if(handled){
                    event.preventDefault();
                    ele.value = Math.max(low, Math.min(high, Number(value.toFixed(6))));
                    ele.dispatchEvent(new Event('input', {bubbles : true}));
                    ele.dispatchEvent(new Event('change', {bubbles : true}));
                    showBubble();
                    scheduleHide(900);
                    render();
                }
            });

            ele.addEventListener('input', render);
            ele.addEventListener('change', render);
            t.DOMchange('val', render);
            ele.addEventListener('focus', showBubble);
            ele.addEventListener('blur', () => scheduleHide(120));
            wrap.addEventListener('mouseenter', showBubble);
            wrap.addEventListener('mouseleave', () => !dragging && scheduleHide(120));

            // 供外部 attr.value / disabled 更新时同步自定义视图
            ele.__ksaRangeSync = render;
            requestAnimationFrame(render);
            render();
        }, 'attr.value attr.min attr.max attr.step attr.disabled');

        //美化复选框，并同步选中状态与 change 事件
        $.render('input[type="ks-checkbox"], input[ks-type="checkbox"]', function (ele) {
            const t = $(ele), at = t.attr();
            const txt = at.text ? '<em>' + at.text + '</em>' : '';
            t.attr({'type': 'checkbox'});
            t.wrap($.tag('label',{type : 'checkbox', class : 'ks-checkbox', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));
            t.after('<i>' + txt + '</i>');
            //最大选择数量支持
            const area = t.parent().parent();
            if (area.length && area.attr('max')) {
                const max = parseInt(area.attr('max')) || 0;
                //最大选择数量限制
                if (max > 0) {
                    t.change(function () {
                        //域下相同类型的元素
                        const uN = 'input[type="checkbox"][name="' + t.attr('name') + '"]';
                        if (area.find(uN + ':checked').length == max && t.checked()) {
                            area.find(uN + ':not(:checked)').disabled(true);
                        } else {
                            area.find(uN + ':not(:checked)').disabled(false);
                        }
                    });
                }
            }
            //监听选中状态 并触发change事件
            t.DOMchange('attr.checked',function () {
                $(this).trigger('change');
            });
        });

        //渲染全选复选框，并联动同组复选框的选中状态
        $.render('input[type="ks-checkbox-all"], input[ks-type="checkbox-all"]', function (ele) {
            const t = $(ele), at = t.attr();
            const txt = at.text ? '<em>' + at.text + '</em>' : '';
            t.attr({'type': 'checkbox', 'ischeckall': 1});
            t.wrap($.tag('label',{type : 'checkbox', class : 'ks-checkbox', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));
            t.after('<i>' + txt + '</i>');


            const name = t.attr('name');
            const selector = $(t.attr('selector') || t.parents('form')[0] || t.parent().parent());
            const tParent = t.parent();
            let inputs = 'input[type="checkbox"]:not([ischeckall]):not([disabled])';
            if(name){
                inputs = 'input[type="checkbox"][name="' + name + '"]:not([ischeckall]):not([disabled])';
            }
            const indeterName = 'indeter';
            //全选事件绑定
            t.change(function () {
                //域下相同类型的元素
                selector.find(inputs).checked(this.checked);
            }).DOMchange('attr.checked',function () {
                selector.find(inputs).checked(this.checked);
            });
            t.on('changeALL', function(){
                let st = false;
                const selectedNum = selector.find(inputs + ':checked').length;
                if (selectedNum >= selector.find(inputs).length) {
                    st = true;
                    tParent.removeAttr(indeterName);
                } else if (selectedNum > 0) {
                    st = false;
                    tParent.attr(indeterName, true);
                } else if (!selectedNum) {
                    st = false;
                    tParent.removeAttr(indeterName);
                }
                t[0].checked = st;
            });

            //域下 所有的input绑定关联事件
            selector.on('change', inputs, function () {
                t.trigger('changeALL');
            })

        });

        //把复选框渲染为开关，并维护隐藏域中的 0/1 值
        $.render('input[type="ks-switch"], input[ks-type="switch"]', function (ele) {
            const t = $(ele), at = t.attr();
            const val = t.checked() ? 1 : 0;
            let txt = at.text || '';
            const name = at.name ? ' name="' + at.name + '"' : '';

            if (txt) {
                txt = txt.split('|');
                txt = $.isset(txt[1]) ? '<em>' + txt[1] + '</em><em>' + txt[0] + '</em>' : '<em>' + txt[0] + '</em>';
            }
            t.attr('type', 'checkbox').removeAttr('name');

            t.wrap($.tag('label',{type : 'switch', class : 'ks-switch', 'icon': at.icon, 'style':at.style, color:at.color, size:at.size}));

            t.after('<i>' + txt + '</i><input type="hidden" ' + name + ' value="' + val + '">');

            //事件绑定
            t.change(function () {
                const cked = this.checked;
                $(this).trigger('KSADOMchange', ['attr.checked', cked]).nextAll('input[type=hidden]').val(cked ? 1 : 0)
            });
        });

        //数字输入框：处理步进按钮、最小/最大值和小数位
        $.render('input[type="ks-number"], input[ks-type="number"], input[data-ksa-number-bound="1"]', function (ele, isMonitor) {
            ele = $(ele);
            if (ele[0].dataset.ksaNumberBound === '1') {
                ele[0].__ksaNumberSync && ele[0].__ksaNumberSync();
                return;
            }
            ele[0].dataset.ksaNumberBound = '1';
            const at = ele.attr();
            ele.attr('type', 'number').addClass('ks-input');
            ele.wrap($.tag('span',{type : 'number', class : 'ks-input ks-input-arrow', size:at.size, 'icon': at.icon, 'style':at.style}));

            ele.after('<span data-digit="down" icon="subtract"></span><span data-digit="up" icon="add"></span>');

            const attrs = ele.attr();
            ele.val() == '' && !attrs.placeholder && ele.val(attrs.min || 0);
            const ef = ele.parent();
            !ef.hasClass('ks-input-arrow') && ef.addClass('ks-input-arrow');
            //计算 并写input x[0=+ 1=-]；min/max/step 在属性更新后即时读取
            function r(x) {
                const currentAttrs = ele.attr();
                const min = $.floatval(currentAttrs.min) || 0;
                const max = parseFloat(currentAttrs.max);
                const hasMax = !isNaN(max);
                const step = $.floatval(currentAttrs.step) || 0;
                const n = step && step.toString().indexOf('.') != -1 ? step.toString().split('.')[1].length : 0;
                let v =  ele.val();
                //仅保留 08 这类整数的前导零；0.2 等小数不能再补成 00.3
                const isZ = /^0\d+$/.test(v);
                v = $.floatval(v) || 0;
                if (x == 'up') {
                    if (step) {
                        v = v + step;
                    } else {
                        v++;
                    }
                } else {
                    if (step) {
                        v = v - step;
                    } else {
                        v--;
                    }
                }
                v = n > 0 ? v.toFixed(n) : v; //去踏马的精度问题 再骂一次加深印象
                v = v < min ? min : v; //最小值限制
                v = hasMax && v > max ? max : v; //最大值限制（包括 max=0）
                v = v <=9 && isZ ? '0'+v : v;
                ele.val(v).trigger('input').trigger('change');
            }

            ef.find('*[data-digit]').each(function () {
                const btn = this, $btn = $(btn);
                let delayTimer, repeatTimer;
                const stop = function () {
                    clearTimeout(delayTimer);
                    clearInterval(repeatTimer);
                    $(document).off('mouseup.ksNumberHold touchend.ksNumberHold touchcancel.ksNumberHold', stop);
                };
                $btn.on($.isMobile ? 'touchstart' : 'mousedown', function (e) {
                    const i = $btn.data('digit');
                    stop();
                    r(i);
                    delayTimer = setTimeout(function () {
                        repeatTimer = setInterval(function () { r(i); }, 60);
                    }, 250);
                    $(document).on($.isMobile ? 'touchend.ksNumberHold touchcancel.ksNumberHold' : 'mouseup.ksNumberHold', stop);
                    e.preventDefault();
                });
            });
            ele[0].__ksaNumberSync = function () {
                ef[0].classList.toggle('ks-number-disabled', !!ele[0].disabled);
            };
            ele[0].__ksaNumberSync();
        }, 'attr.value attr.min attr.max attr.step attr.disabled');

