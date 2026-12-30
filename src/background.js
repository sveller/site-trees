const tst = (type, args={}) => browser.runtime.sendMessage("treestyletab@piro.sakura.ne.jp",{type,...args});
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
const marker = "siteTreesDomain";
let running=false, status="", stop=false;
function site(tab){
  if(tab.pinned || !/^https?:\/\//i.test(tab.url)) return;
  const host=new URL(tab.url).hostname.replace(/\.$/,"");
  const domain=tldts.getDomain(host,{allowPrivateDomains:true}) || host;
  return ["youtu.be","youtube-nocookie.com"].includes(domain)?"youtube.com":domain;
}
async function plan(tabs,parents){
  const groups=new Map();
  let read=0;
  for(const tab of tabs){
    if(++read%150===0) await pause(0);
    const key=site(tab);
    if(!key) continue;
    if(!groups.has(key)) groups.set(key,{key,ids:[],parent:parents.get(key)});
    groups.get(key).ids.push(tab.id);
  }
  const list=[...groups.values()].filter(g=>g.parent || g.ids.length>1);
  const names=new Set();
  for(const g of list){
    const name=tldts.getDomainWithoutSuffix(g.key,{allowPrivateDomains:true}) || g.key;
    g.title=names.has(name)?g.key:name;
    names.add(name);
  }
  return list;
}
async function scan(windowId){
  const tabs=await browser.tabs.query({windowId});
  const parents=new Map();
  for(const tab of tabs){
    if(!tab.pinned && /^moz-extension:\/\/[^/]+\/resources\/group-tab\.html/.test(tab.url)){
      const key=await browser.sessions.getTabValue(tab.id,marker);
      if(key && !parents.has(key) && /group-tab/i.test(tab.url)) parents.set(key,tab.id);
    }
  }
  return {tabs,list:await plan(tabs,parents)};
}
async function tree(tabs){
  const ids=tabs.map(t=>t.id);
  const rows=await tst("get-tree-structure",{tabs:ids});
  if(!Array.isArray(rows)||rows.length!==ids.length) throw Error("Tree Style Tab is not ready. Wait for tabs to restore and retry.");
  let root=0;
  const links=new Map();
  rows.forEach(({parent},i)=>{
    if(parent===-1) root=i;
    else if(Number.isInteger(parent)&&parent>=0&&root+parent<i) links.set(ids[i],ids[root+parent]);
    else throw Error("Unexpected tree structure. Update Tree Style Tab and retry.");
  });
  return links;
}
function checkpoint(){if(stop) throw Error("Stopped. Completed changes remain in place.")}
async function run(windowId){
  let delay=35, chunkSize=0;
  // Only one mutation in flight. Slow down after expensive calls or timer lag.
  async function mutate(type,args){
    checkpoint();
    const size=args.tabs?.length || 1;
    if(chunkSize+size>50){
      await pause(750);
      checkpoint();
      chunkSize=0;
    }
    chunkSize+=size;
    const before=Date.now();
    const result=await tst(type,args);
    const elapsed=Date.now()-before;
    const wait=type==="group-tabs"?Math.max(200,delay):delay;
    const then=Date.now();
    await pause(wait);
    delay=elapsed>180 || Date.now()-then>wait+80 ?
      Math.min(600,delay*2) : Math.max(35,delay-5);
    return result;
  }
  async function validate(id,key){
    const tab=await browser.tabs.get(id);
    if(tab.windowId!==windowId || site(tab)!==key)
      throw Error("A tab changed during grouping. Review the window and retry.");
  }
  try{
    status="Reading tree…";
    const {tabs,list}=await scan(windowId);
    if(!list.length){status="No repeated sites found.";return}
    const links=await tree(tabs);
    const targets=new Map();
    for(const group of list) for(const id of group.ids) targets.set(id,group.parent);
    // Work from leaves upwards so unrelated descendants never travel with a page.
    let count=0;
    for(const [child,parent] of [...links].reverse()){
      if(!targets.has(parent) && (!targets.has(child)||targets.get(child)===parent)) continue;
      checkpoint();
      status="Separating nested tabs · "+(++count);
      if(!await mutate("detach",{tab:child})) throw Error("Could not detach a tab. Check Tree Style Tab.");
      links.delete(child);
    }
    let done=0;
    for(const g of list){
      checkpoint();
      status=(done+1)+" / "+list.length+" · "+g.key+" ("+g.ids.length+")";
      const label=status;
      let index=0;
      if(!g.parent){
        const seed=g.ids.slice(0,8);
        for(const id of seed) await validate(id,g.key);
        const group=await mutate("group-tabs",{tabs:seed,title:g.title,temporary:false,temporaryAggressive:false});
        if(!group?.id) throw Error("Could not create "+g.key);
        g.parent=group.id;
        await browser.sessions.setTabValue(group.id,marker,g.key);
        index=seed.length;
      }
      let previous=index?g.ids[index-1]:undefined;
      for(;index<g.ids.length;index++){
        checkpoint();
        const child=g.ids[index];
        if(links.get(child)!==g.parent){
          status=label+" - tab "+(index+1);
          await validate(child,g.key);
          if(!await mutate("attach",{child,parent:g.parent,insertAfter:previous}))
            throw Error("Could not attach a tab to "+g.key);
        }
        previous=child;
      }
      if(++done%25===0) await pause(300);
    }
    checkpoint();
    status="Checking results…";
    await pause(350);
    const result=await tree(await browser.tabs.query({windowId}));
    let missed=0;
    for(const g of list) for(const id of g.ids) if(result.get(id)!==g.parent) missed++;
    status=missed?missed+" tabs could not be verified. Review the tree and retry.":targets.size+" tabs verified in "+done+" site groups.";
  }catch(e){status=stop?"Stopped. Completed changes remain. Run again to continue.":e.message+" Check that Tree Style Tab is enabled. Changes may be partial."}
  finally{running=false;browser.browserAction.setBadgeText({text:""})}
}
function start(id){
  if(running)return;
  running=true;stop=false;
  browser.browserAction.setBadgeText({text:"…"});
  run(id);
}
function busy(){return running}
function progress(){return status}
function cancel(){stop=true}


