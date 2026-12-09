window.NEO_DEMO = {
  title: '데모 · 신임 팀장 리더십 교육 상담',
  goal: '기업 교육 문의 고객의 대상·인원·방식·일정·예산을 파악하고 견적서 발송까지 연결하기',
  knowledge: '[NEO 리더십 교육 안내]\n- 신임 리더 과정: 주 1회 2시간, 총 4주\n- 진행 방식: 온라인 실시간 화상 워크숍 또는 대면 (소그룹 실습 포함)\n- 옵션: 사전 성향 진단 후 워크숍에서 결과 해석\n- 견적: 인원·구성에 따라 달라지므로 상담 후 이메일로 별도 안내\n- 견적서·커리큘럼은 영업일 기준 1~2일 내 발송',
  lines: [
    { who: 'me', text: '안녕하세요, NEO 교육 상담 센터입니다. 무엇을 도와드릴까요?', tr: 'Hello, this is the NEO training consultation center. How can I help you?' },
    { who: 'them', text: '안녕하세요. 이번에 팀장으로 승진한 직원들이 스무 명 정도 있는데, 리더십 교육을 알아보고 있어요.', tr: 'Hi. About twenty of our employees were just promoted to team leader, and we are looking into leadership training.' },
    { who: 'me', text: '네, 신임 팀장 대상이시군요. 혹시 교육은 대면으로 생각하세요, 온라인으로 생각하세요?', tr: 'I see, it is for newly appointed team leaders. Are you thinking of in-person or online training?' },
    { who: 'them', text: '지방 지사에 있는 분들도 있어서 온라인이면 좋겠는데, 너무 일방적인 강의는 피하고 싶어요.', tr: 'Some of them are at regional branches, so online would be better, but we want to avoid one-way lectures.' },
    { who: 'me', text: '그럼 실시간 화상 워크숍 형태가 잘 맞을 것 같아요. 중간중간 소그룹 실습이 들어갑니다.', tr: 'Then a live video workshop would fit well. It includes small-group exercises throughout.' },
    { who: 'them', text: '좋네요. 기간이랑 비용은 대략 어느 정도인가요? 다음 달 안에는 시작하고 싶어서요.', tr: 'Sounds good. Roughly how long does it take and what does it cost? We would like to start within next month.' },
    { who: 'me', text: '기본 과정은 주 1회 두 시간씩 4주 과정이고, 비용은 인원과 구성에 따라 달라져서 정확한 금액은 따로 안내드릴게요.', tr: 'The basic course is two hours once a week for four weeks. The cost depends on headcount and setup, so I will send you the exact amount separately.' },
    { who: 'them', text: '알겠습니다. 그리고 팀장들 성향 진단 같은 것도 같이 할 수 있나요?', tr: 'Understood. Can we also include something like a personality assessment for the team leaders?' },
    { who: 'me', text: '네, 사전 진단을 하고 결과를 워크숍에서 함께 해석하는 방식으로 진행할 수 있습니다.', tr: 'Yes, we can run a pre-assessment and interpret the results together during the workshop.' },
    { who: 'them', text: '그럼 견적서랑 커리큘럼을 이메일로 받아볼 수 있을까요? 이번 주 금요일까지 내부 보고를 해야 해서요.', tr: 'Then could I get the quote and curriculum by email? I need to report internally by this Friday.' }
  ],
  after: {
    1: { suggest: {
      replies: ['승진 축하드립니다. 신임 팀장 스무 분이시면 첫 리더 역할에 맞춘 신임 리더 과정을 추천드려요.', '네, 신임 팀장 대상 과정이 있습니다. 진행 방식과 일정을 여쭤봐도 될까요?', '스무 분 규모면 소그룹 실습까지 충분히 진행할 수 있어요.'],
      questions: ['교육은 대면과 온라인 중 어떤 방식을 선호하시나요?', '희망하시는 시작 시기가 있으신가요?', '대략적인 예산 범위가 정해져 있나요?'],
      checklist: [{ item: '교육 대상 (신임 팀장)', done: true }, { item: '인원 (약 20명)', done: true }, { item: '진행 방식', done: false }, { item: '희망 일정', done: false }, { item: '예산 범위', done: false }, { item: '담당자 연락처', done: false }],
      tips: ['아직 일정·예산 정보가 없어요. 견적 얘기 전에 먼저 확인하세요.'] } },
    5: { suggest: {
      replies: ['기본 과정은 주 1회 2시간씩 4주입니다. 비용은 인원과 구성에 따라 달라져서 상담 후 정확한 견적을 메일로 보내드릴게요.', '다음 달 시작 가능합니다. 희망 요일과 시간대를 알려주시면 일정을 맞춰 보겠습니다.', '온라인 실시간 워크숍으로 4주 진행하면 지사 분들도 함께 참여하실 수 있어요.'],
      questions: ['희망하시는 요일과 시간대가 있으신가요?', '참여 인원이 확정이신가요, 변동 가능성이 있나요?', '예산 범위를 알려주시면 구성에 반영할게요.'],
      checklist: [{ item: '교육 대상 (신임 팀장)', done: true }, { item: '인원 (약 20명)', done: true }, { item: '진행 방식 (온라인 실시간)', done: true }, { item: '희망 일정 (다음 달 시작)', done: true }, { item: '예산 범위', done: false }, { item: '담당자 연락처', done: false }],
      tips: ['참고 자료에 정해진 가격이 없으니 금액을 바로 말하지 말고 별도 견적으로 안내하세요.'] },
      summary: { key: ['신임 팀장 약 20명 대상 리더십 교육 문의', '지방 지사 인원이 있어 온라인 선호, 일방향 강의는 지양', '다음 달 안에 시작 희망'], decisions: ['온라인 실시간 화상 워크숍 형태로 안내'], todos: ['과정 기간·비용 안내'] } },
    9: { suggest: {
      replies: ['네, 금요일 보고 일정에 맞춰 목요일까지 견적서와 커리큘럼을 메일로 보내드리겠습니다. 받으실 이메일 주소를 알려주시겠어요?', '사전 진단 옵션을 포함한 안과 기본 과정 안, 두 가지로 견적을 드릴까요?', '보고에 필요한 자료가 더 있으면 말씀해 주세요. 함께 정리해 보내드릴게요.'],
      questions: ['견적서를 받으실 이메일 주소와 담당자 성함을 알려주시겠어요?', '사전 진단은 전원 대상으로 진행하실 예정인가요?', '예산 범위가 있으면 견적에 반영해 드릴게요.'],
      checklist: [{ item: '교육 대상 (신임 팀장)', done: true }, { item: '인원 (약 20명)', done: true }, { item: '진행 방식 (온라인 실시간)', done: true }, { item: '희망 일정 (다음 달 시작)', done: true }, { item: '사전 진단 옵션', done: true }, { item: '예산 범위', done: false }, { item: '담당자 연락처', done: false }],
      tips: ['고객이 금요일까지 내부 보고가 필요해요. 발송 기한을 명확히 약속하세요.', '아직 이메일 주소와 예산을 확인하지 않았어요.'] },
      summary: { key: ['신임 팀장 약 20명 대상 리더십 교육 문의', '온라인 실시간 워크숍, 주 1회 2시간 × 4주 과정 안내', '사전 성향 진단 후 워크숍에서 결과 해석 가능', '고객은 이번 주 금요일까지 내부 보고 예정'], decisions: ['온라인 실시간 화상 워크숍으로 진행', '사전 성향 진단 옵션 포함 검토'], todos: ['견적서·커리큘럼 이메일 발송 (금요일 이전)', '담당자 이메일 주소와 예산 범위 확인'] } }
  }
};

window.NEO_PHONE_DEMO = {
  title: '전화 데모 · k-DISC 진단 + 리더십 교육 문의',
  goal: '전화 문의 고객의 인원·방식·일정·연락처를 확인하고, 불만이나 걱정은 먼저 공감한 뒤 견적 발송까지 연결하기',
  knowledge: '[네오아이즈 교육 안내]\n- k-DISC 진단: 온라인 사전 진단 후 개인별 결과지 제공\n- 리더십 워크숍: 진단 결과를 팀장들과 함께 해석하고 팀 운영 실습까지 진행 (대면/온라인)\n- 비용: 인원·방식에 따라 달라 상담 후 이메일로 견적 안내 (전화로 금액 확답 금지)\n- 일정: 강사 일정 확인 후 당일 중 후보 일정 안내',
  lines: [
    { who: 'me', text: '네, 네오아이즈 교육 상담실입니다. 무엇을 도와드릴까요?' },
    { who: 'them', text: '안녕하세요, 저희 팀장들 대상으로 k-DISC 진단이랑 리더십 교육을 같이 받아보고 싶어서 전화드렸어요.', intent: '문의', emotion: '차분',
      reply: '네, 문의 감사합니다. k-DISC 진단 후 그 결과로 리더십 워크숍까지 이어지는 과정이 있어요.', q: '몇 분 정도 참여하실 예정인가요?' },
    { who: 'me', text: '네, 감사합니다. 몇 분 정도 참여하실 예정이세요?' },
    { who: 'them', text: '열다섯 명 정도요. 근데 작년에 다른 데서 받았을 때 결과지만 주고 끝나서 솔직히 좀 실망했거든요.', intent: '불만', emotion: '불만',
      reply: '그런 경험이 있으셨군요, 아쉬우셨겠어요. 저희는 결과를 워크숍에서 함께 해석하고 팀 운영 실습까지 진행합니다.', q: '작년 교육에서 가장 아쉬웠던 점이 어떤 부분이었을까요?' },
    { who: 'me', text: '그런 경험이 있으셨군요. 저희는 결과를 워크숍에서 같이 해석하고 실습까지 진행해요.' },
    { who: 'them', text: '아 그래요? 그럼 비용은 대략 어느 정도 생각하면 될까요?', intent: '가격', emotion: '긍정',
      reply: '비용은 인원과 진행 방식에 따라 달라져서, 열다섯 분 기준으로 정확한 견적을 정리해 메일로 보내드릴게요.', q: '대면과 온라인 중 어떤 방식이 편하세요?' },
    { who: 'me', text: '인원이랑 방식에 따라 달라서 정확한 견적은 메일로 보내드릴게요. 대면이랑 온라인 중 어떤 게 편하세요?' },
    { who: 'them', text: '대면이 좋고요, 가능하면 다음 달 둘째 주 안에 했으면 해요. 좀 급하게 진행해야 해서요.', intent: '일정', emotion: '급함',
      reply: '다음 달 둘째 주 대면 가능 일정을 바로 확인해서, 오늘 중으로 견적과 함께 후보 일정을 보내드리겠습니다.', q: '견적을 받으실 이메일 주소를 알려주시겠어요?' },
    { who: 'me', text: '네, 일정 확인해서 오늘 중으로 견적이랑 같이 보내드릴게요. 이메일 주소 알려주시겠어요?' },
    { who: 'them', text: 'neo@example.com으로 보내주세요.', intent: '문의', emotion: '긍정',
      reply: '네, neo@example.com으로 오늘 중 견적서와 후보 일정을 보내드리겠습니다. 문의 감사합니다.', q: '' }
  ],
  summary: { key: ['팀장 약 15명 대상 k-DISC 진단 + 리더십 교육 문의', '작년 타 업체 교육이 결과지 제공에 그쳐 불만 → 결과 해석·실습 포함 과정 안내', '대면 선호, 다음 달 둘째 주 내 진행 희망 (급함)'], decisions: ['대면 워크숍 기준으로 견적·일정 안내'], todos: ['오늘 중 neo@example.com으로 견적서·후보 일정 발송', '다음 달 둘째 주 강사 일정 확인'] }
};
