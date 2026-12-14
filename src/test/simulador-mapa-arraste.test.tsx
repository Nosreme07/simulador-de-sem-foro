import {afterEach, describe, expect, it, vi} from "vitest";
import {cleanup, render, waitFor, act, fireEvent} from "@testing-library/react";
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

  it.each([".movement-marker",".movement-label"])("arrasta %s e remove o mapa sem erro de baseVal",async selector=>{
    vi.stubGlobal("ResizeObserver",class {observe(){} disconnect(){}});
    const view=render(<MapaMovimentos signal={signal} plan={plan} groups={groups} elapsed={0} offset={0}/>);
    await waitFor(()=>expect(view.container.querySelector(".movement-marker")).not.toBeNull());
    fireEvent.click(view.getByRole("button",{name:/^Editar posições$/}));
    const element=view.container.querySelector<HTMLElement>(selector);
    if(!element)throw new Error("Marcador não encontrado");
    const before=L.DomUtil.getPosition(element).clone();
    const down=new MouseEvent("mousedown",{bubbles:true,clientX:100,clientY:100,button:0,buttons:1});
    Object.defineProperty(down,"which",{value:1});
    fireEvent(element,down);
    // The event must originate on an element and bubble to document, as a real gesture does.
    fireEvent.mouseMove(element,{clientX:120,clientY:115,button:0,buttons:1});
    fireEvent.mouseMove(element,{clientX:140,clientY:130,button:0,buttons:1});
    expect(L.DomUtil.getPosition(element).x).toBe(before.x+40);
    expect(L.DomUtil.getPosition(element).y).toBe(before.y+30);
    fireEvent.mouseUp(element,{clientX:140,clientY:130,button:0,buttons:0});
    await waitFor(()=>expect(view.container.querySelector(".movement-marker")).not.toBeNull());
    expect(()=>view.unmount()).not.toThrow();
  });
});