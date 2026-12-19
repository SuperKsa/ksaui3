/**
 * 创建 KSA 选择器、实例方法与静态工具方法
 * @param {Document} document 当前文档对象
 * @param {undefined} undefined 固定为 undefined，避免旧环境改写
 * @param {Object} K 实例方法承载对象，函数内部会初始化为原型对象
 * @returns {Function} $ 选择器及工具函数
 */
function $_KSA_$(document, undefined, K) {
    "use strict";
    // on 绑定事件时的登记表：DOM/对象 -> 完整事件名（含命名空间）-> 监听记录
    const bindEventData = new WeakMap();
    const objectIDs = new WeakMap();
