# Integração com Make — configuração pendente

Esta branch prepara o aplicativo para usar o Make. Os webhooks ainda não existem
na conta do aluno. Os testes automatizados usam respostas simuladas e não provam
execução no Make. A branch não deve substituir a publicação em `main` antes dos
testes reais descritos abaixo.

## Contrato do aplicativo

O app envia POST com `application/x-www-form-urlencoded`. Os campos são:

| Campo | Uso |
| --- | --- |
| `operation` | `create`, `read`, `update` ou `delete` |
| `workspaceId` | UUID que identifica o estoque deste navegador |
| `id` | UUID do aparelho, presente nas escritas |
| `record` | JSON completo do aparelho, presente em Create e Update |

O identificador do estoque é guardado no localStorage. Nenhum registro do banco
local anterior é enviado automaticamente. Esta é uma identificação para o
protótipo acadêmico, e não autenticação de usuários para um sistema comercial.

## Banco no Make

Criar o Data store `GoldEstoque-Aparelhos`, com três campos de texto:
`workspaceId`, `id` e `record`. A chave de cada registro é a concatenação
`workspaceId:id`. Os campos e a chave devem usar os valores do webhook atual.

Todos os cenários devem validar o formato UUID de `workspaceId`; as escritas
também validam `id`. Create e Update precisam validar o JSON do aparelho, os
campos obrigatórios, as opções permitidas e o preço inteiro em centavos maior
que zero. A estrutura de exemplo está em `make/record.sample.json`.

## Quatro cenários do CRUD

| Nome | Fluxo |
| --- | --- |
| `CRUD-Create-Aparelho` | Custom webhook → Parse JSON (`record`) → validação → Add/Replace a Record → Webhook response |
| `CRUD-Read-Aparelho` | Custom webhook → validação → Search Records (`workspaceId` igual ao recebido) → Text aggregator → Webhook response |
| `CRUD-Update-Aparelho` | Custom webhook → Parse JSON (`record`) → validação → Update a Record → Webhook response |
| `CRUD-Delete-Aparelho` | Custom webhook → validação → Delete a Record → Webhook response |

Em Create, a repetição do mesmo ID deve ser idempotente. Em Update, desabilitar
`Insert missing record`. Em Read, ativar a continuação quando não houver resultados
e agregar os valores de `record` usando vírgula como separador. A lista vazia
precisa responder com `[]`. Nunca pesquisar sem o filtro de `workspaceId`.

As respostas de escrita devem ser JSON `{"ok":true}` apenas depois da operação
no banco. A resposta Read é `{"ok":true,"records":[...]}`, contendo os objetos
JSON completos. A resposta padrão `Accepted` não confirma a persistência e é
recusada pelo aplicativo.

Colocar Webhook response no fim de cada rota. Usar status 200 e os cabeçalhos:

```
Content-Type: application/json; charset=utf-8
Access-Control-Allow-Origin: https://douglasalvesti.github.io
Cache-Control: no-store
```

Definir tratamento de erro para retornar `{"ok":false,"error":"mensagem"}` com
status adequado. Uma rota de erro de validação precisa responder; não pode
encerrar silenciosamente com a resposta padrão do webhook.

## Ligação e verificação real

1. Confirmar que o plano da conta permite manter os quatro cenários ativos.
2. Criar e ativar os cenários na conta do aluno; testar os módulos de banco.
3. Preencher as quatro URLs em `make-config.js`. Não inserir tokens da conta.
4. Cadastrar um aparelho pelo app e verificar o registro no Data store.
5. Recarregar o app, editar preço/disponibilidade e confirmar a mesma chave.
6. Testar Cancelar e confirmar a exclusão de um registro fictício de teste.
7. Conferir a lista vazia, erros de rede e acesso pelo iPhone e Android.
8. Só então publicar a alteração em `main`, refazer os prints e atualizar o PDF.

As operações remotas precisam de internet. O cache do PWA conserva a interface;
não substitui o Make quando uma chamada falha.

## Referências de configuração

- https://apps.make.com/gateway
- https://help.make.com/l6du-data-stores
- https://help.make.com/blueprints
