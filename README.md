# 지니 × 베카 대시보드

지니 님의 블로그 **베카** 현황, 체험단 마감, 서울·울산 날씨, 오늘의 할 일을 한 화면에서 보는 모바일 대시보드입니다.

- 배포 주소: https://jh770814-cmd.github.io/jini-dashboard/
- 아이소메트릭 방 그림: `assets/room.png` (하늘색 ㅈ 모양 비서 캐릭터의 포근한 작업실(창밖은 밤낮 구별 없는 밝은 하늘))

## 구성

```
index.html            화면 뼈대 (마크업만, 내용은 data.json에서 채움)
styles.css            파스텔·하늘색 톤 모바일 퍼스트 스타일
app.js                data.json을 읽어 렌더 + 응원 문구·할 일 동작
data.json             ★ 매일 갱신하는 유일한 데이터 파일
manifest.webmanifest  홈 화면에 추가할 때 쓰는 앱 정보 (standalone)
assets/               방 그림과 앱 아이콘
```

## 매일 아침 브리핑에서 갱신하는 법

1. `data.json`에서 아래 값을 그날 것으로 바꿉니다.
   - `meta.updatedAt` `meta.updatedLabel` — 업데이트한 날짜/시각
   - `blog.current` — 최근 방문자 수와 기준일 (`records`에도 한 줄 추가)
   - `blog.recentPosts` — 쓰지 않음 (최근 글 섹션 제거, `[]`로 두기)
   - `campaigns` — 마감일(`due`)과 상태(`status`, `state`: `done` / `waiting`)
   - `weather.cities` — 서울·울산의 오늘 기온·날씨·강수·미세먼지
   - `cheers` — 응원 문구(선택)
2. 커밋하고 push 하면 1분 안에 사이트에 반영됩니다.

```bash
cd work/jini-dashboard
python3 - <<'PY'
# 예: 방문자 수만 바꾸는 경우
import json
p = 'data.json'
d = json.load(open(p, encoding='utf-8'))
d['meta']['updatedAt'] = '2026-12-03'
d['blog']['current']['value'] = 430
json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
PY
git add data.json && git commit -m "chore: daily update 2026-12-03" && git push
```

`data.json`은 UTF-8 JSON이면 되고, 키 구조를 바꾸지 않는 한 `index.html`을 건드릴 필요가 없습니다.
항목을 추가할 때는 배열에 항목을 넣기만 하면 화면에 그대로 나타납니다.

## 동작 메모

- 방 그림 카드를 탭하면 응원 문구가 바뀝니다.
- 할 일은 이 기기 `localStorage`에 날짜별로 저장되고, 날짜가 바뀌면 기본 항목으로 새로 시작합니다.
- D-day는 기기 날짜(서울 기준)로 계산합니다.
- 날씨 데이터 출처: Apple Weather, AirKorea(한국환경공단). 화면 하단에 출처를 표시합니다.

## 공개 저장소 주의

이 저장소는 공개입니다. 전화번호, 생년월일, 집 주소, 실명, 가족·개인 일정처럼 공개되면 안 되는 내용은 넣지 않습니다.
블로그에 이미 공개된 내용(글 제목, 방문자 수, 체험단 진행 상황)만 담습니다.
