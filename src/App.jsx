import React,{useEffect,useRef,useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import {SUPABASE_URL,SUPABASE_ANON_KEY,NAMES} from './config.js';
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const COLORS=['#e11d48','#059669','#d97706','#2563eb','#7c3aed','#db2777','#0d9488'];
const store={get:()=>{try{return JSON.parse(localStorage.getItem('ss')||'null')}catch{return null}},set:v=>localStorage.setItem('ss',JSON.stringify(v)),clear:()=>localStorage.removeItem('ss')};

function Fx({burst}){ // snow + confetti
  const ref=useRef(),conf=useRef([]);
  useEffect(()=>{if(burst)for(let i=0;i<110;i++)conf.current.push({x:innerWidth/2,y:innerHeight/2,vx:(Math.random()-.5)*14,vy:-Math.random()*13-2,c:COLORS[i%7],l:90})},[burst]);
  useEffect(()=>{const c=ref.current,x=c.getContext('2d');c.width=innerWidth;c.height=innerHeight;
    const s=Array.from({length:70},()=>({x:Math.random()*c.width,y:Math.random()*c.height,r:Math.random()*2.5+.8,v:Math.random()+.4,d:Math.random()*6}));let id,t=0;
    const f=()=>{t+=.02;x.clearRect(0,0,c.width,c.height);x.fillStyle='rgba(255,255,255,.8)';
      s.forEach(p=>{p.y+=p.v;p.x+=Math.sin(t+p.d)*.5;if(p.y>c.height){p.y=-5;p.x=Math.random()*c.width}x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill()});
      conf.current=conf.current.filter(p=>p.l-->0);conf.current.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.35;x.fillStyle=p.c;x.fillRect(p.x,p.y,7,4)});id=requestAnimationFrame(f)};f();return()=>cancelAnimationFrame(id)},[]);
  return <canvas ref={ref} className="fx"/>}

const Bg=()=><><div className="glow" style={{width:180,height:180,left:-50,top:140}}/><div className="glow" style={{width:140,height:140,right:-30,top:380}}/><div className="glow" style={{width:200,height:200,left:60,bottom:-60}}/><span className="deco" style={{left:6}}>🌲🔔</span><span className="deco" style={{right:6}}>🎄🎀</span></>;

function Wheel({names,rot}){
  const n=names.length,s=360/n,R=130,P=(a,r=R)=>[150+r*Math.cos((a-90)*Math.PI/180),150+r*Math.sin((a-90)*Math.PI/180)];
  return <div className="wheel"><div className="pt"/><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="145" fill="#b45309" stroke="#fbbf24" strokeWidth="5"/>
    {Array.from({length:24}).map((_,i)=>{const[x,y]=P(i*15,139);return <circle key={i} cx={x} cy={y} r="3" fill="#fde68a" style={{filter:'drop-shadow(0 0 3px #fbbf24)'}}/>})}
    <g style={{transformOrigin:'150px 150px',transform:`rotate(${rot}deg)`,transition:'transform 4s cubic-bezier(0.12,0.85,0.18,1)'}}>
      {names.map((nm,i)=>{const[x1,y1]=P(i*s),[x2,y2]=P((i+1)*s),[tx,ty]=P((i+.5)*s,84);
        return <g key={nm}><path d={n===1?'M150 150m-130 0a130 130 0 1 0 260 0a130 130 0 1 0-260 0':`M150 150L${x1} ${y1}A${R} ${R} 0 ${s>180?1:0} 1 ${x2} ${y2}Z`} fill={COLORS[i%7]} stroke="#fff" strokeOpacity=".4"/>
        <text x={tx} y={ty} fill="#fff" fontSize="14" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${(i+.5)*s-90} ${tx} ${ty})`}>{nm}</text></g>})}
    </g><circle cx="150" cy="150" r="24" fill="#7f1d1d" stroke="#fbbf24" strokeWidth="4"/><text x="150" y="151" textAnchor="middle" dominantBaseline="middle" fontSize="24">🎅</text></svg></div>}

export default function App(){
  const [sess,setSess]=useState(store.get()),[rows,setRows]=useState([]),[name,setName]=useState(''),[pw,setPw]=useState(''),[show,setShow]=useState(false);
  const [err,setErr]=useState(''),[busy,setBusy]=useState(false),[rot,setRot]=useState(0),[burst,setBurst]=useState(0),[hide,setHide]=useState(false);
  const pwRef=useRef();
  const load=async()=>{const{data}=await sb.rpc('ss_status');if(data)setRows(data)};
  useEffect(()=>{load();const t=setInterval(load,4000);return()=>clearInterval(t)},[]);
  useEffect(()=>{if(!sess)return;(async()=>{const{data}=await sb.rpc('ss_auth',{u:sess.u,h:sess.h});if(data?.ok&&data.receiver!==sess.r){const v={...sess,r:data.receiver};store.set(v);setSess(v)}else if(data&&!data.ok){store.clear();setSess(null)}})()},[]); // eslint-disable-line
  const row=n=>rows.find(r=>r.username===n),pick=NAMES.find(n=>n.toLowerCase()===name.trim().toLowerCase());
  const login=async()=>{setErr('');if(!pick)return setErr('Name not in the squad. Pick one of the 8 friends.');if(!pw)return setErr('Enter your password.');
    setBusy(true);const h=await sha(pw);const{data,error}=await sb.rpc('ss_auth',{u:pick,h});setBusy(false);
    if(error)return setErr('Connection error. Check Supabase keys.');if(!data?.ok)return setErr(`Incorrect password for ${pick}`);
    const v={u:pick,h,r:data.receiver};store.set(v);setSess(v);load()};
  const out=()=>{store.clear();setSess(null);setPw('');setHide(false)};
  const spin=async()=>{setBusy(true);setErr('');const{data,error}=await sb.rpc('ss_spin',{u:sess.u,h:sess.h});
    if(error||!data){setBusy(false);return setErr('Spin failed, try again.')}
    const el=eligible,i=Math.max(0,el.indexOf(data)),s=360/el.length;
    setRot(r=>r-(r%360)+360*6+(360-(i+.5)*s));
    setTimeout(()=>{const v={...sess,r:data};store.set(v);setSess(v);setBurst(b=>b+1);setBusy(false)},4200)};
  const claimed=rows.map(r=>r.taken).filter(Boolean);
  const eligible=sess?NAMES.filter(n=>n!==sess.u&&!claimed.includes(n)):[];
  const wheelNames=busy&&sess&&!sess.r?eligible:eligible; // frozen during spin via same list

  let body;
  if(!sess)body=<>
    <div className="badge">🎅</div><h1>Squad Secret Santa 🎄</h1><p className="sub">Enter your name & personal password to access your private draw</p>
    <div className="row"><span>SQUAD MEMBERS (TAP TO FILL)</span><span>🔒 = Password Set</span></div>
    <div className="grid">{NAMES.map(n=><button key={n} className={'m'+(pick===n?' on':'')} onClick={()=>{setName(n);setErr('');setTimeout(()=>pwRef.current?.focus(),50)}}>{n}<small>{row(n)?.has_pw?'🔒 Set':'New'}</small></button>)}</div>
    <div className="card"><label>Your Name (Username)</label><input value={name} onChange={e=>setName(e.target.value)} autoCapitalize="words"/>
      <label>Your Secret Password · {pick&&row(pick)?.has_pw?'Enter your saved password':'Create new password'}</label>
      <div className="pw"><input ref={pwRef} type={show?'text':'password'} value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={e=>e.key==='Enter'&&login()}/><button className="eye" onClick={()=>setShow(!show)}>{show?'🙈':'👁️'}</button></div>
      {err&&<div className="err">{err}</div>}<button className="gold" disabled={busy} onClick={login}>🔐 CONTINUE TO SECRET SANTA</button></div>
    <p className="foot">Your password locks your account on Supabase so friends can't peek, and lets you re-open the app anytime if you forget your match.</p></>;
  else{const top=<div className="top"><b>Hi, {sess.u} 👋</b><button className="out" onClick={out}>Log Out</button></div>;
    body=!sess.r?<>{top}<h1 style={{marginTop:22}}>Spin Your Secret Santa</h1><p className="sub">Your own name is excluded. Only available friends appear below.</p>
      <Wheel names={wheelNames} rot={rot}/>{err&&<div className="err">{err}</div>}<button className="gold" disabled={busy||!eligible.length} onClick={spin}>🎁 SPIN THE WHEEL</button></>
    :<>{top}<div className="card" style={{textAlign:'center',marginTop:28}}><span className="tag">✨ OFFICIAL SECRET SANTA MATCH</span>
      <p className="sub" style={{marginTop:16}}>You are buying a gift for:</p><div className="reveal"><span className="bob">🎁</span><div>{hide?'••••••••':sess.r}</div></div>
      <button className="out" onClick={()=>setHide(!hide)}>{hide?'👁️ Reveal Name':'🙈 Hide Name'}</button>
      <p className="foot">Saved permanently to your account. Open this app anytime if you forget!</p></div></>}
  return <div className="app"><Bg/><Fx burst={burst}/>{body}</div>}
