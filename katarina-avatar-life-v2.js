/**
 * Живой аватар v2 — тонкая синхронизация и эмоции по тексту
 */
(() => {
  const avatar = document.getElementById("avatar");
  const video = document.getElementById("avatarVideo");
  const status = document.getElementById("status");
  if (!avatar || !window.KatarinaAvatar) return;

  let breathIntensity = 1;
  window.KatarinaAvatar.setBreathIntensity = (level = 1) => {
    breathIntensity = Math.max(0.4, Math.min(1.6, level));
  };

  window.KatarinaAvatar.reactToText = (text = "") => {
    const t = text.toLowerCase();
    if (/рад|счастлив|отлично|ура|здорово|люблю|прекрасно/.test(t)) {
      window.KatarinaAvatar.setMood("happy");
      window.KatarinaAvatar.setBreathIntensity(1.2);
    } else if (/думаю|подумаю|интересно|почему|как|вопрос/.test(t)) {
      window.KatarinaAvatar.setMood("thinking");
      window.KatarinaAvatar.setBreathIntensity(0.85);
    } else if (/извини|жаль|грустн|печаль|сожалею/.test(t)) {
      window.KatarinaAvatar.setMood("calm");
      window.KatarinaAvatar.setBreathIntensity(0.7);
    } else if (/спасибо|пожалуйста|рад помочь|всегда/.test(t)) {
      window.KatarinaAvatar.setMood("warm");
      window.KatarinaAvatar.setBreathIntensity(1.05);
    } else {
      window.KatarinaAvatar.setMood("calm");
      window.KatarinaAvatar.setBreathIntensity(1);
    }
  };

  const originalSpeak = window.KatarinaAvatar.speak;
  window.KatarinaAvatar.speak = function() {
    originalSpeak.call(this);
    let i = 0;
    const talk = setInterval(() => {
      if (!avatar.classList.contains("speaking")) return clearInterval(talk);
      avatar.style.transform = `scale(${1.008 + Math.sin(i) * 0.004}) translateY(${Math.sin(i * 0.7) * 1}px)`;
      i += 0.4;
    }, 120);
    avatar._talkInterval = talk;
  };

  const originalIdle = window.KatarinaAvatar.idle;
  window.KatarinaAvatar.idle = function() {
    if (avatar._talkInterval) clearInterval(avatar._talkInterval);
    originalIdle.call(this);
  };

  console.log("Avatar life v2 loaded");
})();
