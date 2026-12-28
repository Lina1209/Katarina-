/**
 * Живой аватар Катарины
 * Дыхание, синхрон с голосом, настроение, микродвижения.
 */
(() => {
  const avatar = document.getElementById("avatar");
  const video = document.getElementById("avatarVideo");
  const status = document.getElementById("status");
  if (!avatar) return;

  let breathing = true;
  function startBreathing() {
    if (!breathing) return;
    avatar.style.transition = "transform 3.2s ease-in-out";
    avatar.style.transform = "scale(1.008) translateY(-2px)";
    setTimeout(() => {
      if (breathing) avatar.style.transform = "scale(1) translateY(0)";
    }, 1600);
  }
  setInterval(startBreathing, 3200);
  startBreathing();

  const moods = {
    calm:    { filter: "none", speed: 1 },
    happy:   { filter: "brightness(1.08) saturate(1.12)", speed: 1.05 },
    thinking:{ filter: "hue-rotate(8deg) brightness(0.97)", speed: 0.92 },
    curious: { filter: "brightness(1.04) sepia(0.08)", speed: 1 },
    warm:    { filter: "brightness(1.03) saturate(1.06)", speed: 0.98 }
  };

  window.KatarinaAvatar = {
    setMood(mood = "calm") {
      const m = moods[mood] || moods.calm;
      avatar.style.filter = m.filter;
      if (video) video.playbackRate = m.speed;
      avatar.dataset.mood = mood;
    },
    speak() {
      avatar.classList.add("speaking");
      breathing = false;
      avatar.style.transform = "scale(1.012)";
      status.textContent = "Говорю…";
    },
    listen() {
      avatar.classList.remove("speaking");
      avatar.classList.add("listening");
      status.textContent = "Слушаю…";
    },
    idle() {
      avatar.classList.remove("speaking", "listening");
      breathing = true;
      status.textContent = "Слушаю…";
      this.setMood("calm");
    },
    nod() {
      avatar.classList.add("nod");
      setTimeout(() => avatar.classList.remove("nod"), 800);
    },
    tilt() {
      avatar.classList.add("tilt");
      setTimeout(() => avatar.classList.remove("tilt"), 1100);
    }
  };

  const originalSpeak = window.speechSynthesis?.speak;
  if (originalSpeak) {
    window.speechSynthesis.speak = function(utter) {
      window.KatarinaAvatar.speak();
      utter.onend = () => window.KatarinaAvatar.idle();
      return originalSpeak.apply(this, arguments);
    };
  }

  setInterval(() => {
    if (Math.random() < 0.15 && !avatar.classList.contains("speaking")) {
      Math.random() < 0.5 ? window.KatarinaAvatar.nod() : window.KatarinaAvatar.tilt();
    }
  }, 8000);

  console.log("Avatar life module loaded");
})();
