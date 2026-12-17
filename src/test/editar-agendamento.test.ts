import {describe,it,expect} from "vitest";
import {editScheduledEvent,editScheduledPeriod,matchingScheduledEvents} from "@/components/programacao/validation";
const plans=[{planId:"01"},{planId:"02"},{planId:"PISCANTE",type:"special"}];
const agenda={seg:[{hora:"06:00",nomePlano:"PLANO 01"},{hora:"09:00",nomePlano:"PLANO 02"}],ter:[{hora:"06:00",nomePlano:"PLANO 01"}]};
describe("edição individual do agendamento",()=>{
 it("altera somente o evento selecionado e ordena os horários",()=>{const next=editScheduledEvent(agenda,plans,"seg",0,"10:00","PISCANTE");expect(next.seg).toEqual([{hora:"09:00",nomePlano:"PLANO 02"},{hora:"10:00",nomePlano:"MODO PISCANTE"}]);expect(next.ter).toEqual(agenda.ter);expect(agenda.seg[0]?.hora).toBe("06:00");});
 it("permite trocar o plano sem alterar o horário",()=>expect(editScheduledEvent(agenda,plans,"seg",0,"06:00","02").seg[0]?.nomePlano).toBe("PLANO 02"));
 it("rejeita duplicatas, horário inválido, plano ausente e índice inexistente",()=>{for(const [i,h,p] of [[0,"09:00","01"],[0,"24:00","01"],[0,"06:00","99"],[5,"06:00","01"]] as const)expect(()=>editScheduledEvent(agenda,plans,"seg",i,h,p)).toThrow();});
});

describe("edição de período",()=>{
 const week={seg:[{hora:"10:00",nomePlano:"PLANO 01"},{hora:"15:00",nomePlano:"PLANO 01"}],ter:[{hora:"10:00",nomePlano:"Plano 1"}],qua:[{hora:"10:00",nomePlano:"PLANO 02"}],qui:[{hora:"10:00",nomePlano:"PLANO 01"}],sex:[{hora:"10:00",nomePlano:"PLANO 01"}],sab:[{hora:"10:00",nomePlano:"PLANO 01"}],dom:[]};
 it("localiza somente o mesmo horário e plano, inclusive formatos legados",()=>expect(matchingScheduledEvents(week,"seg",0).map(m=>m.day)).toEqual(["seg","ter","qui","sex","sab"]));
 it("altera o período preservando outros horários e planos",()=>{const next=editScheduledPeriod(week,plans,"seg",0,"11:00","02");expect(next.ter[0]).toEqual({hora:"11:00",nomePlano:"PLANO 02"});expect(next.sab[0]?.hora).toBe("11:00");expect(next.qua).toEqual(week.qua);expect(next.seg[1]).toEqual(week.seg[1]);expect(week.seg[0]?.hora).toBe("10:00");});
 it("permite selecionar dias",()=>{const next=editScheduledPeriod(week,plans,"seg",0,"11:00","01",["seg","sab"]);expect(next.seg[0]?.hora).toBe("11:00");expect(next.sab[0]?.hora).toBe("11:00");expect(next.ter).toEqual(week.ter);});
 it("bloqueia o conjunto inteiro se houver conflito",()=>{const conflict={...week,sab:[...week.sab,{hora:"11:00",nomePlano:"PLANO 02"}]};expect(()=>editScheduledPeriod(conflict,plans,"seg",0,"11:00","01")).toThrow("SÁBADO");expect(conflict.seg[0]?.hora).toBe("10:00");});
});
