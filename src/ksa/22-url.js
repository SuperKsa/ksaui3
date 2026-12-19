    /**
     * 根据两个直角边长推测三角度数
     * 必须是直角
     * @param {Number} a 一条直角边长度或横向位移
     * @param {Number} b 另一条直角边长度或纵向位移
     * @returns {Object} 包含 scale、三边长度 c 及各角度 age 的结果
     */
    $.rightTriangleAge = function (a, b) {
        //已知四个坐标组成直角四边形 根据勾股定理推测出直角三角形后得到每个角的角度
        a = Math.abs(a); //取绝对值
        b = Math.abs(b); // 取绝对值
        const c = Math.sqrt(a * a + b * b); //求c边长
        //余弦定理 求bc的弧度
        let bc = Math.acos((a * a + c * c - b * b) / (2.0 * a * c));
        //bc弧度转角度 得到结束坐标端三角度数
        bc = parseInt((bc / Math.PI * 180) * 10000) / 10000;
        //ac角度 = 90 - bc角度
        const ac = 90 - bc;
        return {scale: bc, a: a, b: b, c: c, age: {ab: 90, ac: ac, bc: bc}};
    }
    /**
     * 解析当前或指定 URL，可选合并查询参数并重新生成 url
     * @param {String} [url] 待解析地址，省略时使用 location.href
     * @param {String|Object} [param] 需要合并的查询参数
     * @returns {Object} 包含 origin、pathname、search、hash、paths、get 等字段的解析结果
     */
    $.url = function (url, param) {
        const raw = url || location.href;              // 空则取当前地址，统一按绝对地址处理

        // 先切 hash、search，剩下的 pathPart 含 authority + pathname
        const hi = raw.indexOf('#');
        const noHash = hi < 0 ? raw : raw.slice(0, hi);
        const qi = noHash.indexOf('?');
        const pathPart = qi < 0 ? noHash : noHash.slice(0, qi);

        const P = {
            url: raw,
            origin: '', https: false, host: '', port: '',
            pathname: pathPart,                         // 默认按相对地址处理
            search: qi < 0 ? '' : noHash.slice(qi),
            paths: [], get: {},
            hash: hi < 0 ? '' : raw.slice(hi)
        };

        // authority 前缀：scheme://host 或 //host；没匹配上说明是相对地址
        const m = pathPart.match(/^((?:[a-z][a-z0-9+.-]*:)?\/\/[^/?#]+)/i);
        let prefix = '';
        if (m) {
            prefix = m[1];
            const u = new URL(raw, location.origin);
            const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);   // 区分显式 scheme 与协议相对
            P.host = u.hostname;
            P.port = u.port;
            P.https = hasScheme && u.protocol === 'https:';
            P.origin = hasScheme ? u.origin : '//' + u.host;
            P.pathname = pathPart.slice(prefix.length);           // 去掉 authority，剩下路径
        }

        P.get = $.urlGetObject(P.search);
        if (param && !$.isEmpty(param)) {
            param = $.isString(param) ? $.urlGetObject(param) : param;
            P.get = $.arrayMerge(P.get, param);
            P.search = $.isEmpty(P.get) ? '' : '?' + $.urlGetString(P.get, true);
            P.url = prefix + P.pathname + P.search + P.hash;      // 相对地址 prefix 为空，原样保留
        }

        P.paths = P.pathname.split('/').filter(Boolean);
        return P;
    };
    /**
     * 合并查询参数并返回新的 URL
     * @param {String} url 需要添加参数的 URL
     * @param {String|Object} query 查询参数字符串或对象
     * @returns {String} 处理后的 URL
     */
    $.urlAdd = function (url, query) {
        return $.url(url, query).url;
    }

    /**
     * URL GET条件转对象
     * @param url
     * @returns {{}}
     */
    $.urlGetObject = function (url) {
        const param = {};
        if ($.isString(url)) {
            // 只去掉开头一个 ?，不解析完整 URL；urlAdd 的字符串参数也可能直接传入 a=1
            if (url.substr(0, 1) == '?') {
                url = url.substr(1);
            }
            $.loop(url.split("&"), function (item) {
                const equalIndex = item.indexOf('=');
                // 无 '=' 或等号后为空的项继续忽略；键名不做解码
                if (equalIndex === -1 || equalIndex === item.length - 1) {
                    return;
                }
                const key = decodeURIComponent(item.slice(0, equalIndex));
                // 第一个 '=' 后的内容全部保留；重复键由后者覆盖
                param[key] = decodeURIComponent(item.slice(equalIndex + 1));
            });
        }
        return param;
    }

    /**
     * 对象转为url GET条件
     * @param {Object} url 待序列化的查询参数对象
     * @param {Boolean} [isEncode] 是否对参数值执行 encodeURIComponent
     * @returns {String} 不含开头问号的查询字符串
     */
    $.urlGetString = function (url, isEncode) {
        let str = '';
        if ($.isObject(url)) {
            const u = [];
            $.loop(url, function (value, key) {
                if (value === undefined || value === null) return;
                if (isEncode) {
                    key = encodeURIComponent(key);
                    value = encodeURIComponent(value);
                }
                key && u.push(key + "=" + value);
            });
            str = $.implode('&', u);
        }
        return str;
    }

