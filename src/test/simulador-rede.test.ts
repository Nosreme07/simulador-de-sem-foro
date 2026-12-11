import {describe,it,expect} from "vitest";
import {draggedOffset,keyPlan,normalizeOffset} from "@/components/simulador/network";
describe("rede e offset",()=>{it("converte pixels em segundos",()=>expect(draggedOffset(0,50,500,100)).toBe(10));it("retorna ao fim do ciclo ao arrastar para esquerda",()=>expect(draggedOffset(0,-50,500,100)).toBe(90));it("cruza a virada do ciclo",()=>expect(normalizeOffset(105,100)).toBe(5));it("normaliza identificação",()=>expect(keyPlan("PLANO 1")).toBe("01"));});
