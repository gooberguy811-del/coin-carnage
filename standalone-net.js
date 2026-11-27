/* Coin-Op Carnage, standalone build: online rooms without claude.ai.
   Gives the arcade (and every game inside it) the same room interface it uses on claude.ai:
   join(name) -> a room with presence / peers / onPeers / leave.
   Transport is PeerJS (WebRTC). The first page to join a room name claims that name on the PeerJS
   broker and becomes the room's hub; everyone else connects to the hub, which relays presence so every
   page sees every other page. Games and parties are host-first, so the host is always the hub. */
(function(){
'use strict';
const PFX='coinopcarnage-v1-';
const PEERJS='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
let peerLib=null;
function loadPeer(){
  if(window.Peer)return Promise.resolve();
  if(peerLib)return peerLib;
  peerLib=new Promise((res,rej)=>{const s=document.createElement('script');s.src=PEERJS;
    s.onload=()=>window.Peer?res():rej(fail('upstream_error','The networking library did not start.'));
    s.onerror=()=>{peerLib=null;rej(fail('upstream_error','Could not load the networking library. Online play needs an internet connection.'));};
    (document.head||document.documentElement).appendChild(s);});
  return peerLib;
}
function fail(code,message){const e=new Error(message);e.code=code;return e;}
const clone=o=>JSON.parse(JSON.stringify(o==null?{}:o));
const NAME_RE=/^[a-z0-9][a-z0-9_.-]{0,47}$/;
const joined=new Map(); // name -> Promise<room>

function openRoom(name){
  return loadPeer().then(()=>new Promise((resolve,reject)=>{
    const st=new Map();                    // peer id -> {presence, obj}
    const hs=new Set();                    // {fn, err}
    const conns=new Map();                 // hub only: client id -> DataConnection
    const hubId=PFX+name;
    let mine={},myId=null,role=null,peer=null,conn=null,done=false,left=false,cur=Object.freeze([]),pend=null,timer=0;

    function snap(){cur=Object.freeze([...st.values()].map(v=>v.obj));}
    function queue(kind,obj){if(!pend){pend={joined:[],left:[],updated:[]};setTimeout(flush,16);}pend[kind].push(obj);}
    function flush(){const c=pend;pend=null;if(!c||left)return;const ch=Object.freeze({peers:cur,joined:c.joined,left:c.left,updated:c.updated});
      for(const h of [...hs]){try{h.fn(ch);}catch(e){console.error(e);}}}
    function setP(id,pr){const presence=Object.freeze(clone(pr)),had=st.has(id);
      const obj=Object.freeze({peer:id,by:null,isMe:id===myId,sameTab:id===myId,kind:'viewer',guest:false,presence,updatedAt:Date.now()});
      st.set(id,{presence,obj});snap();queue(had?'updated':'joined',obj);}
    function drop(id){const v=st.get(id);if(!v)return;st.delete(id);snap();queue('left',v.obj);}
    function admitted(){if(done)return;done=true;clearTimeout(timer);resolve(api);}
    function refuse(msg){if(done)return;done=true;clearTimeout(timer);try{peer&&peer.destroy();}catch(e){}joined.delete(name);reject(fail('upstream_error',msg||'Could not reach that room. Try again.'));}
    function ended(){ // the hub is gone: everyone else left with it
      if(left)return;for(const id of [...st.keys()])if(id!==myId)drop(id);}
    const keepAlive=p=>p.on('disconnected',()=>{if(!left){try{p.reconnect();}catch(e){}}});

    function asHub(){
      role='hub';myId=hubId;setP(myId,mine);keepAlive(peer);
      peer.on('connection',c=>{
        c.on('open',()=>{conns.set(c.peer,c);const all={};for(const [id,v] of st)all[id]=v.presence;try{c.send({t:'all',all});}catch(e){}});
        c.on('data',d=>{if(!d||typeof d!=='object'||d.t!=='p'||!conns.has(c.peer))return;setP(c.peer,d.pr);
          for(const [id,o] of conns)if(id!==c.peer&&o.open){try{o.send({t:'p',id:c.peer,pr:d.pr});}catch(e){}}});
        const bye=()=>{if(!conns.has(c.peer))return;conns.delete(c.peer);drop(c.peer);for(const o of conns.values())if(o.open){try{o.send({t:'bye',id:c.peer});}catch(e){}}};
        c.on('close',bye);c.on('error',bye);
      });
      admitted();
    }
    function asClient(){
      role='client';peer=new window.Peer({debug:0});keepAlive(peer);
      peer.on('open',id=>{
        myId=id;conn=peer.connect(hubId,{reliable:true,serialization:'json'});
        conn.on('data',d=>{if(!d||typeof d!=='object')return;
          if(d.t==='all'){for(const k in d.all)if(k!==myId)setP(k,d.all[k]);setP(myId,mine);try{conn.send({t:'p',pr:mine});}catch(e){}admitted();}
          else if(d.t==='p'&&d.id!==myId)setP(d.id,d.pr);
          else if(d.t==='bye')drop(d.id);});
        conn.on('close',()=>{if(!done)refuse();else ended();});
        conn.on('error',()=>{if(!done)refuse();else ended();});
      });
      peer.on('error',()=>{if(!done)refuse();else ended();});
    }

    const api={name,
      presence(patch){
        if(left)return Promise.reject(fail('invalid_argument','You already left this room.'));
        let p;try{p=clone(patch);}catch(e){return Promise.reject(fail('invalid_argument','Presence must be plain JSON.'));}
        for(const k in p){if(p[k]===null)delete mine[k];else mine[k]=p[k];}
        mine=Object.assign({},mine);
        if(myId&&done)setP(myId,mine);
        if(role==='hub'){for(const o of conns.values())if(o.open){try{o.send({t:'p',id:myId,pr:mine});}catch(e){}}}
        else if(conn&&conn.open){try{conn.send({t:'p',pr:mine});}catch(e){}}
        return Promise.resolve();},
      peers(){return cur;},
      onPeers(fn,err){if(typeof fn!=='function')throw new TypeError('onPeers needs a function');const h={fn,err};hs.add(h);
        setTimeout(()=>{if(hs.has(h)&&!left){try{fn(Object.freeze({peers:cur,joined:cur,left:[],updated:[]}));}catch(e){console.error(e);}}},0);
        return ()=>{hs.delete(h);};},
      on(){return ()=>{};},
      emit(){return Promise.resolve();},
      connected(){return !left;},
      onConnection(fn){setTimeout(()=>{try{fn(!left);}catch(e){}},0);return ()=>{};},
      leave(){if(left)return Promise.resolve();left=true;hs.clear();joined.delete(name);
        try{for(const o of conns.values())o.close();}catch(e){}try{conn&&conn.close();}catch(e){}try{peer&&peer.destroy();}catch(e){}
        return Promise.resolve();}
    };

    timer=setTimeout(()=>refuse('The connection timed out. Try again.'),15000);
    // claim the room name; if someone already holds it, they are the hub and we connect to them
    peer=new window.Peer(hubId,{debug:0});
    let claimed=false;
    peer.on('open',()=>{claimed=true;asHub();});
    peer.on('error',e=>{
      if(claimed){if(e&&e.type==='peer-unavailable')return;return;}
      if(e&&e.type==='unavailable-id'){try{peer.destroy();}catch(_){}asClient();}
      else refuse('Could not reach the online service. Check your internet connection.');
    });
  }));
}

/* the "lobby" room: in the standalone build only you are in it; rooms you join are separate */
const me='you';
const selfPeer=()=>Object.freeze({peer:me,by:null,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:Object.freeze(clone(basePresence)),updatedAt:Date.now()});
let basePresence={},baseSnap=Object.freeze([selfPeer()]);
const lobby=Object.freeze({
  join(name){
    if(typeof name!=='string'||!NAME_RE.test(name))return Promise.reject(fail('invalid_argument','Room names use a-z, 0-9, dot, dash and underscore.'));
    if(joined.has(name))return joined.get(name);
    const p=openRoom(name);joined.set(name,p);p.catch(()=>joined.delete(name));return p;},
  presence(patch){const p=clone(patch);for(const k in p){if(p[k]===null)delete basePresence[k];else basePresence[k]=p[k];}baseSnap=Object.freeze([selfPeer()]);return Promise.resolve();},
  peers(){return baseSnap;},
  onPeers(fn){setTimeout(()=>{try{fn(Object.freeze({peers:baseSnap,joined:baseSnap,left:[],updated:[]}));}catch(e){}},0);return ()=>{};},
  on(){return ()=>{};},
  emit(){return Promise.resolve();},
  connected(){return true;},
  onConnection(fn){setTimeout(()=>{try{fn(true);}catch(e){}},0);return ()=>{};},
});
window.claude={use(n){return Promise.resolve(n==='room'?lobby:null);}};
})();
