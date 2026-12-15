import {useState} from "react";
import {Button} from "@/components/ui/button";
import {toast} from "sonner";
export type Group={id:string;nome:string};
const field="w-full rounded-md border bg-background px-3 py-2";
export function GroupFields({groups,originalGroups,busy,existing,onChange}:{groups:Group[];originalGroups:Group[];busy:boolean;existing:boolean;onChange:(groups:Group[])=>void}){
 const [groupCount,setGroupCount]=useState(String(groups.length));
 function resizeGroups(count:number){
  if(!Number.isInteger(count)||count<1||count>Math.max(100,originalGroups.length)){toast.error("Informe uma quantidade válida de grupos.");return;}
  if(count<originalGroups.length){toast.error("Não é possível remover grupos existentes pelo contador. Preserve os vínculos da programação.");return;}
  if(count<groups.length&&!window.confirm("Remover os últimos grupos ainda não cadastrados?"))return;
  const next=groups.slice(0,count),used=new Set([...originalGroups,...next].map(g=>g.id));
  while(next.length<count){let n=1;while(used.has("G"+n))n++;const id="G"+n;used.add(id);next.push({id,nome:""});}
  onChange(next);setGroupCount(String(count));
 }
 return <div className="border-t pt-4 space-y-3"><div className="flex items-center justify-between"><h3 className="font-semibold">Grupos semafóricos</h3><span className="text-xs text-muted-foreground">{groups.length} grupo(s)</span></div><div className="flex flex-wrap gap-2 items-end"><label className="flex-1 text-sm">Quantidade de grupos<input type="number" min={Math.max(1,originalGroups.length)} max={Math.max(100,originalGroups.length)} step={1} className={field} value={groupCount} disabled={busy} onChange={e=>setGroupCount(e.target.value)}/></label><Button type="button" variant="outline" disabled={busy} onClick={()=>resizeGroups(Number(groupCount))}>Definir quantidade</Button></div>{groups.map((g,i)=><label key={g.id} className="block text-sm font-medium">{g.id} — Nome da rua ou movimento<input required className={field} disabled={busy} placeholder="Ex.: AV. PRINCIPAL" value={g.nome??""} onChange={e=>onChange(groups.map((x,j)=>j===i?{...x,nome:e.target.value.toUpperCase()}:x))}/></label>)}<div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy||groups.length>=Math.max(100,originalGroups.length)} onClick={()=>resizeGroups(groups.length+1)}>+ Adicionar grupo</Button><Button type="button" variant="outline" disabled={busy||groups.length<=Math.max(1,originalGroups.length)} onClick={()=>resizeGroups(groups.length-1)}>Remover último novo grupo</Button></div>{existing&&<p className="text-xs text-muted-foreground">Os identificadores existentes são preservados. Novos grupos são incluídos nos planos normais com tempos zerados; configure e revise a programação antes de usar em operação.</p>}</div>;
}
