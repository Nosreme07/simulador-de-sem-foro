import {describe,it,expect} from "vitest";
import {ordenarPlanos,faixasEstagios} from "@/components/programacao/model";
describe("apresentação dos planos",()=>{
it("ordena planos numéricos e deixa os especiais no final",()=>expect(ordenarPlanos(["apagado","03","piscante","01","02"].map(planId=>({planId}))).map(p=>p.planId)).toEqual(["01","02","03","piscante","apagado"]));
it("indica estágios simultâneos no mesmo início",()=>expect(faixasEstagios([{start:0,verde:45,stage:1},{start:50,verde:45,stage:2},{start:50,verde:20,stage:3}],100)).toEqual([{start:0,end:50,stages:[1]},{start:50,end:100,stages:[2,3]}]));
});
