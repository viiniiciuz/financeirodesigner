// Tipos de briefing e perguntas sugeridas para começar mais rápido
export const TIPOS_BRIEFING = ["Identidade visual", "Site institucional", "Landing page", "Social media", "Vídeo", "Outro"];

export const TIPOS_PERGUNTA = [
  { value: "texto", label: "Resposta curta" },
  { value: "texto_longo", label: "Resposta longa" },
  { value: "anexo", label: "Anexo (cliente envia arquivos)" },
];

export const novoId = () => Math.random().toString(36).slice(2, 10);
const p = (texto, tipo = "texto_longo", obrigatoria = true) => ({ id: novoId(), texto, tipo, obrigatoria });

export function perguntasSugeridas(tipo) {
  switch (tipo) {
    case "Identidade visual": return [
      p("Qual o nome da sua marca e o que ela faz?"), p("Quem é o seu público ideal?"), p("Quais marcas você admira e por quê?"),
      p("Quais cores representam a sua marca?", "texto", false), p("Qual o prazo ideal para o projeto?", "texto"),
      p("Envie referências visuais (logos, imagens, prints)", "anexo", false),
    ];
    case "Site institucional": return [
      p("Qual o nome da empresa e o que ela faz?"), p("Quais páginas o site precisa ter?"), p("Quais sites você usa como referência?"),
      p("Já tem domínio e hospedagem?", "texto"), p("Envie logo, fotos e textos que já tiver", "anexo", false),
    ];
    case "Landing page": return [
      p("O que a página vai vender ou divulgar?"), p("Quem é o público dessa oferta?"), p("Qual a ação principal (comprar, cadastrar, chamar no WhatsApp)?"),
      p("Quais páginas você usa como referência?", "texto_longo", false), p("Envie logo, fotos e materiais da oferta", "anexo", false),
    ];
    case "Social media": return [
      p("Quais redes sociais vamos cuidar?", "texto"), p("Quem é o seu público?"), p("Quantos posts por semana?", "texto"),
      p("Quais perfis você admira?", "texto_longo", false), p("Envie logo, fotos e identidade visual", "anexo", false),
    ];
    case "Vídeo": return [
      p("Qual o objetivo do vídeo?"), p("Onde o vídeo vai ser publicado?", "texto"), p("Qual a duração ideal?", "texto"),
      p("Tem roteiro ou referências?", "texto_longo", false), p("Envie os arquivos brutos ou referências", "anexo", false),
    ];
    default: return [p("Conte um pouco sobre o projeto"), p("Qual o prazo ideal?", "texto")];
  }
}

// Arquivos que o cliente pode mandar
export const ANEXO_EXTS = ["pdf", "png", "jpg", "jpeg", "webp", "zip"];
export const ANEXO_MAX_BYTES = 10 * 1024 * 1024; // 10 MB por arquivo
export const ANEXO_MAX_POR_PERGUNTA = 5;
