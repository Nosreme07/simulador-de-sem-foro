import {afterEach, describe, expect, it, vi} from "vitest";
import {cleanup, fireEvent, render, waitFor} from "@testing-library/react";
import {MapaRede} from "@/components/simulador/MapaRede";

afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("tela cheia do mapa da rede",()=>{
  it("abre o mapa, alterna tela cheia e sai com Escape",async()=>{
    vi.stubGlobal("ResizeObserver",class {observe(){} disconnect(){}});
    const view=render(<MapaRede items={[]} time={0} onEdit={()=>{}}/>);
    await waitFor(()=>expect(view.container.querySelector(".leaflet-container")).not.toBeNull());
    const root=view.container.firstElementChild;
    expect(root).not.toHaveAttribute("data-map-expanded");
    fireEvent.click(view.getByRole("button",{name:/^Tela cheia$/}));
    expect(root).toHaveAttribute("data-map-expanded","true");
    fireEvent.click(view.getByRole("button",{name:/^Sair da tela cheia$/}));
    expect(root).not.toHaveAttribute("data-map-expanded");
    fireEvent.click(view.getByRole("button",{name:/^Tela cheia$/}));
    fireEvent.keyDown(window,{key:"Escape"});
    expect(root).not.toHaveAttribute("data-map-expanded");
    expect(view.getByRole("button",{name:/^Tela cheia$/})).toBeVisible();
    expect(()=>view.unmount()).not.toThrow();
  });
});