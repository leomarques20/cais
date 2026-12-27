# Cais

Desktop no navegador, com visual inspirado no macOS e as funções do XeOS (levantadas no REA em `../REA_XeOS`).
Instalável como app (PWA) no iPhone.

- **No ar:** https://cais-desktop.fly.dev (app `cais-desktop` no Fly, região gru, 1 máquina que desliga sozinha quando ninguém usa)
- **Instalar no iPhone:** abra o endereço no Safari › Compartilhar › Adicionar à Tela de Início.

## Dois modos

1. **Desktop no próprio aparelho:** no iPhone, “Entrar no Cais neste aparelho”. Para a TV, espelhe pelo AirPlay.
2. **Celular controla outra tela:** abra o endereço no navegador da TV, monitor ou computador; ele mostra um código de
   8 dígitos. No celular, “Controlar outra tela” e digite o código. O celular vira trackpad e teclado, com barra de
   Ações Rápidas. Teclado Bluetooth no celular também funciona.

## O que tem

Janelas com semáforo (fechar, minimizar, tela cheia; ⌥ no verde = zoom; menu “Mover e redimensionar”), arrastar,
redimensionar pelas 8 bordas, encaixe nas bordas, barra de menus com menus por app, Dock com ampliação, minimizar para
o Dock, Launchpad (apps do Cais + catálogo de apps web), Busca (⌥Espaço), Mission Control com Mesas (⌃↑), alternador
(⌥Tab), Central de Controle, notificações, tela bloqueada, ícones na Mesa, arrastar arquivos para dentro.

Escritório: **Documentos** (páginas A4/Carta/Ofício, estilos, tabelas, imagens, buscar e substituir; abre .docx e
exporta Word, PDF, HTML e texto), **Planilhas** (abas, fórmulas em português e inglês — SOMA, MÉDIA, SE, PROCV,
SOMASE… —, alça de preencher, formatos R$/%/data, gráficos; abre e exporta .xlsx, .ods e CSV com “;”) e
**Apresentações** (temas, modelos de slide, textos, formas, imagens, guias de alinhamento, animações, transições,
modo Apresentar com notas; abre e exporta .pptx e PDF). Formatos próprios: .cdoc, .cplan, .capr. Bibliotecas em
`vendor/office` (SheetJS, mammoth, docx, PptxGenJS), carregadas só ao importar/exportar.

Resolução (Ajustes › Tela): Automática, 720p, 1080p, 1440p — vale para TV, iPhone e tablet (no computador, ⌘+/⌘−).
AirPlay: passo a passo no painel do celular (“Apple TV (AirPlay)”), na Central de Controle e na Ajuda; o Reprodutor
de Vídeo tem botão AirPlay. Uma página não liga o Espelhamento de Tela sozinha: isso é feito na Central de Controle do iOS.

Apps: Arquivos, Navegador (abas, favoritos, instalar site como app), Notas, Calendário, Lembretes, Editor de Texto,
Visualizador, Visualizador de PDF, Reprodutor de Vídeo, Gravador, Calculadora, Câmera, Compartilhamento de Tela
(controle por código, transmitir/espelhar por WebRTC, gravar a tela), Terminal SSH, Ajustes, Monitor de Atividade, Ajuda.

## Limites da web

- Sites como Gmail, Netflix e WhatsApp não deixam abrir dentro de outra página: abrem numa aba nova.
- iPhone não abre segunda tela para páginas web: por isso o controle de outra tela passa pelo servidor.
- Transmitir e gravar a tela: só navegadores de computador (o Safari do iPhone não permite).
- Terminal SSH: a conexão sai do servidor no Fly, então só alcança servidores públicos. A chave de acesso está em
  `.chave-ssh.txt` (fora da imagem e do site); digite-a em Ajustes › Terminal SSH.

## Rodar e publicar

```bash
cd server && npm install && cd .. && PORT=8095 CAIS_SSH_KEY=teste node server/server.js
```

```bash
fly deploy --app cais-desktop --ha=false --remote-only
```

Ao mudar arquivos do app, suba `VERSION` em `sw.js` para o iPhone buscar a versão nova.
Ícones PNG: `python3 tools/gerar_icones.py icons`.

## Onde ficam os arquivos

No navegador de cada aparelho (IndexedDB), no app Arquivos do Cais. `js/aparelho.js` faz os painéis de Abrir e Salvar: no Chrome e no
Edge do computador, a janela do sistema liga o arquivo ao Cais (caminho `/Aparelho/<id>/<nome>`) e Salvar grava nele; no iPhone e no Safari,
abrir traz uma cópia e salvar usa a folha do sistema. Gravar por cima de um arquivo do Office pergunta antes.

Todo app salva pela mesma janela (`janelaSalvar`). Não use `download()`, `confirm()` nem `prompt()` num app:

- documento: `painelSalvar` (ou `pedirNome`, de `escritorio/comum.js`), o botão `btnSalvar` na barra e `documento: { nome, alterado, salvar }`
  em `wm.open`, que faz a pergunta ao fechar com alterações;
- exportação: `entregar(blob, nome)`; cópia de arquivos do Cais: `salvarVarios(nos)`;
- foto, áudio ou vídeo recém-gravado: `salvarCaptura(blob, nome, pasta, win)`.

## Duas versões, independentes

- **Fly** (`cais-desktop.fly.dev`): com o servidor de `server/`. Tem tudo: pareamento e controle pelo celular, transmissão de
  tela, Terminal SSH e IA pela chave do servidor. Publicar: `fly deploy --app cais-desktop --ha=false --remote-only`.
- **GitHub Pages** (repositório `leomarques20/cais`, endereço `leomarques20.github.io/cais/`): só os arquivos do navegador,
  publicados pelo `.github/workflows/pages.yml` a cada envio para a `main`. Não chama o Fly. Sem servidor, ficam desligados o
  controle pelo celular, a transmissão e o Terminal SSH (com aviso); a IA vai direto à Z.AI com a chave que a pessoa guarda em
  Ajustes › Inteligência Artificial (fica só no navegador dela). A detecção é `semServidor` em `js/net.js` (endereço
  `*.github.io`, ou `?semservidor` para testar em casa).
- Os dados de cada versão ficam no navegador, separados por endereço: o que se salva numa não aparece na outra.

## IA

Rota `/api/ia` em `server/server.js` chama a Z.AI com o segredo `ZAI_API_KEY` do Fly, só modelos gratuitos: texto no
`glm-4.7-flash` (`ZAI_MODELO_TEXTO`); foto (OCR) ou pedido com `visual: true` (o BPMN) no `glm-4.6v-flash` (`ZAI_MODELO_VISAO`). Limite
por pessoa em `IA_POR_HORA` e por dia em `IA_POR_DIA`. `js/ia.js` tem o painel e `perguntar()`. Nos apps do kit, o botão IA manda o
formato do arquivo (o primeiro modelo) e lê a resposta com `def.ler`; o BPMN pede piscinas, raias, nós e fluxos e desenha com `montar`.
Para trocar a chave: `zsh tools/ligar-ia.sh` (pede a chave sem mostrar, grava no Fly e confere). Teste local sem chave: `IA_TESTE=eco` devolve o próprio exemplo.

## Apps do PMOS

O DMAIC (`dmaic.js`, arquivo `.dmaic`) é próprio do Cais, sem equivalente no PMOS: um projeto por arquivo, com as cinco fases, portões e relatório.

Em `js/apps/pmos/`, um módulo por app, carregado só quando abre. `catalogo.js` registra nome, pasta do Launchpad, extensão e ícone (só
aparece o que está em `PRONTOS`); `kit.js` cuida de janela, salvar, abrir, menus e impressão; `swot.js` é o modelo para criar outros. Os
arquivos seguem o `getData()` do PMOS, com extras na chave `cais`. Projetos: iaProjetos, Tarefas, Kanban, Gantt, To-Do, Checklist, Hábitos.
Qualidade e Processos: SWOT, SIPOC, OKRs, PDCA, 5W2H, DMAIC, Ishikawa, Pareto, RNC, Mapa Mental, BPMN. Gestão: Contratos, Indicadores, Currículo.
Educação: Frequência e Notas, Diário de Classe, Base Curricular. Utilitários: Timer, Paint.

Publicar: `python3 tools/gerar_sw.py X.Y.Z` (lista de arquivos offline e versão) e o `fly deploy` acima. Testar um app sem abrir janela:
`node tools/teste/abrir-app.mjs --app kanban --saida /tmp/x.png`.
