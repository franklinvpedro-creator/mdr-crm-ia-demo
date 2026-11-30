from pathlib import Path
import json,sys,hashlib,os
root=Path(os.environ.get('CRM_ORIGEM', 'cssystem-master'))
out=Path(__file__).resolve().parents[1]/'docs'
def snapshot():
 entries={}
 for base,dirs,files in os.walk(root):
  for name in files:
   p=Path(base)/name
   stat=p.lstat()
   # Somente metadados. Não abre conteúdo, credenciais, fixtures ou dados pessoais.
   entries[str(p.relative_to(root))]={'size':stat.st_size,'mtime_ns':stat.st_mtime_ns,'mode':stat.st_mode}
 return entries
current=snapshot();baseline=out/'crm-antes.json'
if sys.argv[1]=='registrar':
 assert not baseline.exists()
 baseline.write_text(json.dumps(current,sort_keys=True,indent=2));print('Estado inicial registrado: '+str(len(current))+' arquivos; nenhum conteúdo aberto.')
else:
 before=json.loads(baseline.read_text());added=sorted(current.keys()-before.keys());removed=sorted(before.keys()-current.keys());changed=sorted(k for k in current.keys()&before.keys() if current[k]!=before[k]);report={'pasta':str(root),'git_disponivel':False,'arquivos_antes':len(before),'arquivos_depois':len(current),'adicionados':added,'removidos':removed,'alterados':changed,'integro':not(added or removed or changed)}
 (out/'crm-verificacao.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps(report,ensure_ascii=False));sys.exit(0 if report['integro'] else 1)
