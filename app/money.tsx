'use client'
import {useEffect,useState,useRef,FormEvent} from 'react'

const kes=(n:number)=>'KES '+Number(n).toLocaleString('en-KE',{minimumFractionDigits:2})
const when=(t:string)=>new Date(t).toLocaleString('en-GB',{timeZone:'Africa/Nairobi'})
const accounts=<><option value="1000">Cash</option><option value="1010">M-Pesa</option><option value="1020">Bank</option></>

export function Money({db,changed}:{db:any,changed:()=>void}){
 const [owed,setOwed]=useState<any[]>([]),[list,setList]=useState<any[]>([]),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
 const key=useRef('')
 async function load(){
  const [a,b]=await Promise.all([db.from('supplier_balances').select('*').order('name'),
   db.from('expenses').select('*').order('created_at',{ascending:false}).limit(30)])
  setOwed(a.data??[]);setList(b.data??[]);if(a.error||b.error)setMsg((a.error||b.error).message)
 }
 useEffect(()=>{load()},[])
 const send=(fn:string,args:(v:any)=>object)=>async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();const f=e.currentTarget;setBusy(true);setMsg('')
  key.current||=crypto.randomUUID()
  try{const {error}=await db.rpc(fn,{p_key:key.current,...args(Object.fromEntries(new FormData(f)))})
   if(error)setMsg(error.message);else{key.current='';f.reset();setMsg('Saved');await load();changed()}}
  catch{setMsg('No connection. Press the button again to retry safely.')}
  setBusy(false)
 }
 const reset=()=>{key.current=''}
 return <><p role="status">{msg}</p>
  <h2>Pay a supplier</h2>
  <form className="f" onChange={reset} onSubmit={send('pay_supplier',v=>({p_supplier:+v.s,p_amount:+v.a,p_account:v.m,p_reference:v.r||null}))}>
   <select name="s" required><option value="">Supplier</option>{owed.filter(x=>x.owed>0).map(x=><option key={x.id} value={x.id}>{x.name}: {kes(x.owed)}</option>)}</select>
   <input name="a" type="number" min="0.01" step="0.01" placeholder="Amount" required/><select name="m">{accounts}</select><input name="r" placeholder="Reference"/>
   <button className="p" disabled={busy}>Pay</button></form>
  <h2>Record an expense</h2>
  <form className="f" onChange={reset} onSubmit={send('record_expense',v=>({p_category:v.c,p_description:v.d,p_amount:+v.a,p_account:v.m}))}>
   <select name="c">{['Rent','Electricity','Water','Salaries','Transport','Internet','Licences','Maintenance','Other'].map(c=><option key={c}>{c}</option>)}</select>
   <input name="d" placeholder="Description"/><input name="a" type="number" min="0.01" step="0.01" placeholder="Amount" required/><select name="m">{accounts}</select>
   <button className="p" disabled={busy}>Save expense</button></form>
  <div className="x"><table><tbody>{list.map(x=><tr key={x.id}><td>{when(x.created_at)}</td><td>{x.category}</td><td>{x.description}</td><td>{kes(x.amount)}</td></tr>)}</tbody></table></div></>
}

export function Receipts({db}:{db:any}){
 const [sales,setSales]=useState<any[]>([]),[s,setS]=useState<any>(),[msg,setMsg]=useState('')
 useEffect(()=>{db.from('sales').select('*,sale_items(qty,price,batches(products(name))),payments(method,amount,reference)')
  .order('created_at',{ascending:false}).limit(30).then((r:any)=>{setSales(r.data??[]);if(r.error)setMsg(r.error.message)})},[])
 return <><style>{'@media print{body *{visibility:hidden}.receipt,.receipt *{visibility:visible}.receipt{position:absolute;left:0;top:0;width:72mm}}'}</style>
  <p role="status">{msg}</p>
  {s&&<><div className="receipt"><h3>RAPHarma</h3><p>Receipt {s.id}<br/>{when(s.created_at)}</p>
   {s.sale_items.map((i:any,n:number)=><p key={n}>{i.batches?.products?.name}<br/>{i.qty} × {kes(i.price)} = {kes(i.qty*i.price)}</p>)}
   <p><b>Total {kes(s.total)}</b></p>{s.payments.map((p:any,n:number)=><p key={n}>Paid {p.method}: {kes(p.amount)} {p.reference}</p>)}
   <p>Not an eTIMS tax invoice</p></div><button className="p" onClick={()=>window.print()}>Print or save as PDF</button></>}
  <h2>Recent sales</h2><div className="x"><table><tbody>{sales.map(x=><tr key={x.id}><td>{x.id}</td><td>{when(x.created_at)}</td><td>{kes(x.total)}</td><td><button onClick={()=>setS(x)}>Receipt</button></td></tr>)}</tbody></table></div></>
}
