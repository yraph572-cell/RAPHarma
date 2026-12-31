'use client'
import {useEffect,useState,useRef,FormEvent} from 'react'
import {createClient,SupabaseClient} from '@supabase/supabase-js'
import {Money,Receipts} from './money'
import {Returns,Reports,Staff} from './admin'
import {Till,Counts} from './till'

let client:SupabaseClient
const db=()=>client??=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
const kes=(n:number)=>'KES '+Number(n).toLocaleString('en-KE',{minimumFractionDigits:2})
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Nairobi'})
const Table=({head,rows}:{head:string[],rows:any[][]})=><div className="x"><table><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>

export default function App(){
 const [uid,setUid]=useState<string>(),[me,setMe]=useState<any>(),[tab,setTab]=useState('Sell'),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const [d,setD]=useState<any>({products:[],batches:[],suppliers:[],tb:[]})
 const [cart,setCart]=useState<any[]>([]),[q,setQ]=useState('')
 const key=useRef('')

 async function load(){
  const r=await Promise.all([db().from('products').select('*').eq('active',true).order('name'),
   db().from('batches').select('*').gt('qty',0).order('expiry'),db().from('suppliers').select('*').order('name'),
   db().from('trial_balance').select('*').order('code')])
  const bad=r.find(x=>x.error); if(bad) setMsg(bad.error!.message)
  setD({products:r[0].data??[],batches:r[1].data??[],suppliers:r[2].data??[],tb:r[3].data??[]})
 }
 useEffect(()=>{const {data}=db().auth.onAuthStateChange((_,s)=>setUid(s?.user.id));return()=>data.subscription.unsubscribe()},[])
 useEffect(()=>{setMe(undefined);if(uid)db().from('profiles').select('*').eq('id',uid).single().then(({data,error})=>{if(error)setMsg(error.message);setMe(data);if(data?.active)load()})},[uid])

 async function run(job:()=>PromiseLike<{error:any}>,done:string){
  setBusy(true);setMsg('')
  try{const {error}=await job();if(error)setMsg(error.message);else{setMsg(done);await load();return true}}
  catch{setMsg('No connection. Nothing is confirmed; try again.')}
  finally{setBusy(false)}
 }
 const submit=(job:(v:any)=>PromiseLike<{error:any}>,done:string)=>async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();const f=e.currentTarget
  if(await run(()=>job(Object.fromEntries(new FormData(f))),done))f.reset()
 }

 if(!uid)return <main><h1>Pharmacy system</h1><form className="f" onSubmit={submit(v=>db().auth.signInWithPassword(v),'')}>
  <input name="email" type="email" placeholder="Email" required/><input name="password" type="password" placeholder="Password" required/>
  <button className="p" disabled={busy}>Sign in</button></form><p role="status">{msg}</p></main>
 if(!me?.active)return <main><p>{msg||(me?'Your account is not active yet. Ask the Super Admin to activate it.':'Loading…')}</p><button onClick={()=>db().auth.signOut()}>Sign out</button></main>

 const P=(id:number)=>d.products.find((p:any)=>p.id===id)
 const stock=(id:number)=>d.batches.filter((b:any)=>b.product_id===id&&b.expiry>today()).reduce((a:number,b:any)=>a+b.qty,0)
 const cents=cart.reduce((a,c)=>a+Math.round(P(c.product_id)?.price*100)*c.qty,0)
 const change=(next:any[])=>{key.current='';setCart(next)}
 const add=(id:number)=>{const c=cart.find(x=>x.product_id===id),n=(c?.qty??0)+1
  if(n>stock(id))return setMsg('Not enough unexpired stock')
  change(c?cart.map(x=>x===c?{...x,qty:n}:x):[...cart,{product_id:id,qty:1}])}
 async function sell(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=e.currentTarget,v:any=Object.fromEntries(new FormData(f))
  const second=v.method2?Math.round(Number(v.amount2)*100):0
  if(v.method2&&(second<=0||second>=cents))return setMsg('Split amount must be between 0 and the total')
  const pays=[{method:v.method,amount:(cents-second)/100,reference:v.ref||null}]
  if(second)pays.push({method:v.method2,amount:second/100,reference:v.ref2||null})
  key.current||=crypto.randomUUID()
  if(await run(()=>db().rpc('complete_sale',{p_key:key.current,p_items:cart,p_payments:pays,p_rx:v.rx||null}),'Sale confirmed by the server')){change([]);f.reset()}
 }
 const methods=<><option value="cash">Cash</option><option value="mpesa">M-Pesa</option><option value="bank">Bank transfer</option><option value="card">Card</option></>
 const pick=(name:string,label:string,list:any[])=><select name={name} required><option value="">{label}</option>{list.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
 const inp=(name:string,label:string,type='text',req=true)=><input name={name} aria-label={label} placeholder={label} type={type} required={req} step={type==='number'?'0.01':undefined} min={type==='number'?0:undefined}/>

 return <main>
  <div className="f">{['Sell','Till','Stock','Counts','Money','Receipts','Returns','Accounts','Reports',...(me.role==='super_admin'?['Staff']:[])].map(t=><button key={t} className={t===tab?'p':''} onClick={()=>setTab(t)}>{t}</button>)}<button onClick={()=>{change([]);db().auth.signOut()}}>Sign out</button></div>
  <p role="status">{msg}</p>
  {tab==='Sell'&&<>
   <div className="f"><input placeholder="Search name, generic name or scan barcode" value={q} onChange={e=>setQ(e.target.value)}/></div>
   <Table head={['Product','Price','Stock','']} rows={d.products.filter((p:any)=>[p.name,p.generic_name,p.barcode].join(' ').toLowerCase().includes(q.toLowerCase())).slice(0,20)
    .map((p:any)=>[p.name,kes(p.price),stock(p.id),<button onClick={()=>add(p.id)}>Add</button>])}/>
   <h2>Cart: {kes(cents/100)}</h2>
   <Table head={['Product','Qty','']} rows={cart.map(c=>[P(c.product_id)?.name,c.qty,<button onClick={()=>change(cart.filter(x=>x!==c))}>Remove</button>])}/>
   <form onSubmit={sell}><div className="f"><select name="method">{methods}</select>{inp('ref','M-Pesa or bank reference','text',false)}{inp('rx','Prescription reference','text',false)}</div>
    <div className="f"><select name="method2"><option value="">No split</option>{methods}</select>{inp('amount2','Split amount','number',false)}{inp('ref2','Split reference','text',false)}</div>
    <button className="p" disabled={busy||!cart.length}>Complete sale</button></form></>}
  {tab==='Stock'&&<>
   <h2>Add product</h2><form className="f" onSubmit={submit(v=>db().from('products').insert({...v,barcode:v.barcode||null}),'Product saved')}>
    {inp('name','Name')}{inp('generic_name','Generic name','text',false)}{inp('barcode','Barcode','text',false)}{inp('price','Selling price','number')}
    <select name="vat_rate"><option value="0">No VAT</option><option value="16">16% VAT included</option></select>
    <select name="rx_required"><option value="false">No prescription</option><option value="true">Prescription only</option></select><button disabled={busy}>Save</button></form>
   <h2>Add supplier</h2><form className="f" onSubmit={submit(v=>db().from('suppliers').insert(v),'Supplier saved')}>{inp('name','Supplier name')}{inp('phone','Phone','text',false)}<button disabled={busy}>Save</button></form>
   <h2>Receive stock</h2><form className="f" onSubmit={submit(v=>db().rpc('receive_stock',{p_supplier:+v.s,p_product:+v.p,p_batch:v.b,p_expiry:v.e,p_qty:+v.n,p_cost:+v.c}),'Stock received')}>
    {pick('p','Product',d.products)}{pick('s','Supplier',d.suppliers)}{inp('b','Batch number')}<label>Expiry {inp('e','Expiry date','date')}</label><input name="n" type="number" min="1" step="1" placeholder="Quantity" required/>{inp('c','Unit cost','number')}<button className="p" disabled={busy}>Receive</button></form>
   <Table head={['Product','Batch','Expiry','Qty']} rows={d.batches.map((b:any)=>[P(b.product_id)?.name,b.batch_no,b.expiry.split('-').reverse().join('/')+(b.expiry<=today()?' (expired)':''),b.qty])}/></>}
  {tab==='Money'&&<Money db={db()} changed={load}/>}
  {tab==='Receipts'&&<Receipts db={db()}/>}
  {tab==='Returns'&&<Returns db={db()} changed={load}/>}
  {tab==='Reports'&&<Reports db={db()}/>}
  {tab==='Staff'&&<Staff db={db()} me={me.id}/>}
  {tab==='Till'&&<Till db={db()}/>}
  {tab==='Counts'&&<Counts db={db()} changed={load}/>}
  {tab==='Accounts'&&<><h2>Trial balance</h2><Table head={['Account','Debit','Credit']} rows={d.tb.map((a:any)=>[a.name,a.balance>0?kes(a.balance):'',a.balance<0?kes(-a.balance):''])}/></>}
 </main>
}
