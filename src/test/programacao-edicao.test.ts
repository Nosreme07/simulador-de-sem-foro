import {describe,it,expect} from "vitest";
import {validateProgramming,canonical} from "@/components/programacao/validation";
describe("validação de edição",()=>{
it("rejeita tempos superiores ao ciclo",()=>expect(validateProgramming([{planId:"01",tc:10,groups:[{id:"G1",verde:9,yellow:3}]}],{}).length).toBeGreaterThan(0));
it("rejeita agendamento sem plano",()=>expect(validateProgramming([],{seg:[{hora:"06:00",nomePlano:"PLANO 01"}]}).length).toBeGreaterThan(0));
it("compara documentos independentemente da ordem das chaves",()=>expect(canonical({a:1,b:2})).toBe(canonical({b:2,a:1})));
});
