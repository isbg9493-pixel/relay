/**
 * 기본 Firebase 연결 코드 (내 학교용)
 *
 * setup.html 마지막 단계에서 나오는 "연결 코드"(apiKey.projectId.region 모양)를 아래 따옴표 안에 붙여 넣으면
 * 주소 뒤에 ?fb=... 를 붙이지 않아도 이 Firebase로 바로 연결된다(QR이 짧아짐).
 * 비워 두면: 주소의 ?fb=... → 이 기기에 저장된 값 순서로 찾는다.
 * 이 값은 비밀이 아니다(브라우저에 어차피 보이는 값). 보안은 database.rules.json 이 지킨다.
 */
window.DEFAULT_FB = 'AIzaSyAvAJcCyTotX2Sp-sZKDQMvdDXS9Q_DIyY.relay-3adff.asia-southeast1';

/** 💰 MKL(우리반 체크보드) 연결 코드 기본값 — 와글와글 팀게임·골든벨과 같은 반 */
window.MKL_HUB_DEFAULT = 'AIzaSyD5dz7lP6ms7ugJcKFAJkzSB1kgjJUqdpM.classcheck-a6747.asia-southeast1';
