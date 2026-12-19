    //title提示文字处理
    $.showTip = function (obj, txt, click) {
        obj = $(obj);
        txt = txt ? txt : (obj.attr('title') || '');
        if (!txt) {
            return;
        }
        $.ZINDEX++;
        $('body').append('<div class="ks-ftip" style="z-index:' + this.ZINDEX + '">' + txt + '<span class="ks-ftip-x"></span></div>');
        const tip = $('.ks-ftip');
        tip.show();
        const ht = tip.height(true);

        let offset = obj.offset();
        let left = offset.left;


        let top = offset.top - ht;
        if(top < ht){
            top = offset.top + obj.height(true) + 5;
            tip.attr('pos', 'bottom');
        }else{
            top -= 5;
        }
        if (left + tip.width(true) > window.innerWidth) {
            left = window.innerWidth - tip.width(true);
        }
        tip.find('.ks-ftip-x').css({left: Math.max(offset.left - left, 3)});
        tip.css({left : left, top : top});
        let s;
        obj.hover(function () {
            s && clearTimeout(s);
        }, function () {
            s = setTimeout(function () {
                tip.remove();
            }, 10);
        });
        tip.hover(function () {
            s && clearTimeout(s);
        }, function () {
            s = setTimeout(function () {
                tip.remove();
            }, 10);
        });
    };

