'use client';
import { useEffect, useRef } from 'react';

// Failed saves use the host error banner and manual controls, never a retry loop.
export function useClocktowerSetupRefresh<T>(key:string, blocked:boolean, create:()=>T|null, save:(value:T)=>Promise<boolean>) {
 const attempted=useRef('');
 useEffect(()=>{
  if(blocked||attempted.current===key)return;
  let cancelled=false;
  void Promise.resolve().then(()=>{
   if(cancelled)return;
   const next=create();
   if(!next)return;
   attempted.current=key;
   return save(next);
  });
  return ()=>{cancelled=true;};
 },[key,blocked,create,save]);
}
