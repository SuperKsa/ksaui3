    /**
     * 读取图片文件并按最大宽高进行等比压缩
     * @param {HTMLInputElement} file 包含待处理文件的文件输入框
     * @param {number} maxWidth 最大宽度
     * @param {number} maxHeight 最大高度
     * @param {function} callFun 压缩完成后的 File 回调
     */
    $.imgZoom = function(file, maxWidth, maxHeight, callFun){
        file = file.files[0];
        const reader = new FileReader();
        reader.readAsDataURL(file);
        const img = new Image();
        reader.onload = function(e) {
            img.src = e.target.result
        }
        img.onload = function(e){
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            const originWidth = this.width;
            const originHeight = this.height;
            let width = originWidth;
            let height = originHeight;
            if (originWidth > maxWidth || originHeight > maxHeight) {
                if (originWidth / originHeight > 1) {
                    // 宽图片
                    width = maxWidth;
                    height = Math.round(maxWidth * (originHeight / originWidth));
                } else {
                    // 高图片
                    height = maxHeight;
                    width = Math.round(maxHeight * (originWidth / originHeight));
                }
            }
            canvas.width = width;
            canvas.height = height;
            context.clearRect(0, 0, width, height);
            // 图片绘制
            context.drawImage(img, 0, 0, width, height);
            canvas.toBlob(function(blob) {
                blob = new File([blob], file.name, file);
                callFun && callFun(blob);
            }, file.type, 1);
        }

    };

