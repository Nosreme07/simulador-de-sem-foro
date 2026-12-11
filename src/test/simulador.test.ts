import {describe,it,expect} from "vitest";
import {estadoGrupo,cicloLocal} from "@/components/simulador/engine";
describe("motor individual",()=>{
const p={planId:"01",tc:100,offset:10};
const g={start:90,verde:20,vmPiscante:5,yellow:3};
it("aplica offset com sinal igual ao Flutter",()=>{expect(estadoGrupo(g,p,0)).toBe("verde");expect(estadoGrupo(g,p,20)).toBe("vermelho-piscante");expect(estadoGrupo(g,p,25)).toBe("amarelo");expect(estadoGrupo(g,p,28)).toBe("vermelho");});
it("calcula posição local",()=>expect(cicloLocal(p,5)).toBe(95));
it("representa modos especiais",()=>{expect(estadoGrupo(g,{planId:"PISCANTE"},0)).toBe("amarelo-piscante");expect(estadoGrupo(g,{planId:"APAGADO"},0)).toBe("apagado");});
});
