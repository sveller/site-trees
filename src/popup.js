const button=document.querySelector("button"), summary=document.querySelector("#summary");
(async()=>{
 const bg=await browser.runtime.getBackgroundPage();
 const {id}=await browser.windows.getCurrent();
 let available=false;
 async function preview(){
   const {list}=await bg.scan(id);
   available=list.length>0;
   summary.textContent=list.reduce((n,g)=>n+g.ids.length,0)+" tabs across "+list.length+" sites · "+list.filter(g=>!g.parent).length+" new groups";
   const section=document.querySelector("section");
   section.replaceChildren();
   for(const g of list.slice(0,50)){
     const row=document.createElement("div"),count=document.createElement("b");
     count.textContent=g.ids.length;
     row.append(count,g.key);
     section.append(row);
   }
   if(list.length>50)section.append("And "+(list.length-50)+" more sites");
 }
 function update(){
   const message=document.querySelector("#message");
   if(message.textContent!==bg.progress()) message.textContent=bg.progress();
   const action=bg.busy()?"Stop after current operation":"Group current window";
   if(button.textContent!==action) button.textContent=action;
   button.disabled=!bg.busy()&&!available;
 }
 button.onclick=()=>{if(bg.busy())bg.cancel();else bg.start(id);update()};
 if(!bg.busy())await preview();
 else summary.textContent="Grouping in progress";
 let active=bg.busy();
 update();
 setInterval(()=>{
   if(active&&!bg.busy())preview().catch(e=>summary.textContent=e.message);
   active=bg.busy();update();
 },300);
})().catch(e=>summary.textContent=e.message);

