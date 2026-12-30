const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
let tabs,links,markers,created;
const browser={tabs:{query:async()=>tabs.slice(),get:async id=>({...tabs.find(t=>t.id===id),windowId:1})},sessions:{getTabValue:async id=>markers.get(id),setTabValue:async(id,k,v)=>markers.set(id,v)},browserAction:{setBadgeText(){}},runtime:{async sendMessage(_,m){
 switch(m.type){
 case "get-tree-structure":{
 let root=0;const indices=new Map(m.tabs.map((id,i)=>[id,i]));
 return m.tabs.map((id,i)=>{
 if(!links.has(id)){root=i;return {parent:-1}}
 return {parent:indices.get(links.get(id))-root};
 })}
 case "detach":return links.delete(m.tab);
 case "attach":{
 const t=tabs.find(t=>t.id===m.child);tabs.splice(tabs.indexOf(t),1);
 tabs.splice(tabs.findIndex(t=>t.id===m.parent)+1,0,t);links.set(m.child,m.parent);return true}
 case "group-tabs":{
 assert(m.tabs.length<=8);const id=5000+(++created),set=new Set(m.tabs);
 const chosen=tabs.filter(t=>set.has(t.id));tabs=tabs.filter(t=>!set.has(t.id));
 tabs.push({id,url:"moz-extension://tst/resources/group-tab.html"},...chosen);
 for(const t of chosen)links.set(t.id,id);
 return {id}}
 default:throw Error(m.type)
 }
}}};
const ctx=vm.createContext({browser,URL,setTimeout:f=>f()});
for(const f of ["tldts","background"])vm.runInContext(fs.readFileSync("src/"+f+".js","utf8"),ctx);
assert.equal(ctx.site({url:"https://music.youtube.com/watch"}),"youtube.com");
assert.equal(ctx.site({url:"https://youtu.be/v"}),"youtube.com");
assert.equal(ctx.site({url:"https://a.test.co.uk"}),"test.co.uk");
assert.equal(ctx.site({url:"https://facebook.com",pinned:true}),undefined);
(async()=>{
for(const n of [1,100,1500]){
 tabs=Array.from({length:3000},(_,id)=>({id,url:"https://www.site"+(id%n)+".com/"+id}));
 markers=new Map();links=new Map([[1,0],[2,1]]);created=0;
 await ctx.run(1);console.log(ctx.progress());assert.equal(created,n);assert.equal(links.size,3000);
 tabs.push({id:4000,url:"https://site0.com/new"});
 await ctx.run(1);console.log(ctx.progress());assert.equal(created,n);assert.equal(links.get(4000),5001);
 assert.match(ctx.progress(),/3001 tabs verified/);
}

tabs=Array.from({length:100},(_,id)=>({id,url:"https://example.org/"+id}));
markers=new Map();links=new Map();created=0;
const send=browser.runtime.sendMessage;
browser.runtime.sendMessage=async(addr,m)=>{
 const result=await send(addr,m);
 if(m.type==="attach")ctx.cancel();
 return result;
};
ctx.start(1);
while(ctx.busy())await new Promise(r=>setTimeout(r,1));
assert.equal(links.size,9);
assert.match(ctx.progress(),/Stopped/);
browser.runtime.sendMessage=send;
ctx.start(1);
while(ctx.busy())await new Promise(r=>setTimeout(r,1));
assert.equal(created,1);
assert.equal(links.size,100);
console.log("Stop and resume verified");
browser.runtime.sendMessage=async()=>[];
await ctx.run(1);
assert.match(ctx.progress(),/not ready/);
console.log("Incomplete tree rejected");
})();

