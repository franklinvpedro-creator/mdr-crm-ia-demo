from pathlib import Path
from datetime import datetime,timedelta
import json,copy
ROOT=Path(__file__).resolve().parents[1]
AGORA='2026-11-12T18:30:00-03:00'
ORIGENS=['Instagram orgânico','Direct (social seller)','Tráfego','MDR Talk','Indicação','Raio-X','E-mail','WhatsApp API','Embaixador','Evento','Mesa Redonda','Lead Perdido']
NOMES=['Amélia Valeverde','Breno Luzmar','Cecília Nuvem','Dante Monteclaro','Elisa Rioalto','Felipe Solnorte','Gilda Ventomar','Heitor Arvoredo','Isadora Campoluz','Jonas Floralto','Kiara Nascente','Luan Pedraluz']
TITULOS=['Do primeiro oi à venda','Requalificar antes de descartar','BANT fora do critério, sem exploração','Os decisores ficaram de fora','Cadência com valor até D14','Quando o follow-up não ajuda','Agora não, com data de volta','O pedido de parar vem primeiro','Uma indicação bem registrada','Preço: ouvir antes de responder','A ligação também vira dado','O sócio que não estava na call']
SDRS=[{'id':'sdr-1','nome':'Lia Venturi','papel':'sdr'},{'id':'sdr-2','nome':'Nina Valença','papel':'sdr'}]
SYS={'id':'sistema','nome':'Sistema','papel':'sistema'}
SPECIAL=['Clínica médica ou MFC','Pediatria','Ginecologia e obstetrícia','Dermatologia','Endocrinologia ou nutrologia','Outra especialidade']
CIDADES=['Aurora das Palmeiras','Santa Clara do Vale','Jardim do Sol','Vila das Águas','Serra Serena','Porto das Acácias']
QITEMS=['velocidade','abertura','bant_validado','requalificacao','decisores_na_call','informacao_correta','follow_up','proximo_passo','objecao','indicacao','respeito_ao_pare']
# Narrativas inteiramente autorais. Não derivam de conversa, seed ou export do CRM.
CONVERSAS={
1:[('s','texto','Oi, Amélia! Sou a Nina, do MDR. O que mais pesa na sua rotina hoje?'),('l','texto','Tô fazendo 5 plantões na semana. Quero uma agenda particular mais previsível.'),('s','texto','E o que você quer mudar primeiro?'),('l','audio','Quero ter duas noites livres com minha família e organizar o consultório. Sou clínica e atendo em Aurora das Palmeiras.'),('s','texto','Você marcou de 20 a 50 mil e começar agora. Isso continua? Tem recurso reservado pra investir?'),('l','texto','Continua sim. Tenho uma reserva para investir e quero começar agora, sem largar tudo de uma vez.'),('s','texto','Quem decide isso junto com você?'),('l','texto','Minha esposa decide comigo e já confirmou que vai estar na call.'),('s','texto','Os valores são apresentados na call. Podemos conversar amanhã às 14h, com vocês duas?'),('l','texto','Fechado, amanhã às 14h. Vou entrar com ela.'),('s','texto','Combinado! Vou deixar o convite e um lembrete pra vocês.')],
2:[('s','texto','Oi, Breno! Vi seu formulário. O que faria diferença na sua rotina?'),('l','texto','Acabei de investir e não sobra. Pensei em deixar pra daqui a três meses.'),('s','texto','Sem pressa inventada. O que acontece se sua rotina continuar igual nesse período?'),('l','audio','Se continuar, vou pegar mais dois plantões e quase não ver minha filha. Não tenho carteira de pacientes e preciso construir isso.'),('s','texto','Dá pra pensar em separar recursos ou avaliar parcelamento, sem comprometer o básico?'),('l','texto','Consigo separar uma reserva e avaliar parcelamento. Quero entender antes de assumir qualquer coisa.'),('s','texto','Quem participa da decisão? E quando faria sentido começar de verdade?'),('l','texto','Eu decido sozinho. Se o plano fizer sentido, quero começar nos próximos 30 dias.'),('s','texto','A call é pra avaliar isso, inclusive os valores. Sexta às 10h funciona?'),('l','texto','Funciona. Quero organizar a agenda e depender menos dos plantões.')],
3:[('s','texto','Oi, Cecília! Vi que você fatura até 20 mil. É isso mesmo?'),('l','audio','É. Só faço SUS e plantão. Se largar o plantão fico sem caixa, mas queria conhecer o caminho pro particular.'),('s','texto','Então acho que ainda não é seu momento. Depois você volta.'),('l','texto','Tá, eu queria entender as opções. Nunca fiz mentoria, tenho medo.')],
4:[('s','texto','Dante, o que você busca com o consultório?'),('l','texto','Quero sair da escala aos poucos. Ainda dependo dos meus pais pra pagar uma mentoria.'),('s','texto','Você marcou agora no formulário. Mantém?'),('l','audio','Sim, agora. Meus pais decidem e pagam comigo, mas não sei se conseguem entrar na call.'),('s','texto','Vamos deixar a call de quarta às 14h então. Os valores são apresentados nela.'),('l','texto','Pode deixar. Vou tentar falar com eles.')],
5:[('s','texto','Oi, Elisa! Sou a Lia do MDR. Qual parte da sua rotina você quer mudar?'),('s','audio','Deixo uma ideia pra você: separar as horas de plantão e de consultório ajuda a enxergar a transição sem tirar sua renda de uma vez.')],
6:[('s','texto','Felipe, tudo bem? O que te trouxe até o MDR?'),('l','audio','Quero montar a carteira particular, mas tô na correria da escala. Não sei por onde começar.'),('s','texto','Entendi. Te chamo depois.'),('s','texto','e aí?'),('s','texto','e aí, viu?')],
7:[('s','texto','Gilda, qual mudança você quer construir?'),('l','audio','Quero organizar meu consultório, mas agora não. Me chama em março, depois que terminar minha mudança de cidade.'),('s','texto','Claro. Pode ser dia 1º de março de 2027 às 10h?'),('l','texto','Pode sim, esse dia funciona. Obrigada por respeitar meu momento.')],
8:[('s','texto','Oi, Heitor! Sou a Lia do MDR, sobre o cadastro que você fez.'),('l','texto','Eu só estava olhando e não quero seguir.'),('l','audio','Por favor, não me mande mais mensagens. Quero que pare o contato.')],
9:[('s','texto','Isadora, como você conheceu o MDR?'),('l','texto','Vim pelo Dr. Téo Brisamar, ele falou da organização da agenda.'),('s','texto','E o que você quer organizar primeiro?'),('l','audio','Sou pediatra em Vila das Águas. Quero ter pacientes particulares recorrentes, hoje dependo do plantão. Meu marido decide comigo.'),('s','texto','Obrigada por contar. Podemos confirmar o melhor horário com vocês dois amanhã às 9h?'),('l','texto','Pode me chamar amanhã às 9h pra combinarmos.')],
10:[('s','texto','Jonas, o que te faria considerar uma mentoria?'),('l','audio','Esperava um valor menor. Acabei de investir em agência e tenho receio de gastar de novo sem saber aplicar.'),('s','texto','Entendo. O que faltou naquele acompanhamento?'),('l','texto','Faltou me ajudar na gestão e na conversa com o paciente, não só postar.'),('s','texto','Na call vocês avaliam se o acompanhamento faz sentido. Os valores são apresentados lá, sem compromisso.'),('l','texto','Tenho reserva para investir, quero começar agora e decido sozinho. Se fizer sentido, vamos conversar.'),('s','texto','Quinta às 10h?'),('l','texto','Sim, quinta às 10h está confirmado.')],
11:[('s','texto','Kiara, tentei ligar. Qual horário fica melhor pra conversarmos?'),('l','texto','Pode ligar daqui a cinco minutinhos.'),('s','resumo_ligacao','Resumo da ligação: Kiara disse que é dermatologista em Serra Serena. Quer organizar a agenda particular para reduzir os plantões. Tem uma reserva para investir, decide sozinha e quer começar nos próximos 30 dias. Combinamos confirmar a call amanhã às 9h.'),('l','audio','Isso, amanhã às 9h a gente confirma o horário. Quero começar nos próximos 30 dias e organizar a agenda.')],
12:[('s','texto','Luan, o que você precisa mudar na operação?'),('l','texto','Quero organizar minha clínica, mas as escolhas maiores passam pelo meu sócio.'),('s','texto','Vamos conversar na call e te mostrar o método. Valores são apresentados nela.'),('l','audio','Depois dessa call eu preciso falar com meu sócio. Ainda não consegui combinar com ele e não vou decidir sozinho.')]
}

def iso(dt): return dt.isoformat(timespec='seconds')
def getbase(i):
 dates={1:'2026-11-09T09:00:00-03:00',2:'2026-11-10T09:00:00-03:00',3:'2026-11-11T09:00:00-03:00',4:'2026-11-09T10:00:00-03:00',5:'2026-10-28T09:00:00-03:00',6:'2026-11-10T09:00:00-03:00',7:'2026-11-10T10:00:00-03:00',8:'2026-11-12T09:00:00-03:00',9:'2026-11-11T09:00:00-03:00',10:'2026-11-10T09:00:00-03:00',11:'2026-11-12T09:00:00-03:00',12:'2026-10-28T10:00:00-03:00'}
 return datetime.fromisoformat(dates[i])
def blank_facts():
 return {'bant':{k:{'status':'nao_colhido','resumo':'','validado_na_conversa':False,'trecho':''}for k in ['orcamento','decisor','necessidade','prazo']},'decisores':[],'dor':{'texto':'','trecho':''},'desejo':{'texto':'','trecho':''},'objecoes':[],'especialidade':'','cidade':'','quem_indicou':{'nome':'','trecho':''},'proximo_passo':{'acao':'','data':'','trecho':''}}
def analysis(seed,at,scenario,lines):
 f=blank_facts();texts=[x[2]for x in lines];b=f['bant']
 def fact(key,idx,status='colhido',validated=True):
  b[key]={'status':status,'resumo':texts[idx],'validado_na_conversa':validated,'trecho':texts[idx]}
 def quote(key,idx):f[key]={'texto':texts[idx],'trecho':texts[idx]}
 qual={k:('nao_se_aplica','Não há evidência suficiente de uma situação aplicável.','')for k in QITEMS}
 qual['velocidade']=('nao_se_aplica','Calculado pelo relógio dos eventos, fora da análise da IA.','')
 qual['informacao_correta']=('nao_se_aplica','Não há condição comercial suficiente para comparar com a régua.','')
 for txt in texts:
  if 'valores' in txt.lower() and ('call' in txt.lower() or 'apresentados' in txt.lower()):qual['informacao_correta']=('fez','Explicou que os valores são apresentados na call.',txt)
 qual['respeito_ao_pare']=('nao_se_aplica','Não houve pedido de interrupção.','')
 stage='';reason='';confidence=0.0;loss=None;back=None;evidence=''
 if scenario==1:
  fact('necessidade',1);fact('orcamento',5);fact('decisor',7);fact('prazo',5);quote('dor',1);quote('desejo',3)
  f['decisores']=[{'papel':'conjuge','vai_estar_na_call':'sim','trecho':texts[7]}];f['especialidade']='Clínica médica ou MFC';f['cidade']=seed['cidade'];f['proximo_passo']={'acao':'Call com a esposa','data':'2026-11-10T14:00:00-03:00','trecho':texts[9]}
  for k,idx,obs in [('abertura',0,'Abriu espaço para dor e desejo.'),('bant_validado',5,'Conferiu o formulário e a disponibilidade de investimento.'),('decisores_na_call',7,'A esposa confirmou presença.'),('proximo_passo',9,'Horário e participantes combinados.')]:qual[k]=('fez',obs,texts[idx])
 elif scenario==2:
  fact('orcamento',5);fact('decisor',7);fact('necessidade',3);fact('prazo',7);quote('dor',3);quote('desejo',9);f['decisores']=[{'papel':'proprio','vai_estar_na_call':'sim','trecho':texts[9]}]
  f['objecoes']=[{'tipo':'preco','texto':texts[1],'tratada':True,'trecho':texts[1]}];f['proximo_passo']={'acao':'Call para avaliar o plano','data':'2026-11-13T10:00:00-03:00','trecho':texts[8]}
  stage='qualificacao';reason='A conversa confirmou necessidade, decisão própria, recursos possíveis e prazo em 30 dias.';confidence=.86;evidence=texts[7]
  for k,idx,obs in [('abertura',0,'Investigou o momento.'),('requalificacao',4,'Explorou viabilidade sem pressionar nem inventar urgência.'),('bant_validado',7,'Atualizou o prazo usando a resposta do lead.'),('objecao',4,'Tratou a objeção com uma pergunta concreta.'),('proximo_passo',8,'Combinou o horário da call.')]:qual[k]=('fez',obs,texts[idx])
 elif scenario==3:
  fact('necessidade',1);fact('orcamento',1,'parcial',False);quote('dor',1);quote('desejo',1);f['objecoes']=[{'tipo':'confianca','texto':texts[3],'tratada':False,'trecho':texts[3]}]
  stage='desqualificado';reason='O BANT veio fora do critério. Revisar com a SDR: a aceitação exige tentativa de requalificação.';confidence=.78;evidence=texts[1]
  qual['requalificacao']=('nao_fez','Há espaço para explorar dor, prazo e viabilidade antes de descartar.',texts[2]);qual['abertura']=('parcial','Começou pelo faturamento sem explorar o desejo.',texts[0]);qual['bant_validado']=('parcial','Confirmou apenas uma faixa, sem validar os quatro itens.',texts[0]);qual['proximo_passo']=('nao_fez','Pode combinar um retorno com data e objetivo.',texts[2]);qual['objecao']=('nao_fez','Vale acolher o receio antes de encerrar.',texts[3])
 elif scenario==4:
  fact('necessidade',1);fact('decisor',3);fact('prazo',3);quote('dor',1);f['decisores']=[{'papel':k,'vai_estar_na_call':'nao_colhido','trecho':texts[3]}for k in ['pai','mae']]
  qual['decisores_na_call']=('nao_fez','Confirmar presença dos pais antes de fechar o horário.',texts[3]);qual['bant_validado']=('parcial','Prazo e decisores apareceram; orçamento e necessidade pedem aprofundamento.',texts[3]);qual['proximo_passo']=('parcial','Horário combinado sem garantir quem decide.',texts[4])
 elif scenario==5:
  qual['follow_up']=('fez','Cadência D1, D3, D7 e D14 com conteúdo e encerramento respeitoso.',texts[1]);qual['abertura']=('fez','Perguntou o que o lead quer mudar.',texts[0])
 elif scenario==6:
  fact('necessidade',1);quote('desejo',1);qual['abertura']=('fez','Deu espaço ao objetivo do lead.',texts[0]);qual['follow_up']=('nao_fez','Substituir a cobrança vazia por algo ligado à dor e uma pergunta útil.',texts[3]);qual['proximo_passo']=('nao_fez','Combinar data e objetivo para o retorno.',texts[2]);qual['bant_validado']=('nao_fez','A necessidade apareceu; os outros três itens ainda não.',texts[1])
 elif scenario==7:
  fact('prazo',1);fact('necessidade',1);quote('desejo',1);f['proximo_passo']={'acao':'Retomar após a mudança','data':'2027-03-01T10:00:00-03:00','trecho':texts[2]}
  stage='agora_nao';reason='A lead pediu março e confirmou uma data de retorno.';confidence=.96;back='2027-03-01T10:00:00-03:00';evidence=texts[1];qual['proximo_passo']=('fez','Transformou o pedido de tempo em um retorno combinado.',texts[2])
 elif scenario==8:
  qual['respeito_ao_pare']=('fez','Nenhum contato foi feito após o pedido; próximos disparos bloqueados.',texts[2])
 elif scenario==9:
  fact('necessidade',3);fact('decisor',3,'parcial');quote('dor',3);quote('desejo',3);f['especialidade']='Pediatria';f['cidade']='Vila das Águas';f['quem_indicou']={'nome':'Dr. Téo Brisamar','trecho':texts[1]};f['decisores']=[{'papel':'conjuge','vai_estar_na_call':'nao_colhido','trecho':texts[3]}];f['proximo_passo']={'acao':'Combinar horário com o casal','data':'2026-11-12T09:00:00-03:00','trecho':texts[5]}
  qual['indicacao']=('fez','Perguntou e registrou a indicação nominal.',texts[1]);qual['decisores_na_call']=('parcial','Identificou o marido, falta confirmar a presença.',texts[3]);qual['proximo_passo']=('fez','Há retorno com hora.',texts[5])
 elif scenario==10:
  fact('orcamento',5);fact('decisor',5);fact('prazo',5);fact('necessidade',3);quote('dor',3);f['decisores']=[{'papel':'proprio','vai_estar_na_call':'sim','trecho':texts[5]}];f['objecoes']=[{'tipo':'preco','texto':texts[1],'tratada':True,'trecho':texts[1]}];f['proximo_passo']={'acao':'Call de diagnóstico','data':'2026-11-12T10:00:00-03:00','trecho':texts[7]}
  qual['objecao']=('fez','Ouviu a experiência anterior antes de orientar a próxima conversa.',texts[2]);qual['informacao_correta']=('fez','Não apresentou preço; explicou o papel da call.',texts[4]);qual['bant_validado']=('fez','Há evidência para os quatro itens.',texts[5]);qual['proximo_passo']=('fez','Horário confirmado pelo lead.',texts[7])
 elif scenario==11:
  for k in b:fact(k,2)
  quote('dor',2);quote('desejo',2);f['especialidade']='Dermatologia';f['cidade']='Serra Serena';f['decisores']=[{'papel':'proprio','vai_estar_na_call':'nao_colhido','trecho':texts[2]}];f['proximo_passo']={'acao':'Confirmar horário da call','data':'2026-11-13T09:00:00-03:00','trecho':texts[3]}
  stage='qualificacao';reason='Resumo da ligação registra os quatro itens. Prazo confirmado também em áudio da lead.';confidence=.88;evidence=texts[2];qual['bant_validado']=('fez','Resumo falado preserva o que foi colhido na ligação; conferir transcrição indicada como duvidosa.',texts[2]);qual['proximo_passo']=('fez','Lead confirmou retorno por áudio.',texts[3]);qual['decisores_na_call']=('parcial','Decisão própria registrada, ainda sem call confirmada.',texts[2])
 elif scenario==12:
  fact('decisor',3);fact('necessidade',1,'parcial');f['decisores']=[{'papel':'socio','vai_estar_na_call':'nao','trecho':texts[3]}];f['objecoes']=[{'tipo':'conjuge_socio','texto':texts[3],'tratada':False,'trecho':texts[3]}];stage='perdido';reason='Após a call e a cadência sem resposta, a última barreira explícita foi a decisão com o sócio. Requer confirmação da SDR.';confidence=.84;loss='cônjuge ou sócio';evidence=texts[3]
  qual['decisores_na_call']=('nao_fez','O sócio deveria ter sido convidado antes da call.',texts[1]);qual['proximo_passo']=('nao_fez','Faltou combinar uma conversa com o sócio e uma data.',texts[3]);qual['objecao']=('parcial','A dependência ficou explícita, sem resposta conclusiva registrada.',texts[3])
 return {'lead_id':seed['id'],'analisado_em':at,'fatos':f,'sugestao':{'etapa':stage,'motivo':reason,'confianca':confidence,'motivo_perda':loss,'data_retorno':back,'trecho':evidence},'qualidade':[{'item':k,'resultado':v[0],'observacao':v[1],'trecho':v[2]}for k,v in qual.items()]}
leads=[];analises=[]
for i in range(1,61):
 id=f'L-{i:04d}';sdr=SDRS[1 if i in [1,2,4,7,9,10,11,12] or i>42 else 0]
 base=getbase(i) if i<=12 else datetime.fromisoformat('2026-11-12T08:00:00-03:00')-timedelta(days=(i*7)%29,hours=i%3)
 nome=NOMES[i-1] if i<=12 else ['Mirela','Nilo','Olívia','Pietro','Quésia','Ravi','Sílvia','Túlio'][i%8]+' '+['Brisalva','Campoverde','Luznobre','Ventolago','Florserra','Valenovo'][((i-13)//8)%6]
 seed={'id':id,'nome':nome,'especialidade':SPECIAL[(i-1)%6],'cidade':CIDADES[(i-1)%6],'origem':'Indicação' if i==9 else ORIGENS[(i-1)%12],'sdr_id':sdr['id'],'telefone':f'+55 00 90000-{i:04d}','email':f'lead{i:03d}@example.invalid','created_at':iso(base),'funil':'reativacao' if i%11==0 else 'principal','eventos':[]}
 if i<=12:seed.update(cenario=i,cenario_titulo=TITULOS[i-1])
 if i==9:seed.update(especialidade='Pediatria',cidade='Vila das Águas')
 if i==11:seed.update(especialidade='Dermatologia',cidade='Serra Serena')
 ev=seed['eventos'];leadactor={'id':id,'nome':nome,'papel':'lead'}
 def add(tipo,minutes,texto,actor=SYS,direction='interno',channel='sistema',payload=None,**extra):
  item={'id':f'{id}-E{len(ev)+1:03d}','lead_id':id,'tipo':tipo,'em':iso(base+timedelta(minutes=minutes)),'canal':channel,'direcao':direction,'autor':actor,'texto':texto}
  if payload is not None:item['payload']=payload
  item.update(extra);ev.append(item);return item
 add('entrada',0,'Cadastro fictício recebido. Origem preservada.',channel='formulario')
 form={'nome':nome,'whatsapp':seed['telefone'],'email':seed['email'],'medico':True,'tem_especialidade':'Sim','especialidade':seed['especialidade'],'semana':'Muito plantão e pouco consultório','faturamento':'De 20 a 50 mil','prazo':'Agora'}
 if i<=12:
  lines=CONVERSAS[i];start=3 if sdr['id']=='sdr-1' else 18
  if i==1:start=3
  if i==11:add('ligacao',3,'Ligação não atendida.',sdr,'saida','whatsapp',duracao=0,atendida=False)
  for j,(who,kind,text)in enumerate(lines):
   minute=start+j*4
   if i==11 and j==2:
    minute=34
    add('ligacao',minute-7,'Ligação atendida: conversa sobre a rotina.',sdr,'saida','whatsapp',duracao=420,atendida=True)
   if i==11 and j==3:minute=38
   if i==12 and j==3:minute=1800
   item=add('mensagem' if kind=='texto' else 'audio' if kind=='audio' else kind,minute,text,sdr if who=='s' else leadactor,'saida' if who=='s' and kind!='resumo_ligacao' else 'entrada' if who=='l' else 'interno','whatsapp',payload={'opt_out':True} if i==8 and j==2 else None,**({'duracao':31+j*3,'transcricao_duvidosa':i==11} if kind in ['audio','resumo_ligacao'] else {}))
  last=max((datetime.fromisoformat(e['em'])-base).total_seconds()/60 for e in ev)
  if i in [1,2,3,4,10,12]:
   if i in [2,3]:form.update(faturamento='Até 20 mil',prazo='Nos próximos 3 meses')
   add('bant',start+7,'Formulário BANT preenchido. Decisor não é perguntado neste formulário.',channel='formulario',payload={'formulario':form})
  if i==2:add('requalificacao',last+1,'SDR explorou impacto da espera e possibilidades de investimento.',sdr,payload={})
  if i in [5,12]:
   origin=5 if i==5 else 1800
   for d,txt in [(1,'Separei uma forma de mapear horas de plantão e custos fixos. Qual parte pesa mais pra você?'),(3,'Uma agenda particular começa pela clareza de quem você atende. Já conseguiu pensar no perfil dos pacientes?'),(7,'Vale conversar com quem decide junto antes de avançar. Quer combinar um horário com essa pessoa?'),(14,'Vou encerrar esta sequência por aqui. Se fizer sentido retomar, você pode me chamar.')]:
    add('mensagem',origin+d*1440,txt,sdr,'saida','whatsapp',payload={'followup_dia':d})
   last=origin+14*1440
   if i==5:add('cadencia',last+1,'D14 encerrado sem resposta.',payload={'dia':14,'sem_resposta':True})
  # Cenário 12 é limitado ao relógio fixo: cadência começa após a call em 29/10 16h.
  at=last+125
  if i==12:at=(datetime.fromisoformat('2026-11-12T18:00:00-03:00')-base).total_seconds()/60
  a=analysis(seed,iso(base+timedelta(minutes=at)),i,lines);analises.append(a)
  add('analise',at,'Leitura da conversa concluída com trechos de evidência.',payload={'analise':a})
  if i in [2,7,11]:add('aceitar_sugestao',at+1,'Sugestão aceita pela SDR.',sdr)
  starts={1:'2026-11-10T14:00:00-03:00',2:'2026-11-13T10:00:00-03:00',4:'2026-11-11T14:00:00-03:00',10:'2026-11-12T10:00:00-03:00',12:'2026-10-29T14:00:00-03:00'}
  if i in starts:
   ctime=at+2 if i!=12 else 65
   add('agenda',ctime,'Call agendada pela SDR.',sdr,channel='agenda',payload={'call_id':id+'-C1','inicio':starts[i],'closer':'Closer de demonstração','decisor_confirmado':i in [1,2,10]})
   if i in [1,4,12]:
    marked=(datetime.fromisoformat(starts[i])+timedelta(hours=1)-base).total_seconds()/60
    add('marcar_call',marked,'Comparecimento registrado pela SDR.',sdr,channel='agenda',payload={'call_id':id+'-C1','status':'no_show' if i==4 else 'realizada'})
    if i==1:add('pagamento',marked+20,'Sinal fictício registrado e ligado à call.',channel='pagamento',payload={'call_id':id+'-C1','pagamento_id':id+'-P1','valor':3000})
    if i==4:add('agenda',(datetime.fromisoformat('2026-11-12T09:00:00-03:00')-base).total_seconds()/60,'SDR reagendou com o lead; histórico do no-show mantido.',sdr,channel='agenda',payload={'call_id':id+'-C2','call_pai':id+'-C1','motivo':'Novo horário combinado após o no-show.','inicio':'2026-11-13T14:00:00-03:00','decisor_confirmado':False})
 else:
  k=i-13
  target='novo' if k<5 else 'contatado' if k<11 else 'respondido' if k<29 else 'qualificacao' if k<35 else 'agendado' if k<38 else 'call_feita' if k<40 else 'vendido' if k<46 else 'perdido' if k==46 else 'no-show'
  fast=sdr['id']=='sdr-1';delay=(8 if i%7==0 else 2+i%3) if fast else 8+i%17
  if target!='novo':add('mensagem',delay,'Oi! O que você quer mudar na sua rotina médica?',sdr,'saida','whatsapp')
  lines=[('s','texto','Oi! O que você quer mudar na sua rotina médica?')]
  if target not in ['novo','contatado']:
   text='Quero organizar a agenda particular. Hoje o plantão ocupa quase toda minha semana.'
   add('mensagem',delay+10,text,leadactor,'entrada','whatsapp');lines.append(('l','texto',text))
  if target not in ['novo','contatado','respondido']:
   add('bant',delay+20,'Formulário fictício recebido.',channel='formulario',payload={'formulario':form})
   if not fast:
    t='Tenho reserva para investir, decido sozinho e quero começar nos próximos 30 dias. Confirmo a call e minha presença. Amanhã no mesmo horário funciona para mim.'
    add('mensagem',delay+25,t,leadactor,'entrada','whatsapp');lines.append(('l','texto',t))
  # Uma análise curta por lead, limitada aos trechos realmente existentes.
  at=min(600,(datetime.fromisoformat(AGORA)-base).total_seconds()/60)
  a={'lead_id':id,'analisado_em':iso(base+timedelta(minutes=at)),'fatos':blank_facts(),'sugestao':{'etapa':'','motivo':'','confianca':0,'motivo_perda':None,'data_retorno':None,'trecho':''},'qualidade':[{'item':q,'resultado':'nao_se_aplica','observacao':'Ainda não há evidência aplicável.','trecho':''}for q in QITEMS]}
  if len(lines)>1:
   txt=lines[1][2];a['fatos']['bant']['necessidade']={'status':'colhido','resumo':txt,'validado_na_conversa':True,'trecho':txt};a['fatos']['dor']={'texto':txt,'trecho':txt}
   a['qualidade'][1].update(resultado='fez',observacao='Perguntou sobre a rotina.',trecho=lines[0][2]);a['qualidade'][2].update(resultado='parcial',observacao='Completar os outros itens do BANT.',trecho=txt)
   if len(lines)>2:
    t=lines[2][2]
    for q in ['orcamento','decisor','prazo']:a['fatos']['bant'][q]={'status':'colhido','resumo':t,'validado_na_conversa':True,'trecho':t}
    a['fatos']['decisores']=[{'papel':'proprio','vai_estar_na_call':'sim','trecho':t}];a['qualidade'][2].update(resultado='fez',observacao='Quatro itens confirmados em conversa.',trecho=t)
    a['fatos']['proximo_passo']={'acao':'Confirmar o horário da call','data':iso(base+timedelta(days=1)),'trecho':t}
   if target=='respondido' and i%5==0:
    a['sugestao'].update(etapa='qualificacao',motivo='Há necessidade, mas faltam dados para concluir a qualificação.',confianca=.62,trecho=txt)
  if len(lines)>1:add('analise',at,'Análise fictícia dos trechos disponíveis.',payload={'analise':a})
  analises.append(a)
  if target in ['agendado','call_feita','vendido','perdido','no-show']:
   created=delay+30;start=base+timedelta(minutes=150)
   add('agenda',created,'Call marcada no calendário fictício.',sdr,channel='agenda',payload={'call_id':id+'-C1','inicio':iso(start),'decisor_confirmado':not fast,'closer':'Closer de demonstração'})
   if target!='agendado':
    add('marcar_call',220,'SDR registrou o resultado da call.',sdr,channel='agenda',payload={'call_id':id+'-C1','status':'no_show' if target=='no-show' else 'realizada'})
    if target=='vendido':add('pagamento',240,'Pagamento ilustrativo vinculado à call.',channel='pagamento',payload={'call_id':id+'-C1','pagamento_id':id+'-P1','valor':24000+(i%3)*3000})
    if target=='perdido':add('mover_sdr',250,'Recusa explícita após a conversa.',sdr,payload={'etapa':'perdido','motivo':'Lead recusou seguir com a mentoria.','motivo_perda':'não é o momento'})
  if target=='contatado' and k%2==0 and (datetime.fromisoformat(AGORA)-base).days>=1:add('mensagem',delay+1440,'Uma ideia para planejar a transição: mapear custos fixos antes de reduzir a escala. Quer conversar sobre isso?',sdr,'saida','whatsapp',payload={'followup_dia':1})
 seed['eventos']=sorted(ev,key=lambda x:x['em'])
 # Não deixar eventos futuros nem dados que ainda não aconteceram no relógio da demo.
 seed['eventos']=[e for e in seed['eventos']if e['em']<=AGORA]
 leads.append(seed)
# Corrige o marco da cadência do cenário 12 para após a call, com D14 antes do corte.
l=leads[11]
for e in l['eventos']:
 if e.get('payload',{}).get('followup_dia'):
  d=e['payload']['followup_dia'];e['em']=iso(datetime.fromisoformat('2026-10-29T15:30:00-03:00')+timedelta(days=d))
l['eventos'].sort(key=lambda e:e['em'])
(ROOT/'src/dados/leads.json').write_text(json.dumps(leads,ensure_ascii=False,indent=2))
for a in analises[:12]:(ROOT/'ia/analises'/f"{a['lead_id']}.json").write_text(json.dumps(a,ensure_ascii=False,indent=2))
(ROOT/'src/dados/analises.json').write_text(json.dumps(analises,ensure_ascii=False,indent=2))
(ROOT/'src/dados/roteiros.json').write_text(json.dumps([{'lead_id':leads[i-1]['id'],'titulo':TITULOS[i-1],'cenario':i}for i in [1,2,4,11]],ensure_ascii=False,indent=2))
print(f'{len(leads)} leads fictícios, {sum(len(l["eventos"])for l in leads)} eventos, 12 conversas e 60 análises autorais.')
