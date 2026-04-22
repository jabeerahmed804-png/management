import { useState, useEffect, useMemo, useRef, useCallback } from "react";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const fmt = n => "Rs. " + Number(n || 0).toLocaleString("en-PK");
const today = () => new Date().toISOString().split("T")[0];
const formatDate = d => { const dt = new Date(d); return `${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`; };
const getMonthYear = d => { const dt = new Date(d); return `${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`; };

const SK = { stock: "msm_stock_v2", sales: "msm_sales_v2" };
const load = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

function parseNumber(str) {
  if (!str) return null;
  str = str.toLowerCase().trim();
  const direct = Number(str.replace(/,/g, ""));
  if (!isNaN(direct) && direct > 0) return direct;
  const wordMap = {
    zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
    eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,
    eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,
    eighty:80,ninety:90,hundred:100,thousand:1000,lakh:100000,lac:100000,million:1000000,
    ek:1,do:2,teen:3,char:4,paanch:5,chhe:6,saat:7,aath:8,nau:9,das:10,
    bees:20,tees:30,chalis:40,pachas:50,saath:60,sattar:70,assi:80,nabbe:90,
    sau:100,hazar:1000,
  };
  let result = 0, current = 0;
  for (const w of str.replace(/[-]/g," ").split(/\s+/)) {
    const v = wordMap[w];
    if (v === undefined) continue;
    if (v === 100) current = (current||1)*100;
    else if (v >= 1000) { result += (current||1)*v; current = 0; }
    else current += v;
  }
  result += current;
  return result > 0 ? result : null;
}

function parseVoiceCommand(text, stockList) {
  const t = text.toLowerCase().trim();
  const isSale = /\b(sale|sold|bech|bikri|sell|sold)\b/.test(t);

  const qtyMatch = t.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch|chhe|saat|aath|nau|das)\s*(piece|pieces|pcs|units?|phone|phones|mobile|mobiles|set|sets)/i);
  let qty = qtyMatch ? (parseNumber(qtyMatch[1]) || 1) : 1;

  let price = null;
  const pricePatterns = [
    /(\d[\d,]*)\s*(thousand|hazar|lakh|lac)/i,
    /\b(\d[\d,]{4,})\b/,
    /([\w\s]+?)\s*(thousand|hazar|lakh|lac)\b/i,
  ];
  for (const p of pricePatterns) {
    const m = t.match(p);
    if (m) {
      let base = parseNumber(m[1]);
      const unit = (m[2]||"").toLowerCase();
      if (base) {
        if (/thousand|hazar|k/.test(unit)) base *= 1000;
        else if (/lakh|lac/.test(unit)) base *= 100000;
        price = base; break;
      }
    }
  }

  let mobileName = null, bestScore = 0;
  for (const item of stockList) {
    const nameWords = item.name.toLowerCase().split(/\s+/);
    let score = 0;
    for (const w of nameWords) { if (w.length>2 && t.includes(w)) score += w.length; }
    if (score > bestScore) { bestScore = score; mobileName = item.name; }
  }

  if (!mobileName || bestScore < 3) {
    const bm = t.match(/(iphone\s*\d*\s*(?:pro|max|plus|mini)?|samsung\s*(?:galaxy\s*)?\w+|xiaomi\s*\w+|redmi\s*\w+|tecno\s*\w+|infinix\s*\w+|oppo\s*\w+|vivo\s*\w+|realme\s*\w+|nokia\s*\w+|oneplus\s*\w+|poco\s*\w+)/i);
    if (bm) mobileName = bm[0].trim().replace(/\s+/g," ").replace(/\b\w/g,c=>c.toUpperCase());
  }

  if (!mobileName) return { error: "Mobile name samajh nahi aaya. Dobara bolein jaise: 'Add iPhone 13, 5 pieces, 90 thousand'" };
  if (!price) return { error: "Price samajh nahi aaya. Bolein jaise: '90 thousand' ya '90000'" };
  return { action: isSale ? "sale" : "add", mobileName, qty, price, raw: text };
}

const Icon = ({ n, size=18, color="currentColor" }) => {
  const icons = {
    dashboard:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>,
    stock:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><path d="M20 7H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1z"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/></svg>,
    sale:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>,
    monthly:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
    profit:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
    warning:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
    trash:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>,
    mic:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="1.8" viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>,
    check:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="2.5" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>,
    x:<svg width={size} height={size} fill="none" stroke={color} strokeWidth="2" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  };
  return icons[n]||null;
};

const Badge = ({children,color="#2563eb"}) => (
  <span style={{background:color+"18",color,fontSize:11,fontWeight:700,padding:"2px 8px",borderRadius:20,border:`1px solid ${color}30`}}>{children}</span>
);

function VoiceConfirm({data,onConfirm,onCancel,stockList}) {
  const existingItem = data.action==="sale" ? stockList.find(s=>s.name.toLowerCase()===data.mobileName.toLowerCase()) || stockList.find(s=>s.name.toLowerCase().includes(data.mobileName.toLowerCase().split(" ")[0])) : null;
  const profit = data.action==="sale" && existingItem ? (data.price - existingItem.purchasePrice)*data.qty : null;
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:999,display:"flex",alignItems:"flex-end",justifyContent:"center",padding:16}}>
      <div style={{background:"#fff",borderRadius:20,padding:24,width:"100%",maxWidth:440,boxShadow:"0 20px 60px rgba(0,0,0,0.2)"}}>
        <div style={{fontSize:12,color:"#94a3b8",marginBottom:4,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.5px"}}>Confirm karein</div>
        <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontSize:20,fontWeight:700,color:"#1e3a5f",marginBottom:14}}>
          {data.action==="add"?"📦 Stock Add":"💰 Sale Record"}
        </div>
        {[
          {label:"Mobile",value:data.mobileName},
          {label:"Quantity",value:`${data.qty} piece${data.qty>1?"s":""}`},
          {label:data.action==="add"?"Purchase Price":"Sale Price",value:fmt(data.price)},
          ...(profit!==null?[{label:"Expected Profit",value:fmt(profit),color:profit>=0?"#16a34a":"#dc2626"}]:[]),
          ...(data.action==="sale"&&!existingItem?[{label:"⚠️ Warning",value:"Ye mobile stock mein nahi mila!",color:"#dc2626"}]:[]),
        ].map((r,i)=>(
          <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:"1px solid #f1f5f9"}}>
            <span style={{fontSize:13,color:"#64748b"}}>{r.label}</span>
            <span style={{fontSize:14,fontWeight:700,color:r.color||"#1a2332"}}>{r.value}</span>
          </div>
        ))}
        <div style={{marginTop:6,padding:"8px 10px",background:"#f8fafc",borderRadius:8,fontSize:12,color:"#94a3b8",fontStyle:"italic"}}>"{data.raw}"</div>
        <div style={{display:"flex",gap:10,marginTop:18}}>
          <button onClick={onCancel} style={{flex:1,padding:12,borderRadius:12,border:"1.5px solid #e2e8f0",background:"#fff",color:"#64748b",fontFamily:"inherit",fontSize:14,fontWeight:600,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <Icon n="x" size={15} color="#64748b"/> Cancel
          </button>
          <button onClick={onConfirm} style={{flex:2,padding:12,borderRadius:12,border:"none",background:"#1e3a5f",color:"#fff",fontFamily:"inherit",fontSize:14,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <Icon n="check" size={15} color="#fff"/> Confirm Karein
          </button>
        </div>
      </div>
    </div>
  );
}

function VoiceBtn({onResult}) {
  const [listening,setListening] = useState(false);
  const supported = "webkitSpeechRecognition" in window || "SpeechRecognition" in window;
  const recRef = useRef(null);

  const startListening = () => {
    if(!supported||listening) return;
    const SR = window.SpeechRecognition||window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang="en-US"; rec.interimResults=false; rec.maxAlternatives=1;
    recRef.current=rec;
    rec.onstart=()=>setListening(true);
    rec.onend=()=>setListening(false);
    rec.onerror=()=>setListening(false);
    rec.onresult=e=>onResult(e.results[0][0].transcript);
    rec.start();
  };

  const stop = ()=>{recRef.current?.stop();setListening(false);};

  if(!supported) return <div style={{background:"#fff7ed",border:"1px solid #fed7aa",borderRadius:12,padding:"12px 14px",fontSize:13,color:"#c2410c",textAlign:"center"}}>⚠️ Chrome browser use karein voice ke liye.</div>;

  return (
    <button onClick={listening?stop:startListening} style={{width:"100%",padding:"16px",borderRadius:16,border:"none",cursor:"pointer",background:listening?"linear-gradient(135deg,#dc2626,#b91c1c)":"linear-gradient(135deg,#1e3a5f,#2563eb)",color:"#fff",fontFamily:"inherit",fontSize:15,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:10,boxShadow:listening?"0 0 0 8px rgba(220,38,38,0.12)":"0 4px 20px rgba(30,58,95,0.25)",transition:"all 0.3s",animation:listening?"pulse 1.5s infinite":"none"}}>
      <Icon n="mic" size={20} color="#fff"/>
      {listening?"🔴 Sun raha hoon... (tap to stop)":"🎤 Voice Command Dein"}
    </button>
  );
}

export default function App() {
  const [tab,setTab] = useState("dashboard");
  const [stock,setStock] = useState(()=>load(SK.stock));
  const [sales,setSales] = useState(()=>load(SK.sales));
  const [toast,setToast] = useState(null);
  const [voiceData,setVoiceData] = useState(null);
  const [voiceLog,setVoiceLog] = useState([]);
  const [sF,setSF] = useState({name:"",purchasePrice:"",quantity:"",date:today()});
  const [salF,setSalF] = useState({stockId:"",salePrice:"",qty:"1",date:today()});

  useEffect(()=>{save(SK.stock,stock);},[stock]);
  useEffect(()=>{save(SK.sales,sales);},[sales]);

  const showToast=(msg,type="success")=>{setToast({msg,type});setTimeout(()=>setToast(null),3500);};

  const totalInvested=stock.reduce((s,i)=>s+i.purchasePrice*i.quantity,0);
  const totalUnits=stock.reduce((s,i)=>s+i.quantity,0);
  const totalProfit=sales.reduce((s,i)=>s+(i.salePrice-i.purchasePrice)*i.qty,0);
  const totalRevenue=sales.reduce((s,i)=>s+i.salePrice*i.qty,0);

  const modelProfit=useMemo(()=>{
    const map={};
    sales.forEach(s=>{
      if(!map[s.name])map[s.name]={revenue:0,profit:0,units:0};
      map[s.name].revenue+=s.salePrice*s.qty;
      map[s.name].profit+=(s.salePrice-s.purchasePrice)*s.qty;
      map[s.name].units+=s.qty;
    });
    return Object.entries(map).sort((a,b)=>b[1].profit-a[1].profit);
  },[sales]);

  const monthlySummary=useMemo(()=>{
    const map={};
    sales.forEach(s=>{
      const m=getMonthYear(s.date);
      if(!map[m])map[m]={revenue:0,profit:0,units:0};
      map[m].revenue+=s.salePrice*s.qty;
      map[m].profit+=(s.salePrice-s.purchasePrice)*s.qty;
      map[m].units+=s.qty;
    });
    return Object.entries(map).reverse();
  },[sales]);

  const lowStock=stock.filter(s=>s.quantity<=2);

  const doAddStock=(name,price,qty,date)=>{
    const item={id:Date.now(),name,purchasePrice:price,quantity:qty,date:date||today()};
    setStock(p=>[...p,item]);
  };

  const doAddSale=(item,salePrice,qty,date)=>{
    setSales(p=>[...p,{id:Date.now(),stockId:item.id,name:item.name,purchasePrice:item.purchasePrice,salePrice,qty,date:date||today()}]);
    setStock(p=>p.map(s=>s.id===item.id?{...s,quantity:s.quantity-qty}:s));
  };

  const handleVoiceResult=useCallback((text)=>{
    const parsed=parseVoiceCommand(text,stock);
    if(parsed.error){showToast("❌ "+parsed.error,"error");setVoiceLog(p=>[{text,status:"error",msg:parsed.error,time:new Date().toLocaleTimeString()},...p.slice(0,9)]);return;}
    setVoiceData(parsed);
  },[stock]);

  function handleVoiceConfirm(){
    if(!voiceData)return;
    if(voiceData.action==="add"){
      doAddStock(voiceData.mobileName,voiceData.price,voiceData.qty);
      showToast(`✅ ${voiceData.mobileName} — ${voiceData.qty} piece stock mein add ho gaya!`);
      setVoiceLog(p=>[{text:voiceData.raw,status:"success",msg:`Stock: ${voiceData.mobileName} ×${voiceData.qty} @ ${fmt(voiceData.price)}`,time:new Date().toLocaleTimeString()},...p.slice(0,9)]);
    } else {
      const item=stock.find(s=>s.name.toLowerCase()===voiceData.mobileName.toLowerCase())||stock.find(s=>s.name.toLowerCase().includes(voiceData.mobileName.toLowerCase().split(" ")[0]));
      if(!item){showToast("❌ Ye mobile stock mein nahi. Pehle stock add karein.","error");setVoiceData(null);return;}
      if(voiceData.qty>item.quantity){showToast(`❌ Sirf ${item.quantity} units available hain.`,"error");setVoiceData(null);return;}
      doAddSale(item,voiceData.price,voiceData.qty);
      const profit=(voiceData.price-item.purchasePrice)*voiceData.qty;
      showToast(`✅ Sale! Profit: ${fmt(profit)}`);
      setVoiceLog(p=>[{text:voiceData.raw,status:"success",msg:`Sale: ${voiceData.mobileName} ×${voiceData.qty} | Profit: ${fmt(profit)}`,time:new Date().toLocaleTimeString()},...p.slice(0,9)]);
    }
    setVoiceData(null);
  }

  function manualAddStock(){
    if(!sF.name.trim()||!sF.purchasePrice||!sF.quantity){showToast("Tamam fields fill karein.","error");return;}
    doAddStock(sF.name.trim(),Number(sF.purchasePrice),Number(sF.quantity),sF.date);
    setSF({name:"",purchasePrice:"",quantity:"",date:today()});
    showToast("Stock add ho gaya!");
  }

  function manualAddSale(){
    const item=stock.find(s=>s.id===Number(salF.stockId));
    if(!item){showToast("Mobile select karein.","error");return;}
    if(!salF.salePrice){showToast("Sale price daalna zaroori hai.","error");return;}
    const qty=Number(salF.qty)||1;
    if(qty>item.quantity){showToast(`Sirf ${item.quantity} units available.`,"error");return;}
    doAddSale(item,Number(salF.salePrice),qty,salF.date);
    setSalF({stockId:"",salePrice:"",qty:"1",date:today()});
    showToast("Sale record ho gayi! 🎉");
  }

  function deleteStock(id){setStock(p=>p.filter(s=>s.id!==id));showToast("Stock remove ho gaya.","error");}
  function deleteSale(id){
    const s=sales.find(x=>x.id===id);
    if(s)setStock(p=>p.map(x=>x.id===s.stockId?{...x,quantity:x.quantity+s.qty}:x));
    setSales(p=>p.filter(x=>x.id!==id));
    showToast("Sale delete ho gayi.","error");
  }

  const selectedItem=stock.find(s=>s.id===Number(salF.stockId));
  const expectedProfit=selectedItem&&salF.salePrice?(Number(salF.salePrice)-selectedItem.purchasePrice)*(Number(salF.qty)||1):null;

  const S={
    wrap:{fontFamily:"'Plus Jakarta Sans','Segoe UI',sans-serif",background:"#f5f7fa",minHeight:"100vh",color:"#1a2332"},
    header:{background:"#fff",borderBottom:"1px solid #e8edf3",padding:"14px 20px",textAlign:"center",position:"sticky",top:0,zIndex:200,boxShadow:"0 1px 12px rgba(0,0,0,0.06)"},
    navBar:{display:"flex",overflowX:"auto",gap:4,padding:"10px 14px",background:"#fff",borderBottom:"1px solid #e8edf3",scrollbarWidth:"none"},
    navBtn:a=>({display:"flex",alignItems:"center",gap:6,padding:"8px 14px",borderRadius:24,border:a?"none":"1px solid #e2e8f0",background:a?"#1e3a5f":"transparent",color:a?"#fff":"#64748b",fontFamily:"inherit",fontSize:13,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap",transition:"all 0.2s"}),
    page:{padding:"16px",maxWidth:480,margin:"0 auto"},
    statGrid:{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14},
    statCard:a=>({background:"#fff",borderRadius:16,padding:"15px 13px",border:"1px solid #e8edf3",boxShadow:"0 2px 12px rgba(0,0,0,0.04)",borderTop:`3px solid ${a}`}),
    statVal:c=>({fontFamily:"'Playfair Display',Georgia,serif",fontSize:18,fontWeight:700,color:c,lineHeight:1.2}),
    statLabel:{fontSize:11,color:"#8fa3b8",marginTop:4,fontWeight:500},
    card:{background:"#fff",borderRadius:16,padding:18,marginBottom:14,border:"1px solid #e8edf3",boxShadow:"0 2px 12px rgba(0,0,0,0.04)"},
    cardTitle:{fontSize:13,fontWeight:700,color:"#8fa3b8",textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:14},
    label:{display:"block",fontSize:12,color:"#64748b",fontWeight:600,marginBottom:5},
    input:{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 13px",fontFamily:"inherit",fontSize:14,color:"#1a2332",background:"#f9fafb",outline:"none",marginBottom:12,boxSizing:"border-box"},
    select:{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 13px",fontFamily:"inherit",fontSize:14,color:"#1a2332",background:"#f9fafb",outline:"none",marginBottom:12,boxSizing:"border-box",appearance:"none"},
    btn:(bg,c="#fff")=>({width:"100%",padding:"12px",borderRadius:12,border:"none",background:bg,color:c,fontFamily:"inherit",fontSize:14,fontWeight:700,cursor:"pointer",letterSpacing:"0.2px",marginTop:2}),
    row:{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:"1px solid #f1f5f9"},
    rowName:{fontWeight:600,fontSize:14,color:"#1a2332"},
    rowSub:{fontSize:11,color:"#94a3b8",marginTop:2},
    iconBtn:{background:"none",border:"none",cursor:"pointer",padding:4,borderRadius:6},
    profitChip:p=>({fontSize:12,fontWeight:700,color:p>=0?"#16a34a":"#dc2626",background:p>=0?"#f0fdf4":"#fff1f2",padding:"3px 8px",borderRadius:8,whiteSpace:"nowrap"}),
    alertBox:{background:"#fff7ed",border:"1px solid #fed7aa",borderRadius:12,padding:"12px 14px",marginBottom:14},
    emptyState:{textAlign:"center",padding:"28px 0",color:"#94a3b8",fontSize:14},
  };

  const tabs=[
    {id:"dashboard",label:"Dashboard",icon:"dashboard"},
    {id:"voice",label:"🎤 Voice",icon:"mic"},
    {id:"stock",label:"Stock",icon:"stock"},
    {id:"sale",label:"Sale",icon:"sale"},
    {id:"profits",label:"Per Model",icon:"profit"},
    {id:"monthly",label:"Monthly",icon:"monthly"},
  ];

  return (
    <div style={S.wrap}>
      <style>{`@keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,0.3)}50%{box-shadow:0 0 0 12px rgba(220,38,38,0)}} *{-webkit-tap-highlight-color:transparent;box-sizing:border-box;}`}</style>

      <div style={S.header}>
        <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontSize:21,fontWeight:700,color:"#1e3a5f",letterSpacing:"-0.3px"}}>📱 Mobile Shop Manager</div>
        <div style={{fontSize:11,color:"#94a3b8",marginTop:2}}>Stock · Sales · Profit — Sab ek jagah</div>
        <div style={{fontSize:10,color:"#cbd5e1",marginTop:1}}>Design by <strong style={{color:"#8fa3b8"}}>Jabeer Ahmed</strong></div>
      </div>

      <div style={S.navBar}>
        {tabs.map(t=>(
          <button key={t.id} style={S.navBtn(tab===t.id)} onClick={()=>setTab(t.id)}>
            {t.id==="voice"?"🎤":<Icon n={t.icon} size={14} color={tab===t.id?"#fff":"#64748b"}/>}
            {t.label}
          </button>
        ))}
      </div>

      {voiceData&&<VoiceConfirm data={voiceData} stockList={stock} onConfirm={handleVoiceConfirm} onCancel={()=>setVoiceData(null)}/>}

      {toast&&(
        <div style={{position:"fixed",bottom:24,left:"50%",transform:"translateX(-50%)",zIndex:998,minWidth:260,textAlign:"center",pointerEvents:"none"}}>
          <div style={{background:toast.type==="success"?"#1e3a5f":"#dc2626",color:"#fff",borderRadius:14,padding:"12px 22px",fontSize:13,fontWeight:600,boxShadow:"0 8px 32px rgba(0,0,0,0.18)"}}>{toast.msg}</div>
        </div>
      )}

      <div style={S.page}>

        {tab==="dashboard"&&<>
          <div style={S.statGrid}>
            {[
              {label:"Stock Value",value:fmt(totalInvested),color:"#2563eb",accent:"#2563eb"},
              {label:"Units in Stock",value:totalUnits,color:"#7c3aed",accent:"#7c3aed"},
              {label:"Total Revenue",value:fmt(totalRevenue),color:"#0891b2",accent:"#0891b2"},
              {label:"Total Profit",value:fmt(totalProfit),color:"#16a34a",accent:"#16a34a"},
            ].map((s,i)=>(
              <div key={i} style={S.statCard(s.accent)}>
                <div style={S.statVal(s.color)}>{s.value}</div>
                <div style={S.statLabel}>{s.label}</div>
              </div>
            ))}
          </div>
          {lowStock.length>0&&(
            <div style={S.alertBox}>
              <div style={{display:"flex",alignItems:"center",gap:6,fontWeight:700,color:"#c2410c",fontSize:13,marginBottom:6}}><Icon n="warning" size={14} color="#c2410c"/> Low Stock Alert</div>
              {lowStock.map(s=><div key={s.id} style={{fontSize:13,color:"#9a3412"}}>{s.name} — sirf {s.quantity} unit bacha hai</div>)}
            </div>
          )}
          <div style={S.card}>
            <div style={S.cardTitle}>Recent Sales</div>
            {sales.length===0&&<div style={S.emptyState}>Abhi koi sale nahi.<br/>🎤 Voice tab se shuru karein!</div>}
            {sales.slice(-6).reverse().map(s=>(
              <div key={s.id} style={S.row}>
                <div>
                  <div style={S.rowName}>{s.name} <span style={{color:"#94a3b8",fontWeight:500}}>×{s.qty}</span></div>
                  <div style={S.rowSub}>{formatDate(s.date)}</div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontWeight:700,color:"#1e3a5f",fontSize:14}}>{fmt(s.salePrice*s.qty)}</div>
                  <div style={S.profitChip((s.salePrice-s.purchasePrice)*s.qty)}>+{fmt((s.salePrice-s.purchasePrice)*s.qty)}</div>
                </div>
              </div>
            ))}
          </div>
        </>}

        {tab==="voice"&&<>
          <div style={S.card}>
            <div style={S.cardTitle}>🎤 Voice Command</div>
            <div style={{background:"#f0f9ff",border:"1px solid #bae6fd",borderRadius:12,padding:"14px",marginBottom:16}}>
              <div style={{fontWeight:700,color:"#0369a1",fontSize:13,marginBottom:8}}>Kaise bolein?</div>
              <div style={{fontSize:13,color:"#0c4a6e",lineHeight:2}}>
                📦 <strong>Stock add:</strong><br/>
                <span style={{color:"#0369a1",fontStyle:"italic"}}>"Add iPhone 13, 5 pieces, 90 thousand"</span><br/>
                💰 <strong>Sale record:</strong><br/>
                <span style={{color:"#0369a1",fontStyle:"italic"}}>"Sale Samsung A55, 2 pieces, 50 thousand"</span>
              </div>
            </div>
            <VoiceBtn onResult={handleVoiceResult}/>
          </div>
          {voiceLog.length>0&&(
            <div style={S.card}>
              <div style={S.cardTitle}>Voice History</div>
              {voiceLog.map((l,i)=>(
                <div key={i} style={{padding:"9px 12px",borderRadius:10,marginBottom:8,background:l.status==="success"?"#f0fdf4":"#fff1f2",border:`1px solid ${l.status==="success"?"#bbf7d0":"#fecaca"}`}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{fontSize:12,fontWeight:700,color:l.status==="success"?"#16a34a":"#dc2626"}}>{l.status==="success"?"✓":"✗"} {l.msg}</span>
                    <span style={{fontSize:10,color:"#94a3b8"}}>{l.time}</span>
                  </div>
                  <div style={{fontSize:11,color:"#94a3b8",marginTop:2,fontStyle:"italic"}}>"{l.text}"</div>
                </div>
              ))}
            </div>
          )}
        </>}

        {tab==="stock"&&<>
          <div style={S.card}>
            <div style={S.cardTitle}>Naya Stock Add Karein</div>
            <label style={S.label}>Mobile Name</label>
            <input style={S.input} placeholder="e.g. Samsung Galaxy A55" value={sF.name} onChange={e=>setSF(p=>({...p,name:e.target.value}))}/>
            <label style={S.label}>Purchase Price (Rs.)</label>
            <input style={S.input} type="number" placeholder="e.g. 45000" value={sF.purchasePrice} onChange={e=>setSF(p=>({...p,purchasePrice:e.target.value}))}/>
            <label style={S.label}>Quantity</label>
            <input style={S.input} type="number" placeholder="e.g. 5" value={sF.quantity} onChange={e=>setSF(p=>({...p,quantity:e.target.value}))}/>
            <label style={S.label}>Date</label>
            <input style={S.input} type="date" value={sF.date} onChange={e=>setSF(p=>({...p,date:e.target.value}))}/>
            <button style={S.btn("#1e3a5f")} onClick={manualAddStock}>+ Stock Add Karein</button>
          </div>
          <div style={S.card}>
            <div style={S.cardTitle}>Current Stock</div>
            {stock.length===0&&<div style={S.emptyState}>Koi stock nahi.<br/>Upar ya 🎤 Voice se add karein.</div>}
            {stock.slice().reverse().map(s=>(
              <div key={s.id} style={S.row}>
                <div>
                  <div style={S.rowName}>{s.name}</div>
                  <div style={S.rowSub}>Purchase: {fmt(s.purchasePrice)} · {formatDate(s.date)}</div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <Badge color={s.quantity<=2?"#dc2626":"#2563eb"}>{s.quantity} units</Badge>
                  <button style={S.iconBtn} onClick={()=>deleteStock(s.id)}><Icon n="trash" size={15} color="#f87171"/></button>
                </div>
              </div>
            ))}
          </div>
        </>}

        {tab==="sale"&&<>
          <div style={S.card}>
            <div style={S.cardTitle}>Sale Record Karein</div>
            <label style={S.label}>Mobile Select Karein</label>
            <select style={S.select} value={salF.stockId} onChange={e=>setSalF(p=>({...p,stockId:e.target.value}))}>
              <option value="">-- Select Mobile --</option>
              {stock.filter(s=>s.quantity>0).map(s=>(
                <option key={s.id} value={s.id}>{s.name} ({s.quantity} available) — {fmt(s.purchasePrice)}</option>
              ))}
            </select>
            <label style={S.label}>Sale Price (Rs.)</label>
            <input style={S.input} type="number" placeholder="e.g. 50000" value={salF.salePrice} onChange={e=>setSalF(p=>({...p,salePrice:e.target.value}))}/>
            <label style={S.label}>Quantity</label>
            <input style={S.input} type="number" placeholder="1" value={salF.qty} onChange={e=>setSalF(p=>({...p,qty:e.target.value}))}/>
            <label style={S.label}>Date</label>
            <input style={S.input} type="date" value={salF.date} onChange={e=>setSalF(p=>({...p,date:e.target.value}))}/>
            {expectedProfit!==null&&(
              <div style={{background:expectedProfit>=0?"#f0fdf4":"#fff1f2",border:`1px solid ${expectedProfit>=0?"#bbf7d0":"#fecaca"}`,borderRadius:10,padding:"10px 14px",marginBottom:12,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:13,color:"#64748b"}}>Expected Profit</span>
                <span style={{fontWeight:700,fontSize:15,color:expectedProfit>=0?"#16a34a":"#dc2626"}}>{fmt(expectedProfit)}</span>
              </div>
            )}
            <button style={S.btn("#16a34a")} onClick={manualAddSale}>✓ Sale Record Karein</button>
          </div>
          <div style={S.card}>
            <div style={S.cardTitle}>Sales History</div>
            {sales.length===0&&<div style={S.emptyState}>Koi sale nahi abhi.</div>}
            {sales.slice().reverse().map(s=>(
              <div key={s.id} style={S.row}>
                <div>
                  <div style={S.rowName}>{s.name} <span style={{color:"#94a3b8",fontWeight:500}}>×{s.qty}</span></div>
                  <div style={S.rowSub}>{formatDate(s.date)} · Buy: {fmt(s.purchasePrice)} · Sell: {fmt(s.salePrice)}</div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <div style={S.profitChip((s.salePrice-s.purchasePrice)*s.qty)}>+{fmt((s.salePrice-s.purchasePrice)*s.qty)}</div>
                  <button style={S.iconBtn} onClick={()=>deleteSale(s.id)}><Icon n="trash" size={15} color="#f87171"/></button>
                </div>
              </div>
            ))}
          </div>
        </>}

        {tab==="profits"&&(
          <div style={S.card}>
            <div style={S.cardTitle}>Per Mobile — Profit Breakdown</div>
            {modelProfit.length===0&&<div style={S.emptyState}>Sale record karein to dikhai dega.</div>}
            {modelProfit.map(([name,data],i)=>(
              <div key={name} style={{padding:"12px 0",borderBottom:"1px solid #f1f5f9"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                  <div>
                    <div style={S.rowName}>#{i+1} {name}</div>
                    <div style={S.rowSub}>{data.units} units sold</div>
                  </div>
                  <div style={S.profitChip(data.profit)}>+{fmt(data.profit)}</div>
                </div>
                <div style={{display:"flex",gap:8}}>
                  <div style={{flex:1,background:"#f0f9ff",borderRadius:8,padding:"8px 10px",textAlign:"center"}}>
                    <div style={{fontSize:13,fontWeight:700,color:"#0891b2"}}>{fmt(data.revenue)}</div>
                    <div style={{fontSize:10,color:"#94a3b8"}}>Revenue</div>
                  </div>
                  <div style={{flex:1,background:"#f0fdf4",borderRadius:8,padding:"8px 10px",textAlign:"center"}}>
                    <div style={{fontSize:13,fontWeight:700,color:"#16a34a"}}>{fmt(data.profit)}</div>
                    <div style={{fontSize:10,color:"#94a3b8"}}>Net Profit</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab==="monthly"&&(
          <div style={S.card}>
            <div style={S.cardTitle}>Monthly Income Summary</div>
            {monthlySummary.length===0&&<div style={S.emptyState}>Abhi koi data nahi.<br/>Sales record karein.</div>}
            {monthlySummary.map(([month,data])=>(
              <div key={month} style={{background:"#f8fafc",borderRadius:12,padding:14,marginBottom:10,border:"1px solid #e8edf3"}}>
                <div style={{fontFamily:"'Playfair Display',Georgia,serif",fontSize:15,fontWeight:700,color:"#1e3a5f",marginBottom:10}}>{month}</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,textAlign:"center"}}>
                  <div><div style={{fontSize:14,fontWeight:700,color:"#2563eb"}}>{data.units}</div><div style={{fontSize:10,color:"#94a3b8"}}>Units</div></div>
                  <div><div style={{fontSize:14,fontWeight:700,color:"#0891b2"}}>{fmt(data.revenue)}</div><div style={{fontSize:10,color:"#94a3b8"}}>Revenue</div></div>
                  <div><div style={{fontSize:14,fontWeight:700,color:"#16a34a"}}>{fmt(data.profit)}</div><div style={{fontSize:10,color:"#94a3b8"}}>Profit</div></div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      <div style={{textAlign:"center",padding:"12px 0 36px",fontSize:11,color:"#cbd5e1"}}>
        Design by <strong style={{color:"#8fa3b8"}}>Jabeer Ahmed</strong> · All rights reserved
      </div>
    </div>
  );
}
