/**
 * ES Module 桥接层。
 * ksa.js 是 UMD 风格的纯脚本（普通 <script> 预加载友好），不含 export。
 * 这里通过 side-effect import 执行 ksa.js，然后导出全局 KSA，
 * 让 Vite/ES Module 环境下的 import KSA from '.../ksa.js' 继续可用。
 */
import './ksa.js';
const KSA = globalThis.KSA;
KSA.requireDir = new URL('./module/', import.meta.url).href;
const debug = KSA.debug;
const debugTime = KSA.debugTime;
export {debug, debugTime};
export default KSA;
