/** Contrato da resposta local e atualização ao vivo. Autor: Pedro. */
import { describe, it, expect } from "vitest";
import { responder, redigir } from "../regras/mdros";
import { criarBase } from "../dados";
import { callsIniciais } from "../dados/calls";
import { EQUIPE, REGUA } from "../config";
import { cadenciasIniciais } from "../regras/cadencias";
import scripts from "../dados/scripts.json";
import type { Script } from "../regras/scripts";
import type { ContextoOS, UsuarioOS, ResultadoOS } from "../regras/mdros";
import { aplicarEvento } from "../regras/motor";
import { parado } from "../regras/metricas";
import { passaFiltro } from "../regras/inbox";
import { alertasSemResposta } from "../regras/resposta5min";
const caio=EQUIPE[2] as UsuarioOS, lia=EQUIPE[0] as UsuarioOS;
const contexto=():ContextoOS=>({leads:criarBase(),scripts:scripts as Script[],cadencias:cadenciasIniciais(),calls:callsIniciais(),regua:REGUA});
describe("MDR OS · contrato e estado ao vivo",()=>{
 it("resposta acompanha o primeiro contato sem cache",()=>{
  const ctx=contexto(), antes=responder("Tem lead esperando há mais de 5 minutos?",caio,ctx).resposta;
  const l=alertasSemResposta(ctx.leads)[0].lead;
  expect(antes.total).toBe(alertasSemResposta(ctx.leads).length);
  ctx.leads=ctx.leads.map(x=>x.id!==l.id?x:aplicarEvento(x,{id:"os-teste",lead_id:x.id,tipo:"mensagem",em:REGUA.agora,canal:"whatsapp",direcao:"saida",autor:EQUIPE.find(p=>p.id===x.sdr_id)!,texto:"E aí, beleza? O que você quer mudar?"}));
  const depois=responder("Tem lead esperando há mais de 5 minutos?",caio,ctx).resposta;
  expect(depois.total).toBe(antes.total!-1);
 });
 it("hoje em perguntas operacionais usa a posição atual, não a criação",()=>{
  const ctx=contexto();
  expect(responder("Quantos leads parados hoje?",caio,ctx).resposta.total).toBe(ctx.leads.filter(l=>parado(l)).length);
  expect(responder("Quem está esperando resposta hoje?",caio,ctx).resposta.total).toBe(ctx.leads.filter(l=>!l.nao_contatar&&passaFiltro(l,"responder")).length);
 });
 it("redação limita itens e botões, conserva total e explicita fonte",()=>{
  const r:ResultadoOS={status:"respondida",resumo:"8 itens",itens:Array.from({length:8},(_,i)=>({nome:`Pessoa ${i}`,detalhe:"Contato teste@example.com ou +55 (11) 99999-0000"})),total:8,regra:"teste",filtro:"todos",periodo:"hoje",acoes:[{rotulo:"teste@example.com",pergunta:"CPF 123.456.789-00"}],perguntas:["Ligue +55 (11) 99999-0000"],ferramenta:"teste",intencao:"lead"};
  const out=redigir(r,REGUA.agora);
  expect(out.itens).toHaveLength(5); expect(out.mais).toBe(3);expect(out.total).toBe(8);
  expect(out.fonte).toBe("Dados do CRM em 12/11, 18:30 (relógio da demonstração).");
  expect(JSON.stringify(out)).not.toContain("teste@example.com");expect(JSON.stringify(out)).not.toContain("99999");
 });
 it("pergunta desconhecida é honesta",()=>{
  const r=responder("Qual é a previsão de chuva em Marte?",lia,contexto()).resposta;
  expect(r.status).toBe("lacuna");expect(r.resumo).toBe("Ainda não sei responder isso com os dados do CRM.");
  expect(r.perguntas).toHaveLength(3);
 });
 it("trocar o perfil não dá acesso à visão individual da outra SDR",()=>{
  const r=responder("Como a Nina está indo?",lia,contexto()).resposta;
  expect(r.status).toBe("restrita");expect(r.resumo).toContain("Essa visão fica com o gestor");
  expect(r.itens).toEqual([]);
 });
});
