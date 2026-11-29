import test from 'node:test';
import assert from 'node:assert/strict';
import { createMakeInventory } from '../make-api.js';
const workspaceId='4c3b5b5b-a4c5-4d8b-94a1-24fe7e7d03ed';
const recordId='a994c930-14fc-4ffa-8de2-c9a70883c217';
const endpoints=Object.fromEntries(['create','read','update','delete'].map((op,i)=>[op,'https://hook.us1.make.com/'+String(i+1).repeat(32)]));
const fields={modelo:'iPhone 16',armazenamento:'128',cor:'Preto',condicao:'Lacrado',precoCentavos:450000,status:'disponivel'};
const record={...fields,id:recordId,criadoEm:'2026-11-29T15:00:00.000Z',atualizadoEm:'2026-11-29T15:00:00.000Z'};
const response=(payload,ok=true)=>({ok,text:async()=>JSON.stringify(payload)});
function client(fetchImpl,extra={}) { return createMakeInventory({endpoints,workspaceId,fetchImpl,uuid:()=>recordId,now:()=>record.criadoEm,...extra}); }

test('envia as quatro operações e só retorna sucesso após confirmação remota',async()=>{
  const records=new Map(),calls=[];
  const api=client(async(url,options)=>{
    const form=options.body;const op=form.get('operation');calls.push(op);
    assert.equal(url,endpoints[op]);assert.equal(options.method,'POST');
    assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
    assert.equal(form.get('workspaceId'),workspaceId);
    if(op==='read')return response({ok:true,records:[...records.values()]});
    if(op==='delete')records.delete(form.get('id'));
    else records.set(form.get('id'),JSON.parse(form.get('record')));
    return response({ok:true});
  });
  assert.deepEqual(await api.list(),[]);
  const saved=await api.create(fields);assert.equal(saved.id,recordId);
  assert.equal((await api.list())[0].precoCentavos,450000);
  await api.update(recordId,{...fields,precoCentavos:439900,status:'vendido'});
  assert.equal(records.size,1);assert.equal((await api.get(recordId)).status,'vendido');
  await api.delete(recordId);assert.deepEqual(await api.list(),[]);
  assert.ok(['create','read','update','delete'].every(op=>calls.includes(op)));
});
test('a resposta padrão Accepted do webhook não é tratada como persistência confirmada',async()=>{
  await assert.rejects(client(async()=>({ok:true,text:async()=>'Accepted'})).create(fields),/não confirmou/);
});
test('rejeita erro JSON e resposta HTTP sem sucesso',async()=>{
  await assert.rejects(client(async()=>response({ok:false,error:'Falha no banco'})).create(fields),/Falha no banco/);
  await assert.rejects(client(async()=>response({ok:true},false)).create(fields),/não concluiu/);
});
test('falha de rede não gera sucesso nem um novo identificador na repetição do mesmo cadastro',async()=>{
  const ids=[];let attempts=0;
  const api=client(async(url,options)=>{
    ids.push(options.body.get('id'));if(attempts++===0)throw new TypeError('Failed to fetch');return response({ok:true});
  });
  await assert.rejects(api.create(fields),/Verifique a internet/);
  await api.create(fields);assert.deepEqual(ids,[recordId,recordId]);
});
test('timeout interrompe a espera e orienta consultar antes de repetir',async()=>{
  const api=client((url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Object.assign(new Error(),{name:'AbortError'})))),{timeoutMs:5});
  await assert.rejects(api.list(),/Recarregue a lista/);
});
test('não envia preço inválido, exclusão sem ID nem atualização de aparelho inexistente',async()=>{
  let calls=0;const api=client(async()=>{calls++;return response({ok:true,records:[]});});
  await assert.rejects(api.create({...fields,precoCentavos:0}),/preço válido/);
  await assert.rejects(api.delete(''),/Identificação/);assert.equal(calls,0);
  await assert.rejects(api.update(recordId,fields),/não foi encontrado/);assert.equal(calls,1);
});
test('recusa listas incompletas, registros inválidos ou IDs duplicados',async()=>{
  await assert.rejects(client(async()=>response({ok:true})).list(),/lista válida/);
  await assert.rejects(client(async()=>response({ok:true,records:[{id:'invalido'}]})).list(),/registro inválido/);
  await assert.rejects(client(async()=>response({ok:true,records:[record,record]})).list(),/duplicados/);
});
test('não permite publicar conexão vazia ou enviar dados para um domínio diferente do Make',()=>{
  assert.throws(()=>createMakeInventory({endpoints:{}}),/não foi configurada/);
  assert.throws(()=>createMakeInventory({endpoints:{...endpoints,create:'https://example.com/hook'}}),/não foi configurada/);
});
