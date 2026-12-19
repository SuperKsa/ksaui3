function debug(data) {
    console.log.apply(this, arguments);//debug
}

const consoleGroupN = Object.create(null);

/**
 * 开始计时，并返回结束计时函数；相同 key 的多次调用分别编号
 * @param {String} key 计时标识
 * @returns {Function} 调用后结束并输出计时
 */
function debugTime(key) {
    consoleGroupN[key] = consoleGroupN[key] >= 0 ? consoleGroupN[key] + 1 : 0;
    key = key + '-' + consoleGroupN[key];
    console.time(key);
    return function () {
        console.timeEnd(key);
    };
}

