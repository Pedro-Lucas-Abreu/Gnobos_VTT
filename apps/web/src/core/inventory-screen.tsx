import {useEffect,useState} from "react";
import {COINS,COIN_IDS,INV_GET,INV_GIVE,MAX_ATTUNED,MAX_COINS,MAX_ITEMS,SLOTS,SLOT_IDS,
  type CoinId,type Inventory,type Item,type PartyInventory,type SlotId} from "@gnobos/protocol";
import type {TableSession} from "./session.ts";
import {ItemPhoto,PhotoPicker} from "./item-photo.tsx";

export function InventoryScreen({session,onClose}:{session:TableSession;onClose:()=>void}){
  const {bag,bags,notice,pois}=session.features,{gm,online}=session;
  useEffect(()=>{session.features.send(INV_GET,null);},[]);
  return <main className="customization">
    <div className="publication-bar"><button className="subtle" onClick={onClose}>Voltar à mesa</button>
      <span>{gm?"Você vê o que cada um carrega e entrega recompensas.":"As mudanças são salvas na hora. Só você e o mestre veem."}</span>
      {notice&&!notice.ok&&<span role="alert">{notice.text}</span>}
    </div>
    <div className="sheet">
      {gm&&<Party session={session} bags={bags} online={online} give={gift=>session.features.send(INV_GIVE,gift)}/>}
      {!bag?<p>Carregando inventário…</p>:<Own session={session} bag={bag} online={online} save={session.features.saveBag}/>}
      {pois.items.length>0&&<><h2>Achados no mapa</h2><p>{pois.items.join(" · ")}</p></>}
    </div>
  </main>;
}

function Own({session,bag,online,save}:{session:TableSession;bag:Inventory;online:boolean;save:(next:Inventory)=>void}){
  const [name,setName]=useState(""),[qty,setQty]=useState("1");
  const attuned=bag.items.filter(i=>i.attuned).length;
  const change=(index:number,patch:Partial<Item>)=>save({...bag,items:bag.items.map((item,i)=>i===index?{...item,...patch}
    // A slot holds one thing: whatever was there goes back to the backpack.
    :patch.slot&&item.slot===patch.slot?{...item,slot:""}:item)});
  function add(){
    const count=Math.trunc(Number(qty));
    if(!name.trim()||!(count>=1&&count<=999)||bag.items.length>=MAX_ITEMS)return;
    save({...bag,items:[...bag.items,{name:name.trim(),qty:count,note:"",slot:"",attuned:false}]});
    setName("");setQty("1");
  }
  const worn=(slot:SlotId)=>bag.items.find(i=>i.slot===slot)?.name;
  return <>
    <h2>Dinheiro</h2><div className="coins">{COIN_IDS.map(c=><label key={c}>{COINS[c]}
      <input key={bag.coins[c]} inputMode="numeric" defaultValue={bag.coins[c]} disabled={!online}
        onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
        onBlur={e=>{const value=Math.trunc(Number(e.target.value));
          if(value>=0&&value<=MAX_COINS&&value!==bag.coins[c])save({...bag,coins:{...bag.coins,[c]:value}});else e.target.value=String(bag.coins[c]);}}/></label>)}</div>
    <h2>Equipado</h2><dl className="slots">{SLOT_IDS.map(s=><div key={s} className={worn(s)?"filled":""}><dt>{SLOTS[s]}</dt><dd>{worn(s)??"vazio"}</dd></div>)}</dl>
    <p className="muted">Sintonizados: {attuned} de {MAX_ATTUNED}{attuned?` · ${bag.items.filter(i=>i.attuned).map(i=>i.name).join(", ")}`:""}</p>
    <h2>Itens</h2>
    <form className="item-add" onSubmit={e=>{e.preventDefault();add();}}>
      <input aria-label="Nome do item" placeholder="Nome do item" value={name} maxLength={60} onChange={e=>setName(e.target.value)}/>
      <input aria-label="Quantidade" inputMode="numeric" value={qty} onChange={e=>setQty(e.target.value)}/>
      <button className="primary" disabled={!online||!name.trim()}>Adicionar</button>
    </form>
    {!bag.items.length&&<p className="muted">Mochila vazia.</p>}
    {bag.items.map((item,i)=><details key={`${i}-${item.name}`}><summary><ItemPhoto session={session} id={item.photo} name={item.name}/><strong>{item.name}</strong>{item.qty>1?` ×${item.qty}`:""}
      <small>{item.slot?SLOTS[item.slot]:"Na mochila"}{item.attuned?" · sintonizado":""}</small></summary>
      <div className="check-grid">
        <label>Onde está<select value={item.slot} disabled={!online} onChange={e=>change(i,{slot:e.target.value as SlotId|""})}>
          <option value="">Na mochila</option>{SLOT_IDS.map(s=><option key={s} value={s}>{SLOTS[s]}</option>)}</select></label>
        <label>Quantidade<input key={item.qty} inputMode="numeric" defaultValue={item.qty} disabled={!online}
          onBlur={e=>{const value=Math.trunc(Number(e.target.value));if(value>=1&&value<=999&&value!==item.qty)change(i,{qty:value});else e.target.value=String(item.qty);}}/></label>
        <label>Anotação<input key={item.note} defaultValue={item.note} maxLength={200} disabled={!online} onBlur={e=>{if(e.target.value.trim()!==item.note)change(i,{note:e.target.value.trim()});}}/></label>
        <label className="inline"><input type="checkbox" checked={item.attuned} disabled={!online||(!item.attuned&&attuned>=MAX_ATTUNED)} onChange={e=>change(i,{attuned:e.target.checked})}/> Sintonizado</label>
        <button className="subtle" disabled={!online} onClick={()=>save({...bag,items:bag.items.filter((_,j)=>j!==i)})}>Jogar fora</button>
      </div>
    </details>)}
  </>;
}

function Party({session,bags,online,give}:{session:TableSession;bags:readonly PartyInventory[];online:boolean;give:(gift:object)=>void}){
  const [to,setTo]=useState(""),[name,setName]=useState(""),[qty,setQty]=useState("1"),[amount,setAmount]=useState(""),[coin,setCoin]=useState<CoinId>("gp");
  const [photo,setPhoto]=useState<string>(),[error,setError]=useState("");
  const chosen=bags.find(b=>b.id===to);
  const count=Math.trunc(Number(qty)),money=Math.trunc(Number(amount||0));
  const ready=!!chosen&&count>=1&&count<=999&&money>=0&&money<=MAX_COINS&&(!!name.trim()||money>0);
  return <><h2>Entregar recompensa</h2>
    <form className="check-grid" onSubmit={e=>{e.preventDefault();if(!ready)return;give({to,name:name.trim(),qty:count,coin,amount:money,...(photo?{photo}:{})});setPhoto(undefined);setName("");setQty("1");setAmount("");}}>
      <label>Para<select value={chosen?to:""} onChange={e=>setTo(e.target.value)}><option value="">Escolha um jogador</option>{bags.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Item<input value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label>
      <label>Quantos<input inputMode="numeric" value={qty} onChange={e=>setQty(e.target.value)}/></label>
      <label>Moedas<input inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <label>Tipo<select value={coin} onChange={e=>setCoin(e.target.value as CoinId)}>{COIN_IDS.map(c=><option key={c} value={c}>{COINS[c]}</option>)}</select></label>
      <PhotoPicker session={session} name={name||"recompensa"} value={photo} onChange={setPhoto} onError={setError}/>
      {error&&<span role="alert">{error}</span>}
      <button className="primary" disabled={!online||!ready}>Entregar</button>
    </form>
    <h2>O grupo carrega</h2>{!bags.length&&<p className="muted">Nenhum jogador conectado.</p>}
    {bags.map(({id,name:who,inventory})=><details key={id}><summary><strong>{who}</strong><small>{COIN_IDS.filter(c=>inventory.coins[c]).map(c=>`${inventory.coins[c]} ${COINS[c].toLowerCase()}`).join(" · ")||"sem moedas"}</small></summary>
      {inventory.items.length?<ul>{inventory.items.map((i,n)=><li key={n}><ItemPhoto session={session} id={i.photo} name={i.name}/>{i.name}{i.qty>1?` ×${i.qty}`:""}{i.slot?` · ${SLOTS[i.slot]}`:""}{i.attuned?" · sintonizado":""}</li>)}</ul>:<p className="muted">Sem itens.</p>}
    </details>)}
    <h2>Seu próprio inventário</h2>
  </>;
}
