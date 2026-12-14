
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const show = (el) => el && el.classList.remove("hidden");
  const hide = (el) => el && el.classList.add("hidden");

  // NAVIGATION
  const pages = {
    chat: "AI Chat",
    teacher: "Teacher Corner",
    voice: "Voice Studio",
    puzzles: "Puzzles & Fun",
    media: "Media Manager",
    music: "Music Player",
    owner: "Owner Panel"
  };

  function openSection(name) {
    if (!pages[name]) return;

    document.querySelectorAll(".page").forEach(el =>
      el.classList.remove("active")
    );

    document.querySelectorAll(".nav-item").forEach(el => {
      el.classList.toggle("active", el.dataset.section === name);
    });

    $("section-" + name)?.classList.add("active");

    if ($("pageTitle")) {
      $("pageTitle").textContent = pages[name];
    }

    $("sidebar")?.classList.remove("open");
  }

  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () =>
      openSection(button.dataset.section)
    );
  });

  $("menuBtn")?.addEventListener("click", () =>
    $("sidebar")?.classList.toggle("open")
  );

  $("profileBtn")?.addEventListener("click", () =>
    openSection("owner")
  );

  $("newChatBtn")?.addEventListener("click", () => {
    $("chatMessages")?.replaceChildren();
    show($("welcome"));

    if ($("messageInput")) {
      $("messageInput").value = "";
      $("messageInput").focus();
    }

    openSection("chat");
  });

  $("logoutBtn")?.addEventListener("click", async () => {
    try {
      await fetch("/logout", { method: "POST" });
    } catch (_) {}

    window.location.href = "/";
  });

  // CHAT
  function addMessage(role, message) {
    const container = $("chatMessages");
    if (!container) return null;

    const wrapper = document.createElement("div");
    wrapper.className = "message " +
      (role === "user" ? "user-message" : "assistant-message");

    const heading = document.createElement("strong");
    heading.textContent = role === "user" ? "You" : "Aarav AI";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    wrapper.append(heading, paragraph);
    container.appendChild(wrapper);
    container.scrollTop = container.scrollHeight;

    return paragraph;
  }

  async function sendPrompt(prompt) {
    const message = String(prompt || "").trim();
    if (!message) return;

    hide($("welcome"));
    addMessage("user", message);

    if ($("messageInput")) {
      $("messageInput").value = "";
    }

    const reply = addMessage("assistant", "Thinking...");
    const sendButton =
      $("chatForm")?.querySelector('button[type="submit"]');

    if (sendButton) sendButton.disabled = true;

    try {
      const response = await fetch("/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ message })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || data.message || "Request failed."
        );
      }

      if (reply) {
        reply.textContent =
          data.reply ||
          data.response ||
          data.message ||
          "No reply was returned.";
      }

    } catch (error) {
      if (reply) {
        reply.textContent =
          "Sorry, an error occurred: " + error.message;
      }

    } finally {
      if (sendButton) sendButton.disabled = false;

      $("messageInput")?.focus();

      if ($("chatMessages")) {
        $("chatMessages").scrollTop =
          $("chatMessages").scrollHeight;
      }
    }
  }

  $("chatForm")?.addEventListener("submit", event => {
    event.preventDefault();
    sendPrompt($("messageInput")?.value);
  });

  $("messageInput")?.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      $("chatForm")?.requestSubmit();
    }
  });

  document.querySelectorAll(".suggestion").forEach(button => {
    button.addEventListener("click", () =>
      sendPrompt(button.dataset.prompt)
    );
  });

  document.querySelectorAll(".lesson-btn").forEach(button => {
    button.addEventListener("click", () => {
      openSection("chat");

      sendPrompt(
        "Act as a friendly Grade 7 CBSE teacher. Teach me " +
        (button.dataset.topic || "this topic") +
        " step by step with simple examples, then ask me 3 practice questions."
      );
    });
  });

  // VOICE STUDIO
  let voices = [];
  const voiceSelect = $("voiceSelect");

  function refreshVoices() {
    if (!("speechSynthesis" in window) || !voiceSelect) return;

    const previous = voiceSelect.value;
    voices = window.speechSynthesis.getVoices();

    voiceSelect.replaceChildren(
      new Option("Default device voice", "")
    );

    voices.forEach((voice, index) => {
      voiceSelect.add(
        new Option(
          voice.name + " (" + voice.lang + ")",
          String(index)
        )
      );
    });

    if (previous && Number(previous) < voices.length) {
      voiceSelect.value = previous;
    }
  }

  if ("speechSynthesis" in window) {
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  }

  [
    ["voiceSpeed", "speedValue"],
    ["voicePitch", "pitchValue"],
    ["voiceVolume", "volumeValue"]
  ].forEach(([sliderId, outputId]) => {
    const slider = $(sliderId);
    const output = $(outputId);

    const update = () => {
      if (slider && output) {
        output.textContent = slider.value;
      }
    };

    slider?.addEventListener("input", update);
    update();
  });

  $("speakBtn")?.addEventListener("click", () => {
    if (!("speechSynthesis" in window)) {
      alert("Text-to-speech is not supported in this browser.");
      return;
    }

    const text = $("voiceText")?.value.trim();
    if (!text) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);
    const selected = voiceSelect?.value;

    if (selected !== "" && voices[Number(selected)]) {
      speech.voice = voices[Number(selected)];
    }

    speech.rate = Number($("voiceSpeed")?.value || 1);
    speech.pitch = Number($("voicePitch")?.value || 1);
    speech.volume = Number($("voiceVolume")?.value || 1);

    window.speechSynthesis.speak(speech);
  });

  $("stopSpeakBtn")?.addEventListener("click", () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  });

  // PUZZLES AND RIDDLES
  const riddles = [
    ["What has keys but can't open locks?", "A piano!"],
    ["What gets wetter the more it dries?", "A towel!"],
    ["What has a face and two hands but no arms or legs?", "A clock!"],
    ["What must be broken before you can use it?", "An egg!"],
    ["I am tall when young and short when old. What am I?", "A candle!"],
    ["What has one eye but cannot see?", "A needle!"]
  ];

  let riddleIndex = 0;

  $("revealRiddle")?.addEventListener("click", () =>
    show($("riddleAnswer"))
  );

  $("nextRiddle")?.addEventListener("click", () => {
    riddleIndex = (riddleIndex + 1) % riddles.length;

    if ($("riddleQuestion")) {
      $("riddleQuestion").textContent =
        riddles[riddleIndex][0];
    }

    if ($("riddleAnswer")) {
      $("riddleAnswer").textContent =
        riddles[riddleIndex][1];
    }

    hide($("riddleAnswer"));
  });

  const jokes = [
    "Why did the computer go to the doctor? It had a virus!",
    "Why was the maths book sad? It had too many problems.",
    "What do you call a bear with no teeth? A gummy bear!",
    "Why did the student eat their homework? The teacher said it was a piece of cake!",
    "What is a computer's favourite snack? Microchips!"
  ];

  $("newJoke")?.addEventListener("click", () => {
    if ($("jokeText")) {
      $("jokeText").textContent =
        jokes[Math.floor(Math.random() * jokes.length)];
    }
  });

  // MEDIA MANAGER
  let mediaUrls = [];

  $("mediaFiles")?.addEventListener("change", event => {
    mediaUrls.forEach(url => URL.revokeObjectURL(url));
    mediaUrls = [];

    const preview = $("mediaPreview");
    if (!preview) return;

    preview.replaceChildren();

    Array.from(event.target.files || []).forEach(file => {
      const url = URL.createObjectURL(file);
      mediaUrls.push(url);

      const card = document.createElement("div");
      card.className = "media-item";

      const filename = document.createElement("p");
      filename.textContent = file.name;

      if (file.type.startsWith("image/")) {
        const img = document.createElement("img");
        img.src = url;
        img.alt = file.name;
        card.appendChild(img);

      } else if (file.type.startsWith("video/")) {
        const video = document.createElement("video");
        video.src = url;
        video.controls = true;
        video.playsInline = true;
        card.appendChild(video);
      }

      card.appendChild(filename);
      preview.appendChild(card);
    });
  });

  // MUSIC PLAYER
  let audioUrls = [];

  $("audioFiles")?.addEventListener("change", event => {
    audioUrls.forEach(url => URL.revokeObjectURL(url));
    audioUrls = [];

    const list = $("trackList");
    if (!list) return;

    list.replaceChildren();

    Array.from(event.target.files || []).forEach((file, index) => {
      const url = URL.createObjectURL(file);
      audioUrls.push(url);

      const track = document.createElement("button");
      track.type = "button";
      track.className = "track-button";
      track.textContent = (index + 1) + ". " + file.name;

      track.addEventListener("click", () => {
        const player = $("audioPlayer");
        if (!player) return;

        player.src = url;

        player.play().catch(() => {
          alert("This audio file could not be played by your browser.");
        });
      });

      list.appendChild(track);
    });
  });

  // OWNER PANEL
  function setOwnerUnlocked(unlocked, notice) {
    if (unlocked) {
      hide($("ownerLoginCard"));
      show($("ownerUnlocked"));
    } else {
      show($("ownerLoginCard"));
      hide($("ownerUnlocked"));
    }

    if (notice && $("ownerNotice")) {
      $("ownerNotice").textContent = notice;
    }
  }

  async function checkOwnerStatus() {
    try {
      const response = await fetch("/owner/status");
      const data = await response.json();

      setOwnerUnlocked(
        response.ok && Boolean(data.unlocked)
      );

    } catch (_) {
      setOwnerUnlocked(false);
    }
  }

  $("ownerLoginBtn")?.addEventListener("click", async () => {
    const password = $("ownerPassword")?.value || "";

    if (!password) {
      if ($("ownerNotice")) {
        $("ownerNotice").textContent =
          "Please enter the owner password.";
      }
      return;
    }

    const button = $("ownerLoginBtn");
    if (button) button.disabled = true;

    try {
      const response = await fetch("/owner/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ password })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Owner login failed.");
      }

      if ($("ownerPassword")) {
        $("ownerPassword").value = "";
      }

      setOwnerUnlocked(true, "Owner panel unlocked.");

    } catch (error) {
      setOwnerUnlocked(false, error.message);

    } finally {
      if (button) button.disabled = false;
    }
  });

  $("ownerPassword")?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      $("ownerLoginBtn")?.click();
    }
  });

  $("ownerLogoutBtn")?.addEventListener("click", async () => {
    try {
      await fetch("/owner/logout", { method: "POST" });
    } catch (_) {}

    setOwnerUnlocked(false, "Owner panel locked.");
  });

  checkOwnerStatus();

})();
