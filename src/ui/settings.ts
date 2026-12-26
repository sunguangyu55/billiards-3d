import type {Assist} from '../view/cue.ts'
export type Settings={
  sound:boolean,ambient:boolean,shake:boolean,assist:Assist,quality:number,cloth:number,lefty:boolean,
  effects:boolean,speed:number,aimSpeed:number,keys:boolean
}
export type Stats={games:number,wins:number,best:number,shots:number,potted:number,cleared:number[],snooker:number,rushBest:number,perfect:number[]}
export const settings:Settings={sound:true,ambient:false,shake:true,assist:2,quality:1,cloth:0,lefty:false,effects:true,speed:1,aimSpeed:1,keys:true}
export const stats:Stats={games:0,wins:0,best:0,shots:0,potted:0,cleared:[],snooker:0,rushBest:0,perfect:[]}
export function read<T extends object>(name:string,fallback:T){
  try{return {...fallback,...JSON.parse(localStorage.getItem('midnight.v1.'+name)??'{}')} as T}
  catch{return {...fallback}}
}
export function save(name:string,value:unknown){
  try{localStorage.setItem('midnight.v1.'+name,JSON.stringify(value));return true}catch{return false}
}
