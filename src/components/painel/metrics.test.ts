import {describe,it,expect} from "vitest";
import {summarize} from "./metrics";
describe("indicadores do painel",()=>{
 it("não conta planos especiais como programação regular nem posições padrão",()=>{const m=summarize([{key:"S1",data:{id:"001",grupos:[{id:"G1",nome:"AV"}]}}],[{key:"S1",data:{planos:[{planId:"PISCANTE",type:"special"}]}}],[]);expect(m.plans).toBe(1);expect(m.programmed).toBe(0);expect(m.identified).toBe(1);expect(m.positioned).toBe(0);});
 it("conta posições oficiais e exclui programações órfãs",()=>{const m=summarize([{key:"S1",data:{grupos:[{id:"G1",nome:"AV"}],posicoesVisuais:{G1:{x:0,y:0}}}}],[{key:"S2",data:{planos:[{planId:"01"}]}}],[]);expect(m.positioned).toBe(1);expect(m.plans).toBe(0);});
});
