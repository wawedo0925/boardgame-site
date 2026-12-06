import type { LiveMember } from './live';
import { informationErrors, needsHerring, randomInformation, rosterKey, type InformationSetup } from './information';
import { roleType, validateAssignments } from './setup';
import { bmrSetupErrors } from './bmr';
import { bmrInformationErrors, bmrRoster, makeBmrInformation, type BmrInformation } from './bmr-information';

export function refreshTbSetup(members:LiveMember[], saved?:InformationSetup, herring?:string) {
 if(saved?.roster===rosterKey(members)||validateAssignments(members.map(m=>({user_id:m.user_id,actual_role:m.actual_role??'',shown_role:m.shown_role??''}))).length)return null;
 const next=randomInformation(members);
 if(needsHerring(members)&&members.some(m=>m.user_id===herring&&['주민','외지인'].includes(roleType(m.actual_role??'')??'')))next.red_herring=herring;
 return informationErrors(next.information,next.red_herring,members).length?null:next;
}

export function refreshBmrSetup(members:LiveMember[], saved?:BmrInformation) {
 if(saved?.roster===bmrRoster(members)||bmrSetupErrors(members).length)return null;
 const next=makeBmrInformation(members);
 for(const id of Object.keys(next.grandchildren)) {
  const candidate={...next,grandchildren:{...next.grandchildren,[id]:saved?.grandchildren[id]??''}};
  if(!bmrInformationErrors(candidate,members).length)next.grandchildren=candidate.grandchildren;
 }
 return bmrInformationErrors(next,members).length?null:next;
}
