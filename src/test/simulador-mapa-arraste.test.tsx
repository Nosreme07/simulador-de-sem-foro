import {afterEach, describe, expect, it, vi} from "vitest";
import {cleanup, render, waitFor, act} from "@testing-library/react";
import * as L from "leaflet";
import {MapaMovimentos} from "@/components/simulador/MapaMovimentos";

const signal = {key:"teste",id:"032",endereco:"Cruzamento",latitude:"-8.05428",longitude:"-34.8813",visual:{},legacy:{}};
const plan = {planId:"01",tc:100};
const groups = [{id:"G1",nome:"Via principal",start:0,verde:40,yellow:3}];

afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});

describe("atualização dos movimentos durante o arraste",()=>{
  it("atualiza as cores com o handler real do Leaflet sem chamar moving",async()=>{
    vi.stubGlobal("ResizeObserver",class {observe(){} disconnect(){}});
    const spy=vi.spyOn(L.Marker.prototype,"getElement");
    const view=render(<MapaMovimentos signal={signal} plan={plan} groups={groups} elapsed={0} offset={0}/>);
    await waitFor(()=>expect(view.container.querySelector(".movement-marker")?.innerHTML).toContain("#00a651"));
    view.rerender(<MapaMovimentos signal={signal} plan={plan} groups={groups} elapsed={50} offset={0}/>);
    await waitFor(()=>expect(view.container.querySelector(".movement-marker")?.innerHTML).toContain("#ef4444"));
    expect(spy).toHaveBeenCalled();
  });

  it("preserva o ícone durante o arraste e retoma a atualização ao soltar",async()=>{
    vi.stubGlobal("ResizeObserver",class {observe(){} disconnect(){}});
    const spy=vi.spyOn(L.Marker.prototype,"getElement");
    const view=render(<MapaMovimentos signal={signal} plan={plan} groups={groups} elapsed={0} offset={0}/>);
    await waitFor(()=>expect(view.container.querySelector(".movement-marker")?.innerHTML).toContain("#00a651"));
    const marker=spy.mock.contexts.find((m):m is L.Marker=>m instanceof L.Marker&&!!m.options.title?.startsWith("G1"));
    if(!marker)throw new Error("Marcador G1 não encontrado");
    act(()=>{marker.fire("dragstart");});
    view.rerender(<MapaMovimentos signal={signal} plan={plan} groups={groups} elapsed={50} offset={0}/>);
    expect(view.container.querySelector(".movement-marker")?.innerHTML).toContain("#00a651");
    act(()=>{marker.fire("dragend");});
    await waitFor(()=>expect(view.container.querySelector(".movement-marker")?.innerHTML).toContain("#ef4444"));
  });
});