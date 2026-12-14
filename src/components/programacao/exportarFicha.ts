import {segmentosDiagrama,tempos,ordenarPlanos,type Grupo,type Plano,type FaseDiagrama} from "./model";
import {planColor,cycleLabel,planKey} from "./AgendaSemanal";
import type {Dados} from "./Programacao";
import {gerarMapaFicha,type MapSignal} from "./gerarMapaFicha";
import {toast} from "sonner";
const colors:Record<FaseDiagrama,string>={verde:"#00a651",amarelo:"#ffc000",vermelho:"#ef4444",geral:"#991b1b",piscante:"#ef4444",apagado:"#64748b"};
export async function exportarFicha(sem:MapSignal,data:Dados,groups:Grupo[]){
 const {jsPDF}=await import("jspdf");
 const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
 const left=12,right=198,width=186,limit=280;
 let y=12;
 const plans=ordenarPlanos(data.planos??[]);
 const emissao=new Date().toLocaleString("pt-BR");
 const mapaPlano=plans.find(p=>p.type!=="special"&&Number(p.tc)>0);
 let mapa:string|undefined;
 if(mapaPlano){try{mapa=await gerarMapaFicha(sem,mapaPlano,groups);}catch(e){toast.warning("PDF será gerado sem mapa: "+(e instanceof Error?e.message:"falha cartográfica"));}}
 const title=(t:string)=>{pdf.setFont("helvetica","bold");pdf.setFontSize(11);pdf.setTextColor("#243244");pdf.text(t,left,y);y+=6;};
 const paragraph=(t:string)=>{pdf.setFont("helvetica","normal");pdf.setFontSize(9);pdf.setTextColor("#243244");for(const line of pdf.splitTextToSize(t,width) as string[]){ensure(5);pdf.text(line,left,y);y+=4.5;}};
 function header(){pdf.setFont("helvetica","bold");pdf.setFontSize(16);pdf.setTextColor("#243244");pdf.text("Programação Semafórica",left,14);pdf.setFontSize(9);pdf.setFont("helvetica","normal");pdf.text("Simulador Semafórico - "+emissao,left,20);pdf.setDrawColor("#aab4bf");pdf.line(left,23,right,23);y=30;}
 function page(){pdf.addPage();header();}
 function ensure(h:number){if(y+h>limit)page();}
 header();paragraph("Semáforo "+sem.id+" - "+sem.endereco);paragraph("Subárea: "+sem.subarea);
 paragraph("Última Edição: "+(data.ultima_atualizacao?.toDate?.().toLocaleString("pt-BR")??"NÃO INFORMADA")+" / "+(data.usuario_edicao??"NÃO INFORMADO"));
 paragraph("Motivo: "+(data.motivo_edicao||"NÃO INFORMADO"));
 y+=3;ensure(12);title("CONFIGURAÇÃO DE GRUPOS");for(const g of groups)paragraph(String(g.id)+" — "+(g.nome??g.name??g.phase??""));
 y+=4;
 if(mapa&&mapaPlano){const imageHeight=width*500/780;ensure(imageHeight+13);title("DISPOSIÇÃO DOS GRUPOS");pdf.addImage(mapa,"PNG",left,y,width,imageHeight);pdf.setDrawColor("#64748b");pdf.setLineWidth(.2);pdf.rect(left,y,width,imageHeight);y+=imageHeight+4;paragraph("Referência: PLANO "+mapaPlano.planId+" — tempo 0s — zoom 19.");}else{ensure(13);title("DISPOSIÇÃO DOS GRUPOS");paragraph("MAPA NÃO DISPONÍVEL.");}
 y+=3;ensure(12);title("OBSERVAÇÕES DO PROJETO");paragraph(data.observacoes||"SEM OBSERVAÇÕES.");
 y+=4;ensure(25);title("AGENDAMENTO SEMANAL");
 const days=[["seg","SEG"],["ter","TER"],["qua","QUA"],["qui","QUI"],["sex","SEX"],["sab","SÁB"],["dom","DOM"]];
 const events=days.map(([k])=>[...(data.agendamento?.[k??""]??[])].sort((a,b)=>a.hora.localeCompare(b.hora)));
 const col=width/7,max=Math.max(0,...events.map(e=>e.length));
 function dayHeader(){pdf.setFontSize(8);pdf.setFont("helvetica","bold");days.forEach((d,i)=>{pdf.setFillColor("#e9eef3");pdf.rect(left+i*col,y,col-0.5,6,"F");pdf.setTextColor("#243244");pdf.text(d[1]??"",left+(i+.5)*col,y+4,{align:"center"});});y+=7;}
 dayHeader();
 for(let row=0;row<max;row++){if(y+16>limit){page();title("AGENDAMENTO SEMANAL — CONTINUAÇÃO");dayHeader();}events.forEach((list,i)=>{const e=list[row];if(!e)return;const [bg,border,fg]=planColor(e.nomePlano);const x=left+i*col;pdf.setFillColor(bg??"#ffffff");pdf.setDrawColor(border??"#aaaaaa");pdf.roundedRect(x,y,col-0.8,14,1,1,"FD");pdf.setTextColor("#172333");pdf.setFontSize(8);pdf.text(e.hora,x+2,y+4);pdf.setFontSize(6.5);pdf.setTextColor(fg??"#243244");const k=planKey(e.nomePlano);pdf.text(k==="PISCANTE"||k==="APAGADO"?"MODO "+k:"PLANO "+k,x+(col-.8)/2,y+8,{align:"center"});pdf.text(cycleLabel(e.nomePlano,plans),x+(col-.8)/2,y+12,{align:"center"});});y+=15;}
 if(!max)paragraph("SEM AGENDAMENTO CADASTRADO.");
 page();title("TEMPOS DOS PLANOS");
 for(const p of plans){
 const tc=p.tc??0,special=p.type==="special"||["PISCANTE","APAGADO"].includes(planKey(p.planId));
 function planHeader(){ensure(15);pdf.setFillColor("#2f3b4c");pdf.rect(left,y,width,7,"F");pdf.setTextColor("#ffffff");pdf.setFontSize(10);pdf.setFont("helvetica","bold");pdf.text(special?"MODO "+planKey(p.planId):"PLANO "+p.planId+"  |  CICLO: "+tc+"s  |  OFFSET: "+(p.offset??0)+"s",left+2,y+4.8);y+=9;}
 planHeader();if(special){y+=3;continue;}
 if(!Number.isSafeInteger(tc)||tc<=0||tc>3600){paragraph("CICLO INVÁLIDO OU NÃO INFORMADO.");continue;}
 const rows=p.groups??[];
 const labelWidth=42,tableWidth=66,gx=left+labelWidth+tableWidth,gw=right-gx;
 function ruler(){pdf.setFontSize(6);pdf.setTextColor("#243244");const names=["EST","INÍCIO","VERDE","V.PISC","AMAR","V.GERAL"];names.forEach((n,i)=>pdf.text(n,left+labelWidth+(i+.5)*11,y+3,{align:"center"}));const step=Math.max(10,Math.ceil(tc/8/10)*10);for(let t=0;t<tc;t+=step){pdf.text(String(t),gx+t/tc*gw,y+2,{align:"center"});}pdf.text(String(tc),right,y+2,{align:"right"});y+=6;}
 ruler();
 for(const g of rows){if(y+12>limit){page();planHeader();ruler();}const t=tempos(g,tc);const name=groups.find(x=>x.id===g.id);pdf.setFontSize(7);pdf.setTextColor("#243244");pdf.setFont("helvetica","normal");const lines=pdf.splitTextToSize(String(g.id)+" — "+(name?.nome??name?.name??g.nome??g.name??g.phase??""),40) as string[];const height=Math.max(10,lines.length*3+2);if(y+height>limit){page();planHeader();ruler();}pdf.text(lines,left,y+3);const vals=[g.stage??1,t.start,t.verde,t.piscante,t.amarelo,t.geral];vals.forEach((v,i)=>{pdf.setFillColor(["#f1f5f9","#f1f5f9","#dcfce7","#fee2e2","#fef3c7","#fecaca"][i]??"#ffffff");pdf.rect(left+labelWidth+i*11,y,10.8,6,"F");pdf.setTextColor("#172333");pdf.text(String(v),left+labelWidth+(i+.5)*11,y+4,{align:"center"});});for(const seg of segmentosDiagrama(g,tc)){const x=gx+seg.inicio/tc*gw,w=(seg.fim-seg.inicio)/tc*gw;pdf.setFillColor(colors[seg.fase]);pdf.rect(x,y,w,6,"F");if(seg.fase==="piscante"){pdf.setDrawColor("#ffffff");pdf.setLineWidth(.2);for(let dx=0;dx<w;dx+=1.5){const len=Math.min(2,w-dx);pdf.line(x+dx,y+6,x+dx+len,y+4);}}if(w>=5){pdf.setTextColor(seg.fase==="amarelo"?"#172333":"#ffffff");pdf.setFontSize(6);pdf.text(String(seg.fim-seg.inicio),x+w/2,y+4,{align:"center"});}}y+=height;}
 if(!rows.length)paragraph("NENHUM GRUPO CONFIGURADO.");
 y+=4;
 }
 if(!plans.length)paragraph("NENHUM PLANO CADASTRADO.");
 const n=pdf.getNumberOfPages();for(let i=1;i<=n;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.setTextColor("#64748b");pdf.text("Simulador Semafórico - Semáforo "+sem.id+" - "+emissao,left,289);pdf.text(i+" / "+n,right,289,{align:"right"});}
 pdf.save("programacao-semaforo-"+sem.id.replace(/[^a-zA-Z0-9_-]/g,"_")+".pdf");
}
