import { spawn } from "node:child_process";
const CHROME = "/root/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux-arm64/chrome-headless-shell";
const PORT = 9336;
const chrome = spawn(CHROME, ["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--remote-debugging-port="+PORT,"--window-size=390,844","about:blank"], {stdio:"ignore"});
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let target;
for (let i=0;i<40;i++){ try{ const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); target = l.find(t=>t.type==='page'); if(target) break; }catch{} await sleep(250); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
let id=0; const pend=new Map(); const errs=[];
ws.onmessage = ev => { const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);return;} if(m.method==='Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text); };
const send=(method,params={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async(e)=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true}); if(r.result?.exceptionDetails) return 'ERR: '+(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text); return r.result?.result?.value;};
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://127.0.0.1:8124/index.html'});
for (let i=0;i<60;i++){ if (await ev("!!(window.FSEstado && window.FSCheckout && document.getElementById('ckForm'))")) break; await sleep(200); }
console.log('app lista:', await ev("!!(window.FSEstado && window.FSCheckout && window.FSAuth)"));
// ——— compra completa ———
await ev("(function(){ var S=FSEstado.S; S.cart=[{clave:'af1|38|0',id:'af1',talla:'38',cw:0,qty:1}]; FSEstado.guardarCarrito(); FSCarrito.pintar(); FSRouter.ir('home'); })()");
await sleep(200);
await ev("FSRouter.ir('carrito')"); await sleep(500);
console.log('vista carrito:', await ev("document.querySelector('.fs-vista.activa')?.id"), '|', await ev("document.getElementById('cartTitulo').textContent"));
await ev("document.getElementById('btnCheckout').click()"); await sleep(500);
console.log('vista checkout:', await ev("document.querySelector('.fs-vista.activa')?.id"), '| total:', await ev("document.getElementById('ckTotal')?.textContent"));
await ev(`(function(){
  document.getElementById('ckNombre').value='María González';
  document.getElementById('ckCorreo').value='maria@correo.cl';
  document.getElementById('ckTelefono').value='+56 9 1234 5678';
  document.getElementById('ckConfirmar').click();
})()`);
await sleep(1700);
console.log('COMPRA COMPLETA →', await ev("document.querySelector('.fs-vista.activa')?.id"), '| nº:', await ev("(document.getElementById('cfNumero')||{}).textContent"), '| total:', await ev("(document.getElementById('cfTotal')||{}).textContent"), '| carrito:', await ev("FSEstado.S.cart.length"));
// ——— compra fallida ———
await ev("(function(){ var S=FSEstado.S; S.cart=[{clave:'nb530|39|0',id:'nb530',talla:'39',cw:0,qty:1}]; FSEstado.guardarCarrito(); FSCarrito.pintar(); FSRouter.ir('checkout'); })()");
await sleep(500);
await ev(`(function(){
  document.getElementById('ckNombre').value='María González';
  document.getElementById('ckCorreo').value='maria@correo.cl';
  document.getElementById('ckTelefono').value='+56 9 1234 5678';
  var t=document.querySelector('input[name="ckPago"][value="tarjeta"]'); t.checked=true; t.dispatchEvent(new Event('change',{bubbles:true}));
})()`);
await sleep(200);
await ev(`(function(){ document.getElementById('ckTarjeta').value='4111 1111 1111 0002'; document.getElementById('ckConfirmar').click(); })()`);
await sleep(1700);
console.log('COMPRA FALLIDA →', await ev("document.querySelector('.fs-vista.activa')?.id"), '| motivo:', await ev("(document.getElementById('cfFalloMotivo')||{}).textContent"), '| carrito conservado:', await ev("FSEstado.S.cart.length"));
console.log('errores consola:', errs.length?errs:'ninguno');
ws.close(); chrome.kill('SIGKILL'); process.exit(0);
