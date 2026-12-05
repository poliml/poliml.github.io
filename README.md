# poliml.github.io: study notes (Hugo + GitHub Pages)

Site pessoal (em inglês) com **notas de aula**, **artigos** e **projetos** de NLP, recuperação da informação, redes e ML.
No ar em <https://poliml.github.io>.
Feito com [Hugo](https://gohugo.io) e o tema [neopost](https://github.com/salatine/neopost) (licença GPL-3.0).

## 1. Rodar no seu computador

1. Instale o Hugo **0.171 ou mais novo** ([guia oficial](https://gohugo.io/installation/)).
   - Windows: siga a seção "Windows" do guia (winget, Chocolatey ou Scoop)
   - macOS: `brew install hugo`
   - Linux: `sudo snap install hugo` (ou baixe o binário na página de releases)
2. Nesta pasta, rode:

   ```bash
   hugo server -D
   ```

3. Abra <http://localhost:1313>. O site recarrega sozinho quando você salva um arquivo.
   (`-D` mostra também os rascunhos, os textos com `draft: true`.)

## 2. Escrever

Cada seção tem um modelo pronto (em `archetypes/`):

```bash
hugo new content notes/osi-model.md
hugo new content articles/what-i-learned-about-bm25.md
hugo new content projects/sentiment-classifier.md
```

O arquivo nasce com `draft: true`. Escreva, confira no `hugo server -D` e, quando quiser publicar, mude para `draft: false`.

Dicas de escrita:

- Tudo antes de `<!--more-->` vira o resumo que aparece na página inicial.
- **Matemática:** `$x^2$` dentro da frase, ou em bloco:

  ```
  $$
  P(A \mid B) = \frac{P(B \mid A)\,P(A)}{P(B)}
  $$
  ```

- **Código:** use três crases com o nome da linguagem (```` ```python ````). O destaque de cores é automático.
- **Tags:** `tags: ["networking", "class 3"]`. Elas viram páginas em `/tags/`.
- **Sumário lateral:** `table-of-contents: true`.
- **Imagens:** coloque em `static/img/` e use `![descrição](/img/arquivo.png)`.
- **Projetos** têm campos extras: `status`, `stack`, `repo` e `demo`.

## 3. Publicar no GitHub Pages

1. O repositório é **`poliml.github.io`** (o site fica em `https://poliml.github.io`).
2. Envie esta pasta para lá:

   ```bash
   git init
   git add .
   git commit -m "Primeira versão do site"
   git branch -M main
   git remote add origin https://github.com/poliml/poliml.github.io.git
   git push -u origin main
   ```

3. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Pronto: a cada `git push` na `main`, o workflow em `.github/workflows/hugo.yaml` gera e publica o site
   (acompanhe na aba **Actions**).

## 4. Personalizar

| O quê | Onde |
|---|---|
| Título, menu, nome do autor | `hugo.yaml` |
| Cores (temas prontos ou o seu "estudos") | `hugo.yaml` → `params.theme` e `data/custom_themes.yaml` |
| Foto, links (GitHub, LinkedIn…) | `content/sidebar/_index.md` |
| Bio e informações rápidas | `content/sidebar/bio.md` e `basic-info.md` |
| Texto de boas-vindas | `content/welcome-header/_index.md` |
| Página "About" | `content/about.md` |
| Estilos extras | `layouts/partials/estilo-extra.html` |

## Como o projeto está organizado

```
hugo.yaml                 configuração do site
content/                  seus textos (notes/, articles/, projects/, about.md…)
archetypes/               modelos usados pelo "hugo new content"
layouts/                  ajustes por cima do tema (não edite o tema direto)
static/                   arquivos copiados como estão (imagens, favicon, KaTeX)
themes/neopost/           o tema original, sem alterações
.github/workflows/        deploy automático no GitHub Pages
```

Os arquivos em `layouts/` sobrescrevem os do tema. Assim dá para atualizar o tema sem perder as personalizações.
Eles também corrigem dois pontos do neopost no Hugo atual (`.Site.Data` e a paginação mudaram no Hugo 0.156+).

A matemática é renderizada pelo próprio Hugo na hora do build (KaTeX), sem JavaScript no navegador.
O CSS e as fontes do KaTeX ficam em `static/katex/` (licença MIT).
