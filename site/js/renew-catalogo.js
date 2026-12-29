/* DARK SMART RENEW: catálogo da linha.
   Enquanto "aparelhos" estiver vazio, o site mostra a linha como "em preparação".
   Os aparelhos só aparecem quando as duas coisas forem verdade:
   1) o site estiver no modo ACTIVE (js/config.js) e 2) houver aparelho cadastrado aqui.

   Para cadastrar, copie o modelo abaixo para dentro de aparelhos: [ ] e preencha só com dados reais.
   Campo que você deixar vazio aparece como "Não informado" ou, no preço, como "Consulte".

   {
     linha: 'iphone-13',            // iphone-13 | iphone-14 | iphone-15 | galaxy-ultra
     modelo: '',                    // nome completo do aparelho
     armazenamento: '',             // ex.: '128 GB'
     cor: '',
     condicao: '',                  // condição estética, em palavras
     bateria: '',                   // saúde medida no aparelho, ex.: '91%'
     pecas: [],                     // ex.: ['Bateria', 'Tela']; se nada foi trocado: ['Nenhuma peça substituída']
     garantia: '',                  // prazo e cobertura
     preco: '',                     // ex.: 'R$ 0.000'
     disponibilidade: 'Disponível', // Disponível | Reservado | Vendido
     foto: '',                      // ex.: 'assets/renew/aparelhos/nome.webp' (foto do próprio aparelho)
   },
*/
window.DARK_SMART_RENEW = {
  linhas: [
    { id: 'iphone-13', marca: 'Apple', nome: 'iPhone 13' },
    { id: 'iphone-14', marca: 'Apple', nome: 'iPhone 14' },
    { id: 'iphone-15', marca: 'Apple', nome: 'iPhone 15' },
    { id: 'galaxy-ultra', marca: 'Samsung', nome: 'Galaxy Ultra' },
  ],
  aparelhos: [],
};
