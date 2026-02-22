const API_KEY = "AIzaSyCRQQZSfpGvKt4kLXpZE3rpRSZuJAinO4U"; // <--- Incolla qui la chiave da .env.local

async function checkModels() {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`;
  
  console.log("🔍 Chiedo a Google la lista dei modelli...");
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.error) {
      console.error("❌ Errore API:", data.error.message);
      return;
    }

    if (!data.models) {
      console.log("⚠️ Nessun modello trovato. La lista è vuota.");
      return;
    }

    console.log("✅ Modelli disponibili per te:");
    data.models.forEach(m => {
      // Filtriamo solo quelli che generano contenuto
      if (m.supportedGenerationMethods.includes("generateContent")) {
        console.log(`- ${m.name.replace("models/", "")}`);
      }
    });

  } catch (err) {
    console.error("❌ Errore di rete:", err);
  }
}

checkModels();