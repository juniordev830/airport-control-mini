# Airport Control Mini

**Navegação** · [Agendamento e turnos em Python](#agendamento-e-turnos-em-python) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

O repositório tem duas demonstrações independentes: o jogo 2D roda no navegador,
e o simulador de turnos roda no terminal. O jogo não precisa de servidor Python
e não lê os dados do simulador. Ambos usam cenários fictícios.

## Mapa de arquitetura

<!-- mapa-arquitetura: referencia-2026-12-17 -->

O jogo web e o simulador Python são independentes. Ambos são projetos didáticos, não sistemas de controle aéreo real.

```mermaid
flowchart TD
  subgraph WEB["Jogo no navegador"]
    U("Controles HTML, início explícito, pausa, foco no resultado/reinício, resumo textual<br/>index.html")
    M("Cena Phaser e interação<br/>src/main.ts")
    R("Movimento e condições da partida<br/>src/rules.ts")
    P("Pontos e sequências<br/>src/scoring.ts")
    U <-->|"ações e estado"| M
    M -->|"consulta regras"| R
    M -->|"atualiza o placar"| P
  end
  subgraph PY["Simulador em Python"]
    T("Turnos e fila de voos<br/>turns.py")
    S("Agenda de pistas<br/>scheduler.py")
    T -->|"reserva operações na pista"| S
  end
  classDef card fill:#f1f3ff,stroke:#8b80ad,color:#222440;
  class U,M,R,P,T,S card;
  style WEB fill:#e4e8fb,stroke:#9b8cba,color:#232642;
  style PY fill:#e4e8fb,stroke:#9b8cba,color:#232642;
```

Código e dados: [`src/main.ts`](src/main.ts) · [`src/rules.ts`](src/rules.ts) · [`src/scoring.ts`](src/scoring.ts) · [`turns.py`](turns.py) · [`scheduler.py`](scheduler.py).

## Jogo de navegador em Phaser

**Status:** primeiro MVP gráfico para navegador. É um **jogo fictício**, não um sistema operacional de tráfego aéreo.

### O que faz
- O relógio só avança depois de **Iniciar partida** por toque ou teclado; leia as instruções sem perder pontos. O foco passa ao botão de autorização. Reinícios confirmados começam a nova partida imediatamente.
- Radar 2D, pistas e aviões com trajetórias de aproximação.
- Clique/toque em um avião amarelo ou use **Autorizar próximo avião** (botão acessível pelo teclado). Aeronaves fictícias já autorizadas não bloqueiam a seleção das pendentes sobrepostas.
- Acompanhe pousos, voos em aproximação e tentativas sem autorização.
- O desafio é completar 8 pousos antes de acumular 3 incidentes.
- Use **Pausar partida** para fazer uma pausa sem penalização. Enquanto pausado, o radar, os pontos e as ações ficam congelados. **Continuar partida** retoma o estado anterior. Perder o foco da janela ou ocultar a aba também pausa a partida; voltar não retoma automaticamente. Os botões funcionam por toque e teclado.
- Durante a partida, **R** ou **Reiniciar partida** pausa o jogo e pede confirmação antes de descartar o progresso. Cancelar preserva o estado e exige **Continuar partida** para retomar. Ao terminar, o resultado fica visível até você usar **R** ou **Jogar novamente**. Clicar no painel do jogo não descarta o resultado. Ao finalizar, o foco do teclado passa para **Jogar novamente**; após reiniciar, volta ao botão de autorização. O botão desabilitado distingue uma partida pausada/encerrada da ausência de voos pendentes.

### Tecnologias
TypeScript, Phaser 3, Vite; regras de cálculo separadas do motor gráfico com testes Node.

### Executar
Requer Node.js 20.19+ (Node 24 é a versão validada no desenvolvimento e prevista no CI):

```bash
npm ci --ignore-scripts
npm run dev
```

Abra o endereço local exibido pelo Vite (normalmente
`http://127.0.0.1:5173`). Use **Iniciar partida** e clique ou toque em um avião amarelo e confirme
que ele fica verde. Pressione **R** para zerar a partida. Use **Ctrl+C**
no terminal para encerrar o servidor de desenvolvimento.

### Validar
```bash
npm test
npm run build
```

Os testes verificam movimento, distância, seleção de aeronaves fictícias,
autorização e condições de vitória/derrota. O teste de navegador percorre
o início explícito sem consumir progresso, uma partida até a vitória e outra até a derrota, verifica a confirmação e o cancelamento do reinício
explícito, pausa sem perda de progresso, pausa por interrupção de foco simulada, retomada explícita, foco acessível no resultado e após reiniciar, rótulos de pausa/encerramento, interação por toque/teclado, legibilidade em quatro larguras
(320, 390, 768 e 1280 px) e ausência de solicitações externas.

```bash
npx playwright-core install --with-deps --only-shell chromium
npm run test:browser
```

O motor gráfico vem da variante oficial Arcade Physics do Phaser, sem
Matter Physics, com áudio desabilitado. A compilação local medida reduziu
o JavaScript comprimido de 342,87 kB para 308,43 kB; isso não equivale a
medição em celular físico. A medição refere-se à versão anterior à pausa; o bundle ainda é grande e emite aviso do Vite.

### Distribuição

Veja a [preparação da versão local 0.1.1](docs/DISTRIBUICAO.md) para os ZIPs
de código e jogo estático, licenças de terceiros e verificação SHA-256.
Ainda não há publicação comercial ou validação de dispositivo físico.

### Limites
Este protótipo usa gráficos geométricos, trajetórias simplificadas e dados simulados. Ainda não possui física aérea real, separação vertical, áudio, persistência ou gerenciamento de múltiplas pistas. Não use para decisões reais sobre aviação.

### Próximas melhorias
- Curvas de aproximação e múltiplas rotas;
- efeitos sonoros, missões e dificuldade escalável;
- controles mais detalhados e melhorias de acessibilidade.


### Sistema de pontuação (novo)

O radar agora mostra a pontuação e a sequência de pousos bem-sucedidos. Cada pouso autorizado rende **100 pontos** mais **25 por pouso consecutivo adicional**, limitado ao bônus de cinco pousos seguidos (máximo de 200 pontos por pouso). Um voo não autorizado subtrai 60 pontos (sem deixar a pontuação negativa) e reinicia a sequência.

As regras estão em `src/scoring.ts`, isoladas do Phaser, com testes `tests/scoring.test.mjs` cobrindo sequência, reinicialização, limites e não mutação do estado. Pressione **R** e confirme durante uma partida para começar uma nova com o placar zerado.

Esses valores são mecânicas de um jogo fictício, não critérios reais de controle de tráfego aéreo.

### Priorização de pousos

O painel passa a indicar o **próximo voo sem autorização**, ordenado pela estimativa do tempo até entrar no círculo de pouso. A estimativa considera distância, velocidade constante do avião e raio de pouso; não representa controle real de tráfego aéreo. Todos os cálculos são testados em `tests/rules.test.mjs`.

## Agendamento e turnos em Python

Demonstração independente, em memória, para estudar filas e intervalos
com dados fictícios.

### Protótipo funcional (Python 3.10+)

O módulo `scheduler.py` agenda operações de pouso e decolagem com intervalos de ocupação por pista. Rejeita conflitos de horários na mesma pista, voos duplicados e operações inválidas. Intervalos consecutivos são permitidos, e pistas diferentes podem operar em paralelo.

Este é um núcleo em memória: não representa separação de segurança operacional, regras ATC reais nem persistência.

### Testes

```bash
python3 -m unittest discover -s tests -v
```

O conjunto de testes cobre conflitos, intervalos adjacentes, pistas paralelas, duplicação de voos, validação e consulta por pista.

### Incremento: turno de controle

Além do núcleo de agendamento, `turns.py` implementa fila de aeronaves fictícias, autorizações sem conflito, cancelamento de pedidos pendentes, relógio simulado e finalização de operações. O sistema usa tempos controlados, sem relógio real, e não deve ser utilizado para operações de aviação.

```bash
python3 turns.py
python3 -m unittest discover -s tests -p 'test_*.py' -v
```

O primeiro comando executa uma demonstração sem dependências externas;
a saída esperada é `Completed operations: ['TST-1']`. O segundo valida
o núcleo Python com entradas e horários fictícios, como no CI.

### O que ainda falta

O simulador Python não tem interface própria nem integração com o radar.
O jogo Phaser já oferece visualização 2D, controles e pontuação; veja
os limites dele na seção acima. Nenhuma das duas demonstrações se destina
a controle de tráfego aéreo real.

## Código e roteiro de estudo

Como exercitar pontuação e separação de aeronaves sem iniciar um navegador? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).
