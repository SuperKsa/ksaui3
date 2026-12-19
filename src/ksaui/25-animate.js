    /**
     * 实现数字滚动动画效果
     * @param {number} currentValue - 当前数值
     * @param {number} targetValue - 目标数值
     * @param {number} animationDuration - 动画持续时间（毫秒）
     * @param {number} animationSteps - 动画步数
     * @param {function} callFunc - 每步收到当前数值，动画结束时收到 'end'
     */
    $.animateNumber = function(currentValue = 0, targetValue = 0, animationDuration = 1000, animationSteps = 60, callFunc) {
      // 计算每个步骤的增量
      const step = (targetValue - currentValue) / animationSteps;
      let stepCount = 0;

      // 设置定时器来执行动画步骤
      let animationInterval = setInterval(() => {
        // 如果达到了动画步数，则清除定时器
        if (stepCount >= animationSteps) {
          clearInterval(animationInterval);
          callFunc && callFunc('end');
        } else {
          // 更新当前数值
          currentValue += step;
          // 调用回调函数并传递更新后的数值
          callFunc && callFunc(Math.round(currentValue));
          stepCount++;
        }
      }, animationDuration / animationSteps);
      return animationInterval;
    }
    /**
     * 进度条动画
     * @param bar 进度条dom选择器
     * @param textEle 进度文字 dom选择器
     * @param value 新进度值
     * @param callFunc 动画完成后回调
     * @param stepFunc 每帧动画回调函数
     *
     */
    $.animateProgress = function (bar, textEle, value, callFunc, stepFunc){
        let oldValue = 0;
        textEle = $(textEle);
        bar = $(bar);

        if(bar.length){
            oldValue = parseFloat(bar.attr('animate_progress') || '0');
            let autoID = bar.attr('animate_progress_id');
            if(autoID){
                clearInterval(autoID);
                bar.removeAttr('animate_progress_id');
            }
        }
        let lastVal;
        let autoID = $.animateNumber(oldValue, value, 500, 30, function (val) {

            if(val === 'end'){
                bar.length && bar.removeAttr('animate_progress_id');

                if(value >= 100){
                    bar.removeAttr('animate_progress');
                }else{
                    bar.attr('animate_progress', value);
                }
                callFunc && callFunc();
            }else{
                if(lastVal != val){
                    if(textEle.length){
                        textEle.text(val);
                    }
                    stepFunc && stepFunc(val);
                }
                bar.length && bar.width(Math.max(val, 3)+'%');
                lastVal = val;
            }
        });
        bar.attr('animate_progress_id', autoID);
    }
