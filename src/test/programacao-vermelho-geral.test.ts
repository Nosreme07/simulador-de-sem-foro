import {describe,it,expect} from "vitest";
import {segmentosDiagrama,fase} from "@/components/programacao/model";
describe("vermelho geral no diagrama",()=>{
  it("separa o vermelho geral do vermelho normal sem mudar a fase física",()=>{
    const g={start:0,verde:60,vmPiscante:0,yellow:3,allRed:2};
    expect(segmentosDiagrama(g,100)).toEqual([{inicio:0,fim:60,fase:"verde"},{inicio:60,fim:63,fase:"amarelo"},{inicio:63,fim:65,fase:"geral"},{inicio:65,fim:100,fase:"vermelho"}]);
    expect(fase(g,100,64)).toBe("vermelho");
  });
  it("representa vermelho geral atravessando a virada de ciclo",()=>{
    const g={start:90,verde:8,yellow:1,allRed:3};
    const s=segmentosDiagrama(g,100);
    expect(s.filter(x=>x.fase==="geral")).toEqual([{inicio:0,fim:2,fase:"geral"},{inicio:99,fim:100,fase:"geral"}]);
    expect(s.reduce((n,x)=>n+x.fim-x.inicio,0)).toBe(100);
  });
  it("não cria vermelho geral quando a duração é zero",()=>expect(segmentosDiagrama({start:0,verde:40,yellow:3,allRed:0},100).some(x=>x.fase==="geral")).toBe(false));
});
