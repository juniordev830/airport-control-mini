# Manter o resultado até reiniciar explicitamente

- O placar e a mensagem final permanecem visíveis depois da partida.
  Tocar ou clicar no tabuleiro finalizado não inicia outra.
- R permanece disponível durante e depois da partida; a repetição
  automática da tecla é ignorada. O botão nativo "Jogar novamente" só
  aparece ao terminar, pode ser acionado por teclado e não prende o foco.
- Reiniciar oculta o botão, repõe o placar e a mensagem de início e
  mantém intactas as regras do jogo fictício.
- A perda de foco da janela ou a ocultação da aba pausa uma partida
  ativa sem alterar o placar. O retorno do foco não retoma o jogo;
  apenas o botão "Continuar partida" o faz. Uma partida concluída é
  preservada, e reiniciar remove os ouvintes de interrupção da cena
  anterior.
