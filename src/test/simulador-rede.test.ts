import {describe,it,expect} from "vitest";
import {draggedOffset,keyPlan,normalizeOffset,resolveNetworkPlan} from "@/components/simulador/network";
describe("rede e offset",()=>{it("converte pixels em segundos",()=>expect(draggedOffset(0,50,500,100)).toBe(10));it("retorna ao fim do ciclo ao arrastar para esquerda",()=>expect(draggedOffset(0,-50,500,100)).toBe(90));it("cruza a virada do ciclo",()=>expect(normalizeOffset(105,100)).toBe(5));it("normaliza identificação",()=>expect(keyPlan("PLANO 1")).toBe("01"));});

import {movementColor} from "@/components/simulador/mapVisual";
describe("modo piscante alternativo na rede",()=>{
 const flash={planId:"PISCANTE",type:"special",tc:0};
 it("prioriza o plano regular solicitado",()=>expect(resolveNetworkPlan([{planId:"04",tc:60},flash],"04")?.planId).toBe("04"));
 it("carrega piscante quando falta o plano solicitado",()=>{const p=resolveNetworkPlan([{planId:"03",tc:75},flash],"04")!;expect(p.planId).toBe("PISCANTE");expect(p.tc).toBe(0);expect(movementColor({id:"G1"},p,0,0)).toBe("#ffc000");expect(movementColor({id:"G1"},p,1,0)).toBe("#64748b");expect(movementColor({id:"G1"},p,2,0)).toBe("#ffc000");});
 it("não inventa modo quando ausente, nem substitui apagado explícito",()=>{expect(resolveNetworkPlan([{planId:"03",tc:75}],"04")).toBeUndefined();expect(resolveNetworkPlan([flash],"APAGADO")).toBeUndefined();});
 it("não esconde plano inválido com fallback",()=>expect(resolveNetworkPlan([{planId:"04",tc:0},flash],"04")).toBeUndefined());
});
