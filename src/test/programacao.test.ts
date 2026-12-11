import { describe,it,expect } from "vitest";
import { fase,segmentos,tempos } from "@/components/programacao/model";
describe("diagrama de programação",()=>{
  it("representa a virada de ciclo",()=>{
    const g={start:90,verde:20,vmPiscante:5,yellow:3,allRed:2};
    expect(fase(g,100,99)).toBe("verde");
    expect(fase(g,100,0)).toBe("verde");
    expect(fase(g,100,10)).toBe("piscante");
    expect(fase(g,100,15)).toBe("amarelo");
    expect(fase(g,100,18)).toBe("vermelho");
    expect(segmentos(g,100).reduce((n,s)=>n+s.fim-s.inicio,0)).toBe(100);
  });
  it("preserva o formato legado com end",()=>expect(tempos({start:90,end:10},100).verde).toBe(20));
  it("identifica grupo apagado",()=>expect(fase({start:0,verde:0,vmPiscante:0,yellow:0,allRed:0},100,5)).toBe("apagado"));
});
