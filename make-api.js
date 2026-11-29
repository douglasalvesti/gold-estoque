// CRUD remoto: nenhuma operação de persistência usa um banco local como alternativa.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CAPACITIES = new Set(['64','128','256','512','1024','2048']);
export function validateFields(fields) {
  const modelo=String(fields.modelo??'').trim(), cor=String(fields.cor??'').trim();
  const armazenamento=String(fields.armazenamento??'');
  if (!modelo || modelo.length>60 || !cor || cor.length>30) throw new Error('Preencha o modelo e a cor corretamente.');
  if (!CAPACITIES.has(armazenamento) || !['Lacrado','Seminovo'].includes(fields.condicao) || !['disponivel','vendido'].includes(fields.status)) throw new Error('Revise os dados do aparelho.');
  if (!Number.isSafeInteger(fields.precoCentavos) || fields.precoCentavos<=0 || fields.precoCentavos>1_000_000_000) throw new Error('Informe um preço válido maior que zero.');
  return {modelo,armazenamento,cor,condicao:fields.condicao,precoCentavos:fields.precoCentavos,status:fields.status};
}
function validateRecord(record) {
  if (!record || !UUID.test(record.id)) throw new Error('O estoque retornou um registro inválido.');
  const fields=validateFields(record);
  for (const key of ['criadoEm','atualizadoEm']) if (typeof record[key]!=='string' || !Number.isFinite(Date.parse(record[key]))) throw new Error('O estoque retornou uma data inválida.');
  return {...fields,id:record.id,criadoEm:record.criadoEm,atualizadoEm:record.atualizadoEm};
}
function endpoint(value) {
  try {
    const url=new URL(value);
    if (url.protocol!=='https:' || !/^hook(?:\.[a-z0-9-]+)?\.make\.com$/i.test(url.hostname) || !/^\/[a-z0-9]{16,80}\/?$/i.test(url.pathname) || url.username || url.password || url.search || url.hash) throw new Error();
    return url.href;
  } catch { throw new Error('A conexão com o estoque ainda não foi configurada.'); }
}
export function createMakeInventory({endpoints,workspaceId,fetchImpl=globalThis.fetch,storage=globalThis.localStorage,uuid=()=>crypto.randomUUID(),now=()=>new Date().toISOString(),timeoutMs=30000}={}) {
  const urls=Object.fromEntries(['create','read','update','delete'].map(op=>[op,endpoint(endpoints?.[op])]));
  let scope=workspaceId||storage?.getItem('gold-estoque-make-workspace');
  if (!scope || !UUID.test(scope)) {
    scope=uuid();
    if (!UUID.test(scope)) throw new Error('Não foi possível identificar o estoque.');
    storage?.setItem('gold-estoque-make-workspace',scope);
  }
  const pendingCreates=new Map();
  async function request(operation,{id='',record}={}) {
    const body=new URLSearchParams({operation,workspaceId:scope});
    if (id) {
      if (!UUID.test(id)) throw new Error('Identificação de aparelho inválida.');
      body.set('id',id);
    }
    if (record) body.set('record',JSON.stringify(record));
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try {
      const response=await fetchImpl(urls[operation],{method:'POST',body,credentials:'omit',cache:'no-store',signal:controller.signal});
      const raw=await response.text();let payload;
      try { payload=JSON.parse(raw); }
      catch { throw new Error('O serviço não confirmou a operação. Confira a conexão do estoque.'); }
      if (!response.ok || payload?.ok!==true) throw new Error(typeof payload?.error==='string'?payload.error.slice(0,250):'O serviço não concluiu a operação. Tente novamente.');
      return payload;
    } catch(error) {
      if (error?.name==='AbortError') throw new Error('O estoque demorou para responder. Recarregue a lista antes de repetir a operação.');
      if (error instanceof TypeError) throw new Error('Não foi possível conectar ao estoque. Verifique a internet e tente novamente.');
      throw error;
    } finally { clearTimeout(timer); }
  }
  async function list() {
    const payload=await request('read');
    if (!Array.isArray(payload.records)) throw new Error('A consulta não retornou uma lista válida de aparelhos.');
    const records=payload.records.map(validateRecord);
    if (new Set(records.map(item=>item.id)).size!==records.length) throw new Error('A consulta retornou cadastros duplicados.');
    return records.sort((a,b)=>b.criadoEm.localeCompare(a.criadoEm));
  }
  async function get(id) {
    if (!UUID.test(id)) throw new Error('Identificação de aparelho inválida.');
    return (await list()).find(item=>item.id===id);
  }
  return Object.freeze({list,get,
    async create(input) {
      const fields=validateFields(input),signature=JSON.stringify(fields);
      let record=pendingCreates.get(signature);
      if (!record) {
        const date=now();record=validateRecord({...fields,id:uuid(),criadoEm:date,atualizadoEm:date});pendingCreates.set(signature,record);
      }
      await request('create',{id:record.id,record});pendingCreates.delete(signature);return record;
    },
    async update(id,input) {
      const fields=validateFields(input),existing=await get(id);
      if (!existing) throw new Error('Este aparelho não foi encontrado no estoque.');
      const record=validateRecord({...existing,...fields,atualizadoEm:now()});
      await request('update',{id,record});return record;
    },
    async delete(id) {
      if (!UUID.test(id)) throw new Error('Identificação de aparelho inválida.');
      await request('delete',{id});return id;
    }
  });
}
