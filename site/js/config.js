/* ==========================================================
   CONFIGURAÇÃO DA DARK SMART
   Este é o único arquivo que você precisa mexer no dia a dia.
   Salve e envie de novo para a hospedagem. Não precisa refazer o site.
   ========================================================== */
window.DARK_SMART = {

  // "PRE_LAUNCH" = mostra "Em breve em Ribeirão Preto" e leva ao Instagram
  // "ACTIVE"     = libera pedidos de orçamento pelo WhatsApp
  modo: "PRE_LAUNCH",

  // Só números, com 55 e DDD. Exemplo de formato: 55 + 16 + número.
  // Enquanto estiver vazio, o envio do orçamento fica bloqueado com aviso.
  whatsapp: "",

  instagram: "darksmart_",

  // Logo oficial. Coloque os arquivos na pasta "assets" e escreva o caminho.
  // Enquanto estiver vazio, aparece o nome escrito em texto.
  logoHorizontal: "",   // exemplo: "assets/logo.svg"
  logoSimbolo: "",      // exemplo: "assets/simbolo-ds.svg" (monograma DS)

  // Permite ver o modo ACTIVE antes da hora, abrindo o site com #previa no fim.
  permitirPrevia: true
};
