// node reports/interactive-time-delay/paint.mjs [gain] [dry]
// Measure image error at the three mirrors in the *same* running movie.
// Use the guarded browser, local release, no real telemetry or physical device.
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
import { loadPlaywright, resolveChromeBin } from '../../tools/lib/playwright.mjs';
import { pick } from '../../tools/lib/devices.mjs';
const file = fs.readFileSync('docs/index.html');
const server = http.createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html'}); r.end(file);});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({headless:true, executablePath:resolveChromeBin(),
  args:['--enable-webgl','--use-angle=metal','--ignore-gpu-blocklist','--hide-scrollbars']});
try {
  const page = await browser.newPage({viewport:pick('laptop')[0].viewport, deviceScaleFactor:1, colorScheme:'dark'});
  page.on('pageerror', e=>console.error(e.message));
  await page.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,opts) {
      return orig.call(this,type,/^webgl/.test(type)?{...opts,preserveDrawingBuffer:true}:opts);
    };
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/#k=*236&print=jets&tc=t2.1.0.1');
  await page.waitForFunction(()=>window.orbiflow?.jets()?.on && window.orbiflow.tc().index===2);
  const gain = Number(process.argv[2] ?? 1.2);
  await page.evaluate(k=>window.orbiflow.fluid.hold(k),gain);
  await page.evaluate(()=>window.orbiflow.tcCard('time'));
  const maps=[];
  // Three points suffice for an affine map in the plane. Verify with a fourth.
  for (let gen=0;gen<3;gen++) {
    await page.hover('.tc-gen[data-gen="'+gen+'"] .tc-name');
    await page.waitForTimeout(300);
    const pts=await page.evaluate(()=>window.orbiflow.tcCarry([[0,0],[100,0],[0,100],[100,100]]));
    const [a,b,c,d]=pts;
    assert.ok(d.every((x,i)=>Math.abs(b[i]+c[i]-a[i]-x)<1e-5));
    maps.push([a,b.map((x,i)=>(x-a[i])/100),c.map((x,i)=>(x-a[i])/100)]);
  }
  assert.equal(new Set(maps.map(q=>JSON.stringify(q))).size,3);
  await page.evaluate(()=>window.orbiflow.tcCard(false));
  if (await page.evaluate(()=>document.getElementById('stage2').dataset.fluidMode!=='draw')) await page.click('#draw-btn');
  await page.waitForFunction(()=>window.orbiflow.jets().clock>=18,null,{timeout:90000});
  const box=await page.locator('#stage2 canvas.fluid-gl').boundingBox();
  const at = (x,y)=>[box.x+box.width*x,box.y+box.height*y];
  await page.mouse.move(...at(0.42,0.44));
  await page.evaluate(maps=>{
    const canvas = document.querySelector('#stage2 canvas.fluid-gl');
    const api = window.orbiflow;
    const profiles = [[160,1.6],[480,0]].map(([w,blur])=>{
      const h=Math.round(w*canvas.clientHeight/canvas.clientWidth);
      const sx=w/canvas.clientWidth, sy=h/canvas.clientHeight;
      const buf=document.createElement('canvas');
      buf.width=w; buf.height=h;
      const g=buf.getContext('2d',{willReadFrequently:true});
      g.imageSmoothingQuality='high';
      if(blur) g.filter='blur('+blur+'px)';
      const pixels=[];
      for(let y=8;y<h-8;y+=2) for(let x=8;x<w-8;x+=2) {
        const xy=maps.map(([a,b,c])=>a.map((v,i)=>
          (v+b[i]*(x+.5)/sx+c[i]*(y+.5)/sy)*(i?sy:sx)-.5));
        if(xy.every(([u,v])=>u>=8 && v>=8 && u<w-9 && v<h-9)) pixels.push([4*(y*w+x),xy]);
      }
      if(!pixels.length) throw Error('empty overlap');
      const frames=[], rows=[];
      function sample(t) {
        g.drawImage(canvas,0,0,w,h);
        const px=g.getImageData(0,0,w,h).data;
        frames.push({t,px});
        if(frames.length<13) return;
        const older=frames.shift(), past=frames.at(-7);
        const sum=[0,0,0,0,0];
        for(const [i,xy] of pixels) for(let k=0;k<3;k++) {
          for(let m=0;m<3;m++) {
            const [u,v]=xy[m], x=Math.floor(u), y=Math.floor(v);
            const a=u-x, b=v-y, p=4*(y*w+x)+k;
            const value=(1-b)*((1-a)*px[p]+a*px[p+4])+b*((1-a)*px[p+4*w]+a*px[p+4*w+4]);
            sum[m]+=Math.abs(value-(m===1?px:past.px)[i+k]);
          }
          sum[3]+=Math.abs(px[i+k]-older.px[i+k]);
          sum[4]+=Math.abs(px[i+k]-past.px[i+k]);
        }
        rows.push({t,err:sum.map(x=>x/(3*pixels.length)),timing:Math.max(Math.abs(t-older.t-6),Math.abs(t-past.t-3))});
      }
      return {w,h,pixels:pixels.length,rows,sample};
    });
    const start=api.jets().clock;
    let n=0;
    window.traceDelay={profiles,start,initial:api.fluid.hold()};
    function tick() {
      const t=api.jets().clock;
      if(t>=start+0.5*n) { for(const p of profiles) p.sample(t); n++; }
      if(!window.traceDelay.done) requestAnimationFrame(tick);
    }
    tick();
  },maps);
  await page.waitForFunction(()=>window.orbiflow.jets().clock-window.traceDelay.start>=12,null,{timeout:60000});
  const mark=await page.evaluate(()=>window.orbiflow.jets().clock);
  if(process.argv[3]!=='dry') {
    await page.mouse.down();
    for(let i=1;i<=8;i++) await page.mouse.move(...at(.42+.021*i,.44+.014*i));
    await page.mouse.up();
  }
  const read=()=>page.evaluate(()=>({clock:window.orbiflow.jets().clock,splats:window.orbiflow.painted().splats, ...window.orbiflow.fluid().echoes}));
  const checks=[];
  for(const seconds of [1,4,7,10,13,16,19,24.6]) {
    await page.waitForFunction(t=>window.orbiflow.jets().clock>=t,mark+seconds,{timeout:45000});
    checks.push(await read());
  }
  const stats=await page.evaluate(mark=>{
    const a=window.traceDelay; a.done=true;
    return {build:window.__ORBIFLOW_BUILD__, start:a.start, mark, initial:a.initial, final:window.orbiflow.fluid.hold(),
      profiles:a.profiles.map(({w,h,pixels,rows})=>({w,h,pixels,
        bands:[-6,0,6,12,18].map(start=>{
          const values=rows.filter(r=>r.t-mark>=start && r.t-mark<start+6);
          return {start,n:values.length,errors:['a','b','c','round','plain'].map((_,i)=>
            +(values.reduce((s,r)=>s+r.err[i],0)/values.length).toFixed(3)),jitter:Math.max(...values.map(r=>r.timing))};
        })}))};
  },mark);
  console.log(JSON.stringify({gain,checks,...stats},null,2));
} finally {
  await browser.close();
  server.close();
}
