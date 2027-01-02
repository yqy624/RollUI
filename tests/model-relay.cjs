// This test has no real upstream. Only listen on loopback.
const assert = require("node:assert/strict");
const http=require("node:http");
const {destination,relay}=require("../bin/model-relay.cjs");
const listen=server=>new Promise(resolve=>server.listen(0,"127.0.0.1",()=>resolve("http://127.0.0.1:"+server.address().port)));
(async()=>{
 for(const url of ["ftp://192.168.0.1/v1","http://example.invalid/v1","http://100.63.0.1/v1","http://100.128.0.1/v1","http://192.168.0.1/other","http://user:pass@192.168.0.1/v1","http://192.168.0.1/v1?q=1"])assert.throws(()=>destination(url));
 for(const [input,expected] of [
  ["http://localhost:11434/v1","http://localhost:11434/v1/chat/completions"],
  ["http://127.0.0.1:11434/v1","http://127.0.0.1:11434/v1/chat/completions"],
  ["http://[::1]:11434/v1","http://[::1]:11434/v1/chat/completions"],
  ["http://100.88.12.34:12891/v1","http://100.88.12.34:12891/v1/chat/completions"],
  ["http://workstation.local:11434/v1","http://workstation.local:11434/v1/chat/completions"],
  ["http://host.docker.internal:11434/v1","http://host.docker.internal:11434/v1/chat/completions"],
  ["https://api.openai.com/v1","https://api.openai.com/v1/chat/completions"],
  ["https://gateway.example.com/compatible-mode/v1","https://gateway.example.com/compatible-mode/v1/chat/completions"],
 ])assert.equal(destination(input),expected);
 const calls=[];
 const upstream=http.createServer(async(req,res)=>{
  const data=[];
  for await(const chunk of req)data.push(chunk);
  const json=JSON.parse(Buffer.concat(data));
  calls.push({url:req.url,key:req.headers.authorization,body:json});
  if(json.model==="redirect")return res.writeHead(302,{location:"/wrong"}).end();
  res.end(JSON.stringify({choices:[{message:{content:"{}"}}]}));
 });
 const target=destination(await listen(upstream)+"/v1");
 const proxy=http.createServer((req,res)=>relay(req,res,target));
 try{
  const origin=await listen(proxy);
  const headers={"content-type":"application/json",origin,"X-RollUI-Model":"confirmed",authorization:"ignored"};
  const payload={model:"demo",stream:false,messages:[{role:"system",content:"demo"},{role:"user",content:"example"}]};
  const send=(custom={},patch={})=>fetch(origin+"/model/chat/completions",{method:"POST",headers:{...headers,...custom},body:JSON.stringify({...payload,...patch})});
  assert.equal((await send({origin:"null"})).status,403);
  assert.equal((await send({"X-RollUI-Model":"no"})).status,403);
  assert.equal((await send({}, {stream:true})).status,400);
  assert.equal(calls.length,0);
  const response=await send();
  assert.equal((await response.json()).choices[0].message.content,"{}");
  assert.deepEqual(calls,[{url:"/v1/chat/completions",key:undefined,body:payload}]);
  assert.equal((await send({}, {model:"redirect"})).status,502);
  assert.equal(calls.length,2);
  console.log("Explicit model relay, origin, credentials and redirects PASS");
 }finally{proxy.close();upstream.close()}
})();
