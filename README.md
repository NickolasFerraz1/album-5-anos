# Nosso Álbum — 5 anos

Álbum de fotos digital em formato de livro, compartilhado em tempo real entre duas pessoas. Abre no navegador do computador e do celular e pode ser instalado na tela inicial como um app (PWA).

**Stack:** React + Vite + TypeScript (frontend), Supabase (banco, login, fotos e tempo real), Cloudflare Pages (hospedagem grátis).

## Funcionalidades

- Capa personalizável (título, subtítulo, data, cores) e **laço** que só some quando *ela* desamarra pela primeira vez. Depois disso aparece a mensagem de boas-vindas. Para você o laço é só uma prévia e volta ao recarregar.
- Primeira página especial com contador de tempo juntos e uma mensagem.
- Animação 3D de virar página. Página dupla no computador e celular deitado, página única no celular em pé.
- Até 4 fotos por página. Cada foto nova é sugerida numa posição simétrica e depois pode ser arrastada, girada e redimensionada.
- Assistente de simetria: guias rosa que encaixam no centro, nas margens, no alinhamento e no espelho das outras fotos, e ângulos que encaixam (0°, 45°, 90°, espelhado). O botão **Organizar** redistribui a página.
- Fotos e textos nunca se sobrepõem e não saem da página.
- **Adesivos** em SVG (corações, estrelas, flores, laço, anel, palavras como "te amo" e a data de vocês), com cor, espelhar e tamanho proporcional. Podem ficar por cima das fotos, mas não cobrem textos.
- Formatos de foto: foto com borda, arredondada, quadrada, círculo, coração e polaroid. Opções de fita adesiva, data e legenda.
- Textos e legendas com 11 fontes, tamanho, cor, negrito, itálico e alinhamento. Um texto que passaria do espaço (da caixa ou da largura da foto) é bloqueado.
- Páginas novas são liberadas sozinhas: quando as duas páginas abertas no fim têm algum conteúdo, nasce um novo par. Também dá para inserir uma folha em branco no meio (**Folha aqui**) e remover folhas vazias.
- Cor das folhas para o álbum todo (preta por padrão) e cor própria por página, que é mantida mesmo quando a cor geral muda.
- Fotos comprimidas no navegador antes do envio (WebP, lado maior com 1800px).
- Toque numa foto para ver em tela cheia, com zoom (pinça, toque duplo ou roda do mouse) e deslize para passar as fotos.
- **Novidades**: ao abrir, uma faixa avisa o que o outro adicionou desde a sua última visita, e as páginas com novidade ganham um marcador. Com os dois online, aparece um aviso na hora.
- **Cópia de segurança** (engrenagem): baixa um .zip com todas as fotos, os dados do álbum (album.json) e uma página album.html que abre sem internet.

## Configuração (uma vez só)

### 1. Supabase

1. Crie uma conta em supabase.com e um **New project**. Região: *South America (São Paulo)*. Guarde a senha do banco no seu gerenciador de senhas.
2. Vá em **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Vá em **Authentication → Sign In / Providers** e **desligue "Allow new users to sign up"**. Assim ninguém consegue criar conta.
4. Vá em **Authentication → Users → Add user → Create new user** e crie as 2 contas (e-mail + senha, marcando *Auto Confirm User*).
5. No **SQL Editor**, abra `supabase/members.sql`, troque os e-mails e o nome dela e clique em **Run**. O resultado deve listar as 2 pessoas.
6. Vá em **Project Settings → API Keys** e copie:
   - **Project URL** (ex.: `https://abcd1234.supabase.co`);
   - a chave **anon / publishable**.

   A chave *service_role / secret* **não é usada** e nunca deve ir para o código.

### 2. Cloudflare Pages (hospedagem)

1. Em dash.cloudflare.com vá em **Workers & Pages → Create → Pages → Connect to Git** e escolha o repositório `album-5-anos`.
2. Configure:
   - Production branch: `main`
   - Framework preset: `React (Vite)`
   - Build command: `npm run build`
   - Build output directory: `dist`
3. Em **Environment variables**, adicione:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = chave anon/publishable
4. O nome do projeto vira o endereço: `NOME.pages.dev`. Cada push na `main` publica sozinho.
5. Volte no Supabase em **Authentication → URL Configuration** e coloque o `https://NOME.pages.dev` em **Site URL**.

> Sem essas duas variáveis o site entra em **modo demonstração** (selo amarelo no topo): os dados ficam só no navegador. Serve para testar sem banco.

### 3. GitHub Actions (impede o Supabase de pausar)

O plano grátis pausa o projeto após 7 dias sem uso. O workflow `.github/workflows/keepalive.yml` faz um "ping" a cada 6 dias.

1. No GitHub, abra o repositório e vá em **Settings → Secrets and variables → Actions → New repository secret**. Crie:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
2. Vá em **Actions → Manter Supabase ativo → Run workflow** para testar uma vez.

### 4. Celular

- **iPhone (Safari):** abra o link, toque em Compartilhar e depois em **Adicionar à Tela de Início**.
- **Android (Chrome):** abra o link, toque no menu de três pontos e depois em **Instalar app**.

## Rodar no seu computador (opcional)

```bash
git clone https://github.com/NickolasFerraz1/album-5-anos.git
```
Baixa o repositório para uma pasta nova `album-5-anos`.

```bash
cd album-5-anos
```
Entra na pasta.

```bash
npm install
```
Instala as dependências listadas no `package.json`. Precisa do Node 22 (`node -v` mostra a versão).

```bash
cp .env.example .env.local
```
Cria o arquivo de variáveis local, que é ignorado pelo git. Edite com a URL e a chave do Supabase, ou apague-o para usar o modo demonstração.

```bash
npm run dev
```
Sobe o servidor de desenvolvimento em `http://localhost:5173`. Ele recarrega sozinho quando o código muda.

**Testar como ela no modo demonstração:** abra `http://localhost:5173/?como=ela`. O laço some de vez quando é desamarrado.

## Estrutura

```
supabase/schema.sql        tabelas, segurança (RLS), desbloqueio de páginas, storage, realtime
supabase/members.sql       vincula as 2 contas ao álbum
src/lib/geometry.ts        colisão (SAT), limites da página, encaixe/simetria
src/lib/layouts.ts         moldes de sugestão e "Organizar"
src/lib/text.ts            fontes, medição de texto (validação de espaço), contraste
src/lib/*Backend.ts        Supabase e modo demonstração (IndexedDB)
src/store.ts               estado (zustand) e ações
src/components/            Livro, Capa/Laço, Página, Editor, Painéis
```

Coordenadas: a página mede 1 × 4/3 (proporção 3:4) e tudo é guardado nessa unidade. Na tela, o CSS usa `cqw`, então o layout fica idêntico em qualquer tamanho.
