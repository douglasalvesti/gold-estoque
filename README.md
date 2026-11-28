# Gold Estoque

Aplicativo PWA desenvolvido para a sistematização de Programação para Dispositivos Móveis, por Douglas Alves, CEUB, 2026.

## Problema e público

Pequenos vendedores de celulares precisam consultar informações dos aparelhos sem depender de anotações espalhadas. O aplicativo reúne modelo, armazenamento, cor, condição, preço de venda e disponibilidade em um cadastro simples.

## Execução

O projeto usa HTML, CSS e JavaScript, sem dependências de build. Sirva esta pasta por HTTP em localhost ou por HTTPS. Por exemplo:

```sh
python3 -m http.server 8080
```

Abra `http://localhost:8080`. Abrir diretamente pelo explorador de arquivos (file://) não oferece o contexto necessário ao service worker.

## Funcionalidades

- Home com resumo calculado dos registros reais.
- Listagem com busca por modelo/cor e filtro por disponibilidade.
- Cadastro, edição e exclusão com confirmação.
- Validação de campos e de preço.
- Persistência transacional em IndexedDB.
- Manifesto e ícones próprios para instalação.
- Service worker para cache do aplicativo e funcionamento offline após o primeiro acesso.
- Navegação responsiva, rótulos associados aos campos e botões com pelo menos 44 px.

## Limites do armazenamento

Os registros são locais a cada navegador e origem. Não há sincronização em nuvem. Limpar os dados do navegador/site também elimina o banco local. O projeto não acessa dados reais da Gold Imports e não inclui dados iniciais fixos.

## Orientação acadêmica

A implementação segue a alternativa PWA (HTML/CSS/JavaScript) demonstrada pelo professor no vídeo de apoio. O enunciado escrito também menciona Figma e Make; o projeto não declara uso dessas ferramentas sem que as respectivas etapas tenham sido realizadas.

## Design do projeto

As quatro telas mobile foram construídas no Figma com componentes reutilizáveis, camadas editáveis e variáveis de cor.

https://www.figma.com/design/kwhi4vMYSHSsCH0QbP7z7p
