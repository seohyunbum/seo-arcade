# SEO 오락실

아이와 아빠가 만든 게임 중 휴대폰에서 할 수 있는 여덟 개를 한곳에 모은 앱입니다.

**하러 가기 → https://seohyunbum.github.io/seo-arcade/**

| 묶음 | 게임 | 드는 법 | 저장소 |
|---|---|---|---|
| 잠깐 한 판 | 라스트 스쿼드 | 세로 | `last_squard` |
| 잠깐 한 판 | 손으로 그리는 미로 | 세로 | `Maze` |
| 잠깐 한 판 | 웨이브 아레나 | 가로 | `wave-arena` |
| 잠깐 한 판 | 86 브릭 메카 | 가로 | `brick-86` |
| 오래 놀기 | 1인칭 야생 마을 | 가로 | `YUNU_GAME` |
| 오래 놀기 | 브릭 시티 | 가로 | `brick-city-defense` |
| 오래 놀기 | 블래스터 공방 | 세로 | `blaster` |
| 오래 놀기 | 밤의 의회 마피아 | 세로 | `mafia-game` |

## 어떻게 되어 있나

- 게임은 각자 저장소에 그대로 있습니다. 이 앱은 게임 주소를 화면 안에 열어 줍니다. 게임을 고쳐서 올리면 여기에도 바로 바뀝니다.
- 주소가 모두 `seohyunbum.github.io` 라서 **예전에 하던 저장이 그대로** 보입니다.
- 앱을 열 때 SEO LAB 인트로가 한 번 나오고, 안에서 여는 게임은 인트로를 건너뜁니다(`?seoIdent=off`).
- 「나가기」와 휴대폰의 뒤로 가기는 게임을 멈추고 먼저 물어봅니다. 멈춘 동안 게임과 소리가 정말로 멈춥니다.
- 가로 게임은 전체 화면 + 가로 고정을 켭니다. 아이폰처럼 안 되는 휴대폰에서는 「옆으로 눕혀 주세요」가 나옵니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `public/games.js` | 게임 목록, 조작법 세 줄, 저장 안내, 기록 읽는 법 |
| `public/stage.js` | 게임 열기, 멈춤, 전체 화면, 못 열었을 때 |
| `public/app.js` | 첫 화면, 시작 화면, 나가기 창, 설치, 알려 주기 |
| `public/sw.js` | 인터넷이 없을 때 첫 화면 보여 주기 |
| `public/studio-ident.js` | SEO LAB 인트로. 다른 게임들과 같은 원본이라 고치지 않습니다 |

## 게임을 하나 더 넣으려면

1. `public/games.js` 에 한 묶음을 더 적습니다.
2. `scripts/covers.py` 에 촬영 순서를 더하고 `scripts/pick_covers.py` 로 표지를 고릅니다.
3. `public/sw.js` 의 표지 목록에 더합니다.
4. `python scripts/fonts.py` 로 글꼴을 다시 만듭니다.
5. `scripts/qa.py` 에 첫 동작을 적고 시험합니다.

## 시험

```
npm test                                  # 목록, 기록 읽기, 인트로 원본, 오프라인 목록, 글꼴
npm run dev                               # http://127.0.0.1:4600/seo-arcade/  (게임은 실제 배포본)
python scripts/qa.py --size big           # 8종을 터치로 해 보기 (Playwright 필요)
python scripts/qa.py --size small
python scripts/qa.py --base https://seohyunbum.github.io
```

`main` 에 올리면 GitHub Actions 가 시험한 뒤 배포합니다.
