
    // 当前 ksa.js 的 script 节点：优先 currentScript，普通脚本执行期间也可回退到最后一个 script
    const requireScript = document.currentScript ? document.currentScript : document.scripts[document.scripts.length - 1];
    // 以 ksa.js 所在目录作为扩展资源基准路径，保证 module 属性加载不依赖当前页面 URL
    const requireDir = requireScript.src.substr(0, requireScript.src.lastIndexOf('/') + 1);

    $.requireDir = requireDir;
    /**
     * 从当前脚本所在目录的 module/ 下同步加载 JavaScript 或异步插入 CSS
     * @param {String|Array<String>} [srcs] 模块名或相对路径，多个可用空格分隔；省略时读取当前脚本的 module 属性
     * @param {Boolean} [refresh] 为 true 时给模块地址追加时间戳以避免缓存
     */
    $.require = function (srcs, refresh) {
        if (!arguments.length) {
            srcs = $.explode(' ', requireScript.getAttribute('module'), '');
            refresh = requireScript.getAttribute('refresh') !== null;
        }
        if (!$.isArray(srcs)) {
            srcs = $.explode(' ', srcs, '');
        }
        $.loop(srcs, function (value) {
            if (!value) {
                return;
            }
            const path = value.split(/[?#]/)[0];
            const ext = (path.match(/\.[^./]+$/) || [''])[0].toLowerCase();
            const isCSS = ext === '.css';
            value = 'module/' + (ext ? value : value.replace(/([^?#]*)(.*)$/, '$1.js$2'));

            const file = document.createElement(isCSS ? 'link' : 'script');
            if (refresh) {
                value += '?' + (new Date().getTime())
            }
            if (isCSS) {
                file.href = requireDir + value;
                file.type = 'text/css';
                file.rel = 'stylesheet';
                $(requireScript).after(file);
            } else {
                $.ajax({
                    url: requireDir + value,
                    type: 'GET',
                    async: false,
                    dataType: 'html',
                    success: function (res) {
                        file.text = res;
                        file.type = 'text/javascript';

                        $(requireScript).after(file);
                        $(file).remove();
                    }
                });
            }
        });
    }
    $.require(requireScript.getAttribute('module'), requireScript.getAttribute('refresh') !== null);
