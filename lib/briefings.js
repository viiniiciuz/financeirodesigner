// Tipos de briefing e perguntas sugeridas para começar mais rápido
export const TIPOS_BRIEFING = ["Identidade visual", "Site institucional", "Landing page", "Social media", "Vídeo", "Outro"];

export const TIPOS_PERGUNTA = [
  { value: "texto", label: "Resposta curta" },
  { value: "texto_longo", label: "Resposta longa" },
  { value: "escolha", label: "Escolha única" },
  { value: "caixas", label: "Várias escolhas" },
  { value: "anexo", label: "Anexo (cliente envia arquivos)" },
];
export const TEM_OPCOES = (tipo) => tipo === "escolha" || tipo === "caixas";

export const novoId = () => Math.random().toString(36).slice(2, 10);
const p = (texto, tipo = "texto_longo", obrigatoria = true, opcoes) => ({ id: novoId(), texto, tipo, obrigatoria, ...(opcoes ? { opcoes } : {}) });

// Título e mensagem que já vêm preenchidos em cada modelo
export const MODELO_INFO = {
  "Identidade visual": { titulo: "Briefing da Marca", descricao: "Descreva as informações de como quer sua marca!" },
};

export function perguntasSugeridas(tipo) {
  switch (tipo) {
    // Briefing da Marca (modelo do Vinicius, vindo do Google Forms)
    case "Identidade visual": return [
      p("Me fale um pouco da sua empresa: do que ela se trata? Quais são os produtos/serviços oferecidos? Há quanto tempo existe? Qual sua missão, visão e valores?"),
      p("Qual será o nome da marca?", "texto", false),
      p("Sobre os clientes: descreva o máximo possível sobre eles (gênero, idade, região, poder aquisitivo etc.)", "texto_longo", false),
      p("Qual mensagem sua marca vai transmitir para o público? Ex.: Somos populares, porém informativos e intelectuais.", "texto_longo", false),
      p("Qual mensagem sua marca não vai transmitir para o público? Ex.: Não somos conservadores ou engraçados.", "texto_longo", false),
      p("Sobre seus concorrentes: liste seus concorrentes locais, regionais e/ou mundiais.", "texto_longo", false),
      p("O que te difere dos seus concorrentes?", "texto_longo", false),
      p("Características da marca", "caixas", true, ["Moderno", "Minimalista", "Sério", "Conservador", "Descontraído", "Pesado", "Nenhuma dessas opções"]),
      p("Complete ou descreva outras características:", "texto_longo", false),
      p("Como gostaria a marca?", "escolha", false, ["Logo + nome da marca", "Somente o nome da marca", "Iniciais do nome", "Nenhuma dessas opções"]),
      p("Quais cores quer na sua marca?", "texto_longo", true),
      p("Quais cores NÃO quer na sua marca?", "texto_longo", false),
      p("Que tipo de tipografia gostaria na sua marca?", "escolha", false, ["Sans Serif (não serifadas)", "Serif (serifadas)", "Slab Serif (serifadas egípcias)", "Script (caligráficas)", "Decorativas"]),
      p("Caso tenha, envie um modelo de como quer sua marca!", "anexo", false),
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

// ---------- Aparência do formulário ----------
export const CORES_DESTAQUE = ["#2563EB", "#7C3AED", "#DB2777", "#EA580C", "#16A34A", "#0891B2", "#111827"];
export const IDIOMAS = [["pt", "Português"], ["en", "English"], ["es", "Español"]];
export const FORMATOS = [
  { value: "passo", label: "Passo a passo", sub: "Uma pergunta por tela" },
  { value: "conversa", label: "Conversa", sub: "Perguntas em formato de chat" },
];

// Textos da página pública em cada idioma (as perguntas ficam como você escreveu)
export const TEXTOS = {
  pt: { assistente: "Assistente do {nome}", assistenteSo: "Assistente", perguntas: "perguntas", min: "min", privado: "Respostas privadas", comecar: "Começar", antes: "Antes de começar, como podemos te chamar?", nome: "Seu nome", email: "Seu e-mail", voltar: "Voltar", proximo: "Próximo", enviar: "Enviar respostas", enviando: "Enviando…", de: "de", obrigatoria: "Esta pergunta é obrigatória.", preenchaNome: "Preencha seu nome.", anexar: "Anexar arquivos", anexoInfo: "PDF, imagens ou ZIP · até 10 MB cada", pular: "Pular", obrigado: "Respostas enviadas!", obrigadoSub: "Obrigado! Já recebemos tudo e vamos começar a trabalhar no seu projeto.", indisponivel: "Este briefing não está disponível.", indisponivelSub: "Confira o link com quem te enviou.", digite: "Digite sua resposta…", ola: "Olá", chatInicio: "Vou te fazer algumas perguntas rápidas. Primeiro: qual é o seu nome?", chatEmail: "Prazer! Qual o seu e-mail? (opcional)", chatFim: "Pronto, é só isso! Confira e envie suas respostas.", confirmar: "Confirmar", erroEnvio: "Não foi possível enviar. Tente de novo.", muitas: "Muitas respostas em pouco tempo. Tente de novo mais tarde.", tipoArq: "envie PDF, imagem (PNG, JPG, WEBP) ou ZIP.", grande: "passa de 10 MB." },
  en: { assistente: "{nome}'s assistant", assistenteSo: "Assistant", perguntas: "questions", min: "min", privado: "Private answers", comecar: "Start", antes: "Before we start, what should we call you?", nome: "Your name", email: "Your e-mail", voltar: "Back", proximo: "Next", enviar: "Send answers", enviando: "Sending…", de: "of", obrigatoria: "This question is required.", preenchaNome: "Please fill in your name.", anexar: "Attach files", anexoInfo: "PDF, images or ZIP · up to 10 MB each", pular: "Skip", obrigado: "Answers sent!", obrigadoSub: "Thank you! We got everything and will start working on your project.", indisponivel: "This briefing is not available.", indisponivelSub: "Check the link with whoever sent it.", digite: "Type your answer…", ola: "Hi", chatInicio: "I'll ask you a few quick questions. First: what's your name?", chatEmail: "Nice to meet you! What's your e-mail? (optional)", chatFim: "That's it! Review and send your answers.", confirmar: "Confirm", erroEnvio: "Could not send. Please try again.", muitas: "Too many answers in a short time. Try again later.", tipoArq: "send PDF, image (PNG, JPG, WEBP) or ZIP.", grande: "is over 10 MB." },
  es: { assistente: "Asistente de {nome}", assistenteSo: "Asistente", perguntas: "preguntas", min: "min", privado: "Respuestas privadas", comecar: "Comenzar", antes: "Antes de empezar, ¿cómo te llamamos?", nome: "Tu nombre", email: "Tu e-mail", voltar: "Volver", proximo: "Siguiente", enviar: "Enviar respuestas", enviando: "Enviando…", de: "de", obrigatoria: "Esta pregunta es obligatoria.", preenchaNome: "Completa tu nombre.", anexar: "Adjuntar archivos", anexoInfo: "PDF, imágenes o ZIP · hasta 10 MB cada uno", pular: "Saltar", obrigado: "¡Respuestas enviadas!", obrigadoSub: "¡Gracias! Ya recibimos todo y vamos a empezar tu proyecto.", indisponivel: "Este briefing no está disponible.", indisponivelSub: "Revisa el enlace con quien te lo envió.", digite: "Escribe tu respuesta…", ola: "Hola", chatInicio: "Te haré algunas preguntas rápidas. Primero: ¿cómo te llamas?", chatEmail: "¡Mucho gusto! ¿Cuál es tu e-mail? (opcional)", chatFim: "¡Listo! Revisa y envía tus respuestas.", confirmar: "Confirmar", erroEnvio: "No se pudo enviar. Inténtalo de nuevo.", muitas: "Demasiadas respuestas en poco tiempo. Inténtalo más tarde.", tipoArq: "envía PDF, imagen (PNG, JPG, WEBP) o ZIP.", grande: "supera 10 MB." },
};
