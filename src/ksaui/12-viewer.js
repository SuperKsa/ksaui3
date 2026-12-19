    /**
     * 图片宽高等比计算 返回限制尺寸内图片的等比例尺寸
     * @author cr180<cr180@cr180.com>
     * @param srcWidth 图片宽度
     * @param srcHeight 图片高度
     * @param maxWidth 最大限制宽度
     * @param maxHeight 最大限制高度
     * @returns {{width: number, height: number}}
     */
    $.image_equal = function (srcWidth, srcHeight, maxWidth, maxHeight) {
        // 计算宽高比
        const ratio = Math.min(maxWidth / srcWidth, maxHeight / srcHeight);

        // 根据比例计算新的宽高
        return {
            width: Math.round(srcWidth * ratio),
            height: Math.round(srcHeight * ratio)
        };
    }
    /**
     * Ksa图片查看器 Layer底层
     * @author cr180<cr180@cr180.com>
     * @param layerParams
     * @param tplObj
     * @param callFunc
     * @constructor
     */
    $.Viewer = function (layerParams={}, tplObj={}, callFunc=null) {
        if(!tplObj.data){
            tplObj.data = {};
        }
        const tplData = tplObj.data;
        tplData.zoomStep = tplData.zoomStep && tplData.zoomStep > 0 ? tplData.zoomStep : 0.02;
        tplData.zoomMax = tplData.zoomMax && tplData.zoomMax > 0 ? tplData.zoomMax : 10;
        tplData.zoomMin = tplData.zoomMin && tplData.zoomMin > 0 ? tplData.zoomMin : 0.1;



        //Dom选择器对象
        const DomObj = {
            viewer : null, //查看器整体
            imgArea : null, //图片显示区域
        };
        //把查看器的缩放、位移和对比图状态同步到 DOM
        function _updateDom() {
            DomObj.viewer.css('transform', `translate(${tplData.translateX}px, ${tplData.translateY}px) scale(${tplData.scale})`);
            DomObj.viewer.find('.ks-viewer-comparison-btn').css('transform', `translateX(${tplData.comparison_translateX}px)`);
            DomObj.viewer.find('.ks-viewer-comparison-dom').css('width', tplData.comparison_translateX_ratio+'%');
            DomObj.imgArea.find('img').width(tplData.image_width).height(tplData.image_height);
        }
        Object.assign(tplData, {
            image_width : 0,
            image_height : 0,
            showMsg : '请稍等',
            showMsgError : false,

            ViewWidth : 0, //当前可视区域 宽度
            ViewHeight : 0, //当前可视区域 高度

            isLoading : true, //全局是否在加载中
            isLoading_comparison : true, //对比图是否加载中
            comparisonExist : false, //对比图是否存在
            imageExist : false, //图片是否存在

            mouseIsDown : false, //鼠标是否在查看器中按下
            mouseMoveX : 0, //鼠标拖动的 X距离
            mouseMoveY : 0, //鼠标拖动的 Y距离

            mouseStartX : 0, //鼠标起点 X坐标
            mouseStartY : 0, //鼠标起点 Y坐标

            translateX : 0,  //图片拖拽横向移动值
            translateY : 0, //图片拖拽纵向移动值
            AreaTranslateX : 0, //图片区域与鼠标点击位置的距离坐标 X
            AreaTranslateY : 0, //图片区域与鼠标点击位置的距离坐标 X
            translate_startX : 0, //图片拖拽 横移起点X
            translate_startY : 0, //图片拖拽 横移起点Y
            scale : 1, //图片缩放比例

            comparison_translateX : 0, //对比图横移值
            comparison_translateX_ratio : 50, //对比图横移比例
            comparison_translate_startX : 0, //对比图移动起点X

            //对比 拖拽操作 开始
            comparisonRuning : false, //对比模式触发中
        });
        tplObj.el = `
        <div>
            <div class="ks-flex" vertical>
                <div>${tplObj.tplCode_top ? tplObj.tplCode_top : ''}</div>
                <div style="height:100%; flex: 1; overflow: hidden; position: relative;" @wheel="viewerMouseWheel" :class="{'ks-viewer-loading':isLoading}">
                    <div class="ks-viewer-content">
                        <div @mousedown="viewerMouseDown">
                            <img class="ks-viewer-img" :src="image_src" draggable="false">
                            <template v-if="comparisonExist">
                                <img class="ks-viewer-comparison-img" :src="comparison_src" draggable="false">
                                <div class="ks-viewer-comparison-dom">
                                    <img :src="comparison_src" draggable="false">
                                </div>
                                <div class="ks-viewer-comparison-btn" @mousedown.stop="comparisonMouseDown"></div>
                            </template>
                        </div>
                    </div>
                    <div class="ks-viewer-showmsg" v-if="showMsg">
                        <div>
                            <div class="ks-tc" v-if="showMsgError"><span icon="alert" class="ks-text-yellow ks-f10"></span></div>
                            <div class="ks-text-orange" v-if="showMsgError">{{showMsg}}</div>
                            <div v-else>{{showMsg}}</div>
                        </div>
                    </div>
                </div>
                <div>${tplObj.tplCode_bottom ? tplObj.tplCode_bottom : ''}</div>
            </div>
        </div>`;

        if(!tplObj.watch){
            tplObj.watch = {};
        }
        if(!tplObj.methods){
            tplObj.methods = {};
        }
        Object.assign(tplObj.watch, {
            'image_src' : function (newVal, oldVal) {
                this.init_image_src();
            },
            'comparison_src' : function (newVal, oldVal) {
                this.init_comparison_src();
            }
        });
        Object.assign(tplObj.methods, {
            //加载主图并按可视区域计算初始尺寸
            init_image_src(){
                    const data = tplData;
                    const generation = ++imageGeneration;
                    if(!data.image_src){
                        return;
                    }
                    data.isLoading = true;
                    data.showMsg = '图片加载中...';
                    data.showMsgError = false;
                    data.imageExist = false;
                    //用图片加载器尝试加载图片
                    $.ImageLoadCall(data.image_src, function (imageObj) {
                        if (generation !== imageGeneration) return;
                        if(!imageObj){
                            data.showMsg = '图片加载失败';
                            data.showMsgError = true;
                        }else{
                            let image_equal = $.image_equal(imageObj.width, imageObj.height, data.ViewWidth, data.ViewHeight);
                            data.imageExist = true;
                            data.image_width = image_equal.width;
                            data.image_height = image_equal.height;

                            data.mouseMoveX = 0; //鼠标拖动的 X距离
                            data.mouseMoveY = 0; //鼠标拖动的 Y距离

                            data.mouseStartX = 0; //鼠标起点 X坐标
                            data.mouseStartY = 0; //鼠标起点 Y坐标

                            data.translateX = 0;  //图片拖拽横向移动值
                            data.translateY = 0; //图片拖拽纵向移动值
                            data.AreaTranslateX = 0; //图片区域与鼠标点击位置的距离坐标 X
                            data.AreaTranslateY = 0; //图片区域与鼠标点击位置的距离坐标 X
                            data.translate_startX = 0; //图片拖拽 横移起点X
                            data.translate_startY = 0; //图片拖拽 横移起点Y
                            data.scale = 1; //图片缩放比例

                            data.comparison_translateX = 0; //对比图横移值
                            data.comparison_translateX_ratio = 50; //对比图横移比例
                            data.comparison_translate_startX = 0; //对比图移动起点X

                            data.showMsg = '';
                            // data.showMsgError = true;
                        }
                        setTimeout(function(){
                            if (generation !== imageGeneration) return;
                            _updateDom();
                            data.isLoading = false;
                        }, 1);
                        // debug(12745313, imageObj.width, imageObj.height, 'data', data.image_width, data.image_height, data.ViewWidth, data.ViewHeight);
                    });
                },
                //加载对比图并更新加载状态
                init_comparison_src(){
                    const data = tplData;
                    const generation = ++comparisonGeneration;
                    if(!data.comparison_src){
                        return;
                    }
                    data.isLoading = true;
                    data.isLoading_comparison = true;
                    data.comparisonExist = false;
                    data.showMsg = '对比图加载中...';
                    data.showMsgError = false;
                    $.ImageLoadCall(data.comparison_src, function (imageObj) {
                        if (generation !== comparisonGeneration) return;
                        if(!imageObj){
                            data.showMsg = '对比图片加载失败';
                            data.showMsgError = true;
                            data.comparisonExist = false;
                        }else{
                            data.comparisonExist = true;
                            data.showMsg = '';
                        }

                        setTimeout(function(){
                            if (generation !== comparisonGeneration) return;
                            _updateDom();
                            data.isLoading = false;
                            data.isLoading_comparison = false;
                        }, 1);
                    });
                },
                //记录图片拖动起点与初始位移
                viewerMouseDown(e){
                    const self = this;
                    const data = tplData;
                    // debug('viewer被点击', e);
                    data.mouseIsDown = true;
                    data.mouseStartX = e.pageX;
                    data.mouseStartY = e.pageY;

                    data.translate_startX = data.translateX;
                    data.translate_startY = data.translateY;


                },
                //按滚轮方向缩放图片并修正平移位置
                viewerMouseWheel(e){
                    const self = this;
                    const data = tplData;
                    e.preventDefault();
                    const imgArea = DomObj.imgArea[0].getBoundingClientRect();

                    const image_center_X = Math.round(imgArea.width / 2 + imgArea.x);
                    const image_center_Y = Math.round(imgArea.height / 2 + imgArea.y);
                    let scaleChange = tplData.zoomStep;
                    if(data.scale <= 0.5){
                        scaleChange = tplData.zoomStep * 0.5;
                    }
                    if(e.deltaY > 0){
                        scaleChange = 0 - scaleChange;
                    }
                    //累加新的缩放比例，并舍入只保留两位
                    let newScale = Math.round((data.scale + scaleChange) * 100) / 100;

                    newScale = Math.max(tplData.zoomMin, Math.min(newScale, tplData.zoomMax));
                    //提前计算缩放比例之后的未来中心点
                    let img_org_center_x = data.image_width * newScale / 2 + imgArea.x;
                    let img_org_center_y = data.image_height * newScale / 2 + imgArea.y;

                    let newX = Math.round((img_org_center_x - image_center_X) / 2 + data.AreaTranslateX);
                    let newY = Math.round((img_org_center_y - image_center_Y) / 2 + data.AreaTranslateY);

                    data.translateX = newX;
                    data.translateY = newY;
                    data.scale = newScale;

                    _updateDom();
                },
                //开始拖动对比图分割条
                comparisonMouseDown(e){
                    const self = this;
                    const data = tplData;
                    data.comparisonRuning = true;
                    data.comparison_translate_startX = data.comparison_translateX;
                },
        });
        let tplObj_Init = tplObj.init;
        tplObj.init = function () {
            const self = this;
            const data = tplData;
            $(document).off('mousemove.ks_viewer mouseup.ks_viewer');
            $(document).on('mousemove.ks_viewer', function (e) {

                if (data.mouseIsDown) {
                    data.mouseMoveX = Math.round(e.pageX - data.mouseStartX);
                    data.mouseMoveY = Math.round(e.pageY - data.mouseStartY);
                    if(data.comparisonRuning){
                        let maxWidth = data.image_width / 2;
                        //移动需要考虑放大倍率
                        let mv_x = Math.round(data.mouseMoveX / data.scale + self.comparison_translate_startX);
                        if(mv_x >= 0-maxWidth && mv_x <= maxWidth){
                            data.comparison_translateX = mv_x;
                            data.comparison_translateX_ratio = (mv_x + maxWidth) / data.image_width * 100;
                        }
                    }else{
                        data.translateX = data.mouseMoveX + data.translate_startX;
                        data.translateY = data.mouseMoveY + data.translate_startY;

                        data.AreaTranslateX = data.translateX;
                        data.AreaTranslateY = data.translateY;
                    }
                    _updateDom();
                    // debug('鼠标移动', data.mouseIsDown, data.mouseMoveX, data.mouseMoveY);
                }

            }).on('mouseup.ks_viewer', function () {
                data.comparisonRuning = false;
                data.mouseIsDown = false;
            });
            tplObj_Init && tplObj_Init();
        }

        const _layerTplObj = $.tpl(tplObj);


        const userShow = layerParams.show;
        const userClose = layerParams.close;
        let imageGeneration = 0;
        let comparisonGeneration = 0;
        layerParams = Object.assign({
            title : '查看图片',
            class : 'ks-viewer',
            content : _layerTplObj.$el,
            cover : 1,
            width : '95%',
            height : '95%',
        }, layerParams);
        layerParams.close = function () {
            imageGeneration++;
            comparisonGeneration++;
            $(document).off('mousemove.ks_viewer mouseup.ks_viewer');
            userClose && userClose.apply(this, arguments);
        };
        layerParams.show =  function (htmlDom) {
            const layerContentDom = htmlDom.find('.ks-layer-content');
            tplData.ViewWidth = layerContentDom.width();
            tplData.ViewHeight = layerContentDom.height();
            DomObj.viewer = htmlDom.find('.ks-viewer-content');
            DomObj.imgArea = htmlDom.find('.ks-viewer-content > div');
            // $.loop(conf, function(value, key){
            //     Vue.set(tplData, key, value);
            // });

            _layerTplObj.init_image_src();
            _layerTplObj.init_comparison_src();

            callFunc && callFunc(htmlDom, _layerTplObj);
            userShow && userShow.apply(this, arguments);
        }
        const layerObj = $.layer(layerParams);
    }

