// Test a real directory import and measure the browser's rendered grid.
// This fixture contains no code from the projects used for manual testing.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {pathToFileURL}=require("node:url");
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium"});
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"roll-parallel-"));
 try{
 fs.mkdirSync(path.join(root,"src"));
 fs.writeFileSync(path.join(root,"src/App.vue"),`<template>
 <main><div v-if="open" class="cover">closed</div><div class="filters"><button>全部</button><button>我的</button><button>分享</button><button>公开</button></div>
 <div class="card-grid">
 <article v-for="doc in docs" class="doc-card"><h2>{{doc.title}}</h2>
 <div class="card-actions"><button>移动</button><button>分享</button></div></article>
 </div></main></template>
 <script setup>const open=ref(false)</script>
 <style scoped>
 .cover{position:fixed;inset:0}
 .card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
 .filters,.card-actions{display:flex;gap:8px}
 .doc-card{border:1px solid grey;padding:10px}
 </style>`);
 fs.writeFileSync(path.join(root,"src/Other.tsx"),`function Helper(){return <button>Helper</button>}
 const Screen=()=>{return <Form><Form.Item label="口令"><Input.Password/></Form.Item><Button>登录</Button></Form>}
 export default Screen;`);
 const p=await b.newPage({locale:"zh-CN",offline:true,viewport:{width:1440,height:960}});
 p.setDefaultTimeout(5000);
 const errors=[];
 p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.on("pageerror",e=>errors.push(e.message));
 const url=pathToFileURL("index.html").href;
 const load=async()=>{await p.goto(url);await p.setInputFiles("#folderPicker",root);await p.waitForSelector("#roll:enabled")};
 await load();
 const original=p.frameLocator("#viewport iframe");
 assert.equal(await original.locator(".cover").count(),0);
 assert.equal(await original.locator(".doc-card").count(),3);
 await p.click("#quadToggle");
 const ready=()=>p.waitForFunction(()=>document.querySelectorAll("#quad section[data-ready=true]").length===4);
 await ready();
 for(const width of [1440,1024,390]){
  await p.setViewportSize({width,height:960});
  for(let i=0;i<5;i++){
   await p.click("#roll");await ready();
   const result=await p.locator("#quad iframe").evaluateAll(frames=>frames.map(frame=>{
    const d=frame.contentDocument, rects=s=>[...d.querySelectorAll(s)].map(e=>e.getBoundingClientRect());
    const cards=rects(".doc-card"),filters=rects(".filters button"),actions=rects(".card-actions button");
    const beside=(a,b)=>Math.abs(a.top-b.top)<2&&a.right<=b.left+1;
    const aligned=arr=>arr.every((r,j)=>r.width>0&&r.height>0&&(!j||beside(arr[j-1],r)));
    return {cards:cards.length===3&&cards.every(r=>r.width>0&&Math.abs(r.width-cards[0].width)<2&&Math.abs(r.height-cards[0].height)<2)&&(d.documentElement.clientWidth<800||aligned(cards)),filters:filters.length===4&&aligned(filters),actions:actions.length===6&&actions.every((r,j)=>!(j%2)||beside(actions[j-1],r)),fits:d.documentElement.scrollWidth<=d.documentElement.clientWidth+1};
   }));
   assert.equal(result.length,4);
   for(const r of result)assert.deepEqual(r,{cards:true,filters:true,actions:true,fits:true});
  }
 }
 await p.setViewportSize({width:1440,height:960});
 for(let i=0;i<4;i++){
  const slot=p.locator("#quad section").nth(i),btn=slot.frameLocator("iframe").locator(".card-actions button").first();
  await btn.click();
  await slot.locator(".rui-response aside p").waitFor();
  if(i===1)await slot.locator(".rui-response button.primary").click();
  await slot.locator(".rui-response button.close").click();
 }
 await p.locator(".pick").first().click();
 await original.locator(".card-actions button").first().click({button:"right"});
 assert.match(await p.innerText("#nlock"),/1/);
 await load();await p.click("#change");await p.getByText("src/Other.tsx",{exact:true}).click();
 await original.locator('input[type=password]').waitFor();
 assert.equal(await original.locator("button").innerText(),"登录");
 assert.deepEqual(errors,[]);
 console.log("Parallel cards, filters, actions, locks and component selection PASS")
 }finally{await b.close();fs.rmSync(root,{recursive:true,force:true})}
})();
