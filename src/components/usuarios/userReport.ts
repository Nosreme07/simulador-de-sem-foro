export type Profile={uid:string;nome:string;email:string;perfil:string;status:string};
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toUpperCase();
export function filterUsers(users:Profile[],search:string,perfil:string,status:string){return users.filter(u=>(!perfil||u.perfil===perfil)&&(!status||u.status===status)&&normalize([u.nome,u.email,u.perfil,u.status].join(" ")).includes(normalize(search)));}
export async function exportUsersPdf(users:Profile[],filters:{search:string;perfil:string;status:string}){
 const {jsPDF}=await import("jspdf");const pdf=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
 const left=12,right=285,columns=[{label:"Nome",x:12,w:89},{label:"E-mail",x:103,w:93},{label:"Perfil",x:198,w:44},{label:"Situação",x:244,w:41}];
 const emitted=new Date().toLocaleString("pt-BR");let y=0;
 function header(){pdf.setFont("helvetica","bold");pdf.setFontSize(16);pdf.setTextColor("#243244");pdf.text("SIMULADOR SEMAFÓRICO — RELAÇÃO DE USUÁRIOS",left,15);pdf.setFont("helvetica","normal");pdf.setFontSize(9);pdf.text("Emitido em: "+emitted+" | Registros: "+users.length,left,22);const desc=pdf.splitTextToSize("Filtros: "+(filters.perfil||"Todos os perfis")+" / "+(filters.status||"Todas as situações")+" / Pesquisa: "+(filters.search||"—").slice(0,150),right-left) as string[];pdf.text(desc,left,28);y=31+desc.length*4;pdf.setFillColor("#2f3b4c");pdf.rect(left,y,right-left,8,"F");pdf.setTextColor("#ffffff");pdf.setFont("helvetica","bold");columns.forEach(c=>pdf.text(c.label,c.x+2,y+5));y+=8;}
 header();
 for(const [index,u] of users.entries()){
 pdf.setFont("helvetica","normal");pdf.setFontSize(9);const cells=[u.nome||"SEM NOME",u.email||"—",u.perfil,u.status].map((v,i)=>pdf.splitTextToSize(v,columns[i]!.w-4) as string[]);
 const height=Math.max(8,...cells.map(lines=>lines.length*4+4));if(y+height>190){pdf.addPage();header();}
 pdf.setFont("helvetica","normal");pdf.setFontSize(9);pdf.setTextColor("#243244");if(index%2===0){pdf.setFillColor("#f1f5f9");pdf.rect(left,y,right-left,height,"F");}cells.forEach((lines,i)=>pdf.text(lines,columns[i]!.x+2,y+4));pdf.setDrawColor("#cbd5e1");pdf.line(left,y+height,right,y+height);y+=height;
 }
 const total=pdf.getNumberOfPages();for(let i=1;i<=total;i++){pdf.setPage(i);pdf.setFontSize(8);pdf.setTextColor("#64748b");pdf.text("Uso administrativo — contém dados pessoais. Não compartilhar sem autorização.",left,201);pdf.text(i+"/"+total,right,201,{align:"right"});}
 pdf.save("relacao-usuarios-simulador.pdf");
}
