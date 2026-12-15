function Recorder(stream, config) {
    config = config || {};
    config.sampleBits = config.sampleBits || 16; //采样数位 8, 16
    config.sampleRate = config.sampleRate || 16000; //采样率16khz

    const context = new (window.AudioContext || window.webkitAudioContext)();
    const audioInput = context.createMediaStreamSource(stream);
    const createScript = context.createScriptProcessor || context.createJavaScriptNode;
    const recorder = createScript.apply(context, [4096, 1, 1]);

    const audioData = {
        size: 0, //录音文件长度
        buffer: [], //录音缓存
        inputSampleRate: context.sampleRate, //输入设备采样率，compress 据此计算降采样步长
        inputSampleBits: 16, //采集缓冲始终按 Float32 处理，输出位深由 outputSampleBits 决定
        outputSampleRate: config.sampleRate, //输出采样率
        outputSampleBits: config.sampleBits, //输出采样数位 8, 16
        input(data) {
            this.buffer.push(new Float32Array(data));
            this.size += data.length;
        },
        compress() {
            //合并压缩
            //合并
            const data = new Float32Array(this.size);
            let offset = 0;
            for (let i = 0; i < this.buffer.length; i++) {
                data.set(this.buffer[i], offset);
                offset += this.buffer[i].length;
            }
            // 按输入/输出采样率比例 nearest-neighbor 抽稀。
            // 长度必须取整；不能用 parseInt(比例)，否则 4096/3 这类块会得到非整数长度或比例 0。
            const rateRatio = this.inputSampleRate / this.outputSampleRate;
            const length = Math.max(0, Math.floor(data.length / rateRatio));
            const result = new Float32Array(length);
            for (let i = 0; i < length; i++) {
                const sourceIndex = Math.min(data.length - 1, Math.floor(i * rateRatio));
                result[i] = data[sourceIndex];
            }
            return result;
        },
        encodeWAV() {
            // compress 已按 input/output 采样率抽稀，WAV 头必须声明输出采样率。
            // 输出位深只允许 8/16，不能再与固定为 16 的采集位深取 min 后改变用户选择。
            const sampleRate = this.outputSampleRate;
            const sampleBits = this.outputSampleBits === 8 ? 8 : 16;
            const bytes = this.compress();
            const dataLength = bytes.length * (sampleBits / 8);
            const buffer = new ArrayBuffer(44 + dataLength);
            const data = new DataView(buffer);

            const channelCount = 1; //单声道
            let offset = 0;

            const writeString = (str) => {
                for (let i = 0; i < str.length; i++) {
                    data.setUint8(offset + i, str.charCodeAt(i));
                }
            };

            // 资源交换文件标识符
            writeString('RIFF');
            offset += 4;
            // 下个地址开始到文件尾总字节数,即文件大小-8
            data.setUint32(offset, 36 + dataLength, true);
            offset += 4;
            // WAV文件标志
            writeString('WAVE');
            offset += 4;
            // 波形格式标志
            writeString('fmt ');
            offset += 4;
            // 过滤字节,一般为 0x10 = 16
            data.setUint32(offset, 16, true);
            offset += 4;
            // 格式类别 (PCM形式采样数据)
            data.setUint16(offset, 1, true);
            offset += 2;
            // 通道数
            data.setUint16(offset, channelCount, true);
            offset += 2;
            // 采样率,每秒样本数,表示每个通道的播放速度
            data.setUint32(offset, sampleRate, true);
            offset += 4;
            // 波形数据传输率 (每秒平均字节数) 单声道×每秒数据位数×每样本数据位/8
            data.setUint32(
                offset,
                channelCount * sampleRate * (sampleBits / 8),
                true
            );
            offset += 4;
            // 快数据调整数 采样一次占用字节数 单声道×每样本的数据位数/8
            data.setUint16(offset, channelCount * (sampleBits / 8), true);
            offset += 2;
            // 每样本数据位数
            data.setUint16(offset, sampleBits, true);
            offset += 2;
            // 数据标识符
            writeString('data');
            offset += 4;
            // 采样数据总数,即数据总大小-44
            data.setUint32(offset, dataLength, true);
            offset += 4;
            // 写入采样数据
            if (sampleBits === 8) {
                for (let i = 0; i < bytes.length; i++, offset++) {
                    const s = Math.max(-1, Math.min(1, bytes[i]));
                    // 8 位 PCM 是无符号数据：-1 -> 0，0 -> 128，1 -> 255。
                    const val = Math.round((s + 1) * 127.5);
                    data.setUint8(offset, Math.max(0, Math.min(255, val)));
                }
            } else {
                for (let i = 0; i < bytes.length; i++, offset += 2) {
                    const s = Math.max(-1, Math.min(1, bytes[i]));
                    data.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
                }
            }

            return new Blob([data], {type: 'audio/wav'});
        },
    };

    //开始录音
    this.start = () => {
        audioData.buffer = [];
        audioData.size = 0;
        audioInput.connect(recorder);
        recorder.connect(context.destination);
    };

    //停止并断开采集与处理节点，避免停止后仍持有麦克风输入。
    this.stop = () => {
        recorder.disconnect();
        audioInput.disconnect();
    };

    //获取音频文件
    this.getBlob = () => {
        this.stop();
        return audioData.encodeWAV();
    };

    //回放
    this.play = (audio) => {
        const blob = this.getBlob();
        audio.src = URL.createObjectURL(blob);
    };

    //音频采集
    recorder.onaudioprocess = (e) => {
        audioData.input(e.inputBuffer.getChannelData(0));
        //record(e.inputBuffer.getChannelData(0));
    };
}
