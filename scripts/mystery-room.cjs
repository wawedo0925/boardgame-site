const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const os = require('node:os');

const root = path.resolve(__dirname, '..');
const hostKey = randomBytes(18).toString('hex');
const port = Number(process.env.MYSTERY_PORT || 8787);
const cookieName = 'mystery_player_' + port;
const phases = ['대기실', '오프닝', '캐릭터 읽기', '첫 번째 조사', '첫 번째 토론', '두 번째 조사', '최종 토론', '투표', '행동', '결말'];
const investigation = () => phase === 3 || phase === 5;
const exchangeOpen = () => phase >= 3 && phase <= 6;
const players = new Map();
let roles = [], cards = [], phase = 0, deadline = null, ending = [];
const videos = {
  opening: 'public/murder-mystery/twilight-wolves/opening/twilight-wolves-opening-final-v3.mp4',
  A: '.local-reference/ending-videos/ending-A.mp4',
  B: '.local-reference/ending-videos/ending-B.mp4',
  X: '.local-reference/ending-videos/ending-X.mp4',
  Y1: '.local-reference/ending-videos/ending-Y1-v4.mp4',
  Y1H: '.local-reference/ending-videos/ending-Y1-with-herbalist-v7.mp4',
  Y2: '.local-reference/ending-videos/ending-Y2-v2.mp4',
  Y3: '.local-reference/ending-videos/ending-Y3.mp4',
};
function publicState(player, host) {
  const hand = player ? [...player.held].map(i => ({
    i, label: cards[i].label, text: cards[i].text, sharing: player.shares.has(i),
  })) : [];
  return {
    phase, label: phases[phase], deadline,
    roles: roles.map(({ name }) => name),
    taken: [...players.values()].map(p => p.role),
    nominees: phase === 7 ? [...players.values()].map(p => ({ role: p.role, memberName: p.memberName })) : [],
    role: player && (phase >= 2 ? roles[player.role] : { name: roles[player.role].name }),
    tokens: player?.tokens,
    clues: hand.map(c => c.text), hand, myRole: player?.role,
    recipients: player && exchangeOpen() ? [...players.values()].filter(p => p !== player)
      .map(({role,memberName}) => ({role,memberName})) : [],
    shared: player && exchangeOpen() ? [...players.values()].flatMap(sender => [...sender.shares]
      .filter(([,recipient]) => recipient === player)
      .map(([i]) => ({ i, sender: sender.role, label: cards[i].label, text: cards[i].text }))) : [],
    cards: investigation() && player ? cards.flatMap((c, i) =>
      c.owner !== player.role && !player.seen.has(i) ? [{ i, source: c.owner == null ? '공용 조사' : roles[c.owner].name + '의 방' }] : []) : [],
    vote: player?.vote,
    action: player?.action,
    actionOptions: player && phase === 8 ? roles[player.role].actions ?? [] : [],
    actionTargets: player && phase === 8 ? [...players.values()].filter(p => p !== player)
      .map(({role,memberName}) => ({role,memberName})) : [],
    ending: phase === 9 ? ending : [],
    audience: host ? [...players.values()].map(p => ({
      role: p.role,
      name: roles[p.role].name + (p.memberName ? ' (' + p.memberName + ')' : ''), vote: p.vote == null ? null : roles[p.vote].name, action: p.action
    })) : [],
  };
}
function configure(data) {
  if (phase !== 0 || players.size) throw Error('참가 전에 설정하세요.');
  if (!Array.isArray(data.roles) || data.roles.length < 2 || !data.roles.every(r => typeof r.name === 'string' && r.name.trim() && typeof r.text === 'string') ||
      new Set(data.roles.map(r => r.name)).size !== data.roles.length) throw Error('서로 다른 역할 이름과 역할 설명을 입력하세요.');
  if (!Array.isArray(data.cards) || !data.cards.every(c => typeof c.label === 'string' && typeof c.text === 'string' &&
      (c.owner === null || Number.isInteger(c.owner) && c.owner >= 0 && c.owner < data.roles.length))) throw Error('카드의 소유 역할 번호를 확인하세요.');
  if (!data.roles.every(r => r.actions === undefined || Array.isArray(r.actions) && r.actions.every(a =>
    typeof a?.label === 'string' && a.label.trim() && a.label.trim().length <= 60 && a.label.trim() !== '행동 없음' && typeof a.target === 'boolean'))) throw Error('역할별 행동 설정을 확인하세요.');
  ({ roles, cards } = data);
}
function sendVideo(req, res, key, host) {
  if (!Object.hasOwn(videos, key) || !host || !(phase === 1 && key === 'opening' || phase === 9 && ending.includes(key))) return res.writeHead(404).end();
  const file = path.join(root, videos[key]);
  if (!fs.existsSync(file)) return res.writeHead(404).end();
  const size = fs.statSync(file).size;
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const start = range ? Number(range[1]) : 0;
  const end = range && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
  res.writeHead(range ? 206 : 200, {
    'Content-Type': 'video/mp4', 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store', ...(range ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size } : {}),
  });
  fs.createReadStream(file, { start, end }).pipe(res);
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const host = url.searchParams.get('host') === hostKey;
  const token = new RegExp('(?:^|; )' + cookieName + '=([a-f0-9]+)').exec(req.headers.cookie || '')?.[1];
  let player = players.get(token);
  if (url.pathname.startsWith('/video/')) return sendVideo(req, res, url.pathname.slice(7), host);
  if (url.pathname === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(path.join(__dirname, 'mystery-room.html')).pipe(res);
  }
  if (url.pathname !== '/state') return res.writeHead(404).end();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 250000) throw Error('입력 내용이 너무 큽니다.');
      }
      const data = JSON.parse(raw);
      if (data.type === 'setup' && host) configure(data);
      else if (data.type === 'assign_role' && host && phase === 0) {
        const selected = [...players.values()].find(p => p.role === data.from);
        const occupied = [...players.values()].find(p => p.role === data.role);
        if (!selected || !Number.isInteger(data.role) || !roles[data.role]) throw Error('바꿀 역할을 확인하세요.');
        if (occupied) occupied.role = selected.role;
        selected.role = data.role;
      }
      else if (data.type === 'advance' && host && phase < 9 && data.phase === phase) {
        if (phase === 0 && players.size < 2) throw Error('두 명 이상 참가해야 시작할 수 있습니다.');
        if (phase === 8) {
          if (!['A', 'B'].includes(data.voteResult) || !['X', 'Y1', 'Y1H', 'Y2', 'Y3'].includes(data.actionResult)) throw Error('결말 결과를 선택하세요.');
          ending = [data.voteResult, data.actionResult];
        }
        phase++;
        deadline = phase === 2 ? Date.now() + 600000 : investigation() ? Date.now() + 1800000 : null;
        if (investigation()) for (const p of players.values()) p.tokens = 4;
      } else if (data.type === 'join' && phase === 0 && !player) {
        if (!Number.isInteger(data.role) || !roles[data.role] || [...players.values()].some(p => p.role === data.role)) throw Error('선택할 수 없는 역할입니다.');
        if (typeof data.memberName !== 'string' || !data.memberName.trim() || data.memberName.trim().length > 30) throw Error('멤버 이름을 1~30자로 입력하세요.');
        const id = randomBytes(18).toString('hex');
        player = { role: data.role, memberName: data.memberName.trim(), tokens: 0, seen: new Set(), held: new Set(), shares: new Map() };
        players.set(id, player);
        res.setHeader('Set-Cookie', cookieName + '=' + id + '; Path=/; HttpOnly; SameSite=Strict');
      } else if (data.type === 'draw' && player && investigation() && Date.now() < deadline) {
        const card = cards[data.card];
        if (!Number.isInteger(data.card) || !card || card.owner === player.role || player.seen.has(data.card) || player.tokens < 1) throw Error('열람할 수 없는 카드입니다.');
        player.tokens--;
        player.seen.add(data.card);
        player.held.add(data.card);
      } else if (['share','transfer'].includes(data.type) && player && exchangeOpen()) {
        const recipient = [...players.values()].find(p => p.role === data.recipient);
        if (!player.held.has(data.card) || !recipient || recipient === player ||
          (data.type === 'share' && cards[data.card].owner === recipient.role)) throw Error('이 카드 또는 상대를 선택할 수 없습니다.');
        if (data.type === 'share') {
          if (player.shares.has(data.card)) throw Error('먼저 현재 공유를 닫아 주세요.');
          player.shares.set(data.card, recipient);
        } else {
          if (recipient.held.has(data.card)) throw Error('상대가 이미 이 카드를 갖고 있습니다.');
          player.held.delete(data.card);
          player.shares.delete(data.card);
          recipient.held.add(data.card);
          recipient.seen.add(data.card);
        }
      } else if (data.type === 'close_share' && player && exchangeOpen()) {
        const sender = [...players.values()].find(p => p.role === data.sender);
        const recipient = sender?.shares.get(data.card);
        if (!recipient || (sender !== player && recipient !== player)) throw Error('닫을 수 없는 공유입니다.');
        sender.shares.delete(data.card);
      } else if (data.type === 'vote' && phase === 7 && player && player.vote == null) {
        if (!Number.isInteger(data.role) || ![...players.values()].some(p => p.role === data.role)) throw Error('참가 중인 역할을 선택하세요.');
        player.vote = data.role;
      } else if (data.type === 'action' && phase === 8 && player && player.action == null) {
        if (data.choice === 'none') player.action = '행동 없음';
        else {
          const option = roles[player.role].actions?.[data.choice];
          if (!Number.isInteger(data.choice) || data.choice < 0 || !option) throw Error('내 역할에 등록된 행동을 선택하세요.');
          if (option.target) {
            const target = [...players.values()].find(p => p !== player && p.role === data.target);
            if (!target) throw Error('다른 참가자를 대상으로 선택하세요.');
            player.action = option.label + ' → ' + roles[target.role].name + ' (' + target.memberName + ')';
          } else {
            if (data.target != null) throw Error('이 행동에는 대상이 필요하지 않습니다.');
            player.action = option.label;
          }
        }
      } else throw Error('현재 단계에서 할 수 없는 작업입니다.');
    }
    res.end(JSON.stringify(publicState(player, host)));
  } catch (error) {
    res.writeHead(400).end(JSON.stringify({ error: error.message }));
  }
});
server.listen(port, '0.0.0.0', () => {
  console.log('진행자: http://localhost:' + port + '/?host=' + hostKey);
  for (const entries of Object.values(os.networkInterfaces())) for (const n of entries) {
    if (!n.internal && n.family === 'IPv4') console.log('참가자: http://' + n.address + ':' + port + '/');
  }
});
