import {describe,it,expect} from "vitest";
import {editScheduledEvent} from "@/components/programacao/validation";
const plans=[{planId:"01"},{planId:"02"},{planId:"PISCANTE",type:"special"}];
const agenda={seg:[{hora:"06:00",nomePlano:"PLANO 01"},{hora:"09:00",nomePlano:"PLANO 02"}],ter:[{hora:"06:00",nomePlano:"PLANO 01"}]};
describe("edição individual do agendamento",()=>{
 it("altera somente o evento selecionado e ordena os horários",()=>{const next=editScheduledEvent(agenda,plans,"seg",0,"10:00","PISCANTE");expect(next.seg).toEqual([{hora:"09:00",nomePlano:"PLANO 02"},{hora:"10:00",nomePlano:"MODO PISCANTE"}]);expect(next.ter).toEqual(agenda.ter);expect(agenda.seg[0]?.hora).toBe("06:00");});
 it("permite trocar o plano sem alterar o horário",()=>expect(editScheduledEvent(agenda,plans,"seg",0,"06:00","02").seg[0]?.nomePlano).toBe("PLANO 02"));
 it("rejeita duplicatas, horário inválido, plano ausente e índice inexistente",()=>{for(const [i,h,p] of [[0,"09:00","01"],[0,"24:00","01"],[0,"06:00","99"],[5,"06:00","01"]] as const)expect(()=>editScheduledEvent(agenda,plans,"seg",i,h,p)).toThrow();});
});
