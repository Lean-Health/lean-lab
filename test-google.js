const { GoogleGenerativeAI } = require("@google/generative-ai");

// INCOLLA QUI LA TUA CHIAVE PER IL TEST (copiala da .env.local)
const API_KEY = "AIzaSyCRQQZSfpGvKt4kLXpZE3rpRSZuJAinO4U";

const genAI = new GoogleGenerativeAI(API_KEY);

async function listModels() {
  try {
    console.log("📡 Contatto Google AI...");
    // Trucco: non esiste un metodo diretto semplice nell'SDK node per listare, 
    // quindi proviamo a inizializzare il modello più sicuro del mondo.
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    const prompt = "Hello";
    const result = await model.generateContent(prompt);
    const response = await result.response;
    console.log("✅ SUCCESSO! Il modello 'gemini-1.5-flash' funziona!");
    console.log("Risposta di prova:", response.text());
  } catch (error) {
    console.error("❌ ERRORE:", error.message);
    if (error.response) {
        console.error("Dettagli:", error.response);
    }
  }
}

listModels();