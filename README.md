# Gold Estoque — integração Make em preparação

Aplicativo PWA para controle de estoque de celulares, com quatro telas no Figma.

Esta branch troca a persistência local por quatro chamadas de CRUD ao Make.com.
A configuração da conta, a criação dos cenários e os testes reais ainda estão
pendentes. As URLs em `make-config.js` estão vazias; esta branch não está pronta
para publicação e não substitui o app atual.

## Verificação local

```sh
npm test
```

Os testes do adaptador usam respostas simuladas para conferir requisições,
validação, confirmação de persistência e tratamento de falhas. Eles não são
comprovação de integração com o Make.

A configuração está descrita em [MAKE_INTEGRATION.md](MAKE_INTEGRATION.md).
Depois de cadastrar os webhooks reais, abrir a aplicação por um servidor HTTP:

```sh
python3 -m http.server 8080
```

As operações desta versão precisam de internet. O banco local anterior não é
apagado nem importado automaticamente.

Design: https://www.figma.com/design/kwhi4vMYSHSsCH0QbP7z7p?node-id=5-844

Autor: Douglas Alves — Programação para Dispositivos Móveis, CEUB, Turma B - 0926.
