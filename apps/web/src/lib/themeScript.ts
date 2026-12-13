/** Compartilhado entre o servidor (layout) e o cliente (lib/theme.ts). */
export const TEMA_KEY = "pulso-tema";
export const TEMA_CLASSE = "tema-claro";

/** Roda no <head> antes da página aparecer: aplica o tema salvo sem "piscar". */
export const TEMA_SCRIPT = `try{if(localStorage.getItem("${TEMA_KEY}")==="claro"){document.documentElement.classList.add("${TEMA_CLASSE}");document.documentElement.style.colorScheme="light"}}catch(e){}`;
