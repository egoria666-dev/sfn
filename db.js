// База данных Samsung Fun Club (файлы и общий чат)
window.FUNCLUB_DB = {
  // Настройки облачной синхронизации (оставь пустым, чтобы создать общую базу автоматически)
  CLOUD_BIN_ID: "",

  // Предзагруженные файлы в базе (можешь добавлять свои прямо на сайте и экспортировать обновленный db.js)
  files: [
    {
      id: 1,
      title: "Bounce Tales (220x176)",
      category: "GAME",
      filename: "bounce_tales_e2222.jar",
      size_kb: 245,
      downloads: 18,
      has_jad: true,
      midlet_name: "Bounce Tales",
      midlet_vendor: "Nokia / Samsung Port",
      midlet_version: "1.0.5",
      desc: "Классический платформер, идеально идет на экране 220x176.",
      data_b64: ""
    },
    {
      id: 2,
      title: "Opera Mini 4.4 Mod E2222",
      category: "APP",
      filename: "opera_mini_44.jar",
      size_kb: 132,
      downloads: 42,
      has_jad: true,
      midlet_name: "Opera Mini",
      midlet_vendor: "Opera Software",
      midlet_version: "4.4",
      desc: "Быстрый браузер с поддержкой HTTPS и сжатием трафика.",
      data_b64: ""
    },
    {
      id: 3,
      title: "Windows XP Classic Theme",
      category: "THEME",
      filename: "winxp_e2222.smt",
      size_kb: 98,
      downloads: 11,
      has_jad: false,
      midlet_name: "WinXP Theme",
      midlet_vendor: "FunClub",
      midlet_version: "1.0",
      desc: "Ретро-тема в стиле Windows XP для Samsung GT-E2222.",
      data_b64: ""
    }
  ],

  // Сообщения общего анонимного чата
  chat: [
    {
      nick: "Admin_E2222",
      msg: "Добро пожаловать в обновленный Samsung Fun Club! База db.js подключена.",
      time: "14:00"
    },
    {
      nick: "QWERTY_Fan",
      msg: "Всем привет! Ждем загрузки новых игр 220x176 и тем .smt!",
      time: "14:15"
    }
  ]
};
