// ====================== TPL模板语法 ====================== //
    /**
     * 调用 Vue.set 为响应式对象新增或更新属性，参数与 Vue.set 一致
     */
    $.tplSet = function () {
        Vue.set.apply(Vue, arguments);
    }
    /**
     * 调用 Vue.delete 删除响应式对象属性，参数与 Vue.delete 一致
     */
    $.tplDelete = function () {
        Vue.delete.apply(Vue, arguments);
    }

    /**
     * 初始化 KSA 模板，转换 if/loop 等模板语法并交给 Vue 渲染
     * @param {Object} Config Vue 配置，另支持 el、tpl、init 等 KSA 约定字段
     * @returns {Object} Vue 实例
     */
    $.tpl = function (Config) {
        if (!$.__VUEignoredElements) {
            $.__VUEignoredElements = true;
            Vue.config.ignoredElements = [
                'ks-collapse', 'ks-collapse-title', 'ks-card', 'ks-card-title',
                'ks-input-group', 'ks-btn', 'ks-tag', 'ks-form', 'ks-form-item',
                'ks-row', 'ks-col', 'ks-empty', 'ks-page', 'ks-drop', 'ks-tab',
                'ks-tab-item', 'ks-alert', 'ks-progress', 'ks-price', 'ks-star',
                'ks-announcement'
            ];
            // 注册一个全局自定义指令 `v-ks-select`
            Vue.directive('ks-select', {
                // 当被绑定的元素插入到 DOM 中时……
                inserted(el, binding, vnode) {
                    // $(el).trigger('input').trigger('change').trigger('KSADOMchange', ['attr.val', binding.value, '']);
                },
                componentUpdated(el, binding, vnode) {
                    if (binding.value != binding.oldValue) {
                        $(el).trigger('input').trigger('change').trigger('KSADOMchange', ['attr.val', binding.value, binding.oldValue]);
                    }
                }
            });
        }
        let originalEL; //原始节点
        let eleIsSript;
        if (Config.el) {
            originalEL = $(Config.el);
            eleIsSript = originalEL[0].tagName === 'SCRIPT';
            if (!Config.tpl) {
                Config.tpl = originalEL.html();
            }
        }
        Config.methods = Config.methods ? Config.methods : {};
        const renderFunc = Config.render;
        delete Config.render;
        const _Rn = {
            Template: Config.tpl.trim(),
            el: '',
            // 先转换模板，再创建 Vue 实例并在渲染完成后移除非包裹节点
            init: function () {
                const ts = this;
                ts.formatHTML();
                Config.mounted = function () {

                    Config.methods.$data = Config.data;

                    this.methods = Config.methods;

                    Config.init && Config.init.apply(this, [Config, originalEL]);

                    Config.el = originalEL;

                    this.$nextTick(function () {
                        const eles = [].slice.call(this.$el.childNodes);
                        $(this.$el).after(eles).remove(); //渲染完成
                        renderFunc && renderFunc.call(Config, originalEL);
                    });
                }
                Config.el = this.el;
                return new Vue(Config);
            },
            // 将 KSA 的 if、loop、else 等简写转换为 Vue 模板指令
            formatHTML: function () {
                let code = '<div>' + this.Template + '</div>';
                //规整语法 去掉{{}}里面的空白字符
                code = code.replace(/{{(.*?)}}/g, function () {
                    let str = arguments[1].trim();
                    str = str.replace('&lt;', '<');
                    str = str.replace('&gt;', '>');
                    str = str.replace('&amp;', '&');
                    str = str.replace('&quot;', '"');
                    str = str.replace('&nbsp;', ' ');
                    return '{{' + str + '}}';
                });
                code = code.replace(/(<select.*?v-model=["'](.*?)["'])/ig, function () {
                    return `${arguments[0]} v-ks-select="${arguments[2]}"`;
                });

                code = code.replace(/{{(((if|loop)(\s+.*?))|(\/(if|loop)))}}/g, function () {
                    const arg = arguments;
                    if (arg[1].substr(0, 1) === '/') {
                        // {{/if}}、{{/loop}} → </template>
                        return `</template>`;
                    } else {
                        arg[4] = arg[4].trim();
                        if (arg[3] === 'loop') {
                            const st = arg[4].split(' ');
                            if (st[2]) {
                                return `<template v-for="(${st[2]}, ${st[1]}) in ${st[0]}">`;
                            } else {
                                return `<template v-for="${st[1]} in ${st[0]}">`;
                            }
                        } else {
                            return `<template v-if="${arg[4]}">`;
                        }
                    }
                });

                code = code.replace(/{{elseif\s(.*?)}}/g, function () {
                    return `</template><template v-else-if="${arguments[1]}">`;
                });

                code = code.replace(/{{else}}/g, function () {
                    return `</template><template v-else>`;
                });

                const el = document.createRange().createContextualFragment(code);
                this.el = el.childNodes[0];
                this.el.style.display = 'none';
                if (eleIsSript) {
                    originalEL.after(this.el).remove();
                    originalEL = this.el;
                } else {
                    originalEL.html(this.el);
                }
            }
        };
        return _Rn.init();
    }

