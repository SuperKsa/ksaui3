    /**
     * 为颜色输入框绑定颜色选择面板
     * @param {HTMLElement|k} domEle 颜色触发输入框
     * @param {function} changeFunc 颜色变化后的回调
     */
    let activeColorPicker = null; //当前打开的颜色面板实例；用于关闭旧面板、处理外部点击和 ESC
    $.colorPicker = function(domEle, changeFunc) {
        const STORAGE_KEY = 'ksaui-color-history'; //localStorage 中保存最近颜色的键名
        const HISTORY_LIMIT = 8; //历史颜色最多展示和保存的数量，避免长期使用后无限增长
        //把数值限制在指定区间内；RGB、透明度及面板坐标共用该边界约束
        const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
        //把透明度规范到 0 至 1，并最多保留两位小数
        const roundAlpha = value => Math.round(clamp(value, 0, 1) * 100) / 100;

        //解析 RGBA 对象、HEX 或 rgba() 字符串，失败时返回 null
        const parseColor = function (value) {
            if (value && typeof value === 'object') {
                return {
                    r : clamp(Number(value.r) || 0, 0, 255),
                    g : clamp(Number(value.g) || 0, 0, 255),
                    b : clamp(Number(value.b) || 0, 0, 255),
                    a : value.a == null ? 1 : roundAlpha(Number(value.a))
                };
            }
            let str = String(value == null ? '' : value).trim().toLowerCase();
            if (!str) {
                return null;
            }
            if (/^#?[0-9a-f]{3}$/.test(str) || /^#?[0-9a-f]{6}$/.test(str) || /^#?[0-9a-f]{8}$/.test(str)) {
                try {
                    return $.hex2rgba(str);
                } catch (e) {
                    return null;
                }
            }
            const match = str.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?\s*\)$/);
            if (!match) {
                return null;
            }
            let alpha = match[4] == null ? 1 : match[4];
            if (typeof alpha === 'string' && alpha.indexOf('%') !== -1) {
                alpha = parseFloat(alpha) / 100;
            }
            const channels = [parseFloat(match[1]), parseFloat(match[2]), parseFloat(match[3]), parseFloat(alpha)];
            if(channels.some(number => !Number.isFinite(number))){
                return null;
            }
            return {
                r : clamp(channels[0], 0, 255),
                g : clamp(channels[1], 0, 255),
                b : clamp(channels[2], 0, 255),
                a : roundAlpha(channels[3])
            };
        };

        //按透明度把 RGBA 统一格式化为 HEX 或 rgba() 字符串
        const formatColor = rgba => {
            const hex = $.rgba2hex({
                r : Math.round(rgba.r),
                g : Math.round(rgba.g),
                b : Math.round(rgba.b),
                a : rgba.a
            });
            return rgba.a >= 1 ? '#' + hex.slice(0, 6).toUpperCase() : $.rgba2str({
                r : Math.round(rgba.r),
                g : Math.round(rgba.g),
                b : Math.round(rgba.b),
                a : roundAlpha(rgba.a)
            });
        };

        //读取并校验本地颜色历史，异常时返回空列表
        const readHistory = () => {
            try {
                const list = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
                return Array.isArray(list) ? list.filter(color => parseColor(color)).slice(0, HISTORY_LIMIT) : [];
            } catch (e) {
                return [];
            }
        };

        let memoryHistory = readHistory();
        //把有效颜色去重后写入历史，并限制历史数量
        const saveHistory = color => {
            const rgba = parseColor(color);
            if (!rgba) {
                return;
            }
            const canonical = formatColor(rgba);
            memoryHistory = [canonical].concat(memoryHistory.filter(item => {
                const oldColor = parseColor(item);
                return !oldColor || formatColor(oldColor).toLowerCase() !== canonical.toLowerCase();
            })).slice(0, HISTORY_LIMIT);
            try {
                window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryHistory));
            } catch (e) {
                // 隐私模式或存储已满时仅使用当前页面内历史
            }
        };

        const Picker = {
            //初始化颜色选择器状态和触发按钮事件
            init(){
                this.ele = $(domEle);
                this.changeFunc = changeFunc || function(){};
                this.layer = null;
                this.ele.click(() => this.toggle());
            },

            //切换颜色面板的打开与关闭状态
            toggle(){
                const trigger = this.ele[0];
                if (trigger.__KSA_bind_layer_id) {
                    $.layerHide(trigger.__KSA_bind_layer_id);
                    delete trigger.__KSA_bind_layer_id;
                    return;
                }
                this.open();
            },

            //创建颜色选择弹层并初始化本次颜色状态
            open(){
                // 每次打开重新读取，保证多个颜色输入框共享同一份历史
                memoryHistory = readHistory();
                const current = parseColor(this.ele.attr('value')) || {r:0,g:0,b:0,a:1};
                this.rgba = current;
                this.hsb = $.rgba2hsb(current);

                if(activeColorPicker && activeColorPicker !== this){
                    activeColorPicker.close();
                }
                activeColorPicker = this;
                const div = document.createElement('div');
                div.className = 'ks-color-picker-host';
                div.innerHTML = this.render();

                this.layer = $.layer({
                    class : 'ks-layer-color',
                    pos : this.ele[0],
                    closeBtn : 0,
                    content : div,
                    position : () => this.positionPanel(),
                    show : () => {
                        this.bindPanel(div);
                        this.syncAll();
                        this.positionPanel();
                    },
                    close : () => {
                        saveHistory(formatColor(this.rgba));
                        const trigger = this.ele[0];
                        if (trigger.__KSA_bind_layer_id) {
                            delete trigger.__KSA_bind_layer_id;
                        }
                        this.layer = null;
                        this.removeOutsideEvents();
                        if(activeColorPicker === this){
                            activeColorPicker = null;
                        }
                    }
                });
                this.ele[0].__KSA_bind_layer_id = this.layer.id;
            },

            //关闭当前颜色选择弹层
            close(){
                if (this.layer) {
                    this.layer.close();
                }
            },

            //根据触发按钮和视口边界计算颜色面板位置
            positionPanel(){
                const layerDom = this.layer && this.layer.dom;
                if (!layerDom) {
                    return;
                }
                const rect = layerDom.getBoundingClientRect();
                const triggerRect = this.ele[0].getBoundingClientRect();
                const margin = 10;
                const width = layerDom.offsetWidth;
                const height = layerDom.offsetHeight;
                let left = clamp(triggerRect.left, margin, Math.max(margin, window.innerWidth - width - margin));
                let top = triggerRect.bottom + 7;
                if (top + height > window.innerHeight - margin) {
                    const above = triggerRect.top - height - 7;
                    if (above >= margin) {
                        top = above;
                    }
                }
                top = clamp(top, margin, Math.max(margin, window.innerHeight - height - margin));
                layerDom.style.position = 'fixed';
                layerDom.style.left = Math.round(left) + 'px';
                layerDom.style.top = Math.round(top) + 'px';
                layerDom.style.right = 'auto';
                layerDom.style.bottom = 'auto';
                layerDom.style.marginLeft = '0';
                layerDom.style.marginTop = '0';
            },

            //生成颜色面板的 HTML 结构
            render(){
                const history = memoryHistory.map(color => {
                    const rgba = parseColor(color);
                    return '<button type="button" class="ks-color-history-item" data-color="' + color.replace(/"/g, '&quot;') + '" title="' + color + '" style="--history-color:' + formatColor(rgba) + '" aria-label="使用颜色 ' + color + '"></button>';
                }).join('');
                const canEyeDropper = 'EyeDropper' in window;
                return `
                    <div class="ks-layer-color-content">
                        <div class="ks-layer-color-pancel">
                            <div class="_pancel">
                                <div class="_saturation-white">
                                    <div class="_saturation-black"></div>
                                    <div class="_pickerBtn"><div></div></div>
                                </div>
                            </div>
                        </div>
                        <div class="ks-layer-color-tools">
                            <div class="ks-color-overview">
                                <div class="_showcolor">
                                    <div class="ks-color-preview-checker"><div class="_preview_color"></div></div>
                                </div>
                                <div class="ks-color-bars">
                                    <div class="_select_color">
                                        <div class="_color_selector">
                                            <div class="_color-picker _picker"><div></div></div>
                                        </div>
                                    </div>
                                    <div class="_alpha_tools">
                                        <div class="_alpha_selector">
                                            <div class="_alpha_picker _picker"><div></div></div>
                                        </div>
                                    </div>
                                </div>
                                <button type="button" class="ks-color-eyedropper" title="屏幕取色" aria-label="屏幕取色" ${canEyeDropper ? '' : 'disabled'}>
                                    <span class="ks-color-eyedropper-icon"></span>取色
                                </button>
                            </div>
                            <div class="ks-color-fields">
                                <label class="_color-input ks-color-hex-field">
                                    <input data-color-input="hex" value="${formatColor(this.rgba).slice(0, 7)}" spellcheck="false" autocomplete="off" maxlength="7" aria-label="十六进制颜色">
                                    <span>HEX</span>
                                </label>
                                ${['r','g','b','a'].map(key => `
                                    <label class="_color-input">
                                        <input data-color-input="${key}" value="${key === 'a' ? roundAlpha(this.rgba.a) : Math.round(this.rgba[key])}" spellcheck="false" autocomplete="off" inputmode="decimal" aria-label="${key.toUpperCase()} 通道">
                                        <span>${key.toUpperCase()}</span>
                                    </label>
                                `).join('')}
                            </div>
                            <div class="ks-color-history">
                                <span class="ks-color-history-title">最近</span>
                                <div class="ks-color-history-list">${history || '<span class="ks-color-history-empty">暂无历史颜色</span>'}</div>
                            </div>
                        </div>
                    </div>`;
            },

            //绑定色板、色相、透明度、输入框及外部点击事件
            bindPanel(div){
                this.panel = div;
                this.pancel = div.querySelector('._pancel');
                this.satPicker = div.querySelector('._pickerBtn');
                this.hueBar = div.querySelector('._color_selector');
                this.huePicker = div.querySelector('._color-picker');
                this.alphaBar = div.querySelector('._alpha_selector');
                this.alphaPicker = div.querySelector('._alpha_picker');
                this.preview = div.querySelector('._preview_color');

                this.bindDrag(this.pancel, event => {
                    const rect = this.pancel.getBoundingClientRect();
                    this.hsb.s = clamp((event.clientX - rect.left) / rect.width * 100, 0, 100);
                    this.hsb.b = clamp((rect.bottom - event.clientY) / rect.height * 100, 0, 100);
                    this.updateFromHsb(true);
                });
                this.bindDrag(this.hueBar, event => {
                    const rect = this.hueBar.getBoundingClientRect();
                    this.hsb.h = clamp((event.clientX - rect.left) / rect.width * 360, 0, 360);
                    this.updateFromHsb(true);
                });
                this.bindDrag(this.alphaBar, event => {
                    const rect = this.alphaBar.getBoundingClientRect();
                    this.rgba.a = roundAlpha((event.clientX - rect.left) / rect.width);
                    this.hsb.a = this.rgba.a;
                    this.updateFromHsb(true);
                });

                div.querySelectorAll('[data-color-input]').forEach(input => {
                    input.addEventListener('input', () => this.onInput(input));
                    input.addEventListener('change', () => {
                        this.syncAll();
                        saveHistory(formatColor(this.rgba));
                        this.renderHistory();
                    });
                    input.addEventListener('blur', () => {
                        input.classList.remove('ks-color-input-invalid');
                        this.syncAll();
                    });
                    input.addEventListener('keydown', event => {
                        if (event.key === 'Enter') {
                            input.blur();
                        }
                        if (event.key === 'Escape') {
                            event.preventDefault();
                            this.close();
                        }
                    });
                });

                div.querySelector('.ks-color-history-list').addEventListener('click', event => {
                    const item = event.target.closest('.ks-color-history-item');
                    if (!item) {
                        return;
                    }
                    const rgba = parseColor(item.getAttribute('data-color'));
                    if (rgba) {
                        this.setRgba(rgba);
                    }
                });

                const dropper = div.querySelector('.ks-color-eyedropper');
                dropper.addEventListener('click', async () => {
                    if (!('EyeDropper' in window)) {
                        return;
                    }
                    try {
                        const result = await new window.EyeDropper().open();
                        const rgba = parseColor(result.sRGBHex);
                        if (rgba) {
                            this.setRgba(rgba);
                        }
                    } catch (e) {
                        // 用户按 Esc 或取消取色时保留当前颜色
                    }
                });

                this.onOutsideDown = event => {
                    if (!event.target.closest('.ks-layer-color') && !event.target.closest('.ks-input-color')) {
                        this.close();
                    }
                };
                document.addEventListener('mousedown', this.onOutsideDown);
                window.addEventListener('resize', this.onResize = () => this.positionPanel());
            },

            //移除颜色面板的外部点击和窗口缩放监听
            removeOutsideEvents(){
                if (this.onOutsideDown) {
                    document.removeEventListener('mousedown', this.onOutsideDown);
                    this.onOutsideDown = null;
                }
                if (this.onResize) {
                    window.removeEventListener('resize', this.onResize);
                    this.onResize = null;
                }
            },

            //为色板、色相和透明度区域绑定指针拖动取色
            bindDrag(element, onMove){
                element.addEventListener('pointerdown', event => {
                    if(event.pointerType === 'mouse' && event.button !== 0){
                        return;
                    }
                    event.preventDefault();
                    element.setPointerCapture && element.setPointerCapture(event.pointerId);
                    onMove(event);
                    const move = moveEvent => {
                        moveEvent.preventDefault();
                        onMove(moveEvent);
                    };
                    const up = () => {
                        element.removeEventListener('pointermove', move);
                        element.removeEventListener('pointerup', up);
                        element.removeEventListener('pointercancel', up);
                        saveHistory(formatColor(this.rgba));
                        this.renderHistory();
                    };
                    element.addEventListener('pointermove', move);
                    element.addEventListener('pointerup', up);
                    element.addEventListener('pointercancel', up);
                });
            },

            //处理 RGBA/HEX 数值输入并同步颜色状态
            onInput(input){
                const key = input.getAttribute('data-color-input');
                const value = input.value.trim();
                input.classList.remove('ks-color-input-invalid');

                if (key === 'hex') {
                    if (!/^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) {
                        input.classList.toggle('ks-color-input-invalid', value.length >= 6);
                        return;
                    }
                    const rgba = parseColor(value);
                    if (rgba) {
                        this.setRgba(rgba);
                    }
                    return;
                }

                if (value === '' || value === '.' || value === '0.') {
                    return;
                }
                const number = Number(value);
                if (!Number.isFinite(number)) {
                    input.classList.add('ks-color-input-invalid');
                    return;
                }
                const max = key === 'a' ? 1 : 255;
                if (number < 0 || number > max) {
                    input.classList.add('ks-color-input-invalid');
                    return;
                }
                const rgba = Object.assign({}, this.rgba);
                rgba[key] = key === 'a' ? roundAlpha(number) : Math.round(number);
                this.setRgba(rgba);
            },

            //设置 RGBA 颜色并同步面板与外部值
            setRgba(rgba){
                this.rgba = parseColor(rgba);
                this.hsb = $.rgba2hsb(this.rgba);
                this.syncAll();
                this.emitChange();
            },

            //根据当前 HSB 状态更新 RGBA，并按需触发变更
            updateFromHsb(emit){
                const rgba = $.hsb2rgba(this.hsb);
                this.rgba = {
                    r : rgba.r,
                    g : rgba.g,
                    b : rgba.b,
                    a : this.rgba.a
                };
                if (emit) {
                    this.emitChange();
                }
                this.syncAll();
            },

            //把当前格式化颜色通知外部 changeFunc
            emitChange(){
                const value = formatColor(this.rgba);
                this.changeFunc(value);
            },

            //同步色板、滑杆、输入框和触发按钮的颜色显示
            syncAll(){
                if (!this.panel) {
                    return;
                }
                const pure = $.hsb2rgba({h:this.hsb.h,s:100,b:100,a:1});
                this.pancel.style.background = 'rgb(' + pure.r + ',' + pure.g + ',' + pure.b + ')';
                this.satPicker.style.left = clamp(this.hsb.s, 0, 100) * this.pancel.offsetWidth / 100 + 'px';
                this.satPicker.style.top = clamp(100 - this.hsb.b, 0, 100) * this.pancel.offsetHeight / 100 + 'px';
                this.huePicker.style.left = clamp(this.hsb.h, 0, 360) / 360 * this.hueBar.offsetWidth + 'px';
                this.alphaPicker.style.left = clamp(this.rgba.a, 0, 1) * this.alphaBar.offsetWidth + 'px';
                const value = formatColor(this.rgba);
                this.preview.style.background = value;
                this.alphaBar.style.setProperty('--ks-alpha-color', 'rgb(' + Math.round(this.rgba.r) + ',' + Math.round(this.rgba.g) + ',' + Math.round(this.rgba.b) + ')');

                const hexInput = this.panel.querySelector('[data-color-input="hex"]');
                if (document.activeElement !== hexInput) {
                    hexInput.value = value.slice(0, 7).replace('#', '');
                }
                ['r','g','b','a'].forEach(key => {
                    const input = this.panel.querySelector('[data-color-input="' + key + '"]');
                    if (document.activeElement !== input) {
                        input.value = key === 'a' ? roundAlpha(this.rgba.a) : Math.round(this.rgba[key]);
                        input.classList.remove('ks-color-input-invalid');
                    }
                });
                this.ele.attr('value', value);
                this.ele[0].style.setProperty('--ks-color-value', value);
            },

            //渲染最近使用的颜色历史列表
            renderHistory(){
                const list = this.panel && this.panel.querySelector('.ks-color-history-list');
                if (!list) {
                    return;
                }
                if (!memoryHistory.length) {
                    list.innerHTML = '<span class="ks-color-history-empty">暂无历史颜色</span>';
                    return;
                }
                list.innerHTML = memoryHistory.map(color => {
                    const rgba = parseColor(color);
                    return '<button type="button" class="ks-color-history-item" data-color="' + color.replace(/"/g, '&quot;') + '" title="' + color + '" style="--history-color:' + formatColor(rgba) + '" aria-label="使用颜色 ' + color + '"></button>';
                }).join('');
            }
        };
        Picker.init();
    }

