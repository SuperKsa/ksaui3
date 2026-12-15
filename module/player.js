/**
* 初始化播放器
* @param mediaMap 需要播放的资源索引 {'音频标识':'播放地址'}
* @param loadCall 音频加载完成的回调函数
* @param errCall 音频加载失败的回调函数
*/
$.playerClass = class {
    /**
    * 初始化播放器
    * @param mediaMap 需要播放的资源索引 {'音频标识':'播放地址'}
    * @param loadCall 音频加载完成的回调函数
    * @param errCall 音频加载失败的回调函数
    */
    constructor(mediaMap, loadCall, errCall) {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.sounds = {};
        this.Playing = {}; //正在播放的对象
        this._loadCall = loadCall;
        this._errCall = errCall;
        this.permission = false; //是否获得用户交互授权
        this.loadSounds(mediaMap);
    }

    loadSound(url) {
        return fetch(url)
            .then(response => response.arrayBuffer())
            .then(buffer => this.audioContext.decodeAudioData(buffer));
    }

    loadSounds(sounds) {
        const soundUrls = Object.values(sounds);

        Promise.all(soundUrls.map(url => this.loadSound(url)))
            .then(audioBuffers => {
                Object.keys(sounds).forEach((key, index) => {
                    this.sounds[key] = audioBuffers[index];
                });
                console.log('所有音频已加载完毕');
                this._loadCall && this._loadCall();
            })
            .catch(error => {
                console.error('音频加载错误:', error);
                this._errCall && this._errCall();
            });
    }

    createPlayer(buffer, loopCount=1, onEndedCallback) {
        const self = this;
        let source = null;
        let played = 0;
        let stopped = false;

        const play = () => {
            if (stopped) {
                return;
            }
            const src = self.audioContext.createBufferSource();
            source = src;
            src.buffer = buffer;
            src.connect(self.audioContext.destination);
            src.loop = loopCount === -1;
            src.onended = () => {
                if (source === src) {
                    source = null;
                }
                if (stopped || src.loop) {
                    return;
                }
                played++;
                if (played < loopCount) {
                    play();
                } else {
                    onEndedCallback && onEndedCallback();
                }
            };
            src.start();
        };

        return {
            play,
            pause : () => self.audioContext.suspend(),
            resume : () => self.audioContext.resume(),
            stop : () => {
                stopped = true;
                source && source.stop();
            },
        };
    }

    /**
     * 播放音频
     * @param key 音频标识
     * @param loopCount 循环次数 -1=一直循环
     * @param call 播放完成回调函数
     * @param newPlay 是否全新播放
     * @returns {*}
     */
    play(key, loopCount=1, newPlay=false , call) {
        let self = this;
        function _pl(){
            if(!$.player.permission){
                return;
            }
            let obj = self.createPlayer(self.sounds[key], loopCount, () => {
                self.Playing[key] && delete self.Playing[key];
                call && call();
            });
            obj.play();
            return obj;
        }
        if (this.Playing[key]) {
            if (newPlay) {
                this.stop(key);
                this.Playing[key] = _pl();
            } else {
                this.Playing[key].resume();
            }
        } else {
            this.Playing[key] = _pl();
        }
        return this.Playing[key];
    }

    /**
     * 暂停
     * @param key
     */
    pause(key) {

        this.Playing[key] && this.Playing[key].pause();
    }

    /**
     * 继续播放
     * @param key 音频标识
     */
    resume(key) {
        this.Playing[key] && this.Playing[key].resume();
    }

    /**
     * 停止播放
     * @param key 音频标识
     */
    stop(key) {
        const player = this.Playing[key];
        if (!player) {
            return;
        }
        // stop 后实例不可恢复；删除映射，下一次 play 必须创建新的音源。
        // onended 可能同步回调并再次删除，重复调用也必须安全。
        delete this.Playing[key];
        player.stop();
    }
}
$.player = null;
$.playerInit = function (mediaMap, loadCall, errCall) {
    $.player = new $.playerClass(mediaMap, loadCall, errCall);
    $(document).click(function () {
        $.player.permission = true;
    });
    return $.player;
}

/**
 *
 * @param buffer
 * @param loopCount
 * @param initFunc
 * @param endCallback
 * @returns {player}
 */
$.playerBuffer = function (buffer, loopCount=1, initFunc, endCallback) {

    function player(){
        const self = this;

        this.loopCounter = 0;
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.playing = 0;
        this.currentTime = 0;
        this.startTime = 0;

        function createSource(){
            const src = self.audioContext.createBufferSource();
            self.source = src;
            src.buffer = buffer;
            src.connect(self.audioContext.destination);
            src.loop = loopCount === -1;
            src.onended = function () {
                if (self.source === src) {
                    self.source = null;
                }
                if (src.loop) {
                    return;
                }
                self.loopCounter++;
                if (self.loopCounter < loopCount) {
                    createSource();
                    self.source.start(0);
                } else {
                    self.playing = 0;
                    endCallback && endCallback.apply(self, [self]);
                }
            };
        }
        createSource();

        function getCurrentTime(){
            self.currentTime = self.audioContext.currentTime - self.startTime;
            self.playing && requestAnimationFrame(getCurrentTime);
        }

        this.play = (fromTime = 0, call) => {
            if(this.playing === 2){ //如果是暂停状态
                this.resume(); //继续播放
            }else if(!this.playing){
                if(!this.source){
                    this.loopCounter = 0;
                    createSource();
                }
                this.playing = 1;
                this.startTime = this.audioContext.currentTime - fromTime;
                this.source.start(0, fromTime);
                requestAnimationFrame(getCurrentTime);
                call && call.apply(self, [self]);
            }
          }

        this.pause = () => {
            this.playing = 2;
            this.audioContext.suspend();
        }

        this.resume = () => {
            this.audioContext.resume();
            if (this.playing === 2) {
                this.playing = 1;
            }
        }

        this.stop = () => {
            if (this.playing) {
                this.playing = 0;
                this.loopCounter = -99;
                if (this.source) {
                    this.source.onended = null;
                    this.source.stop();
                    this.source.disconnect();
                    this.source = null;
                }
            }
        }

        initFunc && initFunc.apply(this, [this]);

        return this;
    }

    return new player();
}