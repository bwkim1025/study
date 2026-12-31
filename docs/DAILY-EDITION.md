# 매일 공부 회차 만들기

땡이네 공부 하루치(과목당 논문 한 편 + 음원)를 만들어 `main`에 올리는 순서다. 본보기는 `briefings/2026-12-05-day1.md`다. 형식은 `docs/BRIEFING-TEMPLATE.md`의 "쪽 구성", 선정 기준은 `EDITORIAL-PRINCIPLES.md`를 따른다.

## 지킬 것

- **읽고 나면 무엇을 연구했고 결론이 무엇인지 알 수 있어야 한다.** 1쪽의 여섯 줄(무슨 연구·왜 골랐나·대상·방법·결과·결론, `EDITORIAL-PRINCIPLES.md` §6.1)만 읽어도 논문이 잡히게 쓴다.
- **확인한 사실만, 출처와 함께.** 숫자·저자·DOI·날짜·주소를 지어내지 않는다. 초록이나 본문에 없는 값은 한계 끝의 "확인하지 못한 것" 한 문단에 모아 적는다. 직접 계산한 값은 계산했다고 밝힌다.
- **읽은 범위를 밝힌다.** 맨 위 `> 학습일` 줄과 한계 칸에 전문을 읽었는지, 초록과 학회 자료까지만 읽었는지 적는다.
- PubMed에서 얻은 내용은 출처 칸에 PubMed 주소와 DOI 주소를 함께 적는다.
- **공개 저장소다.** 사람 이름, 직장, 금액, 집안 사정을 쓰지 않는다.
- 자연스러운 우리말로, 한다체로 쓴다. 화면은 자세히, 음원은 핵심만.
- 줄이 어색하게 끊기지 않게 쓴다. 헤드라인은 두 줄, 표는 세 칸까지, 그림 이름표는 한 줄.
- 앱 코드(`index.html`, `assets/*.js`, `*.css`, `sw.js`, `tests/`)는 고치지 않는다. 지난 회차와 지난 음원은 지우거나 고치지 않는다.

## 순서

1. **Day 확인.** `python3 -c "import datetime,sys;d=datetime.date.fromisoformat(sys.argv[1]);print((d-datetime.date(2026,5,9)).days%3+1)" <날짜>`
   - Day 1 신장·내분비·심혈관 / Day 2 감염·호흡기·소화기 / Day 3 가정의학·류마티스·정신건강·노인
   - 파일 이름은 `briefings/<날짜>-day<N>.md`. 이미 있으면 새로 만들지 않고 빠진 것만 채운다.
2. **후보 찾기.** 과목마다 PubMed에서 최근 6개월의 무작위 시험, 메타분석, 진료지침을 찾는다. 6개월은 온라인 첫 공개일(epub)로 센다(`EDITORIAL-PRINCIPLES.md` §1). 이미 게시한 회차는 이 기준으로 고치지 않는다. NEJM, Lancet, JAMA, BMJ, Annals와 과목 대표 저널(JASN, Kidney Int, Circulation, Gut, CID, AJRCCM 등)을 먼저 본다.
3. **중복 확인.** `grep -rln "<PMID>\|<시험명>\|<NCT 번호>" briefings/`로 최근 90일 회차에 없는지 본다. 같은 약의 다른 시험을 다룬 적이 있으면 선정 근거에 적는다.
4. **고르기.** 과목당 한 편. `EDITORIAL-PRINCIPLES.md`의 필수조건 네 가지와 100점표로 정한다. 70점 이상이 없으면 55~69점 후보를 "대체 후보"라고 밝히고 싣는다. 전문을 읽을 수 있는 논문(PMC)을 먼저 고른다. "(다시 정리)" 대기열은 싣지 않는다. 예외: 2026-12-08 Day 1에 STEP-HFpEF·CONFIDENCE "(다시 정리)"를 싣는다(병우님 허락).
5. **읽기.** PMC 전문이 있으면 전문을, 없으면 초록과 학회·저널 보도자료, 임상시험 등록 정보를 읽는다. 대상 기준, 군별 인원, 1차·2차 결과의 값과 신뢰구간, 안전성, 연구비 출처를 적어 둔다.
6. **원고.** `docs/BRIEFING-TEMPLATE.md`의 쪽 구성대로 쓴다. 논문 한 편은 본문 4,000~7,000자.
   - 결과 쪽에는 결과를 읽는 법(위약군 변화, 절대 차이, 평가 시점의 뜻)을 한두 문단 넣는다.
   - 결론과 임상 적용에는 국내 허가·급여 상황과, 만성콩팥병·투석 환자에게 옮길 수 있는지를 적는다. 모르면 모른다고 쓴다.
   - 끝에 `## SELF_CHECK`(Q1~Q3), `## RECALL_CARD`, `## AUTHOR`(`Claude · 모델 이름 · 날짜 시각 KST`).
7. **그림.** 논문마다 3~5개. 값은 출처에 나온 그대로 쓴다.

   | 쪽 | 그림 |
   | --- | --- |
   | 1 제목과 요약 | `trial-summary` (한 장 요약) |
   | 4 연구 방법 | `research-design` |
   | 5 결과 | `comparison-bars`, `event-bars`(건수와 분모가 있을 때), `key-figures` |
   | 6 결론과 임상 적용 | `decision-brief`, `decision-flow`, `key-figures` |

   - `effect-ci`는 보정 여부를 아는 값에만 쓴다. 모르면 `key-figures`에 신뢰구간을 적는다.
   - 사건 수와 백분율이 반올림으로 맞지 않으면 `comparison-bars`로 쓴다.
   - 검사: `node scripts/check-figures.cjs briefings/<파일>`
8. **검사.** `bash scripts/build-index.sh` → `bash tests/run.sh`. 금지 낱말은 `grep -n -E "$EDITION_BANNED" briefings/<파일>`로 본다(낱말 목록은 환경변수로 받는다).
9. **원고 먼저 올린다.** 커밋하고 `main`에 푸시한다.
10. **대본·음원.** 대본은 논문마다 3~5분. 숫자는 한글로 읽는 대로 쓰고 영문과 괄호를 쓰지 않는다.

    ```
    ---
    kind: study
    date: 2026-12-05
    title: 땡이네 공부 — 2026년 12월 5일
    ---

    # NEPHROLOGY | 신장내과
    ## item-NEPHROLOGY-0 | ASSIST · SGLT2 억제제 위에 아트라센탄을 더하면
    (한 줄 요약 → 고른 이유 → 배경 → 방법 → 결과 → 결론과 적용)
    ```

    - 묶음 키는 과목 키(`NEPHROLOGY`, `ENDOCRINOLOGY`, `CARDIOLOGY`, `INFECTIOUS`, `PULMONOLOGY`, `GASTROENTEROLOGY`, `FAMILY`, `RHEUMATOLOGY`, `PSYCHIATRY`, `GERIATRICS`), 장 id는 `item-<과목 키>-0`이다.
    - `python3 scripts/podcast/check_script.py 대본.md` → `python3 scripts/podcast/build_episode.py 대본.md --out build --no-announce --cover icon-512.png` → `python3 scripts/podcast/add_episode.py <날짜> build`
11. **음원 올린다.** `assets/daily-audio/<날짜>-study.mp3`와 `assets/podcast-listen.json`을 커밋·푸시한다.

커밋 메시지는 영어 한 줄 제목(`Add the 2026-12-05 study edition`)과 짧은 본문. 대본과 `build/` 폴더는 저장소에 넣지 않는다.
