# Candidato de distribuição 0.1.1 (local)

O jogo arcade e o exemplo Python são duas demonstrações fictícias, sem
controle operacional de aviação. Nenhum pacote é publicado por este processo.

## Reproduzir

Use Node 24 (a versão usada na validação) e Python 3.10+.

```bash
npm ci --ignore-scripts
npm test
python3 -m unittest discover -s tests -v
npm run build
python3 scripts/package_candidate.py /tmp/airport-source.zip
python3 scripts/package_candidate.py --web /tmp/airport-web.zip
```

Cada ZIP contém um manifesto SHA-256; extraia em diretório vazio e use
`sha256sum -c SHA256SUMS`. O ZIP de fonte contém somente os arquivos
explicitamente permitidos, inclusive o lockfile, testes e documentação;
o ZIP web contém HTML, JavaScript, CSS e avisos de licença. Sirva o conteúdo web
por HTTP estático local, não como abertura de arquivo HTML. O CI executa o
smoke Chromium no ZIP web extraído, inclusive pausa/retomada sem avanço do
jogo, confirmação/cancelamento do reinício enquanto pausado, rótulos de estado e foco no resultado final/novo jogo. O destino deve
ser inexistente para evitar sobrescrita. O ZIP não contém credenciais nem
`node_modules`. O build depende de acesso ao registry npm para instalar
as ferramentas declaradas no lockfile; em execução o jogo funciona sem rede.

## Direitos e limitações

O projeto mantém a licença MIT existente. O build copia essa licença e gera
`THIRD_PARTY_NOTICES.txt`, com Phaser 3.90.0 (MIT), EventEmitter3 5.0.4
(MIT), Earcut 2.2.4 (ISC) e Simplify.js (BSD-2-Clause, aviso incorporado; versão não declarada no fonte).
O build oficial Arcade Physics exclui Matter Physics, que o jogo não utiliza.
Os gráficos são formas desenhadas pelo código; nenhum áudio ou fotografia
é adicionado. Dependências de desenvolvimento não são distribuídas no ZIP
web. Não se presume certificação de acessibilidade ou desempenho em
dispositivo físico, nem liberação comercial de lojas/plataformas externas.

## Reversão

Conserve a versão anterior; para voltar a ela, reverta o PR e faça um novo
build do commit anterior. Não há migração de dados ou persistência da partida.
