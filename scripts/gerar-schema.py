import json
from pathlib import Path
R=Path(__file__).resolve().parents[1]
def obj(p):return {'type':'object','properties':p,'required':list(p),'additionalProperties':False}
def enum(v):return {'type':'string','enum':v}
def arr(v):return {'type':'array','items':v}
s={'type':'string'};b={'type':'boolean'};nullable={'type':['string','null']}
fat=obj({'status':enum(['colhido','parcial','nao_colhido']),'resumo':s,'validado_na_conversa':b,'trecho':s})
pair=obj({'texto':s,'trecho':s})
schema=obj({'lead_id':s,'analisado_em':s,'fatos':obj({'bant':obj({k:fat for k in ['orcamento','decisor','necessidade','prazo']}),'decisores':arr(obj({'papel':enum(['proprio','conjuge','pai','mae','socio','outro']),'vai_estar_na_call':enum(['sim','nao','nao_colhido']),'trecho':s})),'dor':pair,'desejo':pair,'objecoes':arr(obj({'tipo':enum(['preco','momento','conjuge_socio','tempo','ja_tentou_agencia','confianca','outro']),'texto':s,'tratada':b,'trecho':s})),'especialidade':s,'cidade':s,'quem_indicou':obj({'nome':s,'trecho':s}),'proximo_passo':obj({'acao':s,'data':s,'trecho':s})}),'sugestao':obj({'etapa':enum(['','qualificacao','perdido','desqualificado','agora_nao']),'motivo':s,'confianca':{'type':'number','minimum':0,'maximum':1},'motivo_perda':{'enum':[None,'preço','não é o momento','cônjuge ou sócio','tempo','já tentou agência','não confia','sumiu','outro']},'data_retorno':nullable,'trecho':s}),'qualidade':arr(obj({'item':enum(['velocidade','abertura','bant_validado','requalificacao','decisores_na_call','informacao_correta','follow_up','proximo_passo','objecao','indicacao','respeito_ao_pare']),'resultado':enum(['fez','parcial','nao_fez','nao_se_aplica']),'observacao':s,'trecho':s}))})
schema['$schema']='http://json-schema.org/draft-07/schema#';schema['title']='Análise de conversa MDR';schema['properties']['qualidade'].update(minItems=11,maxItems=11)
(R/'ia/schema.json').write_text(json.dumps(schema,ensure_ascii=False,indent=2))
