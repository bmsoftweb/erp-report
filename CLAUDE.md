# ERP-Report (BM-Report)

@../../_claude/web.md

Desenho e emissão de relatórios com os dados do ERP. Modelo 1 (Vite + React + Express), casca copiada do erp-producao.
Mesmo banco do ERP (`bmerp_000000`, ou o do login: `server/banco.ts`), aberto pelo erp-master (sigla `REL`).
Tabela `rel_relatorios`: script e reversão em `../extras/`.

## Estrutura
- `server.ts` sobe o Express local; `api/index.ts` serve a Vercel. Rotas em `server/relatorios.ts`, montadas em `server/app.ts`.
- Telas em `app/`, rotas em `App.tsx`: `/relatorios` (lista), `/desenhar/:id` (ou `novo`), `/ver/:id` e `/publico/:link` (sem login).
- `lib/relatorio.ts`: tipos do desenho, fórmulas e formatos (tela e servidor). `lib/paginar.ts`: bandas e linhas por página.
- `components/relatorio/`: `Previa` (parâmetros, páginas, impressão e PDF), `SqlBanda`, `BandComponent`, `Propriedades`.

## Regras
- O relatório é da filial. Só os níveis `super` e `admin` desenham (`podeDesenhar()`; o SQL é livre); os demais listam e executam, e nunca recebem o SQL.
- `server/consulta.ts` é o **único** lugar que roda o SQL dos relatórios: só SELECT, em transação somente leitura, 30 s e 20.000 linhas, e só o banco de quem está logado (`outroBanco()`).
  Valores de parâmetro e de campo da banda mãe entram sempre escapados. Conferir: `npx tsx server/consulta.test.ts`.
- `:empresa` é a filial da sessão (no link público, a dona do relatório). Quem escreve o SQL é que filtra por ela.
- Consulta com erro sai sem linhas e com aviso. Dado fictício só quando o relatório não tem nenhum SQL (demonstração).
- `limparLayout()` antes de gravar ou importar: tira a conexão MySQL dos arquivos antigos e as linhas de teste.
- No designer a raiz do desenho é a aba aberta; `setReport` devolve a raiz para a aba. Para todas as abas, use `abasDo()`.
- Perfil do BM-Master (`sys_perfis.acessos`, só para nível user): libera o módulo (`server/moduloLiberado.ts`) e as opções do menu (`opcoesDoPerfil`, vai em `opcoes` no `/api/user`; `components/Sidebar.tsx` esconde e `LayoutApp.tsx` redireciona).
- Login: "Manter Conectado" (`report_manter`; ligado, cookie e selo da sessão de 30 dias via `abrirSessao(..., manter)`), último usuário (`report_ultimo_login`) e senha lembrada: o login devolve `lembrete` (senha cifrada AES-GCM por `server/lembrete.ts`, chave do `SESSION_SECRET`, presa ao login), guardado em `report_lembrete` e enviado no lugar da `senha`. Sair não apaga os dois últimos.
