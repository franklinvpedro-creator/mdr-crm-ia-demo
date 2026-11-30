/** Memória, resposta aprovada e isolamento de perfis. Autor: Pedro. */
import { describe, it, expect } from "vitest";
import { EQUIPE,REGUA } from "../config";
import { criarBase } from "../dados";
import { callsIniciais } from "../dados/calls";
import { memoriaInicial } from "../dados/mdros";
import { cadenciasIniciais } from "../regras/cadencias";
import scripts from "../dados/scripts.json";
import type { Script } from "../regras/scripts";
import { responder, type ContextoOS } from "../regras/mdros";
import { aprovarEstrategia, descartarEstrategia, criarRegistro, registrarPergunta, resumirAprendizados, dicasParaUsuario } from "../regras/mdros/aprendizado";
const [lia,nina,caio]=EQUIPE;
const ctx=():ContextoOS=>({leads:criarBase(),scripts:scripts as Script[],cadencias:cadenciasIniciais(),calls:callsIniciais(),regua:REGUA,memoria:memoriaInicial()});
describe("MDR OS · memória integrada",()=>{
 it("60 perguntas fictícias são classificadas ao carregar; janela reproduz padrões pedidos",()=>{
  const c=ctx(),a=resumirAprendizados(c.memoria!,caio,REGUA.agora)!;
  expect(c.memoria!.historico).toHaveLength(60);
  expect(a.maisPerguntado.reduce((n,t)=>n+t.total,0)).toBe(39);
  const decisor=a.maisPerguntado.find(t=>t.tema==='objecao:1')!;
  expect(decisor.total).toBe(7);expect(decisor.porUsuario.find(p=>p.id===lia.id)?.total).toBe(4);expect(decisor.porUsuario.find(p=>p.id===nina.id)?.total).toBe(3);
  expect(a.sugeridas.some(e=>e.tipo==='treino'&&e.tema===decisor.tema)).toBe(true);
  expect(a.sugeridas.some(e=>e.tipo==='resposta_padrao')).toBe(true);
  // Reunião de 13/11: a única melhoria pendente (horários livres) foi feita na agenda do CRM.
  expect(a.sugeridas.some(e=>e.tipo==='melhoria_crm')).toBe(false);
  expect(a.sugeridas.some(e=>e.tipo==='revisar_resposta')).toBe(true);
  expect(a.sugeridas.some(e=>e.tipo==='coaching'&&e.usuario_id===lia.id)).toBe(true);
  expect(a.sugeridas.some(e=>e.tema==='funil')).toBe(false);
 });
 it("aprovar treino muda a dica no topo, sem mudar lead/script",()=>{
  const c=ctx(),antes=JSON.stringify({leads:c.leads,scripts:c.scripts});
  const e=resumirAprendizados(c.memoria!,caio,REGUA.agora)!.sugeridas.find(e=>e.tipo==='treino'&&e.tema==='objecao:1')!;
  expect(responder('Como respondo preciso falar com meu marido?',lia,c).resposta.dica).toBeUndefined();
  c.memoria=aprovarEstrategia(c.memoria!,e,caio,REGUA.agora);
  expect(responder('Como respondo preciso falar com meu marido?',lia,c).resposta.dica).toBeTruthy();
  expect(JSON.stringify({leads:c.leads,scripts:c.scripts})).toBe(antes);
  expect(c.memoria.decisoes[0].estrategia.revisao_em.slice(0,10)).toBe('2026-11-19');
 });
 it("resposta padrão só responde depois da aprovação, marcada como texto do gestor",()=>{
  const c=ctx(),q='Como funciona o acompanhamento depois que fecha?';
  expect(responder(q,lia,c).resposta.status).toBe('lacuna');
  const e=resumirAprendizados(c.memoria!,caio,REGUA.agora)!.sugeridas.find(e=>e.tipo==='resposta_padrao')!;
  c.memoria=aprovarEstrategia(c.memoria!,e,caio,REGUA.agora,'Confira o acompanhamento previsto no contrato antes de responder.');
  const r=responder(q,lia,c).resposta;
  expect(r.status).toBe('respondida');expect(r.resumo).toContain('Resposta do gestor, 12/11');expect(r.resumo).toContain('previsto no contrato');
 });
 it("coaching e comparação nunca saem no DTO da SDR, mesmo depois de aprovados",()=>{
  const c=ctx();const e=resumirAprendizados(c.memoria!,caio,REGUA.agora)!.sugeridas.find(e=>e.tipo==='coaching')!;
  c.memoria=aprovarEstrategia(c.memoria!,e,caio,REGUA.agora);
  expect(resumirAprendizados(c.memoria,lia,REGUA.agora)).toBeNull();
  expect(dicasParaUsuario(c.memoria,lia).some(d=>d.id===e.id)).toBe(false);
  expect(responder('O que as SDRs mais perguntaram?',lia,c).resposta.status).toBe('restrita');
 });
 it("pergunta mascarada guarda só metadados; desconhecida vira lacuna",()=>{
  const c=ctx(),texto='Meu e-mail é teste@example.com, CPF 123.456.789-00 e telefone +55 (11) 99999-0000';
  const r=responder(texto,lia,c);const registro=criarRegistro('nova',texto,lia,REGUA.agora,r.entendimento,r.resposta);
  expect(registro.respondida).toBe(false);expect(registro.texto).not.toContain('example.com');expect(registro.texto).not.toContain('123.456');expect(registro.texto).not.toContain('99999');
  expect(registro).not.toHaveProperty('resposta');expect(registro).not.toHaveProperty('leads');
  const depois=registrarPergunta(c.memoria!,registro);expect(depois.historico).toHaveLength(61);expect(c.memoria!.historico).toHaveLength(60);
 });
 it("descarte exige motivo; restaurar snapshot desfaz; reset reconstroi início",()=>{
  const m=memoriaInicial(),e=resumirAprendizados(m,caio,REGUA.agora)!.sugeridas[0];
  expect(()=>descartarEstrategia(m,e,caio,REGUA.agora,'')).toThrow();
  const n=descartarEstrategia(m,e,caio,REGUA.agora,'Já existe orientação no time.');
  expect(resumirAprendizados(n,caio,REGUA.agora)!.sugeridas.some(x=>x.id===e.id)).toBe(false);
  expect(resumirAprendizados(m,caio,REGUA.agora)!.sugeridas.some(x=>x.id===e.id)).toBe(true);
  expect(memoriaInicial()).toEqual(m);
 });
});
