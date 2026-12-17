const {test}=require("node:test");const assert=require("node:assert/strict");const {restorePayload}=require("./historyPolicy");
const grupos=[{id:"G1",nome:"AV"}];const d={grupos,planos:[{planId:"01",tc:90,groups:[{id:"G1",verde:30}]}],agendamento:{seg:[{hora:"06:00",nomePlano:"PLANO 01"}]}};
test("restaura conteúdo sem alterar grupos atuais",()=>assert.deepEqual(restorePayload(d,grupos).planos,d.planos));
test("bloqueia grupos incompatíveis",()=>assert.throws(()=>restorePayload(d,[{id:"G1",nome:"OUTRO"}])));
test("bloqueia tempos inválidos",()=>assert.throws(()=>restorePayload({...d,planos:[{...d.planos[0],tc:2}]},grupos)));
test("bloqueia agendamento órfão",()=>assert.throws(()=>restorePayload({...d,agendamento:{seg:[{hora:"06:00",nomePlano:"PLANO 99"}]}},grupos)));
