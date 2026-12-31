# Afinador · Assado & Música

Identidade visual: ver `IDENTIDADE.md` (paleta ardósia + âmbar, Playfair Display / Inter / JetBrains Mono, tema escuro padrão com opção clara).

Afinador para violão, violão 12 cordas, baixo (4 e 5 cordas) e ukulele.

Funciona offline como app instalado (PWA) no iPhone, iPad e Mac.

## Endereços (desde 14/12/2026)

Tudo fica na pasta `CifraPalcoOffline/`:

- **Atalho do Assado & Música** (teste desde 31/12/2026, no lugar do Palco Offline): https://vini922.github.io/afinador/CifraPalcoOffline/ — página com ícone e nome próprios que abre o app do Google Apps Script por dentro. O Palco Offline antigo está no commit 26d8224.
- **Afinador**: https://vini922.github.io/afinador/CifraPalcoOffline/afinador.html
- `afinador-palco.html` é a cópia em ciano que abre dentro do Palco Offline.

Os endereços antigos continuam funcionando e só levam aos novos: `/afinador/` → afinador (com os mesmos parâmetros) e `/afinador/palco/` → Palco Offline.
Nenhuma cifra ou repertório fica no repositório: as músicas são carregadas no aparelho a partir do arquivo `cifrapalco-db.json`.

**Instalar:** abra o endereço desejado no Safari → Compartilhar → Adicionar à Tela de Início.

## Integração (CifraPalco)

Parâmetros de URL:

| Parâmetro | Exemplo | Efeito |
|---|---|---|
| `inst` | `violao`, `violao12`, `baixo`, `ukulele` | Instrumento inicial |
| `tuning` | `Drop D` ou `3` | Afinação (nome ou índice) |
| `a4` | `440` | Referência do Lá (415–466) |
| `embed` | `1` | Esconde o cabeçalho (modo compacto) |
| `voltar` | `https://…` | Endereço do link "← Voltar ao CifraPalco" (se omitido, volta pelo histórico do navegador) |

Abrir em nova aba (recomendado — o microfone sempre funciona):

```html
<a href="https://vini922.github.io/afinador/CifraPalcoOffline/afinador.html?inst=violao&tuning=Drop%20D" target="_blank" rel="noopener">Afinador</a>
```

Incorporar via iframe (o microfone só funciona se a página que contém o iframe também tiver permissão de microfone):

```html
<iframe src="https://vini922.github.io/afinador/CifraPalcoOffline/afinador.html?embed=1&inst=violao"
        allow="microphone; screen-wake-lock" style="width:100%;height:640px;border:0"></iframe>
```

Trocar instrumento/afinação de um iframe já aberto:

```js
iframe.contentWindow.postMessage({type:'afinador:set', inst:'violao', tuning:'Meio tom abaixo'}, '*');
```
