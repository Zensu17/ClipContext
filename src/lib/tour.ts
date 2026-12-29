export async function startClipContextTour(isId: boolean, hasClip: boolean) {
  const [{ driver }] = await Promise.all([
    import("driver.js"),
    import("driver.js/dist/driver.css"),
  ]);

  const steps = hasClip
    ? [
        {
          element: '[data-tour="sidebar"]',
          popover: {
            title: isId ? "1. Library Klip" : "1. Clip Library",
            description: isId
              ? "Semua rekaman & video impor Anda tersimpan di sini. Gunakan pencarian cepat atau filter tag."
              : "All recorded and imported clips live here. Use instant search or tag filters.",
          },
        },
        {
          element: '[data-tour="stage"]',
          popover: {
            title: isId ? "2. Player & Preview Subtitle" : "2. Player & Live Caption Preview",
            description: isId
              ? "Klik video untuk Play/Pause (atau tekan Space). Subtitle bisa di-drag naik/turun langsung di layar!"
              : "Click video to Play/Pause (or press Space). Drag captions up/down directly on screen!",
          },
        },
        {
          element: '[data-tour="timeline"]',
          popover: {
            title: isId ? "3. Timeline Interaktif" : "3. Interactive Timeline",
            description: isId
              ? "Klik untuk lompat waktu, tekan Split (S) untuk memotong bagian, dan gunakan Undo/Redo kapan saja."
              : "Click to scrub, press Split (S) to cut sections, and Undo/Redo anytime.",
          },
        },
        {
          element: '[data-tour="tabs"]',
          popover: {
            title: isId ? "4. 5 Menu Kerja Terpisah" : "4. 5 Separated Studio Tabs",
            description: isId
              ? "Transkrip, Gaya Subtitle (live preview di samping!), Edit Video, Export, dan Catatan AI — tanpa perlu scroll bolak-balik."
              : "Transcript, Subtitle Style (with side-by-side live preview!), Video Edit, Export, and Notes & AI — no scrolling back up.",
          },
        },
        {
          element: '[data-tour="settings"]',
          popover: {
            title: isId ? "5. Pengaturan & Model AI" : "5. Settings & AI Models",
            description: isId
              ? "Pilih mode Hemat (low-end), Seimbang, atau Studio, serta model transkrip Whisper terbaik (large-v3-turbo)."
              : "Choose Eco (low-end), Balanced, or Studio mode, plus the best Whisper model (large-v3-turbo).",
          },
        },
      ]
    : [
        {
          element: '[data-tour="sidebar"]',
          popover: {
            title: isId ? "Mulai dari Library Klip" : "Start in the Clip Library",
            description: isId
              ? "Klik Rekam Layar, Impor Video, atau langsung drag & drop file MP4/MKV/MOV/WebM ke jendela aplikasi."
              : "Click Record Screen, Import Video, or drag & drop an MP4/MKV/MOV/WebM file onto the window.",
          },
        },
        {
          element: '[data-tour="settings"]',
          popover: {
            title: isId ? "Sesuaikan Performa & AI" : "Tune Performance & AI",
            description: isId
              ? "Buka Pengaturan untuk memilih mode Hemat/Low-End atau akselerasi GPU NVIDIA & model large-v3-turbo."
              : "Open Settings to pick Eco/Low-End mode or NVIDIA GPU acceleration & large-v3-turbo.",
          },
        },
      ];

  const tour = driver({
    showProgress: true,
    allowClose: true,
    popoverClass: "clipcontext-tour",
    nextBtnText: isId ? "Lanjut" : "Next",
    prevBtnText: isId ? "Kembali" : "Back",
    doneBtnText: isId ? "Selesai" : "Done",
    steps,
  });

  tour.drive();
}
