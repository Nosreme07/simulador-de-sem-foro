import {describe,it,expect} from "vitest";
import {renameRegularPlan} from "../components/programacao/validation";
describe("renomear plano",()=>{
 it("preserva tempos e atualiza referências do agendamento",()=>{const p={planId:"01",tc:90,offset:10,groups:[{id:"G1",verde:30}]};const next=renameRegularPlan([p],{seg:[{hora:"06:00",nomePlano:"PLANO 01"}],ter:[{hora:"07:00",nomePlano:"Plano 1"}]},"01","02");expect(next.plans[0]).toEqual({...p,planId:"02"});expect(next.agenda.seg[0]?.nomePlano).toBe("PLANO 02");expect(next.agenda.ter[0]?.nomePlano).toBe("PLANO 02");expect(p.planId).toBe("01");});
 it("rejeita duplicados e modos especiais",()=>{expect(()=>renameRegularPlan([{planId:"01"},{planId:"2"}],{},"01","02")).toThrow();expect(()=>renameRegularPlan([{planId:"PISCANTE",type:"special"}],{},"PISCANTE","03")).toThrow();expect(()=>renameRegularPlan([{planId:"01"}],{},"01","APAGADO")).toThrow();});
});
