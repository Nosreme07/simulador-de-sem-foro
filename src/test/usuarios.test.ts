import {describe,it,expect} from "vitest";
import {filterUsers} from "@/components/usuarios/userReport";
const users=[{uid:"1",nome:"JOÃO SILVA",email:"joao@example.com",perfil:"ADMIN",status:"ATIVO"},{uid:"2",nome:"MARIA",email:"maria@example.com",perfil:"OPERADOR",status:"INATIVO"}];
describe("filtros de usuários",()=>{it("pesquisa sem acentos",()=>expect(filterUsers(users,"joao","","").map(u=>u.uid)).toEqual(["1"]));it("combina perfil e situação",()=>expect(filterUsers(users,"","OPERADOR","INATIVO").map(u=>u.uid)).toEqual(["2"]));it("não retorna registro fora dos filtros",()=>expect(filterUsers(users,"","ADMIN","INATIVO")).toEqual([]));});
