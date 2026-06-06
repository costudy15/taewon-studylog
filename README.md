# 오태원 학습 일지 (코스터디)

학생이 매일 과목·학습 내용·시간·집중도를 기록하면, 원장님이 다른 기기에서
통계를 확인하고 **선생님 논평**을 남길 수 있는 웹앱입니다.
(Vite + React + Supabase + Vercel)

## 기능
- 날짜별 과목·내용·공부시간·집중도(★) 기록 / 수정 / 삭제
- 기본 과목 5개(국어·영어·수학·과학·사회) + 과목 자유 추가/삭제
- 과목별 합산 시간, 가장 부족한 과목 자동 강조
- 과목별 주간 목표 설정 및 달성률, 주간 일별 추이 그래프
- 연속 기록 일수(🔥), 하루 한 줄 소감, 선생님 논평(양방향)
- 학생↔선생님 자동 동기화(약 12초마다) + 수동 새로고침

---

## 배포 순서 (약 15분)

### 1) Supabase 프로젝트 준비
1. https://supabase.com 에서 새 프로젝트 생성
2. 왼쪽 메뉴 **SQL Editor** → `supabase.sql` 내용을 붙여넣고 **RUN**
   (study_log 테이블과 접근 정책이 만들어집니다)
3. **Project Settings → API** 에서 아래 두 값을 복사
   - `Project URL`  → `VITE_SUPABASE_URL`
   - `anon public` 키 → `VITE_SUPABASE_ANON_KEY`

### 2) GitHub에 올리기
```bash
git init
git add .
git commit -m "오태원 학습 일지"
git branch -M main
git remote add origin https://github.com/costudy15/taewon-studylog.git
git push -u origin main
```
> `.env` 는 `.gitignore`에 포함되어 올라가지 않습니다 (정상).

### 3) Vercel 배포
1. https://vercel.com → **Add New → Project** → 위 GitHub 저장소 선택
2. Framework가 **Vite** 로 자동 감지됨 (그대로 두기)
3. **Environment Variables** 에 2개 추가:
   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | 1단계에서 복사한 Project URL |
   | `VITE_SUPABASE_ANON_KEY` | 1단계에서 복사한 anon public 키 |
4. **Deploy** 클릭 → 잠시 후 `https://...vercel.app` 주소 발급

배포된 주소를 오태원 학생에게 공유하면 끝입니다.
같은 주소를 원장님 휴대폰/PC에서 열면 학생이 입력한 내용이 그대로 보이고,
선생님 논평을 남기면 학생 화면에도 반영됩니다.

---

## 로컬에서 실행 (개발/테스트)
```bash
cp .env.example .env      # .env 파일을 만들고 위 두 값을 채워 넣기
npm install
npm run dev               # http://localhost:5173
```

---

## 참고
- 현재는 학생 **오태원** 1명 기준입니다. `src/App.jsx` 상단의
  `ROW_ID`(데이터 구분용)와 `STUDENT_NAME`(화면 표시용)을 바꾸면 다른 학생용으로
  복제할 수 있습니다. 여러 학생을 한 앱에서 관리하려면 학생 선택 기능을 추가하면 됩니다.
- 로그인 없이 anon 키로 읽고 쓰는 소규모 내부용 구조입니다. 외부에 널리 공개할
  계획이라면 Supabase Auth(원장/학생 로그인)를 도입해 접근 권한을 좁히는 것을 권장합니다.
- 차트는 Recharts를 사용합니다. 빌드 시 번들 용량 경고가 보일 수 있으나 동작에는
  문제 없습니다.
