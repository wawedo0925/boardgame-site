import { CLOCKTOWER_CHARACTERS } from './characters';
import { composition, shuffle } from './setup';
import type { LiveMember } from './live';
import type { BmrRequestOptions } from './bmr';

// Keep persisted catalog names stable; the user's Korean almanac is the rule source.
export const SNV_ROLES = CLOCKTOWER_CHARACTERS['화단에 꽃피운 이단'].filter(r=>r.type!=='이야기꾼');
export const snvKind = (role:string) => SNV_ROLES.find(r=>r.name===role)?.type;
export const SNV_FIRST=['황혼','철학자','하수인 정보','악마 정보','뱀조련사','사악한 쌍둥이','마녀','세레노버스','시계공','꿈꾸는자','재봉사','수학자','새벽'];
// The supplied OTHER NIGHTS sheet omits Philosopher. Its once-per-game ability
// remains available on later nights, before abilities it can acquire.
export const SNV_OTHER=['황혼','철학자','뱀조련사','마녀','세레노버스','마귀할멈','팡구','노다시','보르톡스','비고르 모르티스','이발사','사랑꾼','현자','꿈꾸는자','꽃팔이소녀','포고꾼','예언자','재봉사','곡예사','수학자','새벽'];
export const snvOrder=(night:number)=>night===1?SNV_FIRST:SNV_OTHER;
export const SNV_HINTS:Record<string,string>={
 '철학자':'게임당 한 번 선한 능력을 얻습니다. 실제 캐릭터·소속은 그대로입니다. 같은 캐릭터가 있다면 철학자의 능력이 유효한 동안 취합니다.',
 '뱀조련사':'생존자 1명. 악마면 캐릭터와 소속을 맞바꾸며 새 뱀조련사가 중독됩니다. 취함·중독이면 교환하지 않습니다.',
 '사악한 쌍둥이':'반대 소속 한 명과 서로의 캐릭터를 알려줍니다. 둘 다 살아 있으면 선 승리 불가. 선한 쌍둥이 처형은 악 승리입니다.',
 '마녀':'다음 낮 지목하면 즉시 사망하지만 지목은 계속됩니다. 생존자가 3명 이하가 되면 저주가 사라집니다.',
 '세레노버스':'참가자와 선한 캐릭터 선택. 다음 낮 해당 캐릭터라고 집착하지 않으면 이야기꾼이 처형할 수 있습니다. 죽은 사람도 선택 가능합니다.',
 '마귀할멈':'첫 밤 제외. 게임에 없는 캐릭터로 변경하며 소속은 유지합니다. 악마가 만들어지면 이야기꾼이 그 밤 사망을 임의로 결정합니다.',
 '팡구':'첫 외지인 공격은 게임 전체에서 한 번만 승계합니다. 기존 팡구가 대신 죽고 대상은 살아 있는 악한 팡구가 됩니다.',
 '비고르 모르티스':'직접 죽인 하수인은 능력을 유지합니다. 하수인마다 양쪽 가장 가까운 주민 중 한 명을 중독시킵니다. 사망 주민도 포함합니다.',
 '노다시':'양방향 가장 가까운 주민이 중독됩니다. 사망자를 건너뛰지 않습니다. 역할 변경 시 다시 계산합니다.',
 '보르톡스':'주민의 능력 정보는 취함·중독 상태에서도 거짓이어야 합니다. 낮에 처형이 없으면 악 승리. 처형과 사망은 다릅니다.',
 '시계공':'처음 악마와 가장 가까운 하수인의 자리 간 거리입니다. 사망 여부와 무관하게 자리를 셉니다.',
 '꿈꾸는자':'본인 제외 1명. 실제 캐릭터와 반대 종류의 선/악 캐릭터를 하나씩 전달합니다. 보르톡스이면 둘 다 실제 역할이 아니어야 합니다.',
 '수학자':'이전 새벽부터 다른 능력 때문에 비정상적으로 작동한 능력의 소유자 수입니다. 취함·중독 자체만으로 세지 않습니다. 이야기꾼이 최종 판단합니다.',
 '꽃팔이소녀':'지난 낮 악마가 투표했는지 알려줍니다. 지목 여부가 아닙니다.',
 '포고꾼':'지난 낮 하수인이 지목했는지 알려줍니다. 투표 여부가 아닙니다.',
 '예언자':'현재 사망한 악한 플레이어 수입니다.',
 '백치천재':'매일 낮 이야기꾼에게 찾아오면 참 하나·거짓 하나를 전달합니다. 취함·중독은 임의 정보, 보르톡스는 둘 다 거짓입니다.',
 '재봉사':'게임당 한 번, 본인 제외 두 명의 소속이 같은지 알려줍니다. 사망자도 선택 가능합니다.',
 '화가':'게임당 한 번 낮에 질문을 받습니다. 예/아니요/모르겠습니다로 답합니다. 블러핑은 능력 보유 여부를 노출하지 않습니다.',
 '곡예사':'처음 낮 공개적으로 최대 다섯 번 참가자·캐릭터를 추측합니다. 그날 밤 맞힌 개수를 전달합니다. 같은 참가자에 여러 추측이 가능합니다.',
 '현자':'악마에게 죽었을 때 두 명 중 한 명이 악마라는 정보를 줍니다. 마귀할멈에 의한 사망은 제외합니다.',
 '변종':'외지인이라고 집착하면 이야기꾼이 처형할 수 있습니다. 낮의 처형이면 그날 처형을 마치고 밤으로 넘어갑니다.',
 '이발사':'오늘 사망했다면 악마 한 명이 두 명의 캐릭터를 교환할 수 있습니다. 소속·생사는 유지하고 능력은 새로 얻습니다. 다른 악마는 선택할 수 없습니다.',
 '사랑꾼':'사망하면 이야기꾼이 한 명을 계속 취하게 합니다. 사망 후에도 능력이 유지됩니다.',
 '얼뜨기':'사망을 알게 되면 공개적으로 생존자 한 명을 선택합니다. 악한 사람을 선택하면 얼뜨기의 소속 팀이 패배합니다.',
};
export function snvPreset(role:string):{count:number;self:boolean;options:BmrRequestOptions;prompt:string}{
 const count=['뱀조련사','마녀','세레노버스','마귀할멈','팡구','노다시','보르톡스','비고르 모르티스','꿈꾸는자'].includes(role)?1:role==='재봉사'||role==='이발사'?2:0;
 return {count,self:!['꿈꾸는자','재봉사'].includes(role),options:{script:'SNV',character:['철학자','세레노버스','마귀할멈'].includes(role),pass:['철학자','재봉사','이발사'].includes(role),living:role==='뱀조련사'},prompt:count?'능력을 사용할 참가자를 선택해 주세요.':'도착한 안내를 확인해 주세요.'};
}
export function snvSetupErrors(members:LiveMember[]):string[]{
 const base=composition(members.length,false);if(!base)return ['플레이어 5~15명을 배정해 주세요.'];
 const roles=members.map(m=>m.actual_role??'');const errors:string[]=[];
 if(roles.some(r=>!snvKind(r)))errors.push('모든 참가자의 역할을 배정해 주세요.');
 if(new Set(roles).size!==roles.length)errors.push('실제 역할은 중복할 수 없습니다.');
 if(members.some(m=>m.shown_role!==m.actual_role))errors.push('준비 단계에서는 실제 역할과 표시 역할이 같아야 합니다.');
 const delta=roles.includes('팡구')?1:roles.includes('비고르 모르티스')&&base[1]>0?-1:0;
 if(['주민','외지인','하수인','악마'].some((k,i)=>roles.filter(r=>snvKind(r)===k).length!==base[i]+(i===0?-delta:i===1?delta:0)))errors.push(`주민 ${base[0]-delta} / 외지인 ${base[1]+delta} / 하수인 ${base[2]} / 악마 1로 배정해 주세요.`);
 return errors;
}
export function snvRandomRoles(members:LiveMember[],random=Math.random):LiveMember[]{
 const base=composition(members.length,false);if(!base)return members;
 const demon=shuffle(SNV_ROLES.filter(r=>r.type==='악마'),random)[0];const d=demon.name==='팡구'?1:demon.name==='비고르 모르티스'&&base[1]>0?-1:0;
 const roles=shuffle([...shuffle(SNV_ROLES.filter(r=>r.type==='주민'),random).slice(0,base[0]-d),...shuffle(SNV_ROLES.filter(r=>r.type==='외지인'),random).slice(0,base[1]+d),...shuffle(SNV_ROLES.filter(r=>r.type==='하수인'),random).slice(0,base[2]),demon],random);
 return members.map((m,i)=>({...m,actual_role:roles[i].name,shown_role:roles[i].name}));
}
