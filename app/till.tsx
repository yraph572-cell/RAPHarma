'use client'
import {useEffect,useState,useRef,FormEvent} from 'react'

const kes=(n:number)=>'KES '+Number(n).toLocaleString('en-KE',{minimumFractionDigits:2})
const when=(t:string)=>new Date(t).toLocaleString('en-GB',{timeZone:'Africa/Nairobi'})

export function Till({db}:{db:any}){
 const [list,setList]=useState<any[]>([]),[mine,setMine]=useState<any>(),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 async function load(){
  const u=(await db.auth.getUser()).data.user?.id
  const {data,error}=await db.from('till_sessions').select('*').order('opened_at',{ascending:false}).limit(30)
  if(error)return setMsg(error.message)
  setList(data);setMine(data.find((t:any)=>t.user_id===u&&!t.closed_at))
 }
 useEffect(()=>{load()},[])
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=e.currentTarget,n=Number(new FormData(f).get('n'));setBusy(true);setMsg('')
  const {data,error}=await db.rpc(mine?'close_till':'open_till',mine?{p_counted:n}:{p_float:n})
  if(error)setMsg(error.message);else{f.reset();setMsg(mine?`Till closed. Difference: ${kes(data)}`:'Till opened');await load()}
  setBusy(false)
 }
 return <><h2>My till</h2><p>{mine?`Open since ${when(mine.opened_at)} with ${kes(mine.opening_float)}. Count the drawer to close.`:'Open your till before your first sale of the shift.'}</p>
  <form className="f" onSubmit={send}><input key={mine?'c':'o'} name="n" type="number" min="0" step="0.01" placeholder={mine?'Cash counted':'Opening float'} required/><button className="p" disabled={busy}>{mine?'Close till':'Open till'}</button></form>
  <p role="status">{msg}</p>
  <div className="x"><table><thead><tr><th>Opened</th><th>Float</th><th>Expected</th><th>Counted</th><th>Difference</th></tr></thead><tbody>{list.map(t=><tr key={t.id}><td>{when(t.opened_at)}</td><td>{kes(t.opening_float)}</td><td>{t.closed_at?kes(t.expected):'Open'}</td><td>{t.closed_at&&kes(t.counted)}</td><td>{t.closed_at&&kes(t.variance)}</td></tr>)}</tbody></table></div></>
}

export function Counts({db,changed}:{db:any,changed:()=>void}){
 const [list,setList]=useState<any[]>([]),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const key=useRef('')
 const load=()=>db.from('batches').select('*,products(name)').gt('qty',0).order('expiry').then((r:any)=>{setList(r.data??[]);if(r.error)setMsg(r.error.message)})
 useEffect(()=>{load()},[])
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=e.currentTarget,v:any=Object.fromEntries(new FormData(f)),b=list.find(x=>x.id===+v.b);setBusy(true);setMsg('')
  key.current||=crypto.randomUUID()
  try{const {error}=await db.rpc('adjust_stock',{p_key:key.current,p_batch:b.id,p_expected:b.qty,p_counted:+v.q,p_reason:`${v.r}. ${v.note}`})
   if(error)setMsg(error.message);else{key.current='';f.reset();setMsg('Stock adjusted');changed()}
   await load()}
  catch{setMsg('No connection. Press the button again to retry safely.')}
  setBusy(false)
 }
 return <><h2>Stock count and write-off</h2><p>Enter the quantity actually left in the batch. Enter 0 to write off a whole expired batch.</p>
  <form className="f" onChange={()=>{key.current=''}} onSubmit={send}>
   <select name="b" required><option value="">Batch</option>{list.map(b=><option key={b.id} value={b.id}>{b.products?.name}, {b.batch_no}, expires {b.expiry.split('-').reverse().join('/')}: {b.qty}</option>)}</select>
   <input name="q" type="number" min="0" step="1" placeholder="Quantity counted" required/>
   <select name="r">{['Expired','Damaged','Count correction'].map(r=><option key={r}>{r}</option>)}</select><input name="note" placeholder="Note"/>
   <button className="p" disabled={busy}>Adjust stock</button></form><p role="status">{msg}</p></>
}
