'use client'
import {useEffect,useState,useRef,FormEvent} from 'react'

const kes=(n:number)=>'KES '+Number(n).toLocaleString('en-KE',{minimumFractionDigits:2})
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Nairobi'})

export function Returns({db,changed}:{db:any,changed:()=>void}){
 const [items,setItems]=useState<any[]>([]),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const key=useRef('')
 async function find(e:FormEvent<HTMLFormElement>){
  e.preventDefault();key.current=''
  const n=new FormData(e.currentTarget).get('n')
  const {data,error}=await db.from('sale_items').select('id,qty,price,batches(batch_no,products(name))').eq('sale_id',Number(n))
  setItems(data??[]);setMsg(error?error.message:data?.length?'':'Receipt not found')
 }
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=e.currentTarget,v:any=Object.fromEntries(new FormData(f));setBusy(true);setMsg('')
  key.current||=crypto.randomUUID()
  try{const {error}=await db.rpc('return_item',{p_key:key.current,p_item:+v.i,p_qty:+v.q,p_reason:v.r,p_account:v.m,p_restock:v.s==='yes'})
   if(error)setMsg(error.message);else{key.current='';f.reset();setMsg('Return recorded and refund posted');changed()}}
  catch{setMsg('No connection. Press the button again to retry safely.')}
  setBusy(false)
 }
 return <><h2>Sales return</h2><form className="f" onSubmit={find}><input name="n" type="number" min="1" placeholder="Receipt number" required/><button>Find sale</button></form>
  <p role="status">{msg}</p>
  {items.length>0&&<form className="f" onChange={()=>{key.current=''}} onSubmit={send}>
   <select name="i">{items.map(i=><option key={i.id} value={i.id}>{i.batches?.products?.name}, batch {i.batches?.batch_no}: sold {i.qty} at {kes(i.price)}</option>)}</select>
   <input name="q" type="number" min="1" step="1" placeholder="Quantity returned" required/><input name="r" placeholder="Reason" required/>
   <select name="m"><option value="1000">Refund in cash</option><option value="1010">Refund by M-Pesa</option><option value="1020">Refund from bank</option></select>
   <select name="s"><option value="no">Damaged or unsafe: do not restock</option><option value="yes">Inspected: return to stock</option></select>
   <button className="p" disabled={busy}>Record return</button></form>}</>
}

export function Reports({db}:{db:any}){
 const [from,setFrom]=useState(today().slice(0,8)+'01'),[to,setTo]=useState(today()),[rows,setRows]=useState<any[]>([]),[msg,setMsg]=useState('')
 useEffect(()=>{setRows([]);setMsg('');if(from&&to)db.rpc('period_report',{p_from:from,p_to:to}).then((r:any)=>{setRows(r.data??[]);if(r.error)setMsg(r.error.message)})},[from,to])
 function csv(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([['Measure,KES',...rows.map(r=>`"${r.name}",${r.amount}`)].join('\n')],{type:'text/csv'}))
  a.download=`report-${from}-to-${to}.csv`;a.click()
 }
 return <><h2>Profit and loss</h2><div className="f"><label>From <input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To <input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><button onClick={csv} disabled={!rows.length}>Download for Excel</button></div>
  <p role="status">{msg}</p><div className="x"><table><tbody>{rows.map(r=><tr key={r.name}><td>{r.name}</td><td>{kes(r.amount)}</td></tr>)}</tbody></table></div></>
}

export function Staff({db,me}:{db:any,me:string}){
 const [list,setList]=useState<any[]>([]),[msg,setMsg]=useState('')
 const load=()=>db.from('profiles').select('*').order('email').then((r:any)=>{setList(r.data??[]);if(r.error)setMsg(r.error.message)})
 useEffect(()=>{load()},[])
 async function save(id:string,change:object){const {error}=await db.from('profiles').update(change).eq('id',id);setMsg(error?error.message:'Saved');load()}
 return <><h2>Staff</h2><p>Add new users in Supabase under Authentication, then set their role and activate them here.</p><p role="status">{msg}</p>
  <div className="x"><table><tbody>{list.map(p=><tr key={p.id}><td>{p.email}</td>
   <td><select value={p.role} disabled={p.id===me} onChange={e=>save(p.id,{role:e.target.value})}>{['super_admin','manager','pharmacist','technologist','cashier','inventory_manager','accountant'].map(r=><option key={r} value={r}>{r.replace('_',' ')}</option>)}</select></td>
   <td><button disabled={p.id===me} onClick={()=>save(p.id,{active:!p.active})}>{p.active?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div></>
}
