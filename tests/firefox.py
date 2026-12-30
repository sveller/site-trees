import sys,os,time,json
import tempfile
from selenium import webdriver
from selenium.webdriver.firefox.service import Service
o=webdriver.FirefoxOptions()
o.add_argument('-headless')
u='496af912-29cd-4574-90ff-133215603834'
o.set_preference("extensions.webextensions.uuids",json.dumps({"site-trees@slavka.local":u}))
import shutil,pathlib
temp=tempfile.TemporaryDirectory()
p=pathlib.Path(temp.name)/"testaddon"
shutil.copytree("src",p,dirs_exist_ok=True)
with (p/"background.js").open("a") as f:f.write("""
(async()=>{
await pause(3500);
const page=await browser.tabs.create({url:browser.runtime.getURL("popup.html")});
const log=async text=>browser.runtime.sendMessage({test:text}).catch(()=>{});
try{
for(let i=0;i<COUNT;i++){
 await browser.tabs.create({active:false,discarded:true,url:"https://"+(i%3?"www.youtube.com":"facebook.com")+"/"+i});
 if(i%50===0)await pause(150);if(i%50===0)await log('created '+i);
}
await pause(3000);
let last=Date.now(),max=0;
const timer=setInterval(()=>{let now=Date.now();max=Math.max(max,now-last);last=now},50);
for(let i=0;i<2;i++){
 start(page.windowId);
 while(busy()){await log(progress());await pause(500)}
 await log(progress()+" max interval "+max);await pause(2500);
}
clearInterval(timer);
await log("DONE "+progress()+" max interval "+max);
}catch(e){await log("DONE "+e)}
})();
""".replace("COUNT",sys.argv[1]))
with (p/"popup.js").open("a") as f:f.write("\nbrowser.runtime.onMessage.addListener(m=>{location.hash=m.test})")

with webdriver.Firefox(service=Service(),options=o) as d:
 for f in [sys.argv[2],str(p)]:
  print(d.install_addon(os.path.abspath(f),temporary=True))
 time.sleep(4)

 time.sleep(4)
 for h in d.window_handles:
  d.switch_to.window(h)
  print(d.current_url[:85])
  if "popup.html" in d.current_url:break
 prev=''
 for i in range(7200):
  from urllib.parse import unquote
  t=unquote(d.current_url.split("#")[-1])
  if t!=prev:print(t);prev=t;open('stress.log','a',encoding='utf8').write(t+'\n')
  if t.startswith('DONE'):
   assert t.startswith('DONE '+sys.argv[1]+' tabs verified in 2 site groups.'),t
   break
  time.sleep(.5)
 else:raise TimeoutError('Firefox grouping timed out')
