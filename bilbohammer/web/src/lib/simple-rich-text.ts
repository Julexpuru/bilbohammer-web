// Formato emitido por RichTextEditor. Solo se admiten etiquetas sin atributos.
export function simpleRichText(value: string, rich: boolean) {
  if (!rich) return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
  return value.split(/(<\/?(?:b|i|u|strong|em|div|p|ol|ul|li|br)>)/gi)
    .map((part, i) => i % 2 ? part : part.replace(/</g, "&lt;").replace(/>/g, "&gt;")).join("");
}
