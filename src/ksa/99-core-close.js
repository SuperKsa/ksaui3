
    return $;
}

const KSA = $_KSA_$(document);
KSA.debug = debug;
KSA.debugTime = debugTime;

window.KSA = window.$ = KSA;
globalThis.KSA = globalThis.$ = KSA;