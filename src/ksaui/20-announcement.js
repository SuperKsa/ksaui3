    /**
     * 上下滚动公告效果
     * 注：
     * 1、必须是由 3级dom组成 <a><b><p>每条新闻</p></b></a>
     * 2、只需要给a一个高度，否则可能不会滚动。
     * 3、每条p可以是任意高度，但不能超过a的高度
     * @param Timer 滚动切换时间
     * @returns {*}
     */
    $.plugin.announcement = function(Timer){
        Timer = Timer > 0 ? Timer : 10;
        this.each(function(){
            let ann = $(this);
            let subDom = ann.children().eq(0);
            let granDom = subDom.children();
            ann.css('overflow-y', 'hidden');
            subDom.addClass('ks-transition'); //加动画效果
            let len = granDom.length;
            let S;
            let runY = 0; //已经运行的高度
            let N = 0;
            //启动公告定时向上滚动
            function _run(){
                S = window.setInterval(function(){

                    runY += granDom.eq(N).height(true);
                    N ++;
                    if(runY > subDom.height(true) - ann.height(true)){
                        N = 0;
                        runY = 0;
                    }
                    subDom.css('margin-top', 0 - runY);
                }, Timer*1000);
            }
            _run();
            ann.hover(function(){
                window.clearInterval(S);
            }, function(){
                _run();
            });
        });
        return this;
    };
