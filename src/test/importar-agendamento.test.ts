import {describe,it,expect} from "vitest";
import {prepareImport} from "@/components/programacao/importAgenda";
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
