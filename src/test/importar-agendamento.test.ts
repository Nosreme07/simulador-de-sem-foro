import {describe,it,expect} from "vitest";
import {prepareImport} from "@/components/programacao/importAgenda";
describe("importação de agendamento",()=>{
it("usa a identificação real do plano de destino",()=>{const r=prepareImport({seg:[{hora:"06:00",nomePlano:"PLANO 1"}]},[{planId:"01",tc:120}]);expect(r.agenda["seg"]).toEqual([{hora:"06:00",nomePlano:"PLANO 01"}]);expect(r.missing).toEqual([]);});
it("identifica planos ausentes",()=>expect(prepareImport({seg:[{hora:"06:00",nomePlano:"PLANO 02"}]},[{planId:"01"}]).missing).toEqual(["02"]));
it("bloqueia horários duplicados",()=>expect(prepareImport({seg:[{hora:"06:00",nomePlano:"PLANO 01"},{hora:"06:00",nomePlano:"PLANO 01"}]},[{planId:"01"}]).errors.length).toBeGreaterThan(0));
it("bloqueia agenda vazia",()=>expect(prepareImport({},[]).errors.length).toBeGreaterThan(0));
});
