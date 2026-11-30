// Autor: Pedro. Exercício repetido de gestão e atendimento, totalmente offline.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const pacote = await build({stdin:{resolveDir:process.cwd(),contents:`
import {criarBase} from './src/dados';
import {aplicarTrocas} from './src/regras/trocas';
import {aplicarMarcacoes} from './src/regras/calls';
import {aplicarSinaisDemo} from './src/regras/sinal';
import {aplicarIndicacoesDemo} from './src/regras/indicacao';
import {comEventosNoMeio,eventosLigacaoDemo} from './src/regras/ligacoes';
import {eventosProvaDemo} from './src/regras/provas';
export {filtrar,filtrosIniciais} from './src/regras/metricas';
export const base=aplicarTrocas(aplicarIndicacoesDemo(aplicarSinaisDemo(aplicarMarcacoes(comEventosNoMeio(criarBase(),[...eventosLigacaoDemo(),...eventosProvaDemo()]))))).leads;
`},bundle:true,platform:'node',format:'esm',write:false});
const {base,filtrar,filtrosIniciais}=await import('data:text/javascript;base64,'+Buffer.from(pacote.outputFiles[0].text).toString('base64'));
const checks=[],errors=[],requests=[],prints=[];
const check=(name,pass)=>{checks.push({name,pass:!!pass});if(!pass)throw Error(name)};
const browser=await chromium.launch({headless:true});
await mkdir('docs/prints/gestao',{recursive:true});
let page;
try {
 for(const [file,visual] of [['DEMO-OPCAO-2-ESMERALDA.html','esmeralda'],['DEMO-ABRIR-AQUI.html','vidro']]){
  const ctx=await browser.newContext({offline:true,viewport:{width:1280,height:800},locale:'pt-BR',timezoneId:'America/Fortaleza'});
  page=await ctx.newPage();page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>m.type()==='error'&&errors.push(m.text()));
  page.on('request',r=>/^https?:|wss?:/.test(r.url())&&requests.push(r.url()));
  await page.goto('file://'+resolve(file));
  await page.emulateMedia({reducedMotion:'reduce'});
  const nav=n=>page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:new RegExp('^'+n)}).click();
  const tab=n=>page.getByRole('tab',{name:n,exact:true}).click();
  const summary=()=>page.locator('.dashboard-summary > div').first().locator('strong').innerText();
  const clear=async()=>{const b=page.locator('.filter-workspace').getByRole('button',{name:'Limpar',exact:true});if(await b.isEnabled())await b.click()};
  const shot=async n=>{const path=`docs/prints/gestao/${visual}-${n}.png`;await page.screenshot({path});prints.push(path)};
  await nav('Painel de growth');check(visual+' total inicial',Number(await summary())===base.length);
  // Cruza os mesmos filtros em todas as áreas e compara com a regra real do app.
  const cases=[{sdr:'sdr-1'},{sdr:'sdr-2',origem:'Tráfego'},{periodo:'hoje'},{periodo:'7dias',etapa:'novo'},{busca:'  luan pedraluz  '},{busca:'pessoa que não existe'}];
  for(const f of cases){
   await clear();
   for(const [key,label] of [['sdr','Filtrar SDR'],['origem','Filtrar origem'],['periodo','Filtrar período'],['etapa','Filtrar etapa']])if(f[key])await page.getByRole('combobox',{name:label,exact:true}).selectOption(f[key]);
   if(f.busca)await page.getByRole('textbox',{name:'Buscar lead',exact:true}).fill(f.busca);
   const expected=filtrar(base,{...filtrosIniciais,...f});
   for(const t of ['Visão geral','Equipe e perdas','Operação','Aquisição']){
    await tab(t);check(visual+' recorte '+JSON.stringify(f)+' '+t,Number(await summary())===expected.length);
    if(!expected.length)check('vazio tem recuperação '+t,await page.getByRole('heading',{name:'Nenhum lead neste recorte'}).isVisible());
    if(t==='Operação'&&expected.length&&f.sdr)check('operação não mistura SDR',!(await page.getByTestId('calls-por-sdr').innerText()).includes(f.sdr==='sdr-1'?'Nina':'Lia'));
   }
  }
  await clear();await tab('Visão geral');
  // Teclado e recorte entre o painel e o funil.
  await page.getByRole('tab',{name:'Visão geral',exact:true}).focus();await page.keyboard.press('ArrowRight');
  check('setas selecionam área',await page.getByRole('tab',{name:'Equipe e perdas',exact:true}).getAttribute('aria-selected')==='true');
  await page.getByRole('combobox',{name:'Filtrar SDR',exact:true}).selectOption('sdr-1');
  const n=Number(await summary());await nav('Funil de leads');check('funil herda SDR',await page.getByRole('combobox',{name:'Filtrar SDR',exact:true}).inputValue()==='sdr-1');
  check('funil e painel mesmo recorte',Number(await page.locator('.summary-line > div').first().locator('strong').innerText())===n);
  await nav('Painel de growth');check('aba do painel preservada',await page.getByRole('tab',{name:'Equipe e perdas',exact:true}).getAttribute('aria-selected')==='true');
  await clear();await tab('Visão geral');
  // O gestor abre um caso perdido e volta ao mesmo ponto da investigação.
  await tab('Equipe e perdas');
  const perdas = page.getByRole('heading',{name:'Perdas e ponto de quebra',exact:true}).locator('xpath=ancestor::section[1]');
  await perdas.getByRole('button').first().click();
  check('perda abre conversa verificável',await page.getByTestId('tela-conversas').isVisible());
  await nav('Painel de growth');await page.waitForTimeout(80);
  check('volta ao contexto de investigação',await page.getByRole('tab',{name:'Equipe e perdas',exact:true}).getAttribute('aria-selected')==='true' && await page.locator('.main').evaluate(e=>e.scrollTop)>0);
  // Busca e rascunho não se perdem numa consulta ao painel.
  await nav('Conversas');await page.getByRole('textbox',{name:'Buscar conversa'}).fill('L-0012');
  await page.getByTestId('conversa-L-0012').click();
  await page.getByRole('textbox',{name:'Mensagem',exact:true}).fill('Rascunho fictício para continuar depois.');
  await nav('Painel de growth');await nav('Conversas');
  check('busca de atendimento preservada',await page.getByRole('textbox',{name:'Buscar conversa'}).inputValue()==='L-0012');
  check('rascunho preservado',await page.getByRole('textbox',{name:'Mensagem',exact:true}).inputValue()==='Rascunho fictício para continuar depois.');
  await page.getByRole('textbox',{name:'Buscar conversa'}).fill('pessoa inexistente');
  check('lista vazia explica conversa fora do filtro',await page.locator('.conversation-scope').isVisible());
  await page.getByRole('button',{name:'Limpar filtros da conversa'}).click();
  check('recupera lista vazia',await page.getByTestId('conversa-L-0012').isVisible());
  // Fila antes dos blocos auxiliares; filtros preservados e limpeza acessível.
  await nav('Prospecção');await page.getByRole('textbox',{name:'Buscar na fila'}).fill('pessoa inexistente');
  await nav('Painel de growth');await nav('Prospecção');
  check('busca da fila preservada',await page.getByRole('textbox',{name:'Buscar na fila'}).inputValue()==='pessoa inexistente');
  await page.getByRole('button',{name:'Limpar filtros da fila',exact:true}).first().click();
  check('limpeza da fila funciona',await page.getByRole('textbox',{name:'Buscar na fila'}).inputValue()==='');
  check('fila antecede agenda',await page.evaluate(()=>{const a=document.querySelector('.pp-panel'),b=document.querySelector('[data-testid="agenda-calls"]');return !b||!!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)}));
  // Repetição longa de navegação: mantém estado sem depender de recarregar.
  for(let i=0;i<12;i++){
   await nav('Painel de growth');await tab(['Visão geral','Equipe e perdas','Operação','Aquisição'][i%4]);
   await nav('Funil de leads');await nav('Conversas');await nav('Prospecção');
   check(visual+' ciclo '+(i+1),await page.getByTestId('tela-prospeccao').isVisible());
  }
  for(const width of [1280,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});
   if(await page.getAttribute('html','data-theme')!==theme)await page.getByRole('button',{name:theme==='light'?'Ativar modo claro':'Ativar modo escuro',exact:true}).click();
   for(const screen of ['Painel de growth','Funil de leads','Conversas','Prospecção']){
    await nav(screen);
    if(screen==='Painel de growth')await tab('Visão geral');
    check(`${visual} ${screen} ${width} ${theme} sem overflow global`,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    check('selo de demonstração',await page.getByText(/dados fictícios/i).first().isVisible());
    if(width===1280)await shot(`${screen.replace(/[^\p{L}]+/gu,'-')}-${theme}`);
   }
  }
  // Sem movimento reduzido, o gráfico de equipe também precisa nascer ao trocar de aba.
  await page.emulateMedia({reducedMotion:'no-preference'});await nav('Painel de growth');await tab('Equipe e perdas');
  await page.locator('.chart').scrollIntoViewIfNeeded();
  await page.waitForSelector('.chart .recharts-wrapper');check('gráfico de equipe disponível após aba',await page.locator('.chart .recharts-wrapper').isVisible());
  // Reiniciar limpa também o contexto de UI e os rascunhos.
  await page.getByRole('button',{name:'Reiniciar demo',exact:true}).click();
  await nav('Conversas');check('reiniciar limpa busca',await page.getByRole('textbox',{name:'Buscar conversa'}).inputValue()==='');
  check('reiniciar limpa rascunho',await page.getByRole('textbox',{name:'Mensagem',exact:true}).inputValue()==='');
  console.log(visual+': matriz de filtros, 12 ciclos, 2 larguras e 2 temas concluídos.');
  await ctx.close();
 }
}catch(e){errors.push(String(e));if(page)await page.screenshot({path:'docs/prints/gestao/falha.png'}).catch(()=>{})}
finally{await browser.close()}
const report={autor:'Pedro',checks,errors,requests,prints};
await writeFile('docs/testes-gestao.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({checks:checks.length,failures:checks.filter(x=>!x.pass),errors,requests,prints:prints.length},null,2));
if(errors.length||requests.length||checks.some(x=>!x.pass))process.exitCode=1;
