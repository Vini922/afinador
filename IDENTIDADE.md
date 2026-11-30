# Identidade visual do Afinador — Assado & Música

Kit para aplicar no projeto `Vini922/afinador` a mesma identidade do CifraPalco.

## Arquivos
| Arquivo | Uso |
|---|---|
| `afinador-mark.svg` | Marca principal (diapasão sobre fundo escuro, moldura âmbar) |
| `favicon.svg`, `logo-32.png` | Aba do navegador |
| `apple-touch-icon.png` (180) | Ícone ao "Adicionar à Tela de Início" no iPhone/iPad |
| `logo-192.png`, `logo-512.png`, `icon-1024.png` | PWA (manifest) |
| `afinador-icon-ios.svg` | Versão sem cantos arredondados (o iOS arredonda) |
| `brand.css` | Variáveis e componentes (tema escuro e claro) |
| `head-snippet.html` | Trecho para colar no `<head>` |
| `manifest.webmanifest` | Instalação como app |
| `preview.html` | Tela de exemplo já com a identidade |

## Como aplicar (ordem)
1. Copie todos os arquivos para a raiz do projeto (junto do `index.html`).
2. No `<head>` do Afinador, substitua as tags de ícone, tema, fonte e CSS pelo conteúdo de `head-snippet.html`.
3. Troque as cores e fontes fixas do CSS atual pelas variáveis `--am-*` (tabela abaixo) e use as classes `am-card`, `am-btn`, `am-chip`, `am-string`, `am-note`, `am-hz`, `am-needle`, `am-track`.
4. Cabeçalho: marca 36 px + `Assado & Música · Afinador` (classe `brand-word`) + título em `brand-serif`.
5. Rodapé ou topo: link "← Voltar ao CifraPalco" (classe `am-link`).
6. Publique e abra a página uma vez no iPhone para limpar o cache antigo (o GitHub Pages ainda servia a v1).

## Paleta
| Papel | Cor |
|---|---|
| Acento (botão primário, nota selecionada) | `#FBBF24` (hover `#D97706`) |
| Texto de acento no tema claro | `#92400E` |
| Fundo escuro / cartão / borda | `#020617` / `#0F172A` / `#1E293B` |
| Fundo claro / cartão / borda | `#F8FAFC` / `#FFFFFF` / `#E2E8F0` |
| Texto / texto secundário (escuro) | `#E2E8F0` / `#94A3B8` |
| Afinado | `#10B981` |
| Abaixo da nota (grave) | `#0EA5E9` |
| Acima da nota (agudo) | `#EF4444` |

Regra do medidor: não use só cor para dizer o estado. Mostre também o texto ("Afinado", "Aperte", "Afrouxe") e a posição da agulha.

## Tipografia
- Títulos e nota grande: Playfair Display 800 (`.brand-serif`, `.am-note`).
- Interface: Inter 400/600/700/800.
- Frequências e cents: JetBrains Mono 500/600 (`.am-hz`).

## Medidas
- Raio dos cartões 16 px, botões e chips 12 px.
- Alvo de toque mínimo 44 px (botões) e 48 px (cordas).
- `theme-color` `#0F172A`; respeitar `prefers-reduced-motion` (já no `brand.css`).

## Integração com o CifraPalco (já funciona do lado do app)
O CifraPalco abre `https://vini922.github.io/afinador/?inst=<violao|violao12|baixo|ukulele>&tuning=<nome ou índice>`.
O Afinador deve ler `inst` e `tuning` ao carregar, destacar o instrumento e a afinação recebidos e mostrar o chip da afinação (ex.: "🎸 Drop D").
Nomes aceitos em `tuning`: Padrão, Meio tom abaixo, Um tom abaixo, Drop D, Double Drop D, Drop C#, Drop C, Open G, Open D, Open E, DADGAD (sem diferenciar maiúsculas). O violão 12 cordas aceita só os quatro primeiros; o resto cai em Padrão.

## Prompt pronto para atualizar o projeto do Afinador
> Atualize o Afinador com a identidade em `IDENTIDADE.md`: copie os arquivos do kit para a raiz, aplique `head-snippet.html` no `<head>`, migre cores e fontes para as variáveis de `brand.css`, mantenha tema escuro como padrão com opção de tema claro, use a marca `afinador-mark.svg` no cabeçalho, adicione o link "← Voltar ao CifraPalco" e garanta que `?inst=` e `?tuning=` sigam funcionando. Não mude a lógica de detecção de pitch. Teste no iPhone (Safari) e no iPad antes de publicar.
