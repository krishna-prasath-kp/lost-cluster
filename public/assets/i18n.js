// The explanation and the way home, in three languages.

export const TEXT = {
  en: {
    headline: "This page isn’t on the disk.",
    before: "There’s no page at ",
    after: ". The address may be mistyped, or the page may have moved.",
    home: "Go to the home page",
    back: "Go back",
    maybe: "Did you mean",
  },
  ta: {
    headline: "இந்தப் பக்கம் இந்த வட்டில் இல்லை.",
    before: "நீங்கள் கேட்ட ",
    after: " என்ற முகவரியில் எந்தப் பக்கமும் இல்லை. முகவரி தவறாகத் தட்டச்சு செய்யப்பட்டிருக்கலாம், அல்லது பக்கம் வேறு இடத்திற்கு மாறியிருக்கலாம்.",
    home: "முகப்புப் பக்கத்திற்குச் செல்லுங்கள்",
    back: "திரும்பிச் செல்லுங்கள்",
    maybe: "நீங்கள் தேடியது இதுவா:",
  },
  hi: {
    headline: "यह पेज इस डिस्क पर नहीं है।",
    before: "आपने जो पता खोला, ",
    after: ", उस पर कोई पेज नहीं है। हो सकता है पता गलत टाइप हुआ हो, या पेज कहीं और चला गया हो।",
    home: "होम पेज पर जाएँ",
    back: "वापस जाएँ",
    maybe: "क्या आप यह ढूँढ रहे थे:",
  },
};

export function applyLanguage(container, language) {
  const strings = TEXT[language] ?? TEXT.en;
  container.lang = language;
  for (const node of container.querySelectorAll("[data-text]")) {
    node.textContent = strings[node.dataset.text];
  }
}
