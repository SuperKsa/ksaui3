/**
 * WSS客户端
 * 保证websocket稳定连接，让业务专注完成自己的逻辑
 * wss消息非常密集，消息队列应该由业务自行维护
 */
class WSSClient {
    /**
     * 创建一个WebSocket客户端实例
     * @param {string} url WebSocket服务器的URL
     * @param {number} heartTime 心跳超时时间 秒
     * @param heartMark_ping
     * @param heartMark_pong
     */
    constructor(url, heartTime = 1, heartMark_ping='ping', heartMark_pong='pong') {
        this.url = url;
        this._heartMark_ping = heartMark_ping;
        this._heartMark_pong = heartMark_pong;
        this.websocket = null;
        this.pingInterval = null;
        this.reconnectDelay = 1000; // 重连延迟时间（毫秒）
        this.pingIntervalTime = heartTime * 1000; // 心跳间隔时间（毫秒）
        this.PongLastTime = 0; //心跳 Pong 最后应答时间
        this.PingLastTime = 0; //心跳 Ping 最后发送时间

        this.connectEd = false; // 是否已连接
        this.closed = false; // 是否由业务主动关闭
        this._state = 'idle'; // idle / connecting / open / reconnecting / closed
        this.reconnectTimer = null;
        this.connectCall = [];
        this.closeCall = [];
        this.messageCallback = [];
    }

    /**
     * 获取连接状态：idle / connecting / open / reconnecting / closed
     */
    state() {
        return this._state;
    }

    /**
     * 建立WebSocket连接
     */
    connect(callFunc) {
        this.closed = false;
        this._reconnectClear()._websocketClose(true)._stopHeartbeat();
        this._state = 'connecting';
        const socket = this.websocket = new WebSocket(this.url);

        socket.onopen = () => {
            if (socket !== this.websocket || socket._ksaStale) return; // 旧连接事件，忽略
            console.log('WebSocket 连接已建立');
            this.connectEd = true;
            this._state = 'open';
            this.PongLastTime = new Date().getTime();
            this.startHeartbeat();
            this.connectCall.forEach((func) => {
                func();
            });
            callFunc && callFunc();
        };

        socket.onclose = (e) => {
            if (socket !== this.websocket || socket._ksaStale) return; // 旧连接事件，忽略
            const closeCode = e.code;
            const closeReason = e.reason;
            console.warn(`WebSocket 连接已关闭 关闭代码：${closeCode}，关闭原因：${closeReason}`);
            this.connectEd = false;
            this._state = this.closed ? 'closed' : 'reconnecting';
            this._stopHeartbeat();
            if (!this.closed) this.reconnect();
            this.closeCall.forEach((func) => {
                func();
            });
        };

        socket.onmessage = (event) => {
            if (socket !== this.websocket || socket._ksaStale) return; // 旧连接事件，忽略
            if (event.data === this._heartMark_pong) {
                // 收到心跳应答
                this.connectEd = true;
                this.PongLastTime = new Date().getTime();
            } else {
                let message = {};
                try {
                    message = JSON.parse(event.data);
                    this.messageCallback.forEach((func) => {
                        try {
                            func(message);
                        }catch (es) {}
                    });
                } catch (e) {
                    console.error('消息回调报错', e)
                }


            }
        };
    }

    /**
     * 连接断开后自动重新连接
     */
    reconnect() {
        if (this.closed || this.reconnectTimer) return; // 已有待执行的重连

        this._state = 'reconnecting';
        console.log('尝试重新连接...');
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            if (!this.closed) this.connect();
        }, this.reconnectDelay);
    }

    /**
     * 清理重连
     * @returns {WSSClient}
     * @private
     */
    _reconnectClear() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        return this;
    }

    /**
     * 主动直接关闭连接
     * @returns {WSSClient}
     * @private
     */
    _websocketClose(stale) {
        if (this.websocket) {
            const socket = this.websocket;
            // 替换连接时标记旧实例，兼容 close() 内同步派发 onclose 的实现；
            // 主动 close() 不加标记，仍需向业务发送 onClose 通知。
            if (stale) {
                socket._ksaStale = true;
            }
            try {
                socket.close();
                this.connectEd = false;
            } catch { /* 旧连接已关闭 */
            }
        }
        return this;
    }

    /**
     * 启动心跳检测
     */
    startHeartbeat() {
        if (!this.pingIntervalTime) {
            return;
        }
        this._stopHeartbeat();
        const ths = this;
        this.pingInterval = setInterval(() => {
            let time = new Date().getTime();
            if (ths.connectEd && time - ths.PongLastTime > ths.pingIntervalTime * 5) {
                console.log('心跳超时，连接已断开', time - ths.PongLastTime);
                ths._websocketClose();
            }
            if (time - ths.PingLastTime > ths.pingIntervalTime) {
                ths.sendPing();
            }
        }, 1000);
    }

    /**
     * 停止心跳检测
     * @private
     */
    _stopHeartbeat() {
        if (this.pingInterval) {
            clearInterval(this.pingInterval);
            this.pingInterval = null;
        }
        return this;
    }

    /**
     * 设置接收消息的回调函数
     * @param {function} callback 收到消息时的回调函数
     */
    onMessage(callback) {
        typeof callback == 'function' && this.messageCallback.push(callback);
    }

    /**
     * 发送消息给WebSocket服务器
     * @param {Object} message 要发送的消息对象
     * @param call
     */
    send(message={}, call) {

        if (this.websocket?.readyState !== WebSocket.OPEN) {
            return false;
        }
        try {
            this.websocket.send(JSON.stringify(message));
            call && call();
            return true;
        }catch (e) {}
        return false;
    }

    /**
     * 发送心跳消息
     */
    sendPing() {
        if (this.websocket?.readyState === WebSocket.OPEN) {
            this.websocket.send(this._heartMark_ping);
            this.PingLastTime = new Date().getTime();
        } else {
            console.warn(`发送心跳 ${this._heartMark_ping} 连接已断开`);
        }
    }

    onConnect(func) {
        typeof func == 'function' && this.connectCall.push(func);
    }

    onClose(func) {
        typeof func == 'function' && this.closeCall.push(func);
    }

    /** 主动关闭：停止心跳与自动重连；再次 connect 可重新启用。 */
    close() {
        this.closed = true;
        this.connectEd = false;
        this._state = 'closed';
        this._reconnectClear()._stopHeartbeat()._websocketClose();
    }
}

/* 浏览器中 globalThis 即 window；Node/测试环境同样可用 */
if (typeof globalThis !== 'undefined' && globalThis.$) {
    globalThis.$.WSSClient = function (...args) {
        return new WSSClient(...args);
    };
}
