// 가짜 샘플 메일. 실제 메일 내용을 넣지 않는다.
// 피드백 스터디용 테스트 계정에도 같은 제목으로 넣으면, mock 모드에서 화면의 메일과 아래 분석 결과가 연결된다.

export interface SampleEmail {
  id: string;
  subject: string;
  sender: string;
  receivedAt: string;
  body: string;
}

export const sampleEmails: SampleEmail[] = [
  {
    id: 'sample-01',
    subject: '[학생지원팀] 2027학년도 1학기 교내장학금 신청 안내',
    sender: '학생지원팀 <scholarship@univ.example>',
    receivedAt: '2026-11-30T09:12:00+09:00',
    body: '2027학년도 1학기 교내장학금 신청을 아래와 같이 받습니다. 신청 기간은 12월 5일(토) 18시까지이며, 포털에서 신청서를 작성한 뒤 성적증명서를 첨부해 주십시오. 기한 이후에는 신청할 수 없습니다.',
  },
  {
    id: 'sample-02',
    subject: '[CSED356] P6 피드백 스터디 프로토콜 제출 안내',
    sender: 'HCI 조교 <hci-ta@univ.example>',
    receivedAt: '2026-11-30T14:40:00+09:00',
    body: '12월 8일 수업에서 P6 파일럿을 진행합니다. 각 팀은 12월 7일(월) 23:59까지 스터디 프로토콜을 LMS에 제출해 주세요. 파일럿 당일에는 동작하는 프로토타입을 준비해 오셔야 합니다.',
  },
  {
    id: 'sample-03',
    subject: '[국제처] 2027 봄학기 교환학생 최종 서류 제출',
    sender: '국제처 <global@univ.example>',
    receivedAt: '2026-12-01T10:05:00+09:00',
    body: '2027 봄학기 교환학생 선발자는 12월 10일(목)까지 여권 사본, 재학증명서(영문), 파견 확인서를 국제처로 제출해 주십시오. 미제출 시 선발이 취소될 수 있습니다.',
  },
  {
    id: 'sample-04',
    subject: '연말 정기공연 리허설 시간 투표 부탁해요',
    sender: '밴드 동아리 회장 <band@club.example>',
    receivedAt: '2026-12-01T21:30:00+09:00',
    body: '다들 수고 많아요! 연말 공연 리허설 날짜를 정하려고 하니 12월 4일(금)까지 투표 링크에 가능한 시간을 체크해 주세요.',
  },
  {
    id: 'sample-05',
    subject: '[캠퍼스 뉴스레터] 12월 첫째 주 소식',
    sender: '홍보팀 <news@univ.example>',
    receivedAt: '2026-12-01T08:00:00+09:00',
    body: '이번 주 캠퍼스 소식입니다. 도서관 야간 개방 연장, 학생식당 리모델링 일정, 겨울 계절학기 수강신청 일정 등을 확인하세요.',
  },
  {
    id: 'sample-06',
    subject: '대출 도서 반납 예정 안내',
    sender: '중앙도서관 <library@univ.example>',
    receivedAt: '2026-12-02T09:00:00+09:00',
    body: '대출하신 도서 "인간-컴퓨터 상호작용 개론"의 반납 예정일은 12월 6일(일)입니다. 연체 시 대출이 정지됩니다.',
  },
  {
    id: 'sample-07',
    subject: '[자료구조] 기말고사 범위 및 시험장 안내',
    sender: '자료구조 담당교수 <ds-prof@univ.example>',
    receivedAt: '2026-12-02T11:20:00+09:00',
    body: '기말고사는 12월 15일(화) 10시, 공학관 101호에서 진행합니다. 범위는 7장~12장이며 계산기는 사용할 수 없습니다.',
  },
  {
    id: 'sample-08',
    subject: '회의록 공유 + 다음 회의 가능 시간 알려줘',
    sender: '팀원 김하늘 <haneul@mail.example>',
    receivedAt: '2026-12-02T23:10:00+09:00',
    body: '오늘 회의록 공유할게! 다음 회의 시간 정해야 하니까 12월 3일(목) 자정까지 가능한 시간 입력해 줘.',
  },
  {
    id: 'sample-09',
    subject: '[학생식당] 12월 특별 메뉴 안내',
    sender: '학생식당 <dining@univ.example>',
    receivedAt: '2026-12-01T12:00:00+09:00',
    body: '12월 한 달간 연말 특별 메뉴를 운영합니다. 많은 이용 바랍니다.',
  },
  {
    id: 'sample-10',
    subject: '기숙사 겨울방학 잔류 신청 안내',
    sender: '생활관 행정실 <dorm@univ.example>',
    receivedAt: '2026-12-02T15:00:00+09:00',
    body: '겨울방학 기간 기숙사 잔류를 원하는 학생은 12월 9일(수)까지 생활관 홈페이지에서 신청하고 잔류비를 납부해 주십시오.',
  },
  {
    id: 'sample-11',
    subject: '학부연구생 면담 일정 회신 요청',
    sender: 'HCI 연구실 <hcilab@univ.example>',
    receivedAt: '2026-12-02T17:45:00+09:00',
    body: '지원해 주셔서 감사합니다. 면담 가능한 시간을 12월 4일(금)까지 회신해 주시면 일정을 확정하겠습니다.',
  },
  {
    id: 'sample-12',
    subject: '[정보통신팀] 정기 비밀번호 변경 권장 안내',
    sender: '정보통신팀 <it@univ.example>',
    receivedAt: '2026-11-30T10:00:00+09:00',
    body: '보안을 위해 6개월마다 포털 비밀번호 변경을 권장합니다. 본 메일은 링크를 포함하지 않으며, 변경은 포털에서 직접 진행해 주세요.',
  },
  {
    id: 'sample-13',
    subject: '[HCI] 휴리스틱 평가 결과 피드백',
    sender: 'HCI 조교 <hci-ta@univ.example>',
    receivedAt: '2026-12-01T16:30:00+09:00',
    body: '다른 팀이 진행한 휴리스틱 평가 결과를 첨부합니다. 주요 이슈를 정리해 12월 7일까지 구현에 반영 여부를 결정해 주세요.',
  },
  {
    id: 'sample-14',
    subject: '교내 해커톤 참가 신청 안내',
    sender: '창업지원단 <startup@univ.example>',
    receivedAt: '2026-11-30T13:00:00+09:00',
    body: '겨울 교내 해커톤 참가자를 모집합니다. 관심 있는 학생은 12월 12일까지 신청해 주세요. 참가는 자유입니다.',
  },
  {
    id: 'sample-15',
    subject: '2027-1학기 등록금 분할납부 신청 기간 안내',
    sender: '재무팀 <finance@univ.example>',
    receivedAt: '2026-12-01T09:30:00+09:00',
    body: '등록금 분할납부를 원하는 학생은 12월 18일까지 포털에서 신청해 주십시오.',
  },
  {
    id: 'sample-16',
    subject: '이번 주 금요일 저녁 약속',
    sender: '친구 박지민 <jimin@mail.example>',
    receivedAt: '2026-12-02T20:15:00+09:00',
    body: '금요일 저녁에 보는 거 맞지? 장소 어디가 좋을지 목요일까지 알려줘!',
  },
  {
    id: 'sample-17',
    subject: '[컴퓨터공학과] 졸업요건 확인서 제출 요청',
    sender: '컴퓨터공학과 사무실 <cse-office@univ.example>',
    receivedAt: '2026-12-03T09:10:00+09:00',
    body: '2027년 2월 졸업 예정자는 12월 11일(금)까지 졸업요건 확인서를 작성해 학과 사무실에 제출해 주십시오.',
  },
  {
    id: 'sample-18',
    subject: '주문하신 상품이 발송되었습니다',
    sender: '온라인 서점 <order@shop.example>',
    receivedAt: '2026-12-02T13:25:00+09:00',
    body: '주문하신 상품이 발송되었습니다. 배송 조회는 주문 내역에서 확인하실 수 있습니다.',
  },
  {
    id: 'sample-19',
    subject: '[알고리즘] 과제 4 채점 결과 및 이의신청 기간',
    sender: '알고리즘 조교 <algo-ta@univ.example>',
    receivedAt: '2026-12-03T11:00:00+09:00',
    body: '과제 4 채점 결과를 LMS에 공개했습니다. 이의신청은 12월 5일(토) 23:59까지 메일로 받습니다.',
  },
  {
    id: 'sample-20',
    subject: '학과 세미나 안내 (12/10)',
    sender: '컴퓨터공학과 사무실 <cse-office@univ.example>',
    receivedAt: '2026-12-03T14:00:00+09:00',
    body: '12월 10일 16시 학과 세미나가 열립니다. 주제는 "대규모 언어 모델과 사용자 경험"입니다. 관심 있는 학생은 자유롭게 참석하세요.',
  },
];
