import {describe,it,expect} from "vitest";
import {prepareImport,prepareImportWithModes,specialImportOptions} from "@/components/programacao/importAgenda";
describe("importação de agendamento",()=>{
it("usa a identificação real do plano de destino",()=>{const r=prepareImport({seg:[{hora:"06:00",nomePlano:"PLANO 1"}]},[{planId:"01",tc:120}]);expect(r.agenda["seg"]).toEqual([{hora:"06:00",nomePlano:"PLANO 01"}]);expect(r.missing).toEqual([]);});
it("identifica planos ausentes",()=>expect(prepareImport({seg:[{hora:"06:00",nomePlano:"PLANO 02"}]},[{planId:"01"}]).missing).toEqual(["02"]));
it("bloqueia horários duplicados",()=>expect(prepareImport({seg:[{hora:"06:00",nomePlano:"PLANO 01"},{hora:"06:00",nomePlano:"PLANO 01"}]},[{planId:"01"}]).errors.length).toBeGreaterThan(0));
it("bloqueia agenda vazia",()=>expect(prepareImport({},[]).errors.length).toBeGreaterThan(0));
});

describe("correspondência de planos na importação",()=>{
 const raw={seg:[{hora:"10:00",nomePlano:"PLANO 04"},{hora:"12:00",nomePlano:"PLANO 01"}],sab:[{hora:"10:00",nomePlano:"PLANO 4"}]};
 const plans=[{planId:"01",tc:90},{planId:"PISCANTE",type:"special"}];
 it("converte plano ausente em piscante em todos os dias, sem alterar horários",()=>{const r=prepareImport(raw,plans,{"04":"PISCANTE"});expect(r.missing).toEqual([]);expect(r.errors).toEqual([]);expect(r.agenda.seg).toEqual([{hora:"10:00",nomePlano:"MODO PISCANTE"},{hora:"12:00",nomePlano:"PLANO 01"}]);expect(r.agenda.sab).toEqual([{hora:"10:00",nomePlano:"MODO PISCANTE"}]);expect(raw.seg[0]?.nomePlano).toBe("PLANO 04");});
 it("permite converter mesmo quando existe identificação igual",()=>expect(prepareImport(raw,[...plans,{planId:"04",tc:100}],{"04":"PISCANTE"}).agenda.seg[0]?.nomePlano).toBe("MODO PISCANTE"));
 it("bloqueia escolha inexistente ou vazia",()=>{expect(prepareImport(raw,plans,{"04":"99"}).missing).toEqual(["04"]);expect(prepareImport(raw,plans,{"04":""}).missing).toEqual(["04"]);});
 it("permite converter modo especial em plano regular existente",()=>expect(prepareImport({seg:[{hora:"06:00",nomePlano:"MODO PISCANTE"}]},plans,{PISCANTE:"01"}).agenda.seg[0]?.nomePlano).toBe("PLANO 01"));
});

describe("modos especiais na importação",()=>{
 const plans=[{planId:"01",tc:105},{planId:"02",tc:90},{planId:"03",tc:75}];
 const raw={seg:[{hora:"00:00",nomePlano:"PLANO 04"},{hora:"05:00",nomePlano:"PLANO 03"}],dom:[{hora:"22:00",nomePlano:"PLANO 04"}]};
 it("oferece ambos os modos mesmo sem cadastro prévio",()=>expect(specialImportOptions(plans).map(p=>p.planId)).toEqual(["01","02","03","PISCANTE","APAGADO"]));
 it("adiciona somente o modo utilizado, preservando horários e planos locais",()=>{const r=prepareImportWithModes(raw,plans,{"04":"PISCANTE"});expect(r.missing).toEqual([]);expect(r.addedModes).toEqual([{planId:"PISCANTE",type:"special",tc:0,offset:0,groups:[]}]);expect(r.agenda.dom[0]?.nomePlano).toBe("MODO PISCANTE");expect(r.agenda.seg[1]?.nomePlano).toBe("PLANO 03");expect(plans.length).toBe(3);});
 it("não duplica modo existente",()=>expect(prepareImportWithModes(raw,[...plans,{planId:"APAGADO",type:"special"}],{"04":"APAGADO"}).addedModes).toEqual([]));
 it("não cria plano regular ausente",()=>expect(prepareImportWithModes(raw,plans,{"04":"05"}).missing).toEqual(["04"]));
});
