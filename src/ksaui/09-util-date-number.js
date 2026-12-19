    /**
     * 将各种日期/时间戳转换为对象
     * @param str 带格式的日期/时间戳
     * @param F 需要输出的格式(存在则输出日期，否则输出对象) Y-m-d H:i:s || Y年m月d日 H:i:s等
     * @returns {object} {Y: number, m: number, d: number, H: number, i: number, s: number}
     */
    $.times = function (str, F) {
        if ($.isNumber(str) && $.inArray($.strlen(str), [10, 13])) {
            if (str.length == 10) {
                str = str * 1000;
            }
            str = parseInt(str);
        }
        if (typeof (str) == 'string') {
            str = str.replace(/年|月/g, '-');
            str = str.replace(/时|分|点/g, ':');
            str = str.replace(/日|秒/g, '');
        }

        const date = str ? new Date(str) : new Date();
        const obj = {
            'Y' : date.getFullYear(),
            'm' : (date.getMonth() + 1),
            'd' : date.getDate(),
            'H' : date.getHours(),
            'i' : date.getMinutes(),
            's' : date.getSeconds(),
            'str' : '',
            'timestamp' : date.getTime()
        };
        obj.str = obj.Y + '-' + obj.m + '-' + obj.d + ' ' + obj.H + ':' + obj.i + ':' + obj.s;
        $.loop(obj, function (val, k) {
            obj[k] = val < 10 ? ('0' + val) : val;
            F && (F = F.replace(k, obj[k]));
        });
        return F ? F : obj;
    };

    //指定月份多少天
    $.days = function (y, m) {
        return new Date(y, m, 0).getDate();
    };

    //指定日期星期几
    $.week = function (y, m, d) {
        const w = new Date(y + '-' + m + '-' + d).getDay();
        return w == 0 ? 7 : w; //周日序号为7
    };

    /**
     * 将文件字节数转换为容量单位
     * @param bytes int 字节数
     * @param decimals 保留小数点
     * @returns {string}
     */
    $.byte2str = function(bytes, decimals = 0) {
        if (bytes === 0) return '0 字节';

        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['字节', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];

        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    /**
     * 货币转换
     * @param value string 需要转换的数字
     * @param symbols string 追加的符号
     * @returns {string}
     */
    $.currency = function (value='', symbols='') {
      const parts = value.toString().split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return symbols + parts.join('.');
    }
    /**
     * 颜色处理 RGBA 转 HEX
     * @param rgba
     * @returns {string}
     */
