import {describe,it,expect} from "vitest";
import {planKey,planColor,cycleLabel} from "@/components/programacao/AgendaSemanal";
describe("agendamento semanal",()=>{
it("mantém a mesma cor para o identificador com ou sem prefixo",()=>expect(planColor("PLANO 01")).toEqual(planColor("1")));
it("tem 15 cores distintas",()=>expect(new Set(Array.from({length:15},(_,i)=>planColor(String(i+1)).join(","))).size).toBe(15));
it("normaliza modos especiais",()=>expect(planKey("modo piscante")).toBe("PISCANTE"));
it("lê o ciclo real do plano",()=>expect(cycleLabel("PLANO 01",[{planId:"01",tc:100}])).toBe("TC: 100s"));
it("não inventa ciclo ausente",()=>expect(cycleLabel("PLANO 01",[])).toBe("TC NÃO INFORMADO"));
it("distingue modos especiais",()=>expect(cycleLabel("MODO APAGADO",[])).toBe("SEM CICLO"));
});
