if(typeof KSA =='undefined'){
    throw new Error("KSA组件缺失 admin.js");
}
$.layerHideBackEvent = false;
$.AddTags = ['ks-date','ks-datetime','ks-button','ks-menu','ks-window','ks-input'];

/**
 * 返回iframe访问的后台地址
 * @param {url} url
 * @returns {url}
 */
$.adminUrl = function(url){
    url = $.urlAdd(url, {_adminiframe_:1});
    return url;
};

$.adminiframeWin = function(title, url, fun){
    $.layer({
        title : title,
        iframe : this.adminUrl(url),
        width : '90%',
        height : '90%',
        maxHeight : false,
        close : function (layer) {
            typeof(fun) =='function' && fun(layer);
        }
    });
};

/**
 * 后台子框架表单提交 自动关闭当前iframe
 * onsubmit="return $.ajaxSubmit(this);"
 * @param obj
 * @returns {Boolean}
 */
$.adminAjaxSubmit = function(obj){
    return $.ajaxSubmit(obj, function(d){
        if(d.success){
            setTimeout($.layerHideF, 1600);
        }
    });
};

/**
 * 后台主框架逻辑
 */
$.KSAadminIframe = function(homeUrl){
    const R = {
        dom : $('#content'),
        taskBar : $('.ks-admin-taskbar'),
        bar : '',
        menu : $('.ks-sidebar_box'),
        navaction : $('ks-navaction'),
        home : $('.ks-admin-taskbar-home'),
        homeUrl : homeUrl,
        isArrow : false, //是否需要左右箭头
        taskBarContentWidth : 0, //任务栏标签占用宽度
        taskBarWidth : 0, //任务栏标签区域宽度
        taskBarLeft : 0, //任务栏标签区 X坐标
        currentUrl : '',
        data : {},
        run : function(){
            const ths = this;
            ths.bar = ths.taskBar.children('.ks-admin-taskbar-c');
            ths.homeUrl = ths.homeUrl ? ths.homeUrl : ths.home.data('url');
            ths.initTaskBarParam();


            ths.home.click(function(){
                ths.change('home');
            });

            $('.ks-sidebar_box dl').each(function(i,ele){
                ele = $(ele);
                ele.find('.ks-sidebar_title').click(function(){
                    const t = $(this), f = t.parent();
                    if(f.active()){
                        f.active(false);
                    }else{
                        f.active(true);
                    }
                });
                ele.find('[data-url]').click(function(){
                    const t = $(this);
                    //debug(t, t.attr(), t.data());
                    ths.open(t.data('url'), 1, t.text());
                });
            });
            const cache = ths.cache();
            $.loop(cache, function(v){
                v && v.url && v.title && ths.open(v.url, v.isOpen, v.title);
            });
            if(!ths.data[ths.homeUrl]){
                ths.open(ths.homeUrl, 0, 'home');
            }
            if(!ths.currentUrl){
                ths.change(ths.homeUrl);
            }

            const bindTaskbarScroll = function(selector, direction){
                $(selector).mousedown(function(){
                    const btn = this;
                    const stopMove = function(){
                        window.clearInterval(btn._ksa_taskbarMove);
                        delete btn._ksa_taskbarMove;
                        window.removeEventListener('mouseup', stopMove);
                    };
                    stopMove();
                    ths.taskbarMove(direction);
                    btn._ksa_taskbarMove = window.setInterval(function(){
                        ths.taskbarMove(direction);
                    }, 200);
                    window.addEventListener('mouseup', stopMove);
                });
            };
            bindTaskbarScroll('.ks-admin-taskbar-next', 'left');
            bindTaskbarScroll('.ks-admin-taskbar-prev', 'right');

            $('.ks-admin-taskbar-next').showMenu('hover',[
                {
                    label : '关闭当前标签',
                    event : function(){
                        ths.close(ths.bar.find('li[active]').data('url'));
                    }
                },
                {
                    label : '关闭所有标签',
                    event : function(){
                        ths.closeAll();
                    }
                }
            ]);
            ths.taskbarMove();
            return ths;
        },
        initTaskBarParam : function(){
            this.taskBarWidth = this.bar.width(true);
            this.taskBarLeft = this.bar.offset().left;
        },
        //移动任务栏 当前标签校准
        taskbarMove : function(action){
            const ths = this;
            let showBar;
            const left = parseFloat(ths.bar.children('ul').css('left')) || 0;
            let moveX = null;

            //往右边移动
            if(action ==='right'){
                ths.bar.find('li').each(function(i, ele){
                    const x = ths.getTaskItemLeft(ele);
                    if(x < 0){
                        showBar = ele;
                    }
                });

            }else if(action ==='left'){
                ths.bar.find('li').each(function(i, ele){
                    const x = ths.getTaskItemLeft(ele) + $(ele).width(true);
                    if(!showBar && x > ths.taskBarWidth){
                        showBar = ele;
                    }
                });

            }else {
                if(ths.currentUrl === ths.homeUrl){
                    return;
                }
                const current = ths.data[ths.currentUrl];
                showBar = current && current.taskBar;
            }
            if(showBar) {
                showBar = $(showBar);
                const liLeft = ths.getTaskItemLeft(showBar);
                if (liLeft < 0) {
                    moveX = left - liLeft;
                } else if (liLeft + showBar.width(true) > ths.taskBarWidth) {
                    moveX = left - (liLeft + showBar.width(true) -  ths.taskBarWidth);
                }

                if (!$.isNull(moveX)) {

                    const moveXmax = -(ths.taskBarContentWidth - ths.taskBarWidth);
                    moveX = moveX <0 && moveX < moveXmax ? moveXmax : moveX;
                    moveX = moveX > 0 ? 0 : moveX;
                    ths.bar.children('ul').css('left', moveX + 'px');
                }
            }
        },
        //获得指定标签在任务栏中的相对left值
        getTaskItemLeft : function(li){
            return $(li).offset().left - this.taskBarLeft;
        },
        //窗口切换
        change : function(url, param){
            const ths = this;
            if(url === 'home'){
                url = ths.homeUrl;
            }
            ths.currentUrl = url;
            if(url === ths.homeUrl){
                ths.home.active(true);
                ths.bar.find('li').active(false);
            }else{
                ths.home.active(false);
            }
            //切换iframe为活动状态
            const dt = ths.data[url];
            if(dt){
                ths.createIframe(url, param); //切换前可能还没有创建内容框架

                $(dt.content).active(true).siblings().active(false);
                $(dt.taskBar).active(true).siblings().active(false);
                this.currentIframe =  $(dt.content).find('iframe');
                ths.cache(url, dt.title);
                $.loop(ths.data,function(v, k){
                    ths.data[k].isShow = false;
                });
                ths.data[url].isShow = true;
            }
            ths.taskbarMove();
            ths.muChange(url);
        },
        //左侧菜单切换
        muChange : function(url){
            const ths = this;
            const mu = ths.menu.find('[data-url="'+url+'"]');
            ths.menu.find('dl, dd, dt, li, li > p').active(false);
            mu.active(true);
            mu.parents('dl').active(true);
            mu.parent().parents('li').active(true);
            const homeNav = $('<a href="javascript:;">首页</a>');
            homeNav.click(function(){
                ths.open(ths.homeUrl, 1, 'home');
            });
            ths.navaction.empty().append(homeNav);
            mu.parents('dl').find('[active] > .ks-sidebar_title').push(mu).map(function(e){
                ths.navaction.append('<span>'+$(e).text()+'</span>');
            });
        },
        cache : function(url, title){
            //写缓存
            let cache = $.Cache('adminframe') || {};
            if(url) {
                if(title === ''){
                    cache = $.unset(cache, url);
                }else{
                    $.loop(cache,function(v, k){
                        cache[k].isOpen = 0;
                    });
                    if (cache[url]) {
                        cache[url].isOpen = 1;
                    }else{
                        cache[url] = {title: title, url: url, isOpen: 1};
                    }
                }
                $.Cache('adminframe', cache);
            }
            return cache;
        },
        createIframe : function(url, param){
            const ths = this;
            let iframeUrl = url;
            const hasParam = param && $.isObject(param) && !$.isEmpty(param);
            if(hasParam){
                iframeUrl = $.urlAdd(url, param);
            }
            if(ths.data[url] && ths.data[url].content && !hasParam){
                return ths.data[url].content;
            }
            iframeUrl = $.adminUrl(iframeUrl);
            if(ths.data[url] && ths.data[url].content){
                const iframes = $(ths.data[url].content).find('iframe');
                if(hasParam && iframes.attr('src') !== iframeUrl){
                    iframes.attr('src', iframeUrl);
                }
                return ths.data[url].content;
            }
            const iframe = $('<div class="ks-admin-iframe" data-url="'+url+'"><iframe src="'+iframeUrl+'" width="100%" height="100%"></iframe></div>');
            ths.data[url].content =  iframe[0];
            this.dom.append(iframe);
            this.currentIframe = iframe.find('iframe');
            return iframe;
        },
        createTaskbar : function(title, url){
            const ths = this;

            if(ths.data[url] && ths.data[url].taskBar){
                return ths.data[url].taskBar;
            }
            if(url === ths.homeUrl){
                ths.data[url].taskBar = ths.home[0];
                return ths.home;
            }
            const li = $($.tag('li',{class:'ks-admin-taskbar-li','data-title':title,'data-url':url},title+'<i icon="close"></i>'));
            //切换到当前链接
            li.click(function(){
                ths.change($(this).data('url'));
            });

            //删除当前链接
            li.find('i').click(function(){
                ths.close($(this).parent().data('url'));
                return false;
            });
            //状态栏双击刷新
            li.dblclick(function(){
                const dt = ths.data[$(this).data('url')];
                const iframe = dt && dt.content && $(dt.content).children('iframe')[0];
                if(!iframe){
                    return;
                }
                try {
                    iframe.contentWindow.location.reload();
                } catch (e) {
                    // 跨域 iframe 不允许父页面读取 location
                }
            });
            ths.bar.children('ul').append(li);

            ths.taskBarContentWidth += li.width(true,true);
            //显示左右切换更多按钮
            if(!ths.isArrow && ths.taskBarContentWidth > ths.taskBarWidth){
                ths.isArrow = true;
                ths.taskBar.attr('more', true);
                ths.initTaskBarParam();
            }
            ths.data[url].taskBar = li[0];

            return li;
        },
        /**
         * 打开一个窗口
         * @param url 需要打开的url (必须是左侧菜单的url)
         * @param isShow 是否立即显示
         * @param title 窗口标题 （首次打开必须传入）
         * @param param url需要附加的参数
         */
        open : function(url, isShow, title, param){

            const ths = this;
            if(url === 'home'){
                url = ths.homeUrl;
            }
            if(!title){
                title = ths.menu.find('[data-url="'+url+'"]').text();
            }

            if(!ths.data[url]) {
                ths.data[url] = {
                    title: title,
                    isShow: isShow,
                    taskBar: '',
                    content: '',
                };
            }
            ths.createTaskbar(title, url);
            isShow && ths.change(url, param);
        },
        //关闭窗口
        close : function(url, isForce){
            const ths = this;
            const dt = ths.data[url];
            if(!dt){
                return;
            }
            const t = $(dt.taskBar);
            const content = $(dt.content);

            //普通关闭 如果内容中存在layer弹窗时 给出关闭警告
            let hasLayer = false;
            if (!isForce && content.length && content.children('iframe')[0]) {
                try {
                    hasLayer = $(content.children('iframe')[0].contentWindow.document.body).find('.ks-layer:not([pos="0"])').length > 0;
                } catch (e) {
                    hasLayer = false;
                }
            }
            if (hasLayer) {
                $.Dialog('confirm', '窗口关闭提示','确认要关闭'+dt.title+'吗？', function(){
                    ths.close(url, true);
                });
                return;
            }
            ths.taskBarContentWidth -= t.width(true,true);
            let next = t.next();
            if(!next.length){
                next = t.prev();
            }
            const isActive = t.active();
            //如果当前是活动窗口 则需要显示当前下一个窗口
            if(isActive){
                ths.change(next.length ? next.data('url') : 'home');
            }
            //隐藏左右切换更多按钮
            if(ths.isArrow && ths.taskBarContentWidth < ths.taskBarWidth){
                ths.isArrow = false;
                ths.taskBar.attr('more', '');
            }
            t.remove();
            content.length && content.remove();
            ths.cache(url,'');
            delete ths.data[url];
            ths.initTaskBarParam();
            if(isActive){
                ths.taskbarMove();
            }
        },
        closeAll : function(){
            const ths = this;
            ths.bar.find('li').each(function(i, ele){
                ele = $(ele);
                const url = ele.data('url');
                const dt = ths.data[url];

                dt.content && $(dt.content).remove();
                ele.remove();
                ths.cache(url,'');
                delete ths.data[url];
            });
            ths.taskBar.attr('more','');
            ths.change('home');
            ths.isArrow = false;
            ths.taskBarContentWidth = 0;
            ths.bar.children('ul').css('left', 0);
            ths.initTaskBarParam();
        }
    };

    return R.run();

}

/**
 * 立即跳转到一个页面
 * @param url 导航地址
 * @param param object url参数
 * @param title
 */
$.adminOpen = function (url, param, title='') {
    window.parent.Admins.open(url, 1, title, param);
}