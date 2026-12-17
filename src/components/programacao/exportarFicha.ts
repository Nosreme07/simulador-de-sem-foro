import {segmentosDiagrama,tempos,ordenarPlanos,faixasEstagios,type Grupo,type Plano,type FaseDiagrama} from "./model";
import {planColor,cycleLabel,planKey} from "./AgendaSemanal";
import type {Dados} from "./Programacao";
import {gerarMapaFicha,type MapSignal} from "./gerarMapaFicha";
import {toast} from "sonner";
const colors:Record<FaseDiagrama,string>={verde:"#00a651",amarelo:"#ffc000",vermelho:"#ef4444",geral:"#991b1b",piscante:"#ef4444",apagado:"#64748b"};
export async function exportarFicha(sem:MapSignal,data:Dados,groups:Grupo[],options?:{historical?:string}){
 const {jsPDF}=await import("jspdf");
 const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
 const left=12,right=198,width=186,limit=280;
 let y=12;
 const plans=ordenarPlanos(data.planos??[]);
 const emissao=new Date().toLocaleString("pt-BR");
 const mapaPlano=plans.find(p=>p.type!=="special"&&Number(p.tc)>0);
 let mapa:string|undefined;
 if(mapaPlano&&!options?.historical){try{mapa=await gerarMapaFicha(sem,mapaPlano,groups);}catch(e){toast.warning("PDF será gerado sem mapa: "+(e instanceof Error?e.message:"falha cartográfica"));}}
 const title=(t:string)=>{pdf.setFont("helvetica","bold");pdf.setFontSize(11);pdf.setTextColor("#243244");pdf.text(t,left,y);y+=6;};
 const paragraph=(t:string)=>{pdf.setFont("helvetica","normal");pdf.setFontSize(9);pdf.setTextColor("#243244");for(const line of pdf.splitTextToSize(t,width) as string[]){ensure(5);pdf.text(line,left,y);y+=4.5;}};
 function header(){pdf.setFont("helvetica","bold");pdf.setFontSize(16);pdf.setTextColor("#243244");pdf.text(options?.historical?"Programação Semafórica — Histórico":"Programação Semafórica",left,14);pdf.setFontSize(9);pdf.setFont("helvetica","normal");pdf.text("Simulador Semafórico - "+emissao,left,20);pdf.setDrawColor("#aab4bf");pdf.line(left,23,right,23);y=30;}
 function page(){pdf.addPage();header();}
 function ensure(h:number){if(y+h>limit)page();}
 header();paragraph("Semáforo "+sem.id+" - "+sem.endereco);paragraph("Subárea: "+sem.subarea);if(options?.historical)paragraph("VERSÃO HISTÓRICA — "+options.historical+" — NÃO REPRESENTA A PROGRAMAÇÃO ATUAL.");
 paragraph("Última Edição: "+(data.ultima_atualizacao?.toDate?.().toLocaleString("pt-BR")??"NÃO INFORMADA")+" / "+(data.usuario_edicao??"NÃO INFORMADO"));
 paragraph("Motivo: "+(data.motivo_edicao||"NÃO INFORMADO"));
 y+=3;ensure(12);title("CONFIGURAÇÃO DE GRUPOS");for(const g of groups)paragraph(String(g.id)+" — "+(g.nome??g.name??g.phase??""));
 y+=4;
 if(mapa&&mapaPlano){const imageHeight=width*500/780;ensure(imageHeight+13);title("DISPOSIÇÃO DOS GRUPOS");pdf.addImage(mapa,"PNG",left,y,width,imageHeight);pdf.setDrawColor("#64748b");pdf.setLineWidth(.2);pdf.rect(left,y,width,imageHeight);y+=imageHeight+4;paragraph("Referência: PLANO "+mapaPlano.planId+" — tempo 0s — zoom 19.");}else{ensure(13);title("DISPOSIÇÃO DOS GRUPOS");paragraph(options?.historical?"MAPA OMITIDO: POSIÇÕES HISTÓRICAS NÃO REGISTRADAS.":"MAPA NÃO DISPONÍVEL.");}
 y+=3;ensure(12);title("OBSERVAÇÕES DO PROJETO");paragraph(data.observacoes||"SEM OBSERVAÇÕES.");
 page();title("AGENDAMENTO SEMANAL");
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
 if(special){planHeader();y+=3;continue;}
 if(!Number.isSafeInteger(tc)||tc<=0||tc>3600){planHeader();paragraph("CICLO INVÁLIDO OU NÃO INFORMADO.");continue;}
 const rows=p.groups??[];
 const labelWidth=34,gx=left+labelWidth,gw=right-gx;
 const major=Math.max(10,Math.ceil(tc/20/10)*10),minor=Math.max(1,Math.ceil(tc/360));
 const px=(t:number)=>gx+t/tc*gw;
 const nameOf=(g:Grupo)=>{const n=groups.find(x=>x.id===g.id);return [g.id,n?.nome||n?.name||g.nome||g.name||g.phase].filter(Boolean).join(" — ");};
 const names=["Grupo","Estágio","Início","Verde","VM piscante","Amarelo","V. geral"];
 const widths=[66,20,20,20,20,20,20];
 const bg=["#ffffff","#f1f5f9","#f1f5f9","#dcfce7","#fee2e2","#fef9c3","#fecaca"];
 const fg=["#243244","#243244","#243244","#166534","#991b1b","#713f12","#991b1b"];
 const phases: [FaseDiagrama,string][]=[["verde","Verde"],["amarelo","Amarelo"],["vermelho","Vermelho"],["piscante","Vermelho piscante"],["geral","Vermelho geral"],["apagado","Apagado"]];
 function stripes(x:number,top:number,w:number,h:number){
  pdf.setDrawColor("#ffffff");pdf.setLineWidth(.45);
  for(let d=-h;d<w;d+=1.7){
   const lo=Math.max(0,-d),hi=Math.min(h,w-d);
   if(hi>lo)pdf.line(x+d+lo,top+h-lo,x+d+hi,top+h-hi);
  }
 }
 function legend(){
  let x=left;pdf.setFontSize(7);pdf.setFont("helvetica","normal");
  for(const [phase,label] of phases){pdf.setFillColor(colors[phase]);pdf.rect(x,y,3,3,"F");if(phase==="piscante")stripes(x,y,3,3);pdf.setTextColor("#243244");pdf.text(label,x+4,y+2.5);x+=pdf.getTextWidth(label)+9;}
  y+=6;
 }
 function ruler(){
  pdf.setFont("helvetica","normal");pdf.setFontSize(7);pdf.setTextColor("#243244");pdf.text("Grupo / tempo (s)",left,y+3);
  const ticks=Array.from({length:Math.ceil(tc/major)},(_,i)=>i*major).concat(tc);
  for(const t of ticks)pdf.text(String(t),px(t),y+3,{align:t===0?"left":t===tc?"right":"center"});
  pdf.setDrawColor("#475569");pdf.setLineWidth(.18);pdf.line(gx,y+9,right,y+9);
  const marks=Array.from({length:Math.ceil(tc/minor)},(_,i)=>i*minor).concat(tc);
  for(const t of marks){const h=t%major===0||t===tc?3:t%5===0?2:1;pdf.line(px(t),y+9-h,px(t),y+9);}
  y+=9;
 }
 function grid(top:number,h:number){for(let t=0;t<tc;t+=minor){pdf.setDrawColor(t%major===0?"#b0b8c1":"#e0e4e9");pdf.setLineWidth(.12);pdf.line(px(t),top,px(t),top+h);}pdf.setDrawColor("#b0b8c1");pdf.line(right,top,right,top+h);}
 function rowLines(g:Grupo,w:number){pdf.setFont("helvetica","normal");pdf.setFontSize(8);return pdf.splitTextToSize(nameOf(g),w) as string[];}
 function diagramHeader(){planHeader();legend();ruler();}
 const heights=rows.map(g=>Math.max(12,rowLines(g,labelWidth-2).length*3.5+3));
 const tableHeights=rows.map(g=>Math.max(9,rowLines(g,widths[0]!-4).length*3.5+3));
 const total=9+6+9+heights.reduce((a,b)=>a+b,0)+10+7+tableHeights.reduce((a,b)=>a+b,0)+6;
 if(total<=limit-30)ensure(total);else ensure(40);
 diagramHeader();
 for(const [i,g] of rows.entries()){
  const h=heights[i]??12;if(y+h+10>limit){page();diagramHeader();}
  pdf.setFont("helvetica","bold");pdf.setFontSize(8);pdf.setTextColor("#243244");const lines=pdf.splitTextToSize(nameOf(g),labelWidth-2) as string[];pdf.text(lines,left,y+h/2-(lines.length-1)*1.5+1);
  grid(y,h);
  const top=y+(h-5)/2;
  for(const seg of segmentosDiagrama(g,tc)){
   const x=px(seg.inicio),w=px(seg.fim)-x;pdf.setFillColor(colors[seg.fase]);pdf.rect(x,top,w,5,"F");
   if(seg.fase==="piscante")stripes(x,top,w,5);
   const duration=seg.fim-seg.inicio,label=duration+"s";
   if(duration>0&&(seg.fase==="amarelo"||seg.fase==="geral"||seg.fase==="piscante"||duration>=Math.max(5,tc/25))){
    pdf.setFont("helvetica","bold");pdf.setFontSize(7);if(pdf.getTextWidth(label)>w-.5)pdf.setFontSize(5.5);
    const tw=pdf.getTextWidth(label);
    if(seg.fase==="piscante"&&tw+.5<=w){pdf.setFillColor("#ffffff");pdf.rect(x+(w-tw-.5)/2,top+.9,tw+.5,3.2,"F");}
    if(tw<=w){pdf.setTextColor(seg.fase==="piscante"||seg.fase==="amarelo"?"#172333":"#ffffff");pdf.text(label,x+w/2,top+3.4,{align:"center"});}
   }
  }y+=h;
 }
 ensure(10);pdf.setFont("helvetica","normal");pdf.setFontSize(7);pdf.setTextColor("#475569");pdf.text("Início dos estágios",left,y+4);
 for(const st of faixasEstagios(rows,tc)){const x=px(st.start),end=px(st.end);pdf.setDrawColor("#2563eb");pdf.setLineWidth(.25);pdf.line(x,y+1,end,y+1);pdf.line(x,y+1,x,y+5);pdf.line(end,y+1,end,y+5);pdf.setTextColor("#1d4ed8");const label="Estágio "+st.stages.join(" / ");if(pdf.getTextWidth(label)<end-x)pdf.text(label,(x+end)/2,y+5,{align:"center"});}y+=10;
 function tableHeader(){pdf.setFont("helvetica","bold");pdf.setFontSize(8);pdf.setTextColor("#243244");let x=left;for(const [i,n] of names.entries()){const w=widths[i]!;pdf.text(n,x+w/2,y+4,{align:"center"});x+=w;}pdf.setDrawColor("#aab4bf");pdf.setLineWidth(.15);pdf.line(left,y+6,right,y+6);y+=7;}
 ensure(17);tableHeader();
 for(const [i,g] of rows.entries()){
  const h=tableHeights[i]??9;if(y+h>limit){page();planHeader();tableHeader();}
  const t=tempos(g,tc),vals=[nameOf(g),g.stage??1,t.start,t.verde,t.piscante,t.amarelo,t.geral];let x=left;
  for(const [j,v] of vals.entries()){const w=widths[j]!;pdf.setFontSize(8);pdf.setFont("helvetica","normal");if(j>0){pdf.setFillColor(bg[j]!);pdf.roundedRect(x+(w-12)/2,y+(h-6)/2,12,6,.7,.7,"F");}pdf.setTextColor(fg[j]!);const lines=pdf.splitTextToSize(String(v),w-4) as string[];pdf.text(lines,j===0?x+2:x+w/2,y+h/2-(lines.length-1)*1.5+1,{align:j===0?"left":"center"});x+=w;}
  pdf.setDrawColor("#d1d5db");pdf.setLineWidth(.15);pdf.line(left,y+h,right,y+h);y+=h;
 }
 if(!rows.length)paragraph("NENHUM GRUPO CONFIGURADO.");
 y+=6;
 }
 if(!plans.length)paragraph("NENHUM PLANO CADASTRADO.");
 const n=pdf.getNumberOfPages();for(let i=1;i<=n;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.setTextColor("#64748b");pdf.text("Simulador Semafórico - Semáforo "+sem.id+" - "+emissao,left,289);pdf.text(i+" / "+n,right,289,{align:"right"});}
 pdf.save("programacao-semaforo-"+sem.id.replace(/[^a-zA-Z0-9_-]/g,"_")+(options?.historical?"-historico":"")+".pdf");
}
