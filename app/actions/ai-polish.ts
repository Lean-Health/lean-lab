'use server'

import OpenAI from 'openai';

export async function polishTextAction(text: string) {
  // 1. Recupera la chiave
  const apiKey = process.env.OPENAI_API_KEY;

  // 2. Debug: Vediamo se c'è nel terminale (senza mostrarla tutta per sicurezza)
  console.log("🔑 Verifica Chiave OpenAI:", apiKey ? `Presente (${apiKey.substring(0, 5)}...)` : "❌ ASSENTE");

  // 3. Se manca, restituisci il testo originale invece di crashare
  if (!apiKey) {
    console.error("⚠️ ERRORE CRITICO: La variabile OPENAI_API_KEY non è stata caricata.");
    return text; 
  }

  // 4. Inizializza OpenAI SOLO ORA (dentro la funzione)
  const openai = new OpenAI({
    apiKey: apiKey,
  });

  if (!text || text.trim().length < 3) return text;

  console.log("🚀 Invio richiesta a GPT-4o-mini...");

  const systemPrompt = `Sei un correttore bozze medico rigoroso. Il tuo unico scopo è migliorare la forma grammaticale e lessicale.

REGOLE OBBLIGATORIE (Zero-Hallucination):

1. NON aggiungere MAI informazioni non presenti nel testo originale. Nemmeno se sembrano ovvie.

2. Se mancano le misure, NON inventarle. Se mancano i margini, NON citarli.

3. Trasforma termini colloquiali in medici (es. "buco" -> "cavità", "rosso" -> "iperemico"), ma non alterare il significato clinico.

4. Output SOLO il testo riscritto. Nessun preambolo.

ESEMPI:

Input: "nevo atipico"
Output CORRETTO: "Nevo con caratteri di atipia."
Output VIETATO: "Nevo con caratteri di atipia, margini indenni." (margini inventati - NON fare mai così)`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: text },
      ],
      temperature: 0,
      top_p: 0.1,
    });

    const polishedText = completion.choices[0].message.content;
    console.log("✅ Risposta ricevuta!");
    return polishedText || text;

  } catch (error) {
    console.error("❌ Errore durante la chiamata OpenAI:", error);
    return text;
  }
}