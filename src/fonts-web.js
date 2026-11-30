// 미리보기(아티팩트) 빌드용: 앱은 Pretendard를 싣지만, 미리보기 페이지는 Google Fonts만 쓸 수 있어 비슷한 Noto Sans KR로 보여줘요
const l = document.createElement('link')
l.rel = 'stylesheet'
l.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap'
document.head.appendChild(l)
