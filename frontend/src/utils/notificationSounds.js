const sounds = {
  message: new Audio("/sounds/message.wav"),
  social: new Audio("/sounds/social.wav"),
  call: new Audio("/sounds/call.wav"),
};

Object.values(sounds).forEach((audio) => {
  audio.preload = "auto";
  audio.volume = 0.7;
});

export const playNotificationSound = (type) => {
  const audio = sounds[type];

  if (!audio) return;

  audio.pause();
  audio.currentTime = 0;

  audio.play().catch((error) => {
    console.warn("Notification sound blocked:", error);
  });
};

export const unlockNotificationSounds = async () => {
  for (const audio of Object.values(sounds)) {
    try {
      audio.muted = true;
      audio.currentTime = 0;

      await audio.play();

      audio.pause();
      audio.currentTime = 0;
      audio.muted = false;
    } catch (error) {
      audio.muted = false;
      console.warn("Audio unlock failed:", error);
    }
  }
};