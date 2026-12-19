    $.rgba2hex = function(rgba){
        // 将 r、g、b 转换为两位十六进制颜色分量
        let hex = [
            Math.round(rgba.r).toString(16),
            Math.round(rgba.g).toString(16),
            Math.round(rgba.b).toString(16)
        ];
        // 确保每个部分都是两位数
        hex.map(function(str, i) {
            if (str.length == 1) {
                hex[i] = '0' + str;
            }
        });

        // 如果透明度小于 1，则追加 alpha 通道
        if (rgba.a < 1) {
            // 将alpha通道映射到0-255的整数范围内
            let alpha = Math.round(rgba.a * 255).toString(16);
            hex.push(alpha);
        }
        return hex.join('');
    }
    /**
     * 颜色处理 将HEX解析为RGBA
     * @param hex
     * @param a 透明值；HEX 自带 alpha 通道时以 HEX 中的值为准
     * @returns {{a: number, r: number, b: number, g: number}}
     */
    $.hex2rgba = function (hex, a=1) {
        // 移除可能存在的 # 符号
        hex = hex.replace(/^#/, '');

        // 将颜色代码分解为r、g、b和alpha（如果存在）部分
        let r, g, b;

        if (hex.length === 3) {
            // 处理缩写的颜色代码（例如：#RGB）
            r = parseInt(hex[0] + hex[0], 16);
            g = parseInt(hex[1] + hex[1], 16);
            b = parseInt(hex[2] + hex[2], 16);
        } else if (hex.length === 6) {
            // 处理完整的颜色代码（例如：#RRGGBB）
            r = parseInt(hex.slice(0, 2), 16);
            g = parseInt(hex.slice(2, 4), 16);
            b = parseInt(hex.slice(4, 6), 16);
        } else if (hex.length === 8) {
            // 处理包含alpha的颜色代码（例如：#RRGGBBAA）
            r = parseInt(hex.slice(0, 2), 16);
            g = parseInt(hex.slice(2, 4), 16);
            b = parseInt(hex.slice(4, 6), 16);
            a = parseInt(hex.slice(6, 8), 16) / 255; // 将alpha转换为0-1范围
        } else {
            // 非法的颜色代码
            throw new Error('无效的颜色代码');
        }

        // 返回RGBA对象
        return { r, g, b, a };
    }
    /**
     * 颜色处理 将hex转为hsb
     * @param hex
     * @returns {{a: number, b: number, s: number, h: number}}
     */
    $.hex2hsb = function(hex){
        return this.rgba2hsb(this.hex2rgba(hex));
    }


    /**
     * 颜色处理 将RGBA颜色转换为HSB颜色
     * @param {object} rgba 包含 r、g、b、a 的颜色对象
     * @returns {{a: number, b: number, s: number, h: number}}
     */
    $.rgba2hsb = function(rgba) {
        // 确保颜色分量在0-255范围内
        let r = Math.min(255, Math.max(0, rgba.r));
        let g = Math.min(255, Math.max(0, rgba.g));
        let b = Math.min(255, Math.max(0, rgba.b));
        let a = rgba.a >=0 ? rgba.a : 1;

        // 计算最大值和最小值
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);

        // 计算亮度（brightness）
        const brightness = (max / 255) * 100;

        let hue, saturation;

        if (max === 0) {
            // 如果最大值为0，则饱和度为0，色调无意义
            saturation = 0;
            hue = 0; // 任何值都可以
        } else {
            // 计算饱和度
            saturation = ((max - min) / max) * 100;

            // 计算色调
            if (max === r) {
                hue = (60 * ((g - b) / (max - min)) + 360) % 360;
            } else if (max === g) {
                hue = (60 * ((b - r) / (max - min)) + 120) % 360;
            } else {
                hue = (60 * ((r - g) / (max - min)) + 240) % 360;
            }
        }

        // 返回HSB颜色对象
        return { h: hue, s: saturation, b: brightness, a: a };
    };

    /**
     * 颜色处理 将HSB颜色转换为RGBA颜色
     * @param hsb
     * @returns {{a: number, r: number, b: number, g: number}}
     */
    $.hsb2rgba = function(hsb={}) {
        const rgba = {}; // 改为RGBA对象
        const h = Math.round(hsb.h) % 360;
        const s = Math.round(hsb.s * 255 / 100);
        const b = Math.round(hsb.b * 255 / 100);
        const a = hsb.a >= 0 ? hsb.a : 1; // Retained native bug fix: do not leak HSB channels to globals.

        if (s == 0) {
            rgba.r = rgba.g = rgba.b = b;
        } else {
            const t1 = b;
            const t2 = (255 - s) * b / 255;
            const t3 = (t1 - t2) * (h % 60) / 60;

            if (h < 60) {
                rgba.r = t1;
                rgba.b = t2;
                rgba.g = t2 + t3;
            } else if (h < 120) {
                rgba.g = t1;
                rgba.b = t2;
                rgba.r = t1 - t3;
            } else if (h < 180) {
                rgba.g = t1;
                rgba.r = t2;
                rgba.b = t2 + t3;
            } else if (h < 240) {
                rgba.b = t1;
                rgba.r = t2;
                rgba.g = t1 - t3;
            } else if (h < 300) {
                rgba.b = t1;
                rgba.g = t2;
                rgba.r = t2 + t3;
            } else if (h < 360) {
                rgba.r = t1;
                rgba.g = t2;
                rgba.b = t1 - t3;
            } else {
                rgba.r = 0;
                rgba.g = 0;
                rgba.b = 0;
            }
        }

        return { r: Math.round(rgba.r), g: Math.round(rgba.g), b: Math.round(rgba.b), a: a };
    };

    /**
     * 颜色处理 RGBA对象转字符串
     * @param rgba object 必须的格式 {r:0, g:0, b:0, a:1}
     * @returns {string}
     */
    $.rgba2str = function(rgba){
        return 'rgba(' + rgba.r + ',' + rgba.g + ',' + rgba.b + ',' + rgba.a + ')';
    }


