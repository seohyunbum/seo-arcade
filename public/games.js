// The game list. Every game lives in its own repo and is served from the same address
// (seohyunbum.github.io/<repo>/), so saves made there before are the same saves seen here.
//
// hold      how the phone is held: "port" (upright) or "land" (sideways)
// full      ask for full screen + rotation lock when the game starts (off for games with typing)
// skin      CSS added inside the game page: only hides things the arcade already does (install buttons)
// record    reads this phone's saved record; returns a short line or null. Must never throw or write.
// keep      what happens to progress when leaving, shown in the "나가기" sheet

const num = (ls, key) => {
  const n = Number(ls.getItem(key));
  return Number.isFinite(n) ? n : 0;
};
const json = (ls, key) => {
  try {
    const v = JSON.parse(ls.getItem(key));
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
};
const bits = (n) => {
  let c = 0;
  for (let v = n >>> 0; v; v >>>= 1) c += v & 1;
  return c;
};

export const GROUPS = [
  { id: "quick", title: "잠깐 한 판", hint: "몇 분이면 끝나요" },
  { id: "long", title: "오래 놀기", hint: "시간이 넉넉할 때 해요" },
];

export const GAMES = [
  {
    id: "squad",
    path: "/last_squard/",
    title: "라스트 스쿼드",
    line: "좋은 문을 골라 부대를 키워요",
    group: "quick",
    hold: "port",
    full: true,
    time: "한 판 1~3분",
    color: "#ffb52e",
    ink: "#2a1600",
    how: [
      ["👆", "화면을 좌우로 끌면 부대가 움직여요"],
      ["➕", "숫자가 커지는 문으로 지나가요"],
      ["🔫", "총은 저절로 쏴요"],
    ],
    keep: "깬 챕터와 모은 부품은 저절로 저장돼요. 달리던 판은 처음부터 다시 해요.",
    skin: "#btn-install,.install-btn,#install-btn{display:none!important}",
    record(ls) {
      const s = json(ls, "last-squad.save");
      const n = s && s.stars ? Object.values(s.stars).filter((v) => v >= 1).length : 0;
      return n ? `${n}챕터 돌파` : null;
    },
  },
  {
    id: "maze",
    path: "/Maze/",
    title: "손으로 그리는 미로",
    line: "선을 그어 출구까지 가요",
    group: "quick",
    hold: "port",
    full: true,
    time: "한 판 1~5분",
    color: "#f2efe6",
    ink: "#17132b",
    how: [
      ["✍️", "왼쪽 위 시작 칸에서 빨간 칸까지 손가락을 끌어요"],
      ["🧱", "검은 벽은 지나갈 수 없어요"],
      ["💡", "막히면 「정답 보기」를 눌러요"],
    ],
    keep: "가장 빠른 기록은 저절로 남아요.",
    skin: "#install{display:none!important}",
    record(ls) {
      let best = Infinity;
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (!k || !k.startsWith("maze.best.")) continue;
        const v = parseFloat(ls.getItem(k));
        if (v > 0 && v < best) best = v;
      }
      return Number.isFinite(best) ? `가장 빨리 ${best.toFixed(1)}초` : null;
    },
  },
  {
    id: "wave",
    path: "/wave-arena/",
    title: "웨이브 아레나",
    line: "포탑을 사고 합쳐 기지를 지켜요",
    group: "quick",
    hold: "land",
    full: true,
    time: "한 판 5~15분",
    color: "#59d38a",
    ink: "#04210f",
    how: [
      ["▶️", "「시작」을 누르면 적이 길을 따라와요"],
      ["🛒", "「상점」에서 포탑을 사서 끌어다 놓아요"],
      ["✨", "같은 레벨 포탑을 겹치면 더 세져요"],
    ],
    keep: "나가기 전에 게임 안의 「저장」을 누르면 이어서 할 수 있어요.",
    skin: "#btnInstall,#installBtn,#install{display:none!important}",
    record(ls) {
      const r = json(ls, "wavearena_records_v1");
      return r && r.bestLevel > 0 ? `최고 난이도 ${Math.floor(r.bestLevel)}` : null;
    },
  },
  {
    id: "mecha86",
    path: "/brick-86/",
    title: "86 브릭 메카",
    line: "로봇 조종석에서 도시를 지켜요",
    group: "quick",
    hold: "land",
    full: true,
    time: "한 판 3~10분",
    color: "#f0803c",
    ink: "#2b0f00",
    how: [
      ["🎬", "「1화 보기」는 만화, 「바로 조종하기」는 게임이에요"],
      ["🕹️", "왼쪽 동그라미로 걷고, 화면을 끌어 겨눠요"],
      ["🗡️", "🔫 기관총을 쏘고, 가까이 오면 🗡️ 칼로 베요"],
    ],
    keep: "가장 많이 쓰러뜨린 기록만 남아요.",
    skin: "",
    record(ls) {
      const n = num(ls, "brick86-best");
      return n ? `최고 ${n}대 쓰러뜨림` : null;
    },
  },
  {
    id: "village",
    path: "/YUNU_GAME/",
    title: "1인칭 야생 마을",
    line: "나무를 캐고 집을 짓고 모험해요",
    group: "long",
    hold: "land",
    full: true,
    time: "이어서 하는 모험",
    color: "#a6d65a",
    ink: "#142300",
    how: [
      ["🕹️", "왼쪽 동그라미로 걷고, 화면을 끌어 둘러봐요"],
      ["⚔️", "「공격」으로 나무를 캐고 싸워요"],
      ["📜", "퀘스트 칸에 다음 할 일이 나와요"],
    ],
    keep: "나갈 때 저절로 저장돼요. 다음에는 「불러오기」를 눌러요.",
    skin: "",
    record(ls) {
      const name = (ls.getItem("ai-game-lab:nickname-v1") || "").trim();
      return name ? `모험가 ${name}` : null;
    },
  },
  {
    id: "city",
    path: "/brick-city-defense/",
    title: "브릭 시티",
    line: "브릭 도시를 돌며 동물 친구를 사귀어요",
    group: "long",
    hold: "land",
    full: true,
    time: "마음껏 놀기",
    color: "#ff5a4d",
    ink: "#2a0300",
    how: [
      ["🕹️", "왼쪽 동그라미로 걷고, 화면을 끌어 둘러봐요"],
      ["✋", "✋ 로 공격하고 📜 로 두루마리 기술을 써요"],
      ["🤝", "브릭을 모아 동물에게 가면 친구가 돼요"],
    ],
    keep: "만난 동물 도감과 최고 점수는 저절로 저장돼요.",
    skin: "",
    record(ls) {
      const n = bits(num(ls, "brickdex-met-0")) + bits(num(ls, "brickdex-met-1"));
      return n ? `도감 ${n} / 36` : null;
    },
  },
  {
    id: "blaster",
    path: "/blaster/",
    title: "블래스터 공방",
    line: "나만의 장난감 블래스터를 만들어요",
    group: "long",
    hold: "port",
    full: true,
    time: "만들고 바로 쏘기",
    color: "#5aa9ff",
    ink: "#001633",
    how: [
      ["🧩", "「만들기」에서 부품을 고르고 모양을 바꿔요"],
      ["🎨", "「꾸미기」에서 색을 칠해요"],
      ["🎯", "「쏘기」와 「PVP」에서 시험해 봐요"],
    ],
    keep: "만든 블래스터는 저절로 보관함에 남아요.",
    skin: "",
    record(ls) {
      const s = json(ls, "blaster_lab_save_p1");
      const n = s && (Array.isArray(s.blasters) ? s.blasters : s.data?.blasters || []).length;
      return n ? `내 블래스터 ${n}개` : null;
    },
  },
  {
    id: "mafia",
    path: "/mafia-game/",
    title: "밤의 의회 마피아",
    line: "컴퓨터 11명 속에서 마피아를 찾아요",
    group: "long",
    hold: "port",
    full: false,
    time: "한 판 15분쯤",
    color: "#c8324b",
    ink: "#ffffff",
    how: [
      ["🎭", "먼저 내 직업을 몰래 확인해요"],
      ["🌙", "밤에 내 직업을 부르면 할 일을 골라요"],
      ["🗳️", "낮에는 이야기를 듣고 의심되는 사람에게 투표해요"],
    ],
    keep: "하던 판은 저장되지 않아요. 나가면 처음부터 해요.",
    skin: ".phone-exit{display:none!important}", // the arcade already has a leave button right above it
    record: () => null,
  },
];

export const byId = (id) => GAMES.find((g) => g.id === id) || null;

// The family intro already played when the arcade opened, so games skip theirs.
export const gameUrl = (g) => `${g.path}?seoIdent=off`;

export function recordOf(g, ls) {
  try {
    return g.record(ls) || null;
  } catch {
    return null;
  }
}
